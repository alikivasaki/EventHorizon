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
  status: EventStatus | null;
  description: string | null;
  // URLs φωτογραφιών (πίνακας eventMedia), η πρώτη είναι το εξώφυλλο. Σχετικά paths, π.χ. /images/events/x.svg
  media?: string[];
}

export type EventStatus = 'DRAFT' | 'PUBLISHED' | 'COMPLETED' | 'CANCELLED';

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
  /** Ο συνδεδεμένος χρήστης έχει κράτηση σε αυτή την εκδήλωση (τότε μπορεί να γράψει στον διοργανωτή) */
  hasBooked: boolean;
  organizerUsername: string | null;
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
  vat: string;
  email: string;
  phone: string;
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
  userID: string;
  username: string | null;
  name: string | null;
  surname: string | null;
  vat: string | null;
  email: string;
  phone: string | null;
  city: string;
  country: string;
  address: string | null;
  geolocation: GeoLocation | null;
  isAdmin: boolean;
}

// PATCH /users/my-profile: στέλνονται μόνο τα πεδία που αλλάζουν
export interface EditProfilePayload {
  username?: string;
  email?: string;
  phone?: string;
  city?: string;
  country?: string;
  address?: string;
  geolocation?: GeoLocation;
}

export interface ProfileChange {
  element: string;
  old: string | GeoLocation | null;
  new: string | GeoLocation;
}

export interface EditProfileResponse {
  userID: string;
  changes: ProfileChange[];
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

// --- Μηνύματα (διοργανωτής <-> συμμετέχοντες με κράτηση), σε μορφή chat ---

// GET /messages/thread/{eventID}/{otherUserID}
export interface MessageItem {
  messageID: string;
  eventID: string;
  eventTitle: string | null;
  from_userID: string;
  fromUsername: string | null;
  to_userID: string;
  toUsername: string | null;
  text: string;
  sentAt: string;
  /** Αν το έχει διαβάσει ο παραλήπτης (μόνο ενδιαφέρον για μηνύματα που έστειλα εγώ). */
  isRead: boolean;
}

// GET /messages/conversations: μια γραμμή ανά συζήτηση (εκδήλωση + άλλος χρήστης), σαν λίστα chat
export interface ConversationItem {
  eventID: string;
  eventTitle: string | null;
  otherUserID: string;
  otherUsername: string | null;
  lastText: string;
  lastSentAt: string;
  /** Αν το τελευταίο μήνυμα το έστειλα εγώ. */
  lastIsMine: boolean;
  /** Πλήθος αδιάβαστων εισερχόμενων σε αυτή τη συζήτηση. */
  unread: number;
}

export interface SendMessagePayload {
  eventID: string;
  toUserID: string;
  text: string;
}

// --- Διαχείριση εκδηλώσεων (διοργανωτής) ---

// POST /events και PATCH /events/{id} (τα ονόματα ίδια με το EventCreate/EventUpdate του backend)
export interface EventPayload {
  title: string;
  eventType: string;
  venue: string;
  address: string;
  city: string;
  country: string;
  latitude: number | null;
  longitude: number | null;
  startDateTime: string;
  endDateTime: string;
  capacity: number;
  description: string;
  categoryIDs: string[];
}

// GET /events/{id}/ticket-types (ο διοργανωτής βλέπει και το συνολικό πλήθος, όχι μόνο τα διαθέσιμα)
export interface TicketTypeAdmin {
  ticketTypeID: string;
  eventID: string | null;
  name: string | null;
  price: number | null;
  quantity: number | null;
  available: number | null;
}

export interface TicketTypePayload {
  name: string;
  price: number;
  quantity: number;
}

// POST /events: η εκδήλωση δημιουργείται μαζί με τους τύπους εισιτηρίων της (τουλάχιστον έναν)
export interface EventCreatePayload extends EventPayload {
  ticketTypes: TicketTypePayload[];
}

export type BookingStatus = 'PENDING' | 'CONFIRMED' | 'CANCELLED';

// Κράτηση: μία για έναν τύπο εισιτηρίου και ένα πλήθος (Booking της εκφώνησης)
export interface Booking {
  bookingID: string;
  userID: string;
  eventID: string;
  time: string;
  status: BookingStatus;
  totalCost: number;
  ticketTypeID: string | null;
  ticketTypeName: string | null;
  numberOfTickets: number;
  attendeeUsername: string | null;
  eventTitle: string | null;
  eventStartDateTime: string | null;
  eventStatus: EventStatus | null;
  eventOrganizerID: string | null;
  eventOrganizerUsername: string | null;
}

export interface EventMedia {
  mediaID: string;
  url: string;
  position: number;
}

export type ExportFormat = 'xml' | 'json';
