import { lazy, Suspense, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { CircleAlert, CircleCheck } from 'lucide-react';
import { FormField } from '@/components/auth/FormField';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import type { Category, PlaceResult } from '@/types/types';
import { describeApiError } from '@/utils/apiErrors';
import {
  EVENT_MAX_LENGTH,
  EVENT_TYPE_SUGGESTIONS,
  toEventPayload,
  validateEventForm,
  type EventFormValues,
} from '@/utils/eventForm';
import type { EventPayload } from '@/types/types';
import type { FieldErrors } from '@/utils/validation';

// Ο χάρτης (Leaflet) φορτώνει μόνο όταν χρειαστεί
const LocationPicker = lazy(() =>
  import('@/components/map/LocationPicker').then((m) => ({ default: m.LocationPicker }))
);

type Errors = FieldErrors<keyof EventFormValues>;

interface EventFormProps {
  categories: Category[];
  initialValues: EventFormValues;
  submitLabel: string;
  /** Ακυρωμένη ή ολοκληρωμένη εκδήλωση: η φόρμα είναι μόνο για ανάγνωση */
  readOnly?: boolean;
  onSubmit: (payload: EventPayload) => Promise<void>;
}

// Φόρμα με τα πεδία του DTD της εκφώνησης (Title, Category+, EventType, Venue, Address, City, Country,
// GeoLocation?, StartDateTime, EndDateTime, Capacity, Description). Οι τύποι εισιτηρίων και οι
// φωτογραφίες (Media) προστίθενται στη σελίδα διαχείρισης, μόλις δημιουργηθεί η εκδήλωση.
export function EventForm({ categories, initialValues, submitLabel, readOnly = false, onSubmit }: EventFormProps) {
  const formRef = useRef<HTMLFormElement>(null);
  const [values, setValues] = useState<EventFormValues>(initialValues);
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const change = (patch: Partial<EventFormValues>) => {
    setValues((v) => ({ ...v, ...patch }));
    setErrors((prev) => {
      const next = { ...prev };
      for (const key of Object.keys(patch) as (keyof EventFormValues)[]) next[key] = undefined;
      return next;
    });
    setSaved(false);
  };

  const handleChange = (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    change({ [e.target.name]: e.target.value } as Partial<EventFormValues>);

  const toggleCategory = (categoryID: string) =>
    change({
      categoryIDs: values.categoryIDs.includes(categoryID)
        ? values.categoryIDs.filter((id) => id !== categoryID)
        : [...values.categoryIDs, categoryID],
    });

  // Επιλογή στον χάρτη: συντεταγμένες και ό,τι στοιχεία διεύθυνσης βρέθηκαν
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
    setSaved(false);

    const found = validateEventForm(values);
    setErrors(found);
    if (Object.values(found).some(Boolean)) {
      requestAnimationFrame(() =>
        formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
      );
      return;
    }

    setIsSubmitting(true);
    try {
      await onSubmit(toEventPayload(values));
      setSaved(true);
    } catch (error) {
      setFormError(describeApiError(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  const field = (name: keyof EventFormValues) => ({
    name,
    value: values[name] as string,
    onChange: handleChange,
    error: errors[name],
    required: true,
    disabled: readOnly,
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
      {saved && (
        <Alert role="status">
          <CircleCheck aria-hidden />
          <AlertDescription>Οι αλλαγές αποθηκεύτηκαν.</AlertDescription>
        </Alert>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <FormField {...field('title')} label="Τίτλος" maxLength={EVENT_MAX_LENGTH.title} />
        </div>

        <fieldset className="space-y-2 sm:col-span-2" aria-describedby="categories-error">
          <legend className="text-sm font-medium">
            Κατηγορίες <span aria-hidden className="text-destructive">*</span>
          </legend>
          <div className="flex flex-wrap gap-2">
            {categories.map((c) => {
              const active = values.categoryIDs.includes(c.categoryID);
              return (
                <button
                  key={c.categoryID}
                  type="button"
                  aria-pressed={active}
                  disabled={readOnly}
                  onClick={() => toggleCategory(c.categoryID)}
                  className={cn(
                    'rounded-full border px-3 py-1 text-sm transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60',
                    active ? 'border-primary bg-primary/15 text-primary' : 'hover:bg-muted'
                  )}
                >
                  {c.name}
                </button>
              );
            })}
          </div>
          {errors.categoryIDs && (
            <p id="categories-error" role="alert" className="text-sm text-destructive">
              {errors.categoryIDs}
            </p>
          )}
        </fieldset>

        <FormField
          {...field('eventType')}
          label="Τύπος εκδήλωσης"
          list="event-type-suggestions"
          maxLength={EVENT_MAX_LENGTH.eventType}
        />
        <datalist id="event-type-suggestions">
          {EVENT_TYPE_SUGGESTIONS.map((type) => (
            <option key={type} value={type} />
          ))}
        </datalist>
        <FormField {...field('venue')} label="Χώρος διεξαγωγής" maxLength={EVENT_MAX_LENGTH.venue} />

        <div className="space-y-2 sm:col-span-2">
          <p className="text-sm text-muted-foreground">
            Βρες τον χώρο στον χάρτη και θα συμπληρωθούν αυτόματα η διεύθυνση και οι συντεταγμένες. Η
            τοποθεσία στον χάρτη είναι προαιρετική.
          </p>
          {!readOnly && (
            <Suspense fallback={<Skeleton className="h-64 w-full sm:h-72" />}>
              <LocationPicker
                value={location}
                onSelect={handlePlaceSelect}
                onClear={() => change({ latitude: '', longitude: '' })}
              />
            </Suspense>
          )}
        </div>

        <FormField {...field('address')} label="Διεύθυνση" maxLength={EVENT_MAX_LENGTH.address} />
        <FormField {...field('city')} label="Πόλη" maxLength={EVENT_MAX_LENGTH.city} />
        <FormField {...field('country')} label="Χώρα" maxLength={EVENT_MAX_LENGTH.country} />
        <FormField {...field('capacity')} label="Συνολική χωρητικότητα" type="number" min={1} step={1} inputMode="numeric" />
        <FormField {...field('startDateTime')} label="Έναρξη" type="datetime-local" />
        <FormField {...field('endDateTime')} label="Λήξη" type="datetime-local" />

        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="event-description">Περιγραφή</Label>
          <Textarea
            id="event-description"
            name="description"
            value={values.description}
            onChange={handleChange}
            disabled={readOnly}
            rows={5}
            placeholder="Πες στο κοινό τι να περιμένει από την εκδήλωση…"
          />
        </div>
      </div>

      {!readOnly && (
        <Button type="submit" size="lg" className="h-10" disabled={isSubmitting}>
          {isSubmitting ? 'Αποθήκευση…' : submitLabel}
        </Button>
      )}
    </form>
  );
}
