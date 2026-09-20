import L from 'leaflet';

// Τα κανονικά tiles του OpenStreetMap (δεν θέλουν API key). Το σκούρο θέμα γίνεται με CSS
// φίλτρο στο `.leaflet-tile-pane` (βλ. index.css). Πολιτική χρήσης των tiles:
// https://operations.osmfoundation.org/policies/tiles/
// Τα CARTO Dark tiles δεν κάνουν πια χωρίς API key (εμφανίζουν watermark "API KEY REQUIRED").
export const MAP_TILES = {
  url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
  attribution:
    '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  maxZoom: 19,
};

// Κέντρο της Ελλάδας
export const DEFAULT_MAP_CENTER: [number, number] = [39.0742, 21.8243];
export const DEFAULT_MAP_ZOOM = 6;
export const LOCATED_MAP_ZOOM = 16;

// Το default εικονίδιο του Leaflet σπάει με bundlers, οπότε φτιάχνουμε δικό μας (χρώμα primary)
export const PIN_ICON = L.divIcon({
  className: '',
  html: `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" class="text-primary drop-shadow-md" fill="currentColor" stroke="#0b0c1a" stroke-width="1.5"><path d="M12 22s8-7.6 8-13a8 8 0 1 0-16 0c0 5.4 8 13 8 13z"/><circle cx="12" cy="9" r="3" fill="#0b0c1a" stroke="none"/></svg>`,
  iconSize: [32, 32],
  iconAnchor: [16, 32],
});
