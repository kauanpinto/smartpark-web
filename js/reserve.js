import { createReservation, getAvailability } from './api.js';
import { authReady } from './auth.js';
import { goToLogin, redirectIfUnauthorized } from './guard.js';
import { openReservationSummary } from './reservation-modal.js';
import { formatBRL, messageFor, toast } from './ui.js';

const DEBOUNCE_MS = 400;
const MAX_PERIOD_DAYS = 30;
const MAX_RESERVATION_HOURS = 12;
const CLOCK_TOLERANCE_MS = 60_000;

let parkingLots = [];
let selectedLot = null;
let debounceTimer = null;
let requestId = 0;
let focusLotCallback = null;
let isExpanded = false;
let bookable = null;
let isReserving = false;
let isLoggedIn = false;

authReady.then((user) => {
  isLoggedIn = Boolean(user);
  refreshReserveButton();
});

const panel = document.createElement('aside');
panel.className = 'parking-panel';
panel.id = 'parking-panel';

function createElement(tag, className, text) {
  const element = document.createElement(tag);

  if (className) element.className = className;
  if (text !== undefined && text !== '') element.textContent = text;

  return element;
}

function toLocalDateTime(date) {
  const offset = date.getTimezoneOffset() * 60000;

  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

function getDateLimits() {
  const now = new Date();
  const max = new Date(now);

  max.setDate(max.getDate() + MAX_PERIOD_DAYS);

  return {
    min: toLocalDateTime(now),
    max: toLocalDateTime(max),
  };
}

function getDefaultPeriod() {
  const arrival = new Date();
  arrival.setHours(arrival.getHours() + 1, 0, 0, 0);

  const departure = new Date(arrival);
  departure.setHours(departure.getHours() + 1);

  return {
    arrival: toLocalDateTime(arrival),
    departure: toLocalDateTime(departure),
  };
}

function getOpeningHours(lot) {
  const hours = lot.opening_hours;

  if (!hours) return 'Horário não informado';
  if (typeof hours === 'string') return hours;

  if (hours.open && hours.close) {
    return `${hours.open} às ${hours.close}`;
  }

  return 'Horário não informado';
}

function updatePanelState() {
  panel.classList.toggle('is-expanded', isExpanded);
  panel.classList.toggle('has-selection', Boolean(selectedLot));

  const toggle = panel.querySelector('.parking-panel__toggle');

  if (toggle) {
    toggle.setAttribute('aria-expanded', String(isExpanded));
    toggle.textContent = isExpanded ? 'Recolher painel' : 'Ver estacionamentos';
  }

  const summary = panel.querySelector('.parking-panel__summary');

  if (summary) {
    summary.textContent = selectedLot
      ? selectedLot.name
      : `${parkingLots.length} estacionamentos disponíveis`;
  }

  refreshReserveButton();
}

function renderPanel() {
  panel.replaceChildren();

  const heading = createElement('div', 'parking-panel__heading');
  const handle = createElement('span', 'parking-panel__handle');
  const headingContent = createElement('div', 'parking-panel__heading-content');

  headingContent.append(
    createElement('span', 'parking-panel__eyebrow', 'SMARTPARK'),
    createElement('h2', 'parking-panel__title', 'Encontre sua vaga'),
    createElement(
      'p',
      'parking-panel__description',
      'Selecione um estacionamento para consultar a disponibilidade.',
    ),
  );

  const toggle = createElement(
    'button',
    'parking-panel__toggle',
    isExpanded ? 'Recolher painel' : 'Ver estacionamentos',
  );

  toggle.type = 'button';
  toggle.setAttribute('aria-expanded', String(isExpanded));
  toggle.setAttribute('aria-label', 'Expandir ou recolher painel');

  toggle.addEventListener('click', () => {
    isExpanded = !isExpanded;
    updatePanelState();
  });

  const summary = createElement(
    'p',
    'parking-panel__summary',
    selectedLot ? selectedLot.name : `${parkingLots.length} estacionamentos disponíveis`,
  );

  heading.append(handle, headingContent, summary, toggle);

  const content = createElement('div', 'parking-panel__content');

  const listSection = createElement('section', 'parking-panel__section');
  listSection.append(createElement('h3', 'parking-panel__section-title', 'Estacionamentos'));

  const list = createElement('div', 'parking-panel__list');
  list.id = 'parking-lot-list';

  if (parkingLots.length === 0) {
    list.append(createElement('p', 'parking-panel__empty', 'Nenhum estacionamento disponível.'));
  }

  parkingLots.forEach((lot) => {
    const item = createElement('button', 'parking-lot-item');
    const isSelected = selectedLot?.id === lot.id;
    const available = Number(lot.available_now) > 0;

    item.type = 'button';
    item.dataset.lotId = lot.id;
    item.classList.toggle('is-selected', isSelected);
    item.setAttribute('aria-pressed', String(isSelected));

    const information = createElement('span', 'parking-lot-item__information');

    information.append(
      createElement('strong', 'parking-lot-item__name', lot.name),
      createElement('span', 'parking-lot-item__address', lot.address),
      createElement(
        'span',
        `parking-lot-item__status ${available ? 'is-available' : 'is-full'}`,
        available ? `${lot.available_now} vagas disponíveis` : 'Lotado',
      ),
    );

    const rate = createElement('span', 'parking-lot-item__rate');

    rate.append(
      createElement('strong', '', formatBRL(lot.hourly_rate_cents)),
      createElement('small', '', 'por hora'),
    );

    item.append(information, rate);

    item.addEventListener('click', () => {
      selectParkingLot(lot.id, true);
    });

    list.append(item);
  });

  listSection.append(list);
  content.append(listSection);

  if (selectedLot) {
    content.append(renderDetails(selectedLot));
  }

  panel.append(heading, content);
  updatePanelState();
}

function renderDetails(lot) {
  const details = createElement('section', 'parking-details');
  details.id = 'parking-details';

  const heading = createElement('div', 'parking-details__heading');

  heading.append(
    createElement('span', 'parking-panel__eyebrow', 'SELECIONADO'),
    createElement('h3', 'parking-details__name', lot.name),
    createElement('p', 'parking-details__address', lot.address),
  );

  const information = createElement('div', 'parking-details__information');

  const hours = createElement('div', 'parking-details__info');
  hours.append(
    createElement('span', 'parking-details__label', 'Funcionamento'),
    createElement('strong', '', getOpeningHours(lot)),
  );

  const rate = createElement('div', 'parking-details__info');
  rate.append(
    createElement('span', 'parking-details__label', 'Valor por hora'),
    createElement('strong', '', `${formatBRL(lot.hourly_rate_cents)}/h`),
  );

  information.append(hours, rate);

  const period = createElement('div', 'parking-period');

  period.append(
    createElement('h4', 'parking-period__title', 'Consultar disponibilidade'),
    createElement('p', 'parking-period__description', 'Informe quando pretende chegar e sair.'),
  );

  const limits = getDateLimits();
  const defaults = getDefaultPeriod();

  const arrivalLabel = createElement('label', 'parking-field');
  arrivalLabel.append(createElement('span', '', 'Chegada'));

  const arrivalInput = createElement('input', 'input parking-field__input');
  arrivalInput.type = 'datetime-local';
  arrivalInput.id = 'parking-arrival';
  arrivalInput.min = limits.min;
  arrivalInput.max = limits.max;
  arrivalInput.value = defaults.arrival;
  arrivalInput.required = true;

  const departureLabel = createElement('label', 'parking-field');
  departureLabel.append(createElement('span', '', 'Saída'));

  const departureInput = createElement('input', 'input parking-field__input');
  departureInput.type = 'datetime-local';
  departureInput.id = 'parking-departure';
  departureInput.min = defaults.arrival;
  departureInput.max = limits.max;
  departureInput.value = defaults.departure;
  departureInput.required = true;

  arrivalLabel.append(arrivalInput);
  departureLabel.append(departureInput);

  const error = createElement('p', 'parking-period__error');
  error.id = 'availability-error';
  error.setAttribute('role', 'alert');

  const result = createElement('div', 'parking-availability');
  result.id = 'parking-availability';
  result.setAttribute('role', 'status');
  result.setAttribute('aria-live', 'polite');

  result.append(
    createElement('p', 'parking-availability__loading', 'Consultando disponibilidade...'),
  );

  const reserveButton = createElement('button', 'btn btn--primary parking-period__submit');

  reserveButton.type = 'button';
  reserveButton.id = 'parking-reserve';
  reserveButton.addEventListener('click', () => handleReserve(lot));

  period.append(arrivalLabel, departureLabel, error, result, reserveButton);
  details.append(heading, information, period);

  const handlePeriodChange = () => {
    clearTimeout(debounceTimer);

    bookable = null;
    refreshReserveButton();

    error.textContent = '';
    result.replaceChildren(
      createElement('p', 'parking-availability__loading', 'Aguardando período...'),
    );

    departureInput.min = arrivalInput.value || limits.min;

    debounceTimer = setTimeout(() => {
      checkAvailability(lot, arrivalInput.value, departureInput.value);
    }, DEBOUNCE_MS);
  };

  arrivalInput.addEventListener('input', handlePeriodChange);
  departureInput.addEventListener('input', handlePeriodChange);
  arrivalInput.addEventListener('change', handlePeriodChange);
  departureInput.addEventListener('change', handlePeriodChange);

  return details;
}

function updateAvailability(message, type = 'info') {
  const result = panel.querySelector('#parking-availability');

  if (!result) return;

  result.className = `parking-availability parking-availability--${type}`;
  result.replaceChildren(createElement('p', 'parking-availability__status', message));
}

function updateAvailabilityError(message) {
  const error = panel.querySelector('#availability-error');

  if (error) error.textContent = message;
}

function refreshReserveButton() {
  const button = panel.querySelector('#parking-reserve');

  if (!button) return;

  button.textContent = isReserving
    ? 'Reservando...'
    : isLoggedIn
      ? 'Reservar e pagar'
      : 'Entrar para reservar';
  button.disabled = isReserving || bookable === null;
}

function setBookable(value) {
  bookable = value;
  refreshReserveButton();
}

async function handleReserve(lot) {
  if (isReserving || !bookable || selectedLot?.id !== lot.id) return;

  const period = bookable;

  isReserving = true;
  refreshReserveButton();

  try {
    const user = await authReady;

    if (!user) {
      goToLogin('index.html');
      return;
    }

    const reservation = await createReservation({
      parking_lot_id: lot.id,
      arrival_expected: period.arrival.toISOString(),
      departure_expected: period.departure.toISOString(),
    });

    openReservationSummary(reservation, {
      onPay: async () => {
        toast('O pagamento será ligado no commit W08.', 'info');
        return false;
      },
      onClosed: () => recheckAvailability(lot),
    });
  } catch (error) {
    await handleReservationError(error, lot);
  } finally {
    isReserving = false;
    refreshReserveButton();
  }
}

async function handleReservationError(error, lot) {
  if (await redirectIfUnauthorized(error, 'index.html')) return;

  const message = messageFor(error.code);

  if (error.code === 'INVALID_PERIOD' || error.code === 'OUTSIDE_OPENING_HOURS') {
    updateAvailabilityError(message);
    return;
  }

  toast(message, 'error');

  if (error.code === 'SPACE_UNAVAILABLE') recheckAvailability(lot);
}

function recheckAvailability(lot) {
  const arrival = panel.querySelector('#parking-arrival');
  const departure = panel.querySelector('#parking-departure');

  if (arrival && departure && selectedLot?.id === lot.id) {
    checkAvailability(lot, arrival.value, departure.value);
  }
}

async function checkAvailability(lot, arrivalValue, departureValue) {
  if (selectedLot?.id !== lot.id) return;

  setBookable(null);

  const arrival = new Date(arrivalValue);
  const departure = new Date(departureValue);

  if (
    !arrivalValue ||
    !departureValue ||
    Number.isNaN(arrival.getTime()) ||
    Number.isNaN(departure.getTime())
  ) {
    updateAvailabilityError('Informe as datas de chegada e saída.');
    updateAvailability('Aguardando um período válido.', 'error');
    return;
  }

  if (arrival.getTime() < Date.now() - CLOCK_TOLERANCE_MS) {
    updateAvailabilityError('A chegada deve ser em um horário futuro.');
    updateAvailability('Verifique o horário de chegada.', 'error');
    return;
  }

  if (departure <= arrival) {
    updateAvailabilityError('A saída deve ser depois da chegada.');
    updateAvailability('Verifique o período informado.', 'error');
    return;
  }

  if (departure.getTime() - arrival.getTime() > MAX_RESERVATION_HOURS * 3_600_000) {
    updateAvailabilityError(`A reserva pode ter no máximo ${MAX_RESERVATION_HOURS} horas.`);
    updateAvailability('Verifique o período informado.', 'error');
    return;
  }

  const currentRequest = ++requestId;
  const currentLotId = lot.id;

  updateAvailabilityError('');
  updateAvailability('Consultando disponibilidade...', 'loading');

  try {
    const availability = await getAvailability(
      currentLotId,
      arrival.toISOString(),
      departure.toISOString(),
    );

    if (currentRequest !== requestId || selectedLot?.id !== currentLotId) {
      return;
    }

    const available = Number(availability.available);
    const total = Number(availability.total);
    const message = `${available} de ${total} vagas livres`;
    const estimatedPrice = availability.price_estimate_cents;
    const priceMessage =
      estimatedPrice == null ? '' : ` • Estimativa: ${formatBRL(estimatedPrice)}`;

    updateAvailabilityError('');
    updateAvailability(message + priceMessage, available > 0 ? 'success' : 'error');

    if (available > 0) setBookable({ arrival, departure });
  } catch (error) {
    if (currentRequest !== requestId || selectedLot?.id !== currentLotId) {
      return;
    }

    updateAvailabilityError(messageFor(error.code));
    updateAvailability('Não foi possível consultar a disponibilidade.', 'error');
  }
}

export function initReservePanel(lots, options = {}) {
  parkingLots = Array.isArray(lots) ? lots : [];
  focusLotCallback = options.onFocusLot ?? null;

  if (!document.querySelector('#map')) {
    throw new Error('O elemento #map não foi encontrado.');
  }

  if (!panel.isConnected) {
    document.body.append(panel);
  }

  if (parkingLots.length > 0) {
    selectedLot = parkingLots[0];
    isExpanded = false;
  }

  renderPanel();

  if (selectedLot) {
    const arrival = panel.querySelector('#parking-arrival');
    const departure = panel.querySelector('#parking-departure');

    if (arrival && departure) {
      checkAvailability(selectedLot, arrival.value, departure.value);
    }
  }
}

export function selectParkingLot(lotId, focusMap = false) {
  const lot = parkingLots.find((item) => String(item.id) === String(lotId));

  if (!lot) return;

  clearTimeout(debounceTimer);
  requestId++;
  bookable = null;

  selectedLot = lot;
  isExpanded = true;

  renderPanel();

  if (focusMap && typeof focusLotCallback === 'function') {
    focusLotCallback(lot);
  }

  const arrival = panel.querySelector('#parking-arrival');
  const departure = panel.querySelector('#parking-departure');

  if (arrival && departure) {
    checkAvailability(lot, arrival.value, departure.value);
  }
}

export function openReservePanel() {
  isExpanded = true;
  updatePanelState();
}

export function closeReservePanel() {
  isExpanded = false;
  updatePanelState();
}
