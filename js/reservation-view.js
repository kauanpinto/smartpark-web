import { listParkingLots } from './api.js';
import { el, formatDateTime } from './ui.js';

const ENTRY_EARLY_MIN = 15;
const ENTRY_LATE_MIN = 30;
const RESERVATION_ID = /^[A-Za-z0-9]{6,20}$/;

export const PAID_STATUSES = new Set(['CONFIRMED', 'CHECKED_IN', 'COMPLETED']);

const STATUS_META = {
  PENDING_PAYMENT: { label: 'Aguardando pagamento', badge: 'badge--pending' },
  CONFIRMED: { label: 'Confirmada', badge: 'badge--ok' },
  CHECKED_IN: { label: 'Em uso', badge: 'badge--ok' },
  COMPLETED: { label: 'Concluída', badge: 'badge--done' },
  EXPIRED: { label: 'Expirada', badge: 'badge--off' },
  CANCELLED: { label: 'Cancelada', badge: 'badge--off' },
};

export const isValidReservationId = (id) => typeof id === 'string' && RESERVATION_ID.test(id);

export function effectiveStatus(reservation, now = Date.now()) {
  const expired =
    reservation.status === 'PENDING_PAYMENT' &&
    reservation.expires_at &&
    new Date(reservation.expires_at).getTime() <= now;

  return expired ? 'EXPIRED' : reservation.status;
}

export function statusBadge(status) {
  const meta = STATUS_META[status] ?? { label: status, badge: 'badge--off' };

  return el('span', { class: `badge ${meta.badge}`, text: meta.label });
}

export async function loadLotIndex() {
  try {
    const lots = await listParkingLots();

    return new Map(lots.map((lot) => [lot.id, lot]));
  } catch {
    return new Map();
  }
}

export const lotName = (reservation, lotIndex) =>
  lotIndex.get(reservation.parking_lot_id)?.name ?? reservation.parking_lot_id;

export function spaceLabel(reservation) {
  const prefix = `${reservation.parking_lot_id}-`;

  return reservation.space_id.startsWith(prefix)
    ? reservation.space_id.slice(prefix.length)
    : reservation.space_id;
}

export function entryWindow(reservation) {
  const arrival = new Date(reservation.arrival_expected).getTime();
  const start = new Date(arrival - ENTRY_EARLY_MIN * 60_000).toISOString();
  const end = new Date(arrival + ENTRY_LATE_MIN * 60_000).toISOString();

  return `${formatDateTime(start)} até ${formatDateTime(end)}`;
}

export function detailRow(label, value) {
  return el(
    'div',
    { class: 'summary__row' },
    el('dt', { class: 'summary__label', text: label }),
    el('dd', { class: 'summary__value', text: value }),
  );
}
