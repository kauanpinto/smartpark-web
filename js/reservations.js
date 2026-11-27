import {
  cancelReservation,
  createLinkCode,
  getMe,
  getReservation,
  listReservations,
} from './api.js';
import { startCheckout } from './checkout.js';
import { redirectIfUnauthorized, requireUser } from './guard.js';
import {
  detailRow,
  effectiveStatus,
  entryWindow,
  isValidReservationId,
  loadLotIndex,
  lotName,
  spaceLabel,
  statusBadge,
} from './reservation-view.js';
import { el, formatBRL, formatDateTime, messageFor, openModal, toast } from './ui.js';

const TELEGRAM_POLL_MS = 2000;
const TELEGRAM_MAX_ATTEMPTS = 30;

const listRoot = () => document.getElementById('reservation-list');

let lotIndex = new Map();
let loading = false;

function skeletonList() {
  return el(
    'div',
    { class: 'reservation-list' },
    ...Array.from({ length: 3 }, () => el('div', { class: 'skeleton reservation-skeleton' })),
  );
}

function emptyState() {
  return el(
    'div',
    { class: 'empty' },
    el('p', { class: 'empty__icon', 'aria-hidden': 'true', text: '○' }),
    el('p', { text: 'Você ainda não tem reservas' }),
    el('a', { class: 'btn btn--primary reservations__cta', href: 'index.html' }, 'Ver mapa'),
  );
}

function errorState(message) {
  return el(
    'div',
    { class: 'empty reservations__error', role: 'alert' },
    el('p', { text: `! ${message}` }),
    el(
      'button',
      { type: 'button', class: 'btn btn--ghost', onClick: loadList },
      'Tentar novamente',
    ),
  );
}

function reservationItem(reservation) {
  const status = effectiveStatus(reservation);

  return el(
    'li',
    {},
    el(
      'button',
      {
        type: 'button',
        class: 'reservation-item',
        onClick: () => openDetail(reservation),
      },
      el(
        'span',
        { class: 'reservation-item__main' },
        el('strong', { class: 'reservation-item__code', text: reservation.id }),
        el('span', { class: 'reservation-item__lot', text: lotName(reservation, lotIndex) }),
        el('span', {
          class: 'reservation-item__period muted',
          text: `${formatDateTime(reservation.arrival_expected)} → ${formatDateTime(reservation.departure_expected)}`,
        }),
      ),
      el(
        'span',
        { class: 'reservation-item__side' },
        statusBadge(status),
        el('strong', { text: formatBRL(reservation.price_estimate_cents) }),
      ),
    ),
  );
}

function renderList(reservations) {
  const root = listRoot();

  root.setAttribute('aria-busy', 'false');

  if (reservations.length === 0) {
    root.replaceChildren(emptyState());
    return;
  }

  const sorted = [...reservations].sort((a, b) => b.created_at.localeCompare(a.created_at));

  root.replaceChildren(el('ul', { class: 'reservation-list' }, ...sorted.map(reservationItem)));
}

async function loadList() {
  if (loading) return;

  loading = true;
  listRoot().setAttribute('aria-busy', 'true');
  listRoot().replaceChildren(skeletonList());

  try {
    const [reservations, lots] = await Promise.all([listReservations(), loadLotIndex()]);

    lotIndex = lots;
    renderList(reservations);
  } catch (error) {
    if (await redirectIfUnauthorized(error)) return;

    listRoot().setAttribute('aria-busy', 'false');
    listRoot().replaceChildren(errorState(messageFor(error.code)));
  } finally {
    loading = false;
  }
}

