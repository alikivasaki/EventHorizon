import type { Category, EventDetail, EventPayload, TicketTypePayload } from '@/types/types';
import type { FieldErrors } from './validation';

// Ένας τύπος εισιτηρίου όπως τον γράφει ο χρήστης στη φόρμα δημιουργίας
export interface TicketTypeDraft {
  name: string;
  price: string;
  quantity: string;
}

export const EMPTY_TICKET_TYPE: TicketTypeDraft = { name: '', price: '', quantity: '' };

// Τιμές της φόρμας εκδήλωσης. Όλα strings, όπως τα δίνουν τα inputs.
export interface EventFormValues {
  title: string;
  categoryIDs: string[];
  eventType: string;
  venue: string;
  address: string;
  city: string;
  country: string;
  latitude: string;
  longitude: string;
  startDateTime: string; // "YYYY-MM-DDTHH:mm" (datetime-local)
  endDateTime: string;
  capacity: string;
  description: string;
  /** Μόνο στη δημιουργία. Στην επεξεργασία οι τύποι εισιτηρίων αλλάζουν από τη σελίδα διαχείρισης. */
  ticketTypes: TicketTypeDraft[];
}

export const EMPTY_EVENT_FORM: EventFormValues = {
  title: '',
  categoryIDs: [],
  eventType: '',
  venue: '',
  address: '',
  city: '',
  country: '',
  latitude: '',
  longitude: '',
  startDateTime: '',
  endDateTime: '',
  capacity: '',
  description: '',
  ticketTypes: [EMPTY_TICKET_TYPE],
};

// Μέγιστα μήκη ίδια με τις στήλες της βάσης (app/models/event.py)
export const EVENT_MAX_LENGTH = {
  title: 255,
  eventType: 50,
  venue: 50,
  address: 50,
  city: 50,
  country: 50,
} as const;

// Ενδεικτικοί τύποι εκδήλωσης (η εκφώνηση δίνει παραδείγματα, το πεδίο είναι ελεύθερο κείμενο)
export const EVENT_TYPE_SUGGESTIONS = ['Συναυλία', 'Σεμινάριο', 'Θεατρική παράσταση', 'Πάρτι', 'Αθλητικό γεγονός', 'Έκθεση'];

const REQUIRED = 'Το πεδίο είναι υποχρεωτικό';

// Το backend δίνει "2030-06-01T20:00:00", το datetime-local θέλει "2030-06-01T20:00"
export const toDateTimeLocal = (iso: string | null): string => (iso ? iso.slice(0, 16) : '');

export function eventToFormValues(event: EventDetail, categories: Category[]): EventFormValues {
  // Το GET /events/{id} δίνει τα ονόματα των κατηγοριών, το PATCH θέλει IDs (τα ονόματα είναι μοναδικά)
  const idByName = new Map(categories.map((c) => [c.name, c.categoryID]));
  return {
    title: event.title ?? '',
    categoryIDs: event.categories.flatMap((name) => idByName.get(name) ?? []),
    eventType: event.eventType ?? '',
    venue: event.venue ?? '',
    address: event.address ?? '',
    city: event.city ?? '',
    country: event.country ?? '',
    latitude: event.latitude === null ? '' : String(event.latitude),
    longitude: event.longitude === null ? '' : String(event.longitude),
    startDateTime: toDateTimeLocal(event.startDateTime),
    endDateTime: toDateTimeLocal(event.endDateTime),
    capacity: event.capacity === null ? '' : String(event.capacity),
    description: event.description ?? '',
    ticketTypes: [],
  };
}

export function validateEventForm(
  values: EventFormValues,
  { requireTicketTypes = false }: { requireTicketTypes?: boolean } = {}
): FieldErrors<keyof EventFormValues> {
  const errors: FieldErrors<keyof EventFormValues> = {};

  for (const key of ['title', 'eventType', 'venue', 'address', 'city', 'country'] as const) {
    if (!values[key].trim()) errors[key] = REQUIRED;
  }
  if (values.categoryIDs.length === 0) errors.categoryIDs = 'Επίλεξε τουλάχιστον μία κατηγορία';

  if (!values.startDateTime) errors.startDateTime = REQUIRED;
  if (!values.endDateTime) errors.endDateTime = REQUIRED;
  if (values.startDateTime && values.endDateTime && values.endDateTime <= values.startDateTime) {
    errors.endDateTime = 'Η λήξη πρέπει να είναι μετά την έναρξη';
  }

  const capacity = Number(values.capacity);
  if (!values.capacity.trim()) errors.capacity = REQUIRED;
  else if (!Number.isInteger(capacity) || capacity < 1) errors.capacity = 'Δώσε έναν ακέραιο αριθμό από 1 και πάνω';

  // Ο διοργανωτής ορίζει έναν ή περισσότερους τύπους εισιτηρίων, με άθροισμα ποσοτήτων έως τη χωρητικότητα
  if (requireTicketTypes) {
    const rows = values.ticketTypes;
    const rowIsValid = (t: TicketTypeDraft) =>
      t.name.trim() !== '' &&
      t.price.trim() !== '' &&
      Number(t.price) >= 0 &&
      Number.isInteger(Number(t.quantity)) &&
      Number(t.quantity) >= 1;
    if (rows.length === 0) {
      errors.ticketTypes = 'Πρόσθεσε τουλάχιστον έναν τύπο εισιτηρίου';
    } else if (!rows.every(rowIsValid)) {
      errors.ticketTypes = 'Κάθε τύπος εισιτηρίου χρειάζεται όνομα, τιμή 0 ή μεγαλύτερη και πλήθος από 1 και πάνω';
    } else if (!errors.capacity) {
      const total = rows.reduce((sum, t) => sum + Number(t.quantity), 0);
      if (total > capacity) errors.ticketTypes = `Το άθροισμα των εισιτηρίων (${total}) ξεπερνά τη χωρητικότητα (${capacity})`;
    }
  }

  // Η γεωγραφική τοποθεσία είναι προαιρετική, αλλά αν δοθεί, δίνονται και τα δύο μέρη της
  const lat = values.latitude.trim();
  const lng = values.longitude.trim();
  if (lat || lng) {
    if (!lat || !(Math.abs(Number(lat)) <= 90)) errors.latitude = 'Το γεωγραφικό πλάτος πρέπει να είναι από -90 έως 90';
    if (!lng || !(Math.abs(Number(lng)) <= 180)) errors.longitude = 'Το γεωγραφικό μήκος πρέπει να είναι από -180 έως 180';
  }
  return errors;
}

export function toEventPayload(values: EventFormValues): EventPayload {
  const hasGeo = values.latitude.trim() !== '' && values.longitude.trim() !== '';
  return {
    title: values.title.trim(),
    eventType: values.eventType.trim(),
    venue: values.venue.trim(),
    address: values.address.trim(),
    city: values.city.trim(),
    country: values.country.trim(),
    latitude: hasGeo ? Number(values.latitude) : null,
    longitude: hasGeo ? Number(values.longitude) : null,
    startDateTime: `${values.startDateTime}:00`,
    endDateTime: `${values.endDateTime}:00`,
    capacity: Number(values.capacity),
    description: values.description.trim(),
    categoryIDs: values.categoryIDs,
  };
}

export function toTicketTypePayloads(values: EventFormValues): TicketTypePayload[] {
  return values.ticketTypes.map((t) => ({
    name: t.name.trim(),
    price: Number(t.price),
    quantity: Number(t.quantity),
  }));
}
