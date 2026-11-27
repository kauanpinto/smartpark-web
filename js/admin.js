import { adminCreateLot, adminDashboard } from './api.js';
import { authReady, isAdmin } from './auth.js';
import { goToLogin, redirectIfUnauthorized } from './guard.js';
import { el, formatBRL, formatDateTime, messageFor, toast } from './ui.js';

const REFRESH_MS = 15_000;

const FIELD_ALIAS = {
  hourly_rate_cents: 'hourly_rate',
  opening_hours: 'close',
  'opening_hours.open': 'open',
  'opening_hours.close': 'close',
};

const DEVICE_STATUS = {
  ONLINE: { label: 'Online', badge: 'badge--ok' },
  OFFLINE: { label: 'Offline', badge: 'badge--off' },
  MAINTENANCE: { label: 'Manutenção', badge: 'badge--pending' },
};

const $ = (id) => document.getElementById(id);

let refreshTimer = null;
let refreshing = false;

function showRestricted() {
  clearInterval(refreshTimer);
  $('admin-loading').hidden = true;
  $('admin-app').hidden = true;
  $('admin-restricted').hidden = false;
}

function showApp() {
  $('admin-loading').hidden = true;
  $('admin-restricted').hidden = true;
  $('admin-app').hidden = false;
}

function toDate(value) {
  if (!value) return null;

  const seconds = value._seconds ?? value.seconds;
  const date = seconds === undefined ? new Date(value) : new Date(seconds * 1000);

  return Number.isNaN(date.getTime()) ? null : date;
}

function formatWhen(value) {
  const date = toDate(value);

  return date ? formatDateTime(date.toISOString()) : 'Nunca';
}

function emptyRow(columns, text) {
  return el('tr', {}, el('td', { colspan: String(columns), class: 'muted', text }));
}

function lotCard(lot) {
  return el(
    'article',
    { class: 'card lot-card' },
    el('h3', { class: 'lot-card__name', text: lot.name }),
    el(
      'p',
      { class: 'lot-card__occupancy' },
      el('strong', { text: `${lot.occupied_now}/${lot.total_spaces}` }),
      el('span', { class: 'muted', text: ' ocupadas' }),
    ),
    el('progress', {
      class: 'meter',
      max: String(Math.max(lot.total_spaces, 1)),
      value: String(lot.occupied_now),
      'aria-label': `Ocupação de ${lot.name}`,
    }),
    el(
      'dl',
      { class: 'lot-card__stats' },
      el(
        'div',
        {},
        el('dt', { text: 'Livres agora' }),
        el('dd', { text: String(lot.available_now) }),
      ),
      el(
        'div',
        {},
        el('dt', { text: 'Reservas (24 h)' }),
        el('dd', { text: String(lot.reservations_today) }),
      ),
      el(
        'div',
        {},
        el('dt', { text: 'Aguardando pagamento' }),
        el('dd', { text: String(lot.pending_reservations) }),
      ),
    ),
  );
}

function renderLots(lots) {
  $('lot-cards').replaceChildren(
    ...(lots.length > 0
      ? lots.map(lotCard)
      : [el('p', { class: 'muted', text: 'Nenhum estacionamento cadastrado.' })]),
  );
}

function renderDevices(devices, lots) {
  const names = new Map(lots.map((lot) => [lot.id, lot.name]));

  $('devices-body').replaceChildren(
    ...(devices.length > 0
      ? devices.map((device) => {
          const meta = DEVICE_STATUS[device.status] ?? {
            label: device.status,
            badge: 'badge--off',
          };

          return el(
            'tr',
            {},
            el('th', { scope: 'row', text: device.id }),
            el('td', { text: names.get(device.parking_lot_id) ?? device.parking_lot_id }),
            el('td', {}, el('span', { class: `badge ${meta.badge}`, text: meta.label })),
            el('td', { text: formatWhen(device.last_seen) }),
          );
        })
      : [emptyRow(4, 'Nenhum dispositivo cadastrado.')]),
  );
}

function alertRow(type, reference, detail) {
  return el(
    'tr',
    {},
    el('td', {}, el('span', { class: 'badge badge--alert', text: type })),
    el('th', { scope: 'row', text: reference }),
    el('td', { text: detail }),
  );
}

function renderAlerts(alerts = {}) {
  const rows = [
    ...(alerts.notifications_failed ?? []).map((item) =>
      alertRow('Notificação falhou', item.id, item.last_error ?? '—'),
    ),
    ...(alerts.notifications_retry ?? []).map((item) =>
      alertRow('Notificação em reenvio', item.id, item.last_error ?? '—'),
    ),
    ...(alerts.payments_needs_refund ?? []).map((item) =>
      alertRow(
        'Reembolso pendente',
        item.reservation_id ?? item.id,
        typeof item.amount_cents === 'number' ? formatBRL(item.amount_cents) : '—',
      ),
    ),
  ];

  $('alerts-body').replaceChildren(...(rows.length > 0 ? rows : [emptyRow(3, 'Nenhum alerta.')]));
}

function renderDashboard(data) {
  renderLots(data.lots ?? []);
  renderDevices(data.devices ?? [], data.lots ?? []);
  renderAlerts(data.alerts);

  $('admin-updated').textContent = `Atualizado às ${new Date().toLocaleTimeString('pt-BR', {
    timeStyle: 'short',
  })}`;
}

