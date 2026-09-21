import type { EventFilters } from '@/types/types';

export const EVENTS_PAGE_SIZE = 12;
export const RADIUS_OPTIONS_KM = [5, 10, 25, 50, 100];
export const DEFAULT_RADIUS_KM = 25;

// Το URL (?title=…&category=…&page=2) είναι η μοναδική πηγή αλήθειας των φίλτρων,
// ώστε να δουλεύουν το back/forward, τα links και το refresh.
const TEXT_KEYS = ['title', 'category', 'date_from', 'date_to'] as const;
const NUMBER_KEYS = ['price_min', 'price_max', 'lat', 'lng', 'radius', 'page'] as const;

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function parseNumber(value: string | null): number | undefined {
  if (value === null || value.trim() === '') return undefined;
  const n = Number(value);
  return Number.isFinite(n) ? n : undefined;
}

export function parseEventFilters(params: URLSearchParams): EventFilters {
  const filters: EventFilters = {};
  for (const key of TEXT_KEYS) {
    const value = params.get(key)?.trim();
    if (!value) continue;
    if ((key === 'date_from' || key === 'date_to') && !DATE_RE.test(value)) continue;
    filters[key] = value;
  }
  for (const key of NUMBER_KEYS) {
    const n = parseNumber(params.get(key));
    if (n !== undefined) filters[key] = n;
  }
  // Η τοποθεσία έχει νόημα μόνο ως ζευγάρι lat/lng (+ ακτίνα)
  if (filters.lat === undefined || filters.lng === undefined) {
    delete filters.lat;
    delete filters.lng;
    delete filters.radius;
  } else if (filters.radius === undefined || filters.radius <= 0) {
    filters.radius = DEFAULT_RADIUS_KM;
  }
  if (filters.page !== undefined) filters.page = Math.max(1, Math.floor(filters.page));
  return filters;
}

// Τα κενά/ακυρωμένα φίλτρα δεν γράφονται στο URL
export function serializeEventFilters(filters: EventFilters): URLSearchParams {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value === undefined || value === '' || (key === 'page' && value === 1)) continue;
    params.set(key, String(value));
  }
  return params;
}

// Το backend συγκρίνει με datetime, οπότε η "μέχρι" ημερομηνία συμπεριλαμβάνει όλη τη μέρα
export function toApiFilters(filters: EventFilters): EventFilters {
  return {
    ...filters,
    date_from: filters.date_from && `${filters.date_from}T00:00:00`,
    date_to: filters.date_to && `${filters.date_to}T23:59:59`,
    page_size: EVENTS_PAGE_SIZE,
  };
}

// Πλήθος ενεργών φίλτρων πέρα από την αναζήτηση κειμένου (για το badge στο κουμπί φίλτρων)
export function countActiveFilters(filters: EventFilters): number {
  let count = 0;
  if (filters.category) count++;
  if (filters.date_from || filters.date_to) count++;
  if (filters.price_min !== undefined || filters.price_max !== undefined) count++;
  if (filters.lat !== undefined) count++;
  return count;
}
