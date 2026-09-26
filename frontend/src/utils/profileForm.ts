import type { EditProfilePayload, UserProfile } from '@/types/types';
import { composePhone, splitPhone } from './countryCodes';
import { validateEmail, validatePhone, validateUsername, type FieldErrors } from './validation';

// Τα πεδία του προφίλ που μπορεί να αλλάξει ο χρήστης (όσα δέχεται το PATCH /users/my-profile)
export interface ProfileFormValues {
  username: string;
  email: string;
  phoneCountry: string; // ISO κωδικός χώρας του τηλεφώνου (π.χ. "GR")
  phone: string; // ο αριθμός χωρίς τον κωδικό χώρας
  country: string;
  city: string;
  address: string;
  latitude: string;
  longitude: string;
}

type Errors = FieldErrors<keyof ProfileFormValues>;

const REQUIRED = 'Το πεδίο είναι υποχρεωτικό';
const TEXT_FIELDS = ['country', 'city', 'address'] as const;

export function profileToFormValues(profile: UserProfile): ProfileFormValues {
  const { countryIso, national } = splitPhone(profile.phone);
  return {
    username: profile.username ?? '',
    email: profile.email,
    phoneCountry: countryIso,
    phone: national,
    country: profile.country,
    city: profile.city,
    address: profile.address ?? '',
    latitude: profile.geolocation ? String(profile.geolocation.latitude) : '',
    longitude: profile.geolocation ? String(profile.geolocation.longtitude) : '',
  };
}

const phoneChanged = (original: ProfileFormValues, current: ProfileFormValues) =>
  current.phoneCountry !== original.phoneCountry || current.phone.trim() !== original.phone.trim();

const locationChanged = (original: ProfileFormValues, current: ProfileFormValues) =>
  current.latitude.trim() !== original.latitude.trim() || current.longitude.trim() !== original.longitude.trim();

// Ένα πεδίο που έχει ήδη τιμή δεν μπορεί να αδειάσει (το backend δεν δέχεται κενά). Ένα πεδίο που ήταν ήδη κενό
// (π.χ. λογαριασμός που δημιουργήθηκε χωρίς διεύθυνση) μπορεί να μείνει κενό, ώστε να αποθηκεύονται τα υπόλοιπα.
export function validateProfileForm(values: ProfileFormValues, original: ProfileFormValues): Errors {
  const errors: Errors = {};

  const usernameError = validateUsername(values.username);
  if (usernameError) errors.username = usernameError;
  const emailError = validateEmail(values.email);
  if (emailError) errors.email = emailError;

  if (!values.phone.trim()) {
    if (original.phone.trim()) errors.phone = REQUIRED;
  } else if (phoneChanged(original, values)) {
    // Ίδιος έλεγχος με την εγγραφή. Το αποθηκευμένο τηλέφωνο που δεν άλλαξε δεν ξαναελέγχεται.
    const phoneError = validatePhone(values.phone, values.phoneCountry);
    if (phoneError) errors.phone = phoneError;
  }

  for (const key of TEXT_FIELDS) {
    if (!values[key].trim() && original[key].trim()) errors[key] = REQUIRED;
  }
  return errors;
}

/** Μόνο όσα άλλαξαν σε σχέση με το αποθηκευμένο προφίλ (το PATCH αγνοεί ό,τι λείπει και δεν δέχεται κενές τιμές). */
export function diffProfile(original: ProfileFormValues, current: ProfileFormValues): EditProfilePayload {
  const payload: EditProfilePayload = {};

  for (const key of ['username', 'email', ...TEXT_FIELDS] as const) {
    const value = current[key].trim();
    if (value !== '' && value !== original[key].trim()) payload[key] = value;
  }
  if (current.phone.trim() !== '' && phoneChanged(original, current)) {
    payload.phone = composePhone(current.phoneCountry, current.phone);
  }
  if (locationChanged(original, current) && current.latitude.trim() !== '' && current.longitude.trim() !== '') {
    payload.geolocation = { latitude: Number(current.latitude), longtitude: Number(current.longitude) };
  }
  return payload;
}
