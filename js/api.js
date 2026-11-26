import { API_BASE_URL } from './config.js';
import { getIdToken } from './auth.js';

export class ApiError extends Error {
  constructor(status, code, details) {
    super(code);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function api(path, { method = 'GET', body, auth = true } = {}) {
  const headers = { 'Content-Type': 'application/json' };

  if (auth) {
    const token = await getIdToken();
    if (!token) throw new ApiError(401, 'UNAUTHORIZED');
    headers.Authorization = `Bearer ${token}`;
  }

  let res;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR');
  }

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new ApiError(res.status, data.error ?? 'INTERNAL_ERROR', data.details);
  }

  return data;
}

export const listParkingLots = () => api('/api/parking-lots', { auth: false });

export const getAvailability = (id, from, to) =>
  api(
    `/api/parking-lots/${id}/availability?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
    { auth: false },
  );

export const createReservation = (input) =>
  api('/api/reservations', { method: 'POST', body: input });

export const getReservation = (id) => api(`/api/reservations/${id}`);

export const listReservations = (limit = 20) => api(`/api/reservations?limit=${limit}`);

export const cancelReservation = (id) => api(`/api/reservations/${id}/cancel`, { method: 'POST' });

export const createCheckout = (id) => api(`/api/reservations/${id}/checkout`, { method: 'POST' });

export const createLinkCode = () => api('/api/telegram/link-code', { method: 'POST' });

export const getMe = () => api('/api/me');

export const adminDashboard = () => api('/api/admin/dashboard');

export const adminCreateLot = (input) =>
  api('/api/admin/parking-lots', { method: 'POST', body: input });
