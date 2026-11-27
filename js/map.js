import { el, formatBRL } from './ui.js';

const SMART_PARK_CENTER = [-12.25, -38.96];
const ZOOM_INITIAL = 13;

let map = null;

export function initMap() {
  if (map) return map;

  map = L.map('map', {
    zoomControl: true,
    attributionControl: true,
  }).setView(SMART_PARK_CENTER, ZOOM_INITIAL);

  L.tileLayer(
    'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
    {
      maxZoom: 16,
      attribution: 'Tiles &copy; Esri &mdash; Esri, DeLorme, NAVTEQ',
    },
  ).addTo(map);

  setTimeout(() => {
    map.invalidateSize();
  }, 200);

  return map;
}

function createMarker(lot, onReserve) {
  const isEmpty = lot.available_now === 0;
  const markerClass = `lot-marker${isEmpty ? ' lot-marker--empty' : ''}`;

  const icon = L.divIcon({
    className: 'custom-div-icon',
    html: `<div class="${markerClass}">${isEmpty ? '0' : lot.available_now}</div>`,
    iconSize: [40, 40],
    iconAnchor: [20, 40],
    popupAnchor: [0, -40],
  });

  const marker = L.marker([lot.latitude, lot.longitude], { icon });

  const popupContent = el(
    'div',
    { class: 'popup' },
    el('h3', { text: lot.name }),
    el('p', { text: lot.address }),
    el(
      'div',
      { class: 'rate' },
      formatBRL(lot.hourly_rate_cents),
      el('small', { text: ' / hora' }),
    ),
    el(
      'div',
      { style: 'margin-bottom: 12px;' },
      el('span', {
        class: `badge ${isEmpty ? 'badge--off' : 'badge--ok'}`,
        text: isEmpty ? 'Lotado' : `${lot.available_now} vagas disponíveis`,
      }),
    ),
    el(
      'button',
      {
        class: 'btn btn--primary',
        disabled: isEmpty,
        onClick: () => onReserve(lot),
      },
      isEmpty ? 'Sem vagas' : 'Reservar',
    ),
  );

  marker.bindPopup(popupContent, { maxWidth: 280 });
  return marker;
}

export function renderLots(lots, onReserve) {
  const markers = lots.map((lot) => createMarker(lot, onReserve));
  markers.forEach((m) => m.addTo(map));

  if (lots.length > 0) {
    const bounds = L.latLngBounds(lots.map((l) => [l.latitude, l.longitude]));
    map.fitBounds(bounds, { padding: [50, 50], maxZoom: 15 });
  }

  return markers;
}

export function invalidateMapSize() {
  if (map) map.invalidateSize();
}
