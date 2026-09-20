import type { PlaceResult } from '@/types/types';

// Nominatim (OpenStreetMap). Πολιτική χρήσης: max 1 request/sec, όχι autocomplete ανά πλήκτρο.
// https://operations.osmfoundation.org/policies/nominatim/
const NOMINATIM_URL = 'https://nominatim.openstreetmap.org';

interface NominatimAddress {
  country?: string;
  city?: string;
  town?: string;
  village?: string;
  municipality?: string;
  city_district?: string;
  road?: string;
  pedestrian?: string;
  footway?: string;
  house_number?: string;
}

interface NominatimPlace {
  lat: string;
  lon: string;
  display_name?: string;
  address?: NominatimAddress;
}

// Μια επιτυχής απάντηση δίνει πάντα country/city/address ("" όταν δεν βρέθηκε κάτι),
// ώστε να αντικαθιστά τα προηγούμενα στοιχεία και να μη μένουν παλιά δεδομένα.
function toPlace(raw: NominatimPlace): PlaceResult {
  const a = raw.address ?? {};
  const street = a.road ?? a.pedestrian ?? a.footway;
  // Ελληνική σύνταξη: "Πανεπιστημίου 30"
  const address = street ? [street, a.house_number].filter(Boolean).join(' ') : '';
  const city = a.city ?? a.town ?? a.village ?? a.municipality ?? a.city_district ?? '';
  const country = a.country ?? '';
  return {
    latitude: Number(raw.lat),
    longitude: Number(raw.lon),
    country,
    city,
    address,
    // Σύντομη ετικέτα για τη λίστα αποτελεσμάτων (το display_name του Nominatim είναι πολύ μακρύ)
    displayName: [address, city, country].filter(Boolean).join(', ') || raw.display_name,
  };
}

async function nominatim<T>(path: string, params: Record<string, string>, signal?: AbortSignal) {
  const query = new URLSearchParams({
    format: 'jsonv2',
    addressdetails: '1',
    'accept-language': 'el',
    ...params,
  });
  const response = await fetch(`${NOMINATIM_URL}${path}?${query}`, { signal });
  if (!response.ok) throw new Error(`Nominatim ${response.status}`);
  return response.json() as Promise<T>;
}

export async function searchAddress(query: string, signal?: AbortSignal): Promise<PlaceResult[]> {
  const results = await nominatim<NominatimPlace[]>('/search', { q: query, limit: '5' }, signal);
  // Το Nominatim επιστρέφει συχνά πολλά τμήματα της ίδιας οδού με ίδια ετικέτα: κρατάμε το πρώτο
  const seen = new Set<string>();
  return results.map(toPlace).filter((place) => {
    const key = place.displayName ?? '';
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

// Οι συντεταγμένες που επιστρέφονται είναι αυτές που δόθηκαν (όχι του "κοντινότερου κτιρίου")
export async function reverseGeocode(
  latitude: number,
  longitude: number,
  signal?: AbortSignal
): Promise<PlaceResult> {
  const result = await nominatim<NominatimPlace>(
    '/reverse',
    { lat: String(latitude), lon: String(longitude), zoom: '18' },
    signal
  );
  return { ...toPlace(result), latitude, longitude };
}
