export type FieldErrors<K extends string> = Partial<Record<K, string>>;

export interface LoginValues {
  username: string;
  password: string;
}

import { dialCodeOf } from './countryCodes';

export interface RegisterValues {
  username: string;
  password: string;
  confirmPassword: string;
  name: string;
  surname: string;
  email: string;
  phoneCountry: string; // ISO κωδικός χώρας του τηλεφώνου (π.χ. "GR")
  phone: string; // ο αριθμός χωρίς τον κωδικό χώρας
  vat: string;
  country: string;
  city: string;
  address: string;
  latitude: string;
  longitude: string;
}

const REQUIRED = 'Το πεδίο είναι υποχρεωτικό';
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const VAT_RE = /^\d{9}$/;

// Μέγιστα μήκη ίδια με τις στήλες της βάσης (app/models/user.py)
export const MAX_LENGTH = {
  name: 50,
  email: 50,
  phone: 20,
  vat: 9,
  address: 100,
  city: 50,
  country: 50,
  username: 255,
} as const;

// Προϋποθέσεις κωδικού. Χρησιμοποιούνται και για το live checklist και για το validation.
export const PASSWORD_RULES = [
  { id: 'length', label: 'Τουλάχιστον 8 χαρακτήρες', test: (p: string) => p.length >= 8 },
  { id: 'uppercase', label: '1 κεφαλαίο γράμμα', test: (p: string) => /\p{Lu}/u.test(p) },
  { id: 'number', label: '1 αριθμό', test: (p: string) => /\d/.test(p) },
  {
    id: 'special',
    label: '1 ειδικό χαρακτήρα (π.χ. ! @ # $)',
    test: (p: string) => /[^\p{L}\p{N}\s]/u.test(p),
  },
] as const;

// Τα πεδία που πρέπει να είναι συμπληρωμένα για να γίνει υποβολή (lat/lng είναι προαιρετικά)
export const REQUIRED_REGISTER_FIELDS = [
  'username',
  'password',
  'confirmPassword',
  'name',
  'surname',
  'email',
  'phone',
  'vat',
  'country',
  'city',
  'address',
] as const satisfies readonly (keyof RegisterValues)[];

export function validateUsername(value: string): string | undefined {
  const username = value.trim();
  if (!username) return REQUIRED;
  if (username.length < 3) return 'Το όνομα χρήστη πρέπει να έχει τουλάχιστον 3 χαρακτήρες';
  if (/\s/.test(username)) return 'Το όνομα χρήστη δεν πρέπει να περιέχει κενά';
}

export function validateEmail(value: string): string | undefined {
  const email = value.trim();
  if (!email) return REQUIRED;
  if (!EMAIL_RE.test(email)) return 'Μη έγκυρη διεύθυνση email';
}

// Τα χαρακτήρες που δεν επιτρέπονται στο πεδίο του τηλεφώνου (επιτρέπονται ψηφία, κενά και παύλες)
export const PHONE_INVALID_CHARS = /[^\d\s-]/g;

// Το τηλέφωνο είναι υποχρεωτικό. Αποθηκεύεται ως "<κωδικός χώρας> <αριθμός>", π.χ. "+30 6912345678"
export function validatePhone(value: string, countryIso: string): string | undefined {
  const national = value.trim();
  if (!national) return REQUIRED;
  const digits = national.replace(/\D/g, '');
  if (!/^\d[\d\s-]*$/.test(national) || digits.length < 4 || digits.length > 14) {
    return 'Μη έγκυρο τηλέφωνο';
  }
  if (`${dialCodeOf(countryIso)} ${national}`.length > MAX_LENGTH.phone) {
    return 'Το τηλέφωνο είναι πολύ μεγάλο';
  }
}

export function validateLogin(values: LoginValues): FieldErrors<keyof LoginValues> {
  const errors: FieldErrors<keyof LoginValues> = {};
  if (!values.username.trim()) errors.username = REQUIRED;
  if (!values.password) errors.password = REQUIRED;
  return errors;
}

export function validateRegister(values: RegisterValues): FieldErrors<keyof RegisterValues> {
  const errors: FieldErrors<keyof RegisterValues> = {};
  for (const key of ['name', 'surname', 'country', 'city', 'address'] as const) {
    if (!values[key].trim()) errors[key] = REQUIRED;
  }

  const usernameError = validateUsername(values.username);
  if (usernameError) errors.username = usernameError;

  if (!values.password) errors.password = REQUIRED;
  else if (!PASSWORD_RULES.every((rule) => rule.test(values.password)))
    errors.password = 'Ο κωδικός δεν πληροί όλες τις προϋποθέσεις';

  if (!values.confirmPassword) errors.confirmPassword = REQUIRED;
  else if (values.confirmPassword !== values.password)
    errors.confirmPassword = 'Οι κωδικοί δεν ταιριάζουν';

  const emailError = validateEmail(values.email);
  if (emailError) errors.email = emailError;

  const phoneError = validatePhone(values.phone, values.phoneCountry);
  if (phoneError) errors.phone = phoneError;

  if (!values.vat.trim()) errors.vat = REQUIRED;
  else if (!VAT_RE.test(values.vat.trim())) errors.vat = 'Το ΑΦΜ αποτελείται από 9 ψηφία';

  // Η γεωγραφική τοποθεσία είναι προαιρετική, αλλά αν δοθεί, δίνονται και τα δύο μέρη της
  const lat = values.latitude.trim();
  const lng = values.longitude.trim();
  if (lat || lng) {
    if (!lat) errors.latitude = 'Συμπλήρωσε και το γεωγραφικό πλάτος';
    else if (!(Math.abs(Number(lat)) <= 90)) errors.latitude = 'Τιμή από -90 έως 90';
    if (!lng) errors.longitude = 'Συμπλήρωσε και το γεωγραφικό μήκος';
    else if (!(Math.abs(Number(lng)) <= 180)) errors.longitude = 'Τιμή από -180 έως 180';
  }

  return errors;
}
