// Τα types ακολουθούν τα Pydantic schemas του backend (app/routers/*.py).

export interface Category {
  categoryID: string;
  name: string;
}

export interface Event {
  eventID: string;
  organizerID: string | null;
  title: string | null;
  eventType: string | null;
  venue: string | null;
  address: string | null;
  city: string | null;
  country: string | null;
  latitude: number | null;
  longitude: number | null;
  startDateTime: string | null;
  endDateTime: string | null;
  capacity: number | null;
  status: string | null;
  description: string | null;
  // Δεν επιστρέφεται ακόμα από το backend (POST /events/{id}/media). Λίστα με URLs φωτογραφιών.
  media?: string[];
}

export interface PaginatedEvents {
  items: Event[];
  total: number;
  page: number;
  page_size: number;
}

export interface EventFilters {
  category?: string;
  title?: string;
  page?: number;
  page_size?: number;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
}

// Το backend γράφει "longtitude" (RegisterRequest.geolocation), το κρατάμε ως έχει.
export interface GeoLocation {
  latitude: number;
  longtitude: number;
}

export interface RegisterPayload {
  username: string;
  password: string;
  name: string;
  surname: string;
  vat?: string;
  email: string;
  phone?: string;
  city: string;
  country: string;
  address?: string;
  geolocation?: GeoLocation;
}

export interface RegisterResponse {
  userID: string;
  message: string;
}

// Αποτέλεσμα geocoding: συντεταγμένες + (όσα βρέθηκαν από) τα στοιχεία διεύθυνσης
export interface PlaceResult {
  latitude: number;
  longitude: number;
  country?: string;
  city?: string;
  address?: string;
  displayName?: string;
}

// true = διαθέσιμο, false = πιασμένο, null = δεν ζητήθηκε
export interface AvailabilityRequest {
  username?: string;
  email?: string;
}

export interface AvailabilityResponse {
  username: boolean | null;
  email: boolean | null;
}
