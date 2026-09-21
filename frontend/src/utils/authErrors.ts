import { ApiError } from '@/services/api';
import { REQUIRED_REGISTER_FIELDS, type RegisterValues } from './validation';

const NETWORK_ERROR = 'Δεν ήταν δυνατή η επικοινωνία με τον διακομιστή. Δοκίμασε ξανά σε λίγο.';
const GENERIC_ERROR = 'Κάτι πήγε στραβά. Δοκίμασε ξανά.';

// Μεταφράζει τα μηνύματα (detail) του backend για το login
export function getLoginErrorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) return NETWORK_ERROR;
  switch (error.message) {
    case 'Invalid username or password':
      return 'Λάθος όνομα χρήστη ή κωδικός.';
    case 'Account pending Admin approval':
      return 'Η αίτηση εγγραφής σου εκκρεμεί ακόμα έγκριση από τον διαχειριστή.';
    case 'Account rejected':
      return 'Η αίτηση εγγραφής σου έχει απορριφθεί.';
    default:
      return GENERIC_ERROR;
  }
}

export const USERNAME_TAKEN_MESSAGE = 'Το όνομα χρήστη χρησιμοποιείται ήδη. Διάλεξε άλλο.';
export const EMAIL_TAKEN_MESSAGE = 'Αυτό το email χρησιμοποιείται ήδη.';
export const EMAIL_INVALID_MESSAGE =
  'Αυτή η διεύθυνση email δεν γίνεται δεκτή. Χρησιμοποίησε μια πραγματική διεύθυνση.';

export type RegisterError = { field: keyof RegisterValues | null; message: string };

// Το πεδίο που αφορά ένα 422 του FastAPI (detail: [{ loc: ['body', 'email'], ... }])
function fieldOfValidationError(detail: unknown): keyof RegisterValues | null {
  if (!Array.isArray(detail)) return null;
  for (const item of detail) {
    const name: unknown = item?.loc?.[1];
    // Η γεωγραφική τοποθεσία επιλέγεται μέσα από τον χάρτη του τελευταίου βήματος
    if (name === 'geolocation') return 'address';
    if (
      typeof name === 'string' &&
      (REQUIRED_REGISTER_FIELDS as readonly string[]).includes(name)
    ) {
      return name as keyof RegisterValues;
    }
  }
  return null;
}

// Μεταφράζει τα σφάλματα του register. Τα 409 και τα 422 αφορούν συγκεκριμένο πεδίο.
export function getRegisterError(error: unknown): RegisterError {
  if (!(error instanceof ApiError)) return { field: null, message: NETWORK_ERROR };

  if (error.status === 409 && error.message === 'Username already taken') {
    return { field: 'username', message: USERNAME_TAKEN_MESSAGE };
  }
  if (error.status === 409 && error.message === 'Email already in use') {
    return { field: 'email', message: EMAIL_TAKEN_MESSAGE };
  }
  if (error.status === 422) {
    const field = fieldOfValidationError(error.detail);
    if (field === 'email') return { field, message: EMAIL_INVALID_MESSAGE };
    if (field === 'address') {
      return { field, message: 'Η τοποθεσία δεν είναι έγκυρη. Διάλεξέ την ξανά στον χάρτη.' };
    }
    if (field) return { field, message: 'Ο server δεν δέχεται αυτή την τιμή. Έλεγξέ την.' };
  }

  // Απρόβλεπτο σφάλμα: κρατάμε λεπτομέρειες στην κονσόλα και τον κωδικό στο μήνυμα για διάγνωση
  console.error('Register failed', error.status, error.detail);
  return { field: null, message: `${GENERIC_ERROR} (κωδικός σφάλματος ${error.status})` };
}
