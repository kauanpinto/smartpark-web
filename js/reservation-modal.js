import { cancelReservation } from './api.js';
import { redirectIfUnauthorized } from './guard.js';
import {
  el,
  formatBRL,
  formatCountdown,
  formatDateTime,
  messageFor,
  openModal,
  toast,
} from './ui.js';

function row(label, value) {
  return el(
    'div',
    { class: 'summary__row' },
    el('dt', { class: 'summary__label', text: label }),
    el('dd', { class: 'summary__value', text: value }),
  );
}

export function openReservationSummary(reservation, { onPay, onCancelled, onClosed } = {}) {
  const expiresAt = new Date(reservation.expires_at).getTime();
  let timer = null;
  let busy = false;

  const countdown = el('strong', { class: 'summary__countdown', text: '--:--' });
  const note = el('p', { class: 'summary__note', role: 'status' });

  const payButton = el(
    'button',
    { type: 'button', class: 'btn btn--primary', onClick: handlePay },
    'Ir para o pagamento',
  );

  const cancelButton = el(
    'button',
    { type: 'button', class: 'btn btn--ghost', onClick: handleCancel },
    'Cancelar reserva',
  );

  const content = el(
    'div',
    { class: 'summary' },
    el('p', { class: 'summary__eyebrow', text: 'Código da reserva' }),
    el('p', { class: 'summary__code', text: reservation.id }),
    el(
      'dl',
      { class: 'summary__list' },
      row('Local', reservation.parking_lot.name),
      row('Vaga', reservation.space_label),
      row('Chegada', formatDateTime(reservation.arrival_expected)),
      row('Saída', formatDateTime(reservation.departure_expected)),
      row('Valor', formatBRL(reservation.price_estimate_cents)),
    ),
    el('p', { class: 'summary__timer' }, 'Pague em até ', countdown, ' para garantir a vaga.'),
    note,
    el('div', { class: 'modal__actions' }, payButton, cancelButton),
  );

  const modal = openModal({
    title: 'Reserva criada',
    content,
    onClose: () => {
      clearInterval(timer);

      if (typeof onClosed === 'function') onClosed();
    },
  });

  function setBusy(value) {
    busy = value;
    payButton.disabled = value || isExpired();
    cancelButton.disabled = value;
  }

  function isExpired() {
    return Date.now() >= expiresAt;
  }

  function tick() {
    const remaining = expiresAt - Date.now();

    if (remaining <= 0) {
      clearInterval(timer);
      countdown.textContent = '00:00';
      note.textContent = messageFor('RESERVATION_EXPIRED');
      payButton.disabled = true;

      return;
    }

    countdown.textContent = formatCountdown(remaining);
  }

  async function handlePay() {
    if (busy || isExpired() || typeof onPay !== 'function') return;

    let redirected = false;

    setBusy(true);

    try {
      redirected = (await onPay(reservation.id)) === true;
    } finally {
      if (!redirected && document.contains(content)) setBusy(false);
    }
  }

  async function handleCancel() {
    if (busy) return;

    setBusy(true);

    try {
      await cancelReservation(reservation.id);
      toast('Reserva cancelada.', 'success');
      modal.close();

      if (typeof onCancelled === 'function') onCancelled();
    } catch (error) {
      if (await redirectIfUnauthorized(error)) return;

      toast(messageFor(error.code), 'error');
      setBusy(false);
    }
  }

  tick();
  timer = setInterval(tick, 1000);

  return modal;
}