function openDetail(reservation, { onClose } = {}) {
  const status = effectiveStatus(reservation);
  const canPay = status === 'PENDING_PAYMENT';
  let busy = false;

  const rows = [
    detailRow('Local', lotName(reservation, lotIndex)),
    detailRow('Vaga', spaceLabel(reservation)),
    detailRow('Chegada', formatDateTime(reservation.arrival_expected)),
    detailRow('Saída', formatDateTime(reservation.departure_expected)),
    detailRow('Entrada permitida', entryWindow(reservation)),
    detailRow('Valor', formatBRL(reservation.price_estimate_cents)),
  ];

  if (canPay && reservation.expires_at) {
    rows.push(detailRow('Pagar até', formatDateTime(reservation.expires_at)));
  }

  const payButton = el(
    'button',
    { type: 'button', class: 'btn btn--primary', onClick: handlePay },
    'Pagar agora',
  );

  const cancelButton = el(
    'button',
    { type: 'button', class: 'btn btn--ghost', onClick: handleCancel },
    'Cancelar reserva',
  );

  const modal = openModal({
    title: 'Detalhes da reserva',
    onClose,
    content: el(
      'div',
      { class: 'summary' },
      el('p', { class: 'summary__eyebrow', text: 'Código da reserva' }),
      el('p', { class: 'summary__code', text: reservation.id }),
      el('div', {}, statusBadge(status)),
      el('dl', { class: 'summary__list' }, ...rows),
      canPay ? el('div', { class: 'modal__actions' }, payButton, cancelButton) : null,
    ),
  });

  function setBusy(value) {
    busy = value;
    payButton.disabled = value;
    cancelButton.disabled = value;
  }

  async function handlePay() {
    if (busy) return;

    setBusy(true);

    const redirected = await startCheckout(reservation.id);

    if (!redirected) setBusy(false);
  }

  async function handleCancel() {
    if (busy || !window.confirm('Cancelar esta reserva?')) return;

    setBusy(true);

    try {
      await cancelReservation(reservation.id);
      toast('Reserva cancelada.', 'success');
      modal.close();
      loadList();
    } catch (error) {
      if (await redirectIfUnauthorized(error)) return;

      toast(messageFor(error.code), 'error');
      setBusy(false);
    }
  }
}

async function openFromQuery() {
  const id = new URLSearchParams(window.location.search).get('id');

  if (id === null) return;

  const clearQuery = () => window.history.replaceState(null, '', window.location.pathname);

  if (!isValidReservationId(id)) {
    openModal({
      title: 'Reserva',
      content: el('p', { text: messageFor('RESERVATION_NOT_FOUND') }),
      onClose: clearQuery,
    });
    return;
  }

  try {
    openDetail(await getReservation(id), { onClose: clearQuery });
  } catch (error) {
    if (await redirectIfUnauthorized(error)) return;

    openModal({
      title: 'Reserva',
      content: el('p', { text: messageFor(error.code) }),
      onClose: clearQuery,
    });
  }
}

function initTelegram() {
  const status = document.getElementById('telegram-status');
  const connectButton = document.getElementById('telegram-connect');
  const codeBox = document.getElementById('telegram-code-box');
  const codeText = document.getElementById('telegram-code');
  const link = document.getElementById('telegram-link');

  let pollId = 0;

  function showLinked() {
    pollId += 1;
    status.textContent = '● Telegram conectado. Você receberá os avisos por lá.';
    codeBox.hidden = true;
    connectButton.hidden = true;
  }

  function showIdle(message) {
    status.textContent = message;
    connectButton.hidden = false;
    connectButton.disabled = false;
    connectButton.textContent = 'Conectar Telegram';
  }

  async function pollUntilLinked() {
    const current = ++pollId;

    for (let attempt = 0; attempt < TELEGRAM_MAX_ATTEMPTS; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, TELEGRAM_POLL_MS));

      if (current !== pollId) return;

      try {
        const me = await getMe();

        if (me.telegram_linked === true) {
          showLinked();
          toast('Telegram conectado.', 'success');
          return;
        }
      } catch (error) {
        if (await redirectIfUnauthorized(error)) return;
      }
    }

    if (current === pollId) {
      status.textContent = 'Ainda não conectou? Toque em Start no bot ou gere um novo código.';
      connectButton.disabled = false;
      connectButton.textContent = 'Gerar novo código';
    }
  }

  connectButton.addEventListener('click', async () => {
    connectButton.disabled = true;

    try {
      const { code, deep_link: deepLink } = await createLinkCode();

      codeText.textContent = code;
      codeBox.hidden = false;
      status.textContent = 'Aguardando você tocar em Start no bot…';

      let trusted = false;

      try {
        trusted = new URL(deepLink).origin === 'https://t.me';
      } catch {
        trusted = false;
      }

      link.hidden = !trusted;

      if (trusted) link.href = deepLink;

      pollUntilLinked();
    } catch (error) {
      if (await redirectIfUnauthorized(error)) return;

      toast(messageFor(error.code), 'error');
      connectButton.disabled = false;
    }
  });

  getMe()
    .then((me) => {
      if (me.telegram_linked === true) showLinked();
      else showIdle('Receba o aviso de pagamento e lembretes direto no Telegram.');
    })
    .catch((error) => {
      redirectIfUnauthorized(error);
      showIdle('Receba o aviso de pagamento e lembretes direto no Telegram.');
    });
}

export async function initReservations() {
  const user = await requireUser();

  if (!user) return;

  document.getElementById('reservations-refresh').addEventListener('click', loadList);

  initTelegram();
  await loadList();
  await openFromQuery();
}