async function refresh() {
  if (refreshing) return;

  refreshing = true;
  $('admin-refresh').disabled = true;

  try {
    renderDashboard(await adminDashboard());
    $('admin-error').hidden = true;
  } catch (error) {
    if (await redirectIfUnauthorized(error, 'admin.html')) return;

    if (error.code === 'FORBIDDEN') {
      showRestricted();
      return;
    }

    $('admin-error').textContent = `! ${messageFor(error.code)}`;
    $('admin-error').hidden = false;
  } finally {
    refreshing = false;
    $('admin-refresh').disabled = false;
  }
}

function parseDecimal(value) {
  const text = String(value).trim().replace(',', '.');

  return text === '' ? Number.NaN : Number(text);
}

function setFieldError(form, name, message) {
  const slot = form.querySelector(`[data-error-for="${name}"]`);
  const input = form.elements[name];

  if (!slot || !input) return;

  slot.textContent = message ?? '';
  slot.hidden = !message;
  input.setAttribute('aria-invalid', message ? 'true' : 'false');
  input.setAttribute('aria-describedby', message ? slot.id || (slot.id = `err-${name}`) : '');
}

function clearErrors(form) {
  for (const slot of form.querySelectorAll('[data-error-for]')) {
    setFieldError(form, slot.dataset.errorFor, null);
  }
}

function readLotForm(form) {
  const value = (name) => form.elements[name].value;
  const errors = {};

  const name = value('name').trim();
  const address = value('address').trim();
  const latitude = parseDecimal(value('latitude'));
  const longitude = parseDecimal(value('longitude'));
  const rate = parseDecimal(value('hourly_rate'));
  const spaces = Number(value('spaces_count'));
  const open = value('open');
  const close = value('close');
  const deviceId = value('device_id').trim();

  if (name.length < 2 || name.length > 80) errors.name = 'Informe um nome de 2 a 80 caracteres.';
  if (address.length < 2 || address.length > 200)
    errors.address = 'Informe um endereço de 2 a 200 caracteres.';
  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90)
    errors.latitude = 'Latitude entre -90 e 90.';
  if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180)
    errors.longitude = 'Longitude entre -180 e 180.';

  const cents = Math.round(rate * 100);

  if (!Number.isFinite(cents) || cents < 1 || cents > 100000)
    errors.hourly_rate = 'Tarifa entre R$ 0,01 e R$ 1.000,00.';
  if (!Number.isInteger(spaces) || spaces < 1 || spaces > 200)
    errors.spaces_count = 'Informe de 1 a 200 vagas.';
  if (!open) errors.open = 'Informe o horário de abertura.';
  if (!close) errors.close = 'Informe o horário de fechamento.';
  if (open && close && close <= open) errors.close = 'O fechamento deve ser depois da abertura.';
  if (deviceId.length > 64) errors.device_id = 'Máximo de 64 caracteres.';

  const payload = {
    name,
    address,
    latitude,
    longitude,
    hourly_rate_cents: cents,
    opening_hours: { open, close },
    spaces_count: spaces,
    ...(deviceId ? { device_id: deviceId } : {}),
  };

  return { payload, errors };
}

function showServerErrors(form, error) {
  if (error.code === 'LOT_ALREADY_EXISTS') {
    setFieldError(form, 'name', messageFor(error.code));
    return;
  }

  if (error.code === 'VALIDATION_ERROR' && Array.isArray(error.details)) {
    let shown = false;

    for (const detail of error.details) {
      const field = FIELD_ALIAS[detail.field] ?? detail.field;

      if (form.elements[field]) {
        setFieldError(form, field, detail.message);
        shown = true;
      }
    }

    if (shown) return;
  }

  toast(messageFor(error.code), 'error');
}

function initForm() {
  const form = $('lot-form');
  const submit = $('lot-submit');
  let submitting = false;

  form.addEventListener('submit', async (event) => {
    event.preventDefault();

    if (submitting) return;

    clearErrors(form);

    const { payload, errors } = readLotForm(form);
    const entries = Object.entries(errors);

    if (entries.length > 0) {
      for (const [field, message] of entries) setFieldError(form, field, message);

      form.elements[entries[0][0]].focus();
      return;
    }

    submitting = true;
    submit.disabled = true;
    submit.textContent = 'Cadastrando...';

    try {
      const result = await adminCreateLot(payload);

      toast(`Estacionamento criado: ${result.lotId} (${result.spacesCreated} vagas).`, 'success');
      form.reset();
      refresh();
    } catch (error) {
      if (await redirectIfUnauthorized(error, 'admin.html')) return;

      if (error.code === 'FORBIDDEN') {
        showRestricted();
        return;
      }

      showServerErrors(form, error);
    } finally {
      submitting = false;
      submit.disabled = false;
      submit.textContent = 'Cadastrar estacionamento';
    }
  });
}

export async function initAdmin() {
  const user = await authReady;

  if (!user) {
    goToLogin('admin.html');
    return;
  }

  if (!(await isAdmin(true))) {
    showRestricted();
    return;
  }

  showApp();
  initForm();
  $('admin-refresh').addEventListener('click', refresh);

  await refresh();

  refreshTimer = setInterval(() => {
    if (!document.hidden) refresh();
  }, REFRESH_MS);

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && !$('admin-app').hidden) refresh();
  });
}
