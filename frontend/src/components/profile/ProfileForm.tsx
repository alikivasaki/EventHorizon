import { lazy, Suspense, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { CircleAlert, CircleCheck } from 'lucide-react';
import { FormField } from '@/components/auth/FormField';
import { PhoneField } from '@/components/auth/PhoneField';
import { UsernameField } from '@/components/auth/UsernameField';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useUsernameAvailability } from '@/hooks/useUsernameAvailability';
import { ApiError } from '@/services/api';
import { updateMyProfile } from '@/services/userService';
import type { PlaceResult, UserProfile } from '@/types/types';
import { describeApiError } from '@/utils/apiErrors';
import { diffProfile, profileToFormValues, validateProfileForm, type ProfileFormValues } from '@/utils/profileForm';
import { MAX_LENGTH, PHONE_INVALID_CHARS, type FieldErrors } from '@/utils/validation';

// Ο χάρτης (Leaflet) φορτώνει μόνο όταν χρειαστεί
const LocationPicker = lazy(() =>
  import('@/components/map/LocationPicker').then((m) => ({ default: m.LocationPicker }))
);

type Errors = FieldErrors<keyof ProfileFormValues>;

const ELEMENT_LABELS: Record<string, string> = {
  username: 'Όνομα χρήστη',
  email: 'Email',
  phone: 'Τηλέφωνο',
  country: 'Χώρα',
  city: 'Πόλη',
  address: 'Διεύθυνση',
  geolocation: 'Τοποθεσία στον χάρτη',
};

interface ProfileFormProps {
  profile: UserProfile;
  /** Καλείται μετά από επιτυχή αποθήκευση, ώστε η σελίδα να ξαναφορτώσει το προφίλ */
  onSaved: () => void;
}

