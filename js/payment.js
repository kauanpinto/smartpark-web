import { getReservation } from './api.js';
import { readRememberedReservation } from './checkout.js';
import { redirectIfUnauthorized, requireUser } from './guard.js';
import {
  PAID_STATUSES,
  detailRow,
  effectiveStatus,
  entryWindow,
  isValidReservationId,
  loadLotIndex,
  lotName,
  spaceLabel,
} from './reservation-view.js';
import { el, formatBRL, formatDateTime, messageFor } from './ui.js';

const POLL_INTERVAL_MS = 3000;
const MAX_ATTEMPTS = 20;

function show(root, ...nodes) {
  root.replaceChildren(...nodes);
  root.setAttribute('aria-busy', 'false');
}

function view({ icon, title, text, extra = [], actions = [] }) {
  const heading = el('h1', { class: 'payment__title', tabindex: '-1', text: title });

  queueMicrotask(() => heading.focus());

  return el(
    'section',
    { class: 'card payment' },
    el('p', { class: 'payment__icon', 'aria-hidden': 'true', text: icon }),
    heading,
    text ? el('p', { class: 'payment__text muted', text }) : null,
    ...extra,
    actions.length > 0 ? el('div', { class: 'payment__actions' }, ...actions) : null,
  );
}

const linkButton = (href, label, primary = false) =>
  el('a', { href, class: `btn ${primary ? 'btn--primary' : 'btn--ghost'}` }, label);

function checkingView() {
  return el(
    'section',
    { class: 'card payment', role: 'status' },
    el('span', { class: 'spinner', 'aria-hidden': 'true' }),
    el('h1', { class: 'payment__title', text: 'Confirmando pagamento…' }),
    el('p', {
      class: 'payment__text muted',
      text: 'Isso leva alguns segundos. Não feche esta página.',
    }),
  );
}

function confirmedView(reservation, lotIndex) {
  return view({
    icon: '✓',
    title: 'Reserva confirmada',
    text: 'Digite este código no equipamento da entrada.',
    extra: [
      el('p', { class: 'summary__code payment__code', text: reservation.id }),
      el(
        'dl',
        { class: 'summary__list' },
        detailRow('Local', lotName(reservation, lotIndex)),
        detailRow('Vaga', spaceLabel(reservation)),
        detailRow('Chegada', formatDateTime(reservation.arrival_expected)),
        detailRow('Saída', formatDateTime(reservation.departure_expected)),
        detailRow('Entrada permitida', entryWindow(reservation)),
        detailRow('Valor', formatBRL(reservation.price_estimate_cents)),
      ),
    ],
    actions: [linkButton('reservations.html', 'Minhas reservas', true)],
  });
}

function failedView() {
  return view({
    icon: '!',
    title: 'Pagamento não aprovado',
    text: 'Não foi possível confirmar o pagamento. Nenhum valor foi cobrado por esta reserva.',
    actions: [
      linkButton('index.html', 'Tentar novamente', true),
      linkButton('reservations.html', 'Minhas reservas'),
    ],
  });
}

function reviewView(onRefresh) {
  return view({
    icon: '◌',
    title: 'Pagamento em análise',
    text: 'Você receberá o aviso pelo Telegram assim que for confirmado.',
    actions: [
      el('button', { type: 'button', class: 'btn btn--primary', onClick: onRefresh }, 'Atualizar'),
      linkButton('reservations.html', 'Minhas reservas'),
    ],
  });
}

function errorView(message, onRefresh) {
  return view({
    icon: '!',
    title: 'Não foi possível confirmar',
    text: message,
    actions: [
      el(
        'button',
        { type: 'button', class: 'btn btn--primary', onClick: onRefresh },
        'Tentar de novo',
      ),
      linkButton('reservations.html', 'Minhas reservas'),
    ],
  });
}

function notFoundView() {
  return view({
    icon: '!',
    title: 'Reserva não encontrada',
    text: 'Confira o link ou procure sua reserva no histórico.',
    actions: [linkButton('reservations.html', 'Minhas reservas', true)],
  });
}

export async function initPayment(root) {
  const params = new URLSearchParams(window.location.search);
  const hint = params.get('result');
  const id = params.get('reservation') ?? readRememberedReservation();

  if (!isValidReservationId(id)) {
    show(root, notFoundView());
    return;
  }

  const user = await requireUser();

  if (!user) return;

  const lotsPromise = loadLotIndex();

  let attempts = 0;
  let timer = null;
  let finished = false;
  let inFlight = false;

  function finish(node) {
    finished = true;
    clearTimeout(timer);
    show(root, node);
  }

  function schedule(delay) {
    clearTimeout(timer);

    if (!finished && !document.hidden) timer = setTimeout(poll, delay);
  }

  function restart() {
    attempts = 0;
    finished = false;
    show(root, checkingView());
    root.setAttribute('aria-busy', 'true');
    schedule(0);
  }

  async function poll() {
    if (finished || document.hidden || inFlight) return;

    inFlight = true;

    try {
      await check();
    } finally {
      inFlight = false;
    }
  }

  async function check() {
    attempts += 1;

    try {
      const reservation = await getReservation(id);
      const status = effectiveStatus(reservation);

      if (PAID_STATUSES.has(status)) {
        finish(confirmedView(reservation, await lotsPromise));
        return;
      }

      if (status === 'EXPIRED' || status === 'CANCELLED' || hint === 'failure') {
        finish(failedView());
        return;
      }

      if (attempts >= MAX_ATTEMPTS) {
        finish(reviewView(restart));
        return;
      }
    } catch (error) {
      if (await redirectIfUnauthorized(error)) return;

      if (error.code === 'RESERVATION_NOT_FOUND') {
        finish(notFoundView());
        return;
      }

      if (attempts >= MAX_ATTEMPTS) {
        finish(errorView(messageFor(error.code), restart));
        return;
      }
    }

    schedule(POLL_INTERVAL_MS);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) clearTimeout(timer);
    else schedule(0);
  });

  show(root, checkingView());
  root.setAttribute('aria-busy', 'true');
  schedule(0);
}
