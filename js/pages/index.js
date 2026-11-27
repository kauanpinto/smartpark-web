import { renderHeader } from '../header.js';
import { listParkingLots } from '../api.js';
import { el, toast, messageFor } from '../ui.js';

import {
  initMap,
  renderLots,
  invalidateMapSize,
  setLotSelectionHandler,
  focusLot,
} from '../map.js';

import { initReservePanel, selectParkingLot } from '../reserve.js';

renderHeader();

function hideOverlay() {
  const overlay = document.getElementById('map-overlay');

  if (overlay) {
    overlay.hidden = true;
  }
}

function showOverlay() {
  const overlay = document.getElementById('map-overlay');

  if (overlay) {
    overlay.hidden = false;
  }
}

function showError(message, onRetry) {
  const state = document.getElementById('map-state');

  if (!state) return;

  state.className = 'map-state map-state--error';
  state.replaceChildren(
    el('div', { text: message }),
    el(
      'button',
      {
        class: 'btn btn--ghost',
        onClick: onRetry,
      },
      'Tentar novamente',
    ),
  );

  showOverlay();
}

function handleReserve(lot) {
  selectParkingLot(lot.id, true);
}

async function loadLots() {
  showOverlay();

  try {
    const lots = await listParkingLots();

    if (!Array.isArray(lots)) {
      throw new Error('Resposta inválida ao carregar estacionamentos.');
    }

    initMap();

    renderLots(lots, handleReserve);

    initReservePanel(lots, {
      onFocusLot: (lot) => {
        focusLot(lot.id);
        invalidateMapSize();
      },
    });

    setLotSelectionHandler((lotId) => {
      selectParkingLot(lotId);
    });

    hideOverlay();
    invalidateMapSize();

    window.addEventListener('resize', invalidateMapSize);
  } catch (error) {
    const message = error.code
      ? messageFor(error.code)
      : 'Não foi possível carregar os estacionamentos.';

    showError(message, loadLots);
    toast(message, 'error');
  }
}

loadLots();
