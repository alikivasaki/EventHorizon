import { useRef, useState, type KeyboardEvent } from 'react';
import type L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MapContainer, Marker, TileLayer, useMapEvents } from 'react-leaflet';
import { LoaderCircle, LocateFixed, Search, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { reverseGeocode, searchAddress } from '@/services/geocodingService';
import type { PlaceResult } from '@/types/types';
import {
  DEFAULT_MAP_CENTER,
  DEFAULT_MAP_ZOOM,
  LOCATED_MAP_ZOOM,
  MAP_TILES,
  PIN_ICON,
} from './mapConfig';

export interface LocationValue {
  latitude: number;
  longitude: number;
}

interface LocationPickerProps {
  value: LocationValue | null;
  onSelect: (place: PlaceResult) => void;
  onClear: () => void;
}

type Status = 'idle' | 'searching' | 'locating';

const GEOCODING_ERROR = 'Η υπηρεσία χαρτών δεν ανταποκρίθηκε. Δοκίμασε ξανά ή συμπλήρωσε τα πεδία χειροκίνητα.';

function MapClickHandler({ onPick }: { onPick: (lat: number, lng: number) => void }) {
  useMapEvents({ click: (e) => onPick(e.latlng.lat, e.latlng.lng) });
  return null;
}

/**
 * Επιλογή τοποθεσίας: αναζήτηση διεύθυνσης (Enter), κλικ στον χάρτη ή μεταφορά του marker.
 * Κάθε επιλογή δίνει συντεταγμένες και στοιχεία διεύθυνσης μέσω `onSelect`.
 */
export function LocationPicker({ value, onSelect, onClear }: LocationPickerProps) {
  const mapRef = useRef<L.Map | null>(null);
  const requestRef = useRef<AbortController | null>(null);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<PlaceResult[] | null>(null);
  const [status, setStatus] = useState<Status>('idle');
  const [message, setMessage] = useState<string | null>(null);

  // Ξεκινά νέο αίτημα και ακυρώνει το προηγούμενο που τρέχει ακόμα
  const startRequest = (nextStatus: Status) => {
    requestRef.current?.abort();
    const controller = new AbortController();
    requestRef.current = controller;
    setStatus(nextStatus);
    setMessage(null);
    return controller;
  };

  const flyTo = (latitude: number, longitude: number) => {
    const map = mapRef.current;
    map?.flyTo([latitude, longitude], Math.max(map.getZoom(), LOCATED_MAP_ZOOM));
  };

  const search = async () => {
    const text = query.trim();
    if (!text) return;
    const { signal } = startRequest('searching');
    try {
      const found = await searchAddress(text, signal);
      setResults(found);
      if (found.length === 0) {
        setMessage('Δεν βρέθηκαν αποτελέσματα. Δοκίμασε πιο συγκεκριμένη διεύθυνση.');
      }
    } catch {
      if (!signal.aborted) setMessage(GEOCODING_ERROR);
    } finally {
      if (!signal.aborted) setStatus('idle');
    }
  };

  const choose = (place: PlaceResult) => {
    setResults(null);
    setQuery('');
    setMessage(null);
    onSelect(place);
    flyTo(place.latitude, place.longitude);
  };

  // Κλικ / μεταφορά marker / "η τοποθεσία μου": reverse geocoding στο σημείο
  const pick = async (latitude: number, longitude: number) => {
    const { signal } = startRequest('locating');
    setResults(null);
    try {
      const place = await reverseGeocode(latitude, longitude, signal);
      onSelect(place);
      if (!place.address && !place.city && !place.country) {
        setMessage('Δεν βρέθηκε διεύθυνση για αυτό το σημείο. Συμπλήρωσέ την χειροκίνητα.');
      }
    } catch {
      if (signal.aborted) return;
      // Αποτυχία υπηρεσίας: κρατάμε μόνο τις συντεταγμένες και αφήνουμε τα πεδία ως έχουν
      onSelect({ latitude, longitude });
      setMessage(GEOCODING_ERROR);
    } finally {
      if (!signal.aborted) setStatus('idle');
    }
  };

  const locateMe = () => {
    if (!navigator.geolocation) {
      setMessage('Ο browser σου δεν υποστηρίζει εντοπισμό τοποθεσίας.');
      return;
    }
    setStatus('locating');
    setMessage(null);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        flyTo(coords.latitude, coords.longitude);
        void pick(coords.latitude, coords.longitude);
      },
      () => {
        setStatus('idle');
        setMessage('Δεν ήταν δυνατός ο εντοπισμός τοποθεσίας. Διάλεξέ την στον χάρτη.');
      }
    );
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    // Ο picker βρίσκεται μέσα σε <form>: το Enter δεν πρέπει να υποβάλει τη φόρμα
    if (e.key === 'Enter') {
      e.preventDefault();
      void search();
    }
  };

  const isBusy = status !== 'idle';

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Αναζήτηση διεύθυνσης, π.χ. Πανεπιστημίου 30, Αθήνα"
            aria-label="Αναζήτηση διεύθυνσης στον χάρτη"
            className="h-10 pl-9"
          />
        </div>
        <Button type="button" variant="secondary" className="h-10" onClick={search} disabled={isBusy}>
          Αναζήτηση
        </Button>
      </div>

      {results && results.length > 0 && (
        <ul className="divide-y overflow-hidden rounded-lg border bg-card">
          {results.map((place, i) => (
            <li key={`${place.latitude},${place.longitude},${i}`}>
              <button
                type="button"
                onClick={() => choose(place)}
                className="w-full px-3 py-2 text-left text-sm outline-none hover:bg-muted focus-visible:bg-muted"
              >
                {place.displayName ?? `${place.latitude}, ${place.longitude}`}
              </button>
            </li>
          ))}
        </ul>
      )}

      {/* isolate: κρατά τα z-index του Leaflet μέσα στον χάρτη (να μη σκεπάζει το sticky header) */}
      <div className="isolate h-64 overflow-hidden rounded-lg border sm:h-72">
        <MapContainer
          ref={mapRef}
          center={value ? [value.latitude, value.longitude] : DEFAULT_MAP_CENTER}
          zoom={value ? LOCATED_MAP_ZOOM : DEFAULT_MAP_ZOOM}
          className="size-full"
        >
          <TileLayer {...MAP_TILES} />
          <MapClickHandler onPick={pick} />
          {value && (
            <Marker
              position={[value.latitude, value.longitude]}
              icon={PIN_ICON}
              draggable
              eventHandlers={{
                dragend: (e) => {
                  const { lat, lng } = (e.target as L.Marker).getLatLng();
                  void pick(lat, lng);
                },
              }}
            />
          )}
        </MapContainer>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button type="button" variant="outline" size="sm" onClick={locateMe} disabled={isBusy}>
          <LocateFixed aria-hidden data-icon="inline-start" />
          Η τοποθεσία μου
        </Button>
        <p aria-live="polite" className="flex items-center gap-2 text-sm text-muted-foreground">
          {isBusy ? (
            <>
              <LoaderCircle aria-hidden className="size-4 animate-spin" />
              {status === 'searching' ? 'Αναζήτηση…' : 'Εντοπισμός διεύθυνσης…'}
            </>
          ) : value ? (
            <>
              {value.latitude.toFixed(5)}, {value.longitude.toFixed(5)}
              <button
                type="button"
                onClick={onClear}
                aria-label="Αφαίρεση τοποθεσίας"
                className="rounded p-0.5 outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <X aria-hidden className="size-4" />
              </button>
            </>
          ) : (
            'Κάνε κλικ στον χάρτη ή αναζήτησε μια διεύθυνση.'
          )}
        </p>
      </div>

      {message && (
        <p role="status" className="text-sm text-destructive">
          {message}
        </p>
      )}
    </div>
  );
}
