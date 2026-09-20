import { useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { CircleAlert, LocateFixed } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { register } from '@/services/authService';
import type { RegisterPayload } from '@/types/types';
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
  const [isLocating, setIsLocating] = useState(false);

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

  const fillMyLocation = () => {
    if (!navigator.geolocation) {
      setFormError('Ο browser σου δεν υποστηρίζει εντοπισμό τοποθεσίας.');
      return;
    }
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setField('latitude', coords.latitude.toFixed(6));
        setField('longitude', coords.longitude.toFixed(6));
        setIsLocating(false);
      },
      () => {
        setFormError('Δεν ήταν δυνατός ο εντοπισμός τοποθεσίας. Συμπλήρωσέ την χειροκίνητα ή άφησέ την κενή.');
        setIsLocating(false);
      }
    );
  };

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
        <FormField
          {...field('latitude')}
          label="Γεωγραφικό πλάτος (προαιρετικό)"
          inputMode="decimal"
          placeholder="37.9838"
        />
        <FormField
          {...field('longitude')}
          label="Γεωγραφικό μήκος (προαιρετικό)"
          inputMode="decimal"
          placeholder="23.7275"
        />
        <div className="sm:col-span-2">
          <Button type="button" variant="outline" onClick={fillMyLocation} disabled={isLocating}>
            <LocateFixed aria-hidden data-icon="inline-start" />
            {isLocating ? 'Εντοπισμός…' : 'Χρήση της τοποθεσίας μου'}
          </Button>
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
