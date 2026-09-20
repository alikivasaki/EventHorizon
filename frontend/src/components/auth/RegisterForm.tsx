import { lazy, Suspense, useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { CircleAlert } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { register } from '@/services/authService';
import type { PlaceResult, RegisterPayload } from '@/types/types';
import { getRegisterError } from '@/utils/authErrors';
import {
  MAX_LENGTH,
  REQUIRED_REGISTER_FIELDS,
  validateRegister,
  type FieldErrors,
  type RegisterValues,
} from '@/utils/validation';
import { FormField } from './FormField';
import { PasswordRequirements } from './PasswordRequirements';

type Errors = FieldErrors<keyof RegisterValues>;

// Ο χάρτης (Leaflet) φορτώνει μόνο όταν ανοίξει η εγγραφή, όχι στην αρχική
const LocationPicker = lazy(() =>
  import('@/components/map/LocationPicker').then((m) => ({ default: m.LocationPicker }))
);

const INITIAL_VALUES: RegisterValues = {
  username: '',
  password: '',
  confirmPassword: '',
  name: '',
  surname: '',
  email: '',
  phone: '',
  vat: '',
  country: '',
  city: '',
  address: '',
  latitude: '',
  longitude: '',
};

function toPayload(v: RegisterValues): RegisterPayload {
  const hasGeo = v.latitude.trim() !== '' && v.longitude.trim() !== '';
  return {
    username: v.username.trim(),
    password: v.password,
    name: v.name.trim(),
    surname: v.surname.trim(),
    vat: v.vat.trim(),
    email: v.email.trim(),
    phone: v.phone.trim(),
    city: v.city.trim(),
    country: v.country.trim(),
    address: v.address.trim(),
    geolocation: hasGeo
      ? { latitude: Number(v.latitude), longtitude: Number(v.longitude) }
      : undefined,
  };
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="space-y-4">
      <legend className="mb-3 text-sm font-medium text-primary">{title}</legend>
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}

export function RegisterForm() {
  const navigate = useNavigate();
  const formRef = useRef<HTMLFormElement>(null);
  const [values, setValues] = useState<RegisterValues>(INITIAL_VALUES);
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const setField = (name: keyof RegisterValues, value: string) => {
    setValues((v) => ({ ...v, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: undefined }));
  };

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    const name = e.target.name as keyof RegisterValues;
    // Το ΑΦΜ δέχεται μόνο ψηφία
    setField(name, name === 'vat' ? e.target.value.replace(/\D/g, '') : e.target.value);
  };

  const canSubmit = REQUIRED_REGISTER_FIELDS.every((name) => values[name].trim() !== '');

  // Εστίαση στο πρώτο άκυρο πεδίο, μετά το render των σφαλμάτων
  const focusFirstInvalid = () =>
    requestAnimationFrame(() =>
      formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
    );

  // Επιλογή στον χάρτη: συμπληρώνει συντεταγμένες και ό,τι στοιχεία διεύθυνσης βρέθηκαν
  const handlePlaceSelect = (place: PlaceResult) => {
    setValues((v) => ({
      ...v,
      latitude: place.latitude.toFixed(6),
      longitude: place.longitude.toFixed(6),
      country: place.country ?? v.country,
      city: place.city ?? v.city,
      address: place.address ?? v.address,
    }));
    setErrors((prev) => ({
      ...prev,
      latitude: undefined,
      longitude: undefined,
      ...(place.country && { country: undefined }),
      ...(place.city && { city: undefined }),
      ...(place.address && { address: undefined }),
    }));
  };

  const clearLocation = () => {
    setValues((v) => ({ ...v, latitude: '', longitude: '' }));
    setErrors((prev) => ({ ...prev, latitude: undefined, longitude: undefined }));
  };

  const location =
    values.latitude && values.longitude
      ? { latitude: Number(values.latitude), longitude: Number(values.longitude) }
      : null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const found = validateRegister(values);
    setErrors(found);
    setFormError(null);
    if (Object.keys(found).length > 0) {
      focusFirstInvalid();
      return;
    }

    setIsSubmitting(true);
    try {
      await register(toPayload(values));
      navigate('/register/pending', { replace: true });
    } catch (error) {
      const { field, message } = getRegisterError(error);
      if (field) {
        setErrors({ [field]: message });
        focusFirstInvalid();
      } else {
        setFormError(message);
      }
      setIsSubmitting(false);
    }
  };

  const field = (name: keyof RegisterValues) => ({
    name,
    value: values[name],
    onChange: handleChange,
    error: errors[name],
    required: (REQUIRED_REGISTER_FIELDS as readonly string[]).includes(name),
  });

  return (
    <form ref={formRef} onSubmit={handleSubmit} noValidate className="space-y-6">
      {formError && (
        <Alert variant="destructive" role="alert">
          <CircleAlert aria-hidden />
          <AlertDescription>{formError}</AlertDescription>
        </Alert>
      )}

      <p className="text-sm text-muted-foreground">
        Τα πεδία με <span className="text-destructive">*</span> είναι υποχρεωτικά.
      </p>

      <Section title="Στοιχεία λογαριασμού">
        <div className="sm:col-span-2">
          <FormField
            {...field('username')}
            label="Όνομα χρήστη"
            autoComplete="username"
            maxLength={MAX_LENGTH.username}
          />
        </div>
        <FormField
          {...field('password')}
          label="Κωδικός"
          type="password"
          autoComplete="new-password"
        />
        <FormField
          {...field('confirmPassword')}
          label="Επιβεβαίωση κωδικού"
          type="password"
          autoComplete="new-password"
        />
        <div className="sm:col-span-2">
          <PasswordRequirements password={values.password} />
        </div>
      </Section>

      <Section title="Προσωπικά στοιχεία">
        <FormField {...field('name')} label="Όνομα" autoComplete="given-name" maxLength={MAX_LENGTH.name} />
        <FormField {...field('surname')} label="Επώνυμο" autoComplete="family-name" maxLength={MAX_LENGTH.name} />
        <FormField
          {...field('email')}
          label="Email"
          type="email"
          autoComplete="email"
          maxLength={MAX_LENGTH.email}
        />
        <FormField
          {...field('phone')}
          label="Τηλέφωνο επικοινωνίας"
          type="tel"
          autoComplete="tel"
          maxLength={MAX_LENGTH.phone}
        />
        <FormField
          {...field('vat')}
          label="ΑΦΜ (9 ψηφία)"
          inputMode="numeric"
          maxLength={MAX_LENGTH.vat}
        />
      </Section>

      <Section title="Διεύθυνση και τοποθεσία">
        <div className="space-y-2 sm:col-span-2">
          <p className="text-sm text-muted-foreground">
            Βρες τη διεύθυνσή σου στον χάρτη και θα συμπληρωθούν αυτόματα τα πεδία παρακάτω. Η
            τοποθεσία στον χάρτη είναι προαιρετική.
          </p>
          <Suspense fallback={<Skeleton className="h-64 w-full sm:h-72" />}>
            <LocationPicker value={location} onSelect={handlePlaceSelect} onClear={clearLocation} />
          </Suspense>
        </div>
        <FormField {...field('country')} label="Χώρα" autoComplete="country-name" maxLength={MAX_LENGTH.country} />
        <FormField {...field('city')} label="Πόλη" autoComplete="address-level2" maxLength={MAX_LENGTH.city} />
        <div className="sm:col-span-2">
          <FormField
            {...field('address')}
            label="Διεύθυνση"
            autoComplete="street-address"
            maxLength={MAX_LENGTH.address}
          />
        </div>
      </Section>

      <div className="space-y-2">
        <Button
          type="submit"
          size="lg"
          className="h-10 w-full"
          disabled={!canSubmit || isSubmitting}
          aria-describedby={canSubmit ? undefined : 'submit-hint'}
        >
          {isSubmitting ? 'Υποβολή…' : 'Δημιουργία λογαριασμού'}
        </Button>
        {!canSubmit && (
          <p id="submit-hint" className="text-center text-sm text-muted-foreground">
            Συμπλήρωσε όλα τα υποχρεωτικά πεδία για να συνεχίσεις.
          </p>
        )}
      </div>
    </form>
  );
}
