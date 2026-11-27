import { createCheckout } from './api.js';
import { redirectIfUnauthorized } from './guard.js';
import { messageFor, toast } from './ui.js';

const STORAGE_KEY = 'lastReservation';

const MERCADO_PAGO_HOST = /(^|\.)mercadopago\.com(\.[a-z]{2})?$/i;

export function isTrustedCheckoutUrl(value) {
  try {
    const url = new URL(value);

    return url.protocol === 'https:' && MERCADO_PAGO_HOST.test(url.hostname);
  } catch {
    return false;
  }
}

export function rememberReservation(id) {
  try {
    sessionStorage.setItem(STORAGE_KEY, id);
  } catch {}
}

export function readRememberedReservation() {
  try {
    return sessionStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

export async function startCheckout(reservationId) {
  try {
    const { checkout_url: checkoutUrl } = await createCheckout(reservationId);

    if (!isTrustedCheckoutUrl(checkoutUrl)) {
      toast('Link de pagamento inválido. Tente novamente.', 'error');
      return false;
    }

    rememberReservation(reservationId);
    window.location.assign(checkoutUrl);

    return true;
  } catch (error) {
    if (await redirectIfUnauthorized(error)) return false;

    toast(messageFor(error.code), 'error');

    return false;
  }
}

window.addEventListener('pageshow', (event) => {
  if (event.persisted) window.location.reload();
});
