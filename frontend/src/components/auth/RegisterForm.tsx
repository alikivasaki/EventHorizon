import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { CircleAlert, Info } from 'lucide-react';
import { Stepper } from '@/components/common/Stepper';
import { AuthCard, AuthLayout } from './AuthCard';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { useEmailAvailability } from '@/hooks/useEmailAvailability';
import { useUsernameAvailability } from '@/hooks/useUsernameAvailability';
import { register } from '@/services/authService';
import type { PlaceResult, RegisterPayload } from '@/types/types';
import { getRegisterError } from '@/utils/authErrors';
import { DEFAULT_PHONE_COUNTRY, dialCodeOf } from '@/utils/countryCodes';
import {
  REQUIRED_REGISTER_FIELDS,
  validateRegister,
  type FieldErrors,
  type RegisterValues,
} from '@/utils/validation';
import { AccountStep } from './register/AccountStep';
import { AddressStep } from './register/AddressStep';
import { PersonalStep } from './register/PersonalStep';
import { REGISTER_STEPS } from './register/steps';

type Errors = FieldErrors<keyof RegisterValues>;

const INITIAL_VALUES: RegisterValues = {
  username: '',
  password: '',
  confirmPassword: '',
  name: '',
  surname: '',
  email: '',
  phoneCountry: DEFAULT_PHONE_COUNTRY,
  phone: '',
  vat: '',
  country: '',
  city: '',
  address: '',
  latitude: '',
  longitude: '',
};

const LAST_STEP = REGISTER_STEPS.length - 1;

function toPayload(v: RegisterValues): RegisterPayload {
  const hasGeo = v.latitude.trim() !== '' && v.longitude.trim() !== '';
  return {
    username: v.username.trim(),
    password: v.password,
    name: v.name.trim(),
    surname: v.surname.trim(),
    vat: v.vat.trim(),
    email: v.email.trim(),
    // Αποθηκεύεται στο user.phone ως "<κωδικός χώρας> <αριθμός>", π.χ. "+30 6912345678"
    phone: v.phone.trim() ? `${dialCodeOf(v.phoneCountry)} ${v.phone.trim()}` : undefined,
    city: v.city.trim(),
    country: v.country.trim(),
    address: v.address.trim(),
    geolocation: hasGeo
      ? { latitude: Number(v.latitude), longtitude: Number(v.longitude) }
      : undefined,
  };
}

// Το πρώτο βήμα που έχει κάποιο σφάλμα (-1 αν δεν υπάρχει)
const firstStepWithError = (errors: Errors) =>
  REGISTER_STEPS.findIndex((step) => step.fields.some((name) => errors[name]));

