import { ApiError } from '@/services/api';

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

export type RegisterError =
  | { field: 'username' | 'email'; message: string }
  | { field: null; message: string };

// Μεταφράζει τα σφάλματα του register. Τα 409 αφορούν συγκεκριμένο πεδίο.
export function getRegisterError(error: unknown): RegisterError {
  if (!(error instanceof ApiError)) return { field: null, message: NETWORK_ERROR };
  if (error.status === 409 && error.message === 'Username already taken') {
    return { field: 'username', message: 'Το όνομα χρήστη χρησιμοποιείται ήδη. Διάλεξε άλλο.' };
  }
  if (error.status === 409 && error.message === 'Email already in use') {
    return { field: 'email', message: 'Αυτό το email χρησιμοποιείται ήδη.' };
  }
  return { field: null, message: GENERIC_ERROR };
}
