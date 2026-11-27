import { authReady, logout } from './auth.js';

export function currentPageWithQuery() {
  const page = window.location.pathname.split('/').pop() || 'index.html';

  return `${page}${window.location.search}`;
}

export function goToLogin(next = currentPageWithQuery()) {
  window.location.replace(`login.html?next=${encodeURIComponent(next)}`);
}

export async function requireUser() {
  const user = await authReady;

  if (!user) {
    goToLogin();
    return null;
  }

  return user;
}

export async function redirectIfUnauthorized(error, next) {
  if (error?.code !== 'UNAUTHORIZED') return false;

  try {
    await logout();
  } catch {}

  goToLogin(next);

  return true;
}