export function RegisterForm() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const formRef = useRef<HTMLFormElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const topRef = useRef<HTMLDivElement>(null);
  const [values, setValues] = useState<RegisterValues>(INITIAL_VALUES);
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isChecking, setIsChecking] = useState(false);
  // Μέχρι ποιο βήμα έχει φτάσει ο χρήστης (ο,τι δεν έχει περάσει από "Συνέχεια" δεν είναι προσβάσιμο)
  const [furthest, setFurthest] = useState(0);

  const usernameAvailability = useUsernameAvailability(values.username);
  const emailAvailability = useEmailAvailability(values.email);

  // Το βήμα ζει στο URL (?step=2) ώστε το "πίσω" του browser να γυρίζει στο προηγούμενο βήμα.
  // Στο refresh το state χάνεται (furthest = 0), οπότε επιστρέφουμε στο πρώτο βήμα.
  const requested = Number(searchParams.get('step')) - 1;
  const firstIncomplete = firstStepWithError(validateRegister(values));
  const maxAllowed = Math.min(furthest, firstIncomplete === -1 ? LAST_STEP : firstIncomplete);
  const stepIndex = Number.isInteger(requested) ? Math.min(Math.max(requested, 0), maxAllowed) : 0;
  const step = REGISTER_STEPS[stepIndex];
  const isLastStep = stepIndex === LAST_STEP;

  // Στην αλλαγή βήματος: ο τίτλος του νέου βήματος παίρνει focus (για screen readers/πληκτρολόγιο)
  // και η σελίδα κυλά ώστε να φαίνεται το stepper (το scroll-mt αφήνει χώρο για το sticky header)
  const hasStepParam = searchParams.has('step');
  useEffect(() => {
    if (!hasStepParam) return;
    headingRef.current?.focus({ preventScroll: true });
    topRef.current?.scrollIntoView({ block: 'nearest' });
  }, [stepIndex, hasStepParam]);

  // Αν το URL ζητά βήμα που δεν επιτρέπεται (refresh, χειροκίνητη αλλαγή), το διορθώνουμε χωρίς νέο history entry
  useEffect(() => {
    if (hasStepParam && requested !== stepIndex) {
      setSearchParams({ step: String(stepIndex + 1) }, { replace: true });
    }
  }, [hasStepParam, requested, stepIndex, setSearchParams]);

  const goToStep = (index: number) => {
    setNotice(null);
    setFormError(null);
    setSearchParams({ step: String(index + 1) });
  };

  const setField = (name: keyof RegisterValues, value: string) => {
    setValues((v) => ({ ...v, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: undefined }));
  };

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    const name = e.target.name as keyof RegisterValues;
    // Το ΑΦΜ δέχεται μόνο ψηφία, το τηλέφωνο ψηφία, κενά και παύλες
    const cleaners: Partial<Record<keyof RegisterValues, RegExp>> = {
      vat: /\D/g,
      phone: /[^\d\s-]/g,
    };
    const cleaner = cleaners[name];
    setField(name, cleaner ? e.target.value.replace(cleaner, '') : e.target.value);
  };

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

  const handleContinue = async () => {
    setNotice(null);
    setFormError(null);

    // Έλεγχος μόνο των πεδίων του τρέχοντος βήματος
    const all = validateRegister(values);
    const stepErrors = Object.fromEntries(step.fields.map((name) => [name, all[name]])) as Errors;
    setErrors((prev) => ({ ...prev, ...stepErrors }));
    if (step.fields.some((name) => stepErrors[name])) {
      focusFirstInvalid();
      return;
    }

    // Διαθεσιμότητα (το μήνυμα εμφανίζεται κάτω από το πεδίο). Αν ο live έλεγχος δεν έχει
    // τελειώσει, το check() περιμένει την οριστική απάντηση του server.
    if (step.id === 'account') {
      setIsChecking(true);
      const usernameResult = await usernameAvailability.check();
      setIsChecking(false);
      if (usernameResult === 'taken') {
        focusFirstInvalid();
        return;
      }
    }
    if (step.id === 'personal') {
      setIsChecking(true);
      const emailResult = await emailAvailability.check();
      setIsChecking(false);
      if (emailResult === 'taken' || emailResult === 'invalid') {
        focusFirstInvalid();
        return;
      }
    }

    setFurthest((f) => Math.max(f, stepIndex + 1));
    goToStep(stepIndex + 1);
  };

  const submit = async () => {
    setFormError(null);
    // Ασφάλεια: αν κάποιο προηγούμενο βήμα είναι άκυρο, επιστρέφουμε εκεί
    const found = validateRegister(values);
    const badStep = firstStepWithError(found);
    if (badStep !== -1) {
      setErrors(found);
      goToStep(badStep);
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
        // Κάποιος πρόλαβε το username/email: γυρνάμε αυτόματα στο βήμα του πεδίου
        setErrors({ [field]: message });
        goToStep(REGISTER_STEPS.findIndex((s) => s.fields.includes(field)));
        setNotice(
          'Η εγγραφή δεν ολοκληρώθηκε. Διόρθωσε το πεδίο που σημειώνεται για να συνεχίσεις.'
        );
        focusFirstInvalid();
      } else {
        setFormError(message);
      }
      setIsSubmitting(false);
    }
  };

  // Το Enter σε ενδιάμεσο βήμα προχωρά στο επόμενο, δεν υποβάλλει τη φόρμα
  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (isLastStep) void submit();
    else void handleContinue();
  };

  const field = (name: keyof RegisterValues) => ({
    name,
    value: values[name],
    onChange: handleChange,
    error: errors[name],
    required: (REQUIRED_REGISTER_FIELDS as readonly string[]).includes(name),
  });

  const canContinue = REQUIRED_REGISTER_FIELDS.filter((name) => step.fields.includes(name)).every(
    (name) => values[name].trim() !== ''
  );
  const errorSteps = REGISTER_STEPS.flatMap((s, i) => (s.fields.some((n) => errors[n]) ? [i] : []));
  const stepProps = { headingRef, values, field };

  return (
    <AuthLayout wide>
      <div ref={topRef} className="scroll-mt-20">
        <Stepper
          steps={REGISTER_STEPS.map(({ id, label }) => ({ id, label }))}
          currentIndex={stepIndex}
          completedCount={furthest}
          errorIndexes={errorSteps}
          clickableUpTo={maxAllowed}
          onStepClick={goToStep}
        />
      </div>

      <AuthCard
        title="Δημιουργία λογαριασμού"
        description="Η εγγραφή ολοκληρώνεται μόλις την εγκρίνει ο διαχειριστής."
        footer={
          <>
            Έχεις ήδη λογαριασμό;{' '}
            <Link to="/login" className="font-medium text-primary hover:underline">
              Σύνδεση
            </Link>
          </>
        }
      >
        <form ref={formRef} onSubmit={handleSubmit} noValidate className="space-y-6">
          {formError && (
            <Alert variant="destructive" role="alert">
              <CircleAlert aria-hidden />
              <AlertDescription>{formError}</AlertDescription>
            </Alert>
          )}
          {notice && (
            <Alert role="status">
              <Info aria-hidden />
              <AlertDescription>{notice}</AlertDescription>
            </Alert>
          )}

          <p className="text-sm text-muted-foreground">
            Τα πεδία με <span className="text-destructive">*</span> είναι υποχρεωτικά.
          </p>

          {step.id === 'account' && (
            <AccountStep
              {...stepProps}
              usernameStatus={usernameAvailability.status}
              onRetryUsername={usernameAvailability.retry}
            />
          )}
          {step.id === 'personal' && (
            <PersonalStep
              {...stepProps}
              emailStatus={emailAvailability.status}
              onEmailBlur={() => void emailAvailability.check()}
              onPhoneCountryChange={(iso) => setField('phoneCountry', iso)}
            />
          )}
          {step.id === 'address' && (
            <AddressStep
              {...stepProps}
              onPlaceSelect={handlePlaceSelect}
              onClearLocation={clearLocation}
            />
          )}

          <div className="space-y-2">
            <div className="flex gap-3">
              {stepIndex > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  className="h-10 flex-1"
                  onClick={() => goToStep(stepIndex - 1)}
                  disabled={isSubmitting}
                >
                  Πίσω
                </Button>
              )}
              <Button
                type="submit"
                size="lg"
                className="h-10 flex-1"
                disabled={!canContinue || isSubmitting || isChecking}
                aria-describedby={canContinue ? undefined : 'submit-hint'}
              >
                {isSubmitting
                  ? 'Υποβολή…'
                  : isChecking
                    ? 'Έλεγχος…'
                    : isLastStep
                      ? 'Δημιουργία λογαριασμού'
                      : 'Συνέχεια'}
              </Button>
            </div>
            {!canContinue && (
              <p id="submit-hint" className="text-center text-sm text-muted-foreground">
                Συμπλήρωσε όλα τα υποχρεωτικά πεδία για να συνεχίσεις.
              </p>
            )}
          </div>
        </form>
      </AuthCard>
    </AuthLayout>
  );
}
