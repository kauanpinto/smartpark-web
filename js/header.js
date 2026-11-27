import { el } from './ui.js';
import { authReady, isAdmin, logout } from './auth.js';
import { initConnectionStatus } from './connection.js';
import { currentPageWithQuery } from './guard.js';

export async function renderHeader() {
  const header = document.getElementById('app-header');

  if (!header) return;

  initConnectionStatus();

  const logo = el('a', { href: 'index.html', class: 'logo' }, 'SmartPark');
  const nav = el(
    'nav',
    { class: 'header-nav' },
    el('a', { href: 'index.html' }, 'Mapa'),
    el('a', { href: 'reservations.html' }, 'Minhas reservas'),
  );

  const authActions = el('div', { class: 'header-auth', id: 'auth-actions' });

  header.append(logo, nav, authActions);

  const user = await authReady;

  if (user && (await isAdmin())) {
    nav.append(el('a', { href: 'admin.html' }, 'Admin'));
  }

  if (user) {
    authActions.append(
      el('span', { class: 'header-email', text: user.email }),
      el(
        'button',
        {
          class: 'btn btn--ghost',
          onClick: async () => {
            await logout();
            window.location.href = 'index.html';
          },
        },
        'Sair',
      ),
    );
  } else {
    const next = currentPageWithQuery();

    authActions.append(
      el(
        'a',
        { href: `login.html?next=${encodeURIComponent(next)}`, class: 'btn btn--primary' },
        'Entrar',
      ),
    );
  }
}
