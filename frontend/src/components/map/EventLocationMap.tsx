import 'leaflet/dist/leaflet.css';
import { MapContainer, Marker, TileLayer } from 'react-leaflet';
import { LOCATED_MAP_ZOOM, MAP_TILES, PIN_ICON } from './mapConfig';

interface EventLocationMapProps {
  latitude: number;
  longitude: number;
  label: string;
}

// Χάρτης μόνο για ανάγνωση: ένα marker στη θέση της εκδήλωσης
export function EventLocationMap({ latitude, longitude, label }: EventLocationMapProps) {
  return (
    // isolate: κρατά τα z-index του Leaflet μέσα στον χάρτη (να μη σκεπάζει το sticky header)
    <div
      role="img"
      aria-label={`Χάρτης: ${label}`}
      className="isolate h-64 overflow-hidden rounded-lg border sm:h-72"
    >
      <MapContainer
        center={[latitude, longitude]}
        zoom={LOCATED_MAP_ZOOM - 2}
        scrollWheelZoom={false}
        className="size-full"
      >
        <TileLayer {...MAP_TILES} />
        <Marker position={[latitude, longitude]} icon={PIN_ICON} keyboard={false} />
      </MapContainer>
    </div>
  );
}
