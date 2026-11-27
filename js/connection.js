import { el } from './ui.js';

let started = false;

export function initConnectionStatus() {
  if (started) return;

  started = true;

  const banner = el(
    'div',
    { class: 'offline-banner', role: 'status', hidden: true },
    '! Você está sem internet.',
  );

  document.body.append(banner);

  const sync = () => {
    banner.hidden = navigator.onLine;
  };

  window.addEventListener('online', sync);
  window.addEventListener('offline', sync);
  sync();
}
