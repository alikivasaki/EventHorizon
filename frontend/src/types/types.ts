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
  // URLs φωτογραφιών (πίνακας eventMedia), η πρώτη είναι το εξώφυλλο. Σχετικά paths, π.χ. /images/events/x.svg
  media?: string[];
}

export interface TicketType {
  ticketTypeID: string;
  name: string | null;
  price: number | null;
  available: number | null;
}

// GET /events/{eventID}
export interface EventDetail extends Event {
  categories: string[];
  ticketTypes: TicketType[];
}

export interface PaginatedEvents {
  items: Event[];
  total: number;
  page: number;
  page_size: number;
}

// Ίδια ονόματα με τα query params του GET /events
export interface EventFilters {
  category?: string;
  title?: string;
  date_from?: string;
  date_to?: string;
  price_min?: number;
  price_max?: number;
  lat?: number;
  lng?: number;
  radius?: number;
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

// --- Προφίλ & Admin ---

export interface UserProfile {
  username: string | null;
  vat: string | null;
  email: string;
  phone: string | null;
  city: string;
  country: string;
  address: string | null;
  geolocation: GeoLocation | null;
  isAdmin: boolean;
}

export type OnBoardingStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

// GET /admin/users -> UserPublic
export interface AdminUser {
  userID: string;
  username: string;
  email: string;
  onBoarding_status: OnBoardingStatus;
}

export interface AllUsersResponse {
  all_users: AdminUser[];
  total: number;
}

// GET /admin/users/{userID} -> UserPublicDetailed
export interface AdminUserDetails extends AdminUser {
  city: string;
  country: string;
  vat: string | null;
  phone: string | null;
  address: string | null;
  geolocation: GeoLocation | null;
}

export interface OnBoardingStatusResponse {
  userID: string;
  onBoarding_status: OnBoardingStatus;
}

export interface NewCategoryResponse {
  categoryID: string;
  name: string;
  message: string;
}
