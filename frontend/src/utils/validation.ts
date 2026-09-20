export type FieldErrors<K extends string> = Partial<Record<K, string>>;

export interface LoginValues {
  username: string;
  password: string;
}

export interface RegisterValues {
  username: string;
  password: string;
  confirmPassword: string;
  name: string;
  surname: string;
  email: string;
  phone: string;
  vat: string;
  country: string;
  city: string;
  address: string;
  latitude: string;
  longitude: string;
}

const REQUIRED = 'Το πεδίο είναι υποχρεωτικό';
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^\+?[0-9][0-9\s-]{6,18}$/;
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

  const username = values.username.trim();
  if (!username) errors.username = REQUIRED;
  else if (username.length < 3) errors.username = 'Το όνομα χρήστη πρέπει να έχει τουλάχιστον 3 χαρακτήρες';
  else if (/\s/.test(username)) errors.username = 'Το όνομα χρήστη δεν πρέπει να περιέχει κενά';

  if (!values.password) errors.password = REQUIRED;
  else if (!PASSWORD_RULES.every((rule) => rule.test(values.password)))
    errors.password = 'Ο κωδικός δεν πληροί όλες τις προϋποθέσεις';

  if (!values.confirmPassword) errors.confirmPassword = REQUIRED;
  else if (values.confirmPassword !== values.password) errors.confirmPassword = 'Οι κωδικοί δεν ταιριάζουν';

  if (!values.email.trim()) errors.email = REQUIRED;
  else if (!EMAIL_RE.test(values.email.trim())) errors.email = 'Μη έγκυρη διεύθυνση email';

  if (!values.phone.trim()) errors.phone = REQUIRED;
  else if (!PHONE_RE.test(values.phone.trim())) errors.phone = 'Μη έγκυρο τηλέφωνο (π.χ. +30 6912345678)';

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
