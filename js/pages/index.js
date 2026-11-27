import { renderHeader } from '../header.js';
import { listParkingLots } from '../api.js';
import { el, toast, messageFor } from '../ui.js';
import { initMap, renderLots, invalidateMapSize } from '../map.js';

renderHeader();

function hideOverlay() {
  const overlay = document.getElementById('map-overlay');
  if (overlay) overlay.style.display = 'none';
}

function showError(message, onRetry) {
  const state = document.getElementById('map-state');
  state.className = 'map-state map-state--error';
  state.innerHTML = '';
  state.append(
    el('div', { text: message }),
    el('button', { class: 'btn btn--ghost', onClick: onRetry }, 'Tentar novamente'),
  );
}

function handleReserve(lot) {
  import('../auth.js').then(async ({ getIdToken }) => {
    const token = await getIdToken();
    if (!token) {
      const next = encodeURIComponent(`index.html?lot=${lot.id}`);
      window.location.href = `login.html?next=${next}`;
      return;
    }
    toast(`Painel de reserva vem no W06 — lote: ${lot.name}`);
  });
}

async function loadLots() {
  try {
    const lots = await listParkingLots();

    initMap();
    renderLots(lots, handleReserve);
    hideOverlay();

    window.addEventListener('resize', invalidateMapSize);
  } catch (error) {
    showError(messageFor(error.code), loadLots);
    toast(messageFor(error.code), 'error');
  }
}

loadLots();