// Επεξεργασία των στοιχείων επικοινωνίας και τοποθεσίας (PATCH /users/my-profile)
export function ProfileForm({ profile, onSaved }: ProfileFormProps) {
  const formRef = useRef<HTMLFormElement>(null);
  const original = profileToFormValues(profile);
  const [values, setValues] = useState<ProfileFormValues>(original);
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [savedElements, setSavedElements] = useState<string[] | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isChecking, setIsChecking] = useState(false);
  // Το τρέχον όνομα χρήστη του λογαριασμού δεν ελέγχεται (ο server θα το έβρισκε πιασμένο από τον ίδιο)
  const usernameAvailability = useUsernameAvailability(values.username, original.username);

  const payload = diffProfile(original, values);
  const hasChanges = Object.keys(payload).length > 0;

  const change = (patch: Partial<ProfileFormValues>) => {
    setValues((v) => ({ ...v, ...patch }));
    setErrors((prev) => {
      const next = { ...prev };
      for (const key of Object.keys(patch) as (keyof ProfileFormValues)[]) next[key] = undefined;
      return next;
    });
    setSavedElements(null);
    setFormError(null);
  };

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    // Το τηλέφωνο δέχεται μόνο ψηφία, κενά και παύλες (όπως στην εγγραφή)
    change({ [name]: name === 'phone' ? value.replace(PHONE_INVALID_CHARS, '') : value } as Partial<ProfileFormValues>);
  };

  const focusFirstInvalid = () =>
    requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());

  const handlePlaceSelect = (place: PlaceResult) =>
    change({
      latitude: place.latitude.toFixed(6),
      longitude: place.longitude.toFixed(6),
      ...(place.country && { country: place.country }),
      ...(place.city && { city: place.city }),
      ...(place.address && { address: place.address }),
    });

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSavedElements(null);

    const found = validateProfileForm(values, original);
    setErrors(found);
    if (Object.values(found).some(Boolean)) {
      focusFirstInvalid();
      return;
    }
    if (!hasChanges) return;

    // Αν άλλαξε το όνομα χρήστη, ελέγχεται η διαθεσιμότητά του (το μήνυμα εμφανίζεται κάτω από το πεδίο)
    if (payload.username !== undefined) {
      setIsChecking(true);
      const usernameResult = await usernameAvailability.check();
      setIsChecking(false);
      if (usernameResult === 'taken') {
        focusFirstInvalid();
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const result = await updateMyProfile(payload);
      setSavedElements(result.changes.map((c) => ELEMENT_LABELS[c.element] ?? c.element));
      onSaved();
    } catch (error) {
      const message = describeApiError(error);
      // Το όνομα χρήστη και το email πρέπει να είναι μοναδικά: το σφάλμα εμφανίζεται κάτω από το πεδίο
      if (error instanceof ApiError && error.status === 409) {
        const field: keyof ProfileFormValues = /Username/.test(error.message) ? 'username' : 'email';
        setErrors({ [field]: message });
        focusFirstInvalid();
      } else {
        setFormError(message);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const field = (name: 'username' | 'email' | 'phone' | 'country' | 'city' | 'address') => ({
    name,
    value: values[name],
    onChange: handleChange,
    error: errors[name],
    // Υποχρεωτικά είναι το όνομα χρήστη, το email και όσα πεδία έχουν ήδη τιμή (βλ. validateProfileForm)
    required: name === 'username' || name === 'email' || original[name].trim() !== '',
  });

  const location =
    values.latitude && values.longitude
      ? { latitude: Number(values.latitude), longitude: Number(values.longitude) }
      : null;

  return (
    <form ref={formRef} onSubmit={handleSubmit} noValidate className="space-y-6">
      {formError && (
        <Alert variant="destructive" role="alert">
          <CircleAlert aria-hidden />
          <AlertDescription>{formError}</AlertDescription>
        </Alert>
      )}
      {savedElements && (
        <Alert role="status">
          <CircleCheck aria-hidden />
          <AlertDescription>Οι αλλαγές αποθηκεύτηκαν ({savedElements.join(', ')}).</AlertDescription>
        </Alert>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <UsernameField {...field('username')} status={usernameAvailability.status} onRetry={usernameAvailability.retry} />
        <FormField {...field('email')} label="Email" type="email" autoComplete="email" maxLength={MAX_LENGTH.email} />
        <PhoneField
          label="Τηλέφωνο επικοινωνίας"
          required={field('phone').required}
          countryIso={values.phoneCountry}
          onCountryChange={(iso) => change({ phoneCountry: iso })}
          value={values.phone}
          onChange={handleChange}
          error={errors.phone}
        />

        <div className="space-y-2 sm:col-span-2">
          <p className="text-sm text-muted-foreground">
            Άλλαξε την τοποθεσία στον χάρτη και θα ενημερωθούν αυτόματα η χώρα, η πόλη και η διεύθυνση.
          </p>
          <Suspense fallback={<Skeleton className="h-64 w-full sm:h-72" />}>
            <LocationPicker
              value={location}
              onSelect={handlePlaceSelect}
              // Η τοποθεσία δεν σβήνεται από το προφίλ, οπότε το "καθαρισμός" επαναφέρει την αποθηκευμένη
              onClear={() => change({ latitude: original.latitude, longitude: original.longitude })}
            />
          </Suspense>
        </div>

        <FormField {...field('country')} label="Χώρα" autoComplete="country-name" maxLength={MAX_LENGTH.country} />
        <FormField {...field('city')} label="Πόλη" autoComplete="address-level2" maxLength={MAX_LENGTH.city} />
        <div className="sm:col-span-2">
          <FormField {...field('address')} label="Διεύθυνση" autoComplete="street-address" maxLength={MAX_LENGTH.address} />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" size="lg" className="h-10" disabled={isSubmitting || isChecking || !hasChanges}>
          {isSubmitting ? 'Αποθήκευση…' : isChecking ? 'Έλεγχος…' : 'Αποθήκευση αλλαγών'}
        </Button>
        <Button type="button" variant="outline" size="lg" className="h-10" disabled={isSubmitting || !hasChanges} onClick={() => { setValues(original); setErrors({}); }}>
          Επαναφορά
        </Button>
      </div>
    </form>
  );
}
