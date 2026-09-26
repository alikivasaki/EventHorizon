import type { ComponentProps } from 'react';
import { Check, LoaderCircle, TriangleAlert } from 'lucide-react';
import type { AvailabilityStatus } from '@/hooks/useUsernameAvailability';
import { USERNAME_TAKEN_MESSAGE } from '@/utils/authErrors';
import { MAX_LENGTH } from '@/utils/validation';
import { FieldHelp } from './FieldHelp';
import { FormField } from './FormField';

type UsernameFieldProps = Pick<
  ComponentProps<typeof FormField>,
  'name' | 'value' | 'onChange' | 'error' | 'required'
> & {
  status: AvailabilityStatus;
  onRetry: () => void;
};

// Πεδίο ονόματος χρήστη με live έλεγχο διαθεσιμότητας (εγγραφή και προφίλ)
export function UsernameField({ status, onRetry, error, ...fieldProps }: UsernameFieldProps) {
  return (
    <FormField
      {...fieldProps}
      label="Όνομα χρήστη"
      autoComplete="username"
      maxLength={MAX_LENGTH.username}
      error={error ?? (status === 'taken' ? USERNAME_TAKEN_MESSAGE : undefined)}
      hint={
        status === 'checking' ? (
          <span className="flex items-center gap-1.5">
            <LoaderCircle aria-hidden className="size-4 animate-spin" /> Έλεγχος διαθεσιμότητας…
          </span>
        ) : status === 'available' ? (
          <span className="flex items-center gap-1.5 text-emerald-400">
            <Check aria-hidden className="size-4" /> Το όνομα χρήστη είναι διαθέσιμο
          </span>
        ) : status === 'unknown' ? (
          <span className="flex flex-wrap items-center gap-x-1.5 text-amber-400">
            <TriangleAlert aria-hidden className="size-4 shrink-0" />
            Δεν ήταν δυνατός ο έλεγχος διαθεσιμότητας.
            <button
              type="button"
              onClick={onRetry}
              className="rounded font-medium underline underline-offset-2 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              Δοκίμασε ξανά
            </button>
          </span>
        ) : (
          <FieldHelp>Τουλάχιστον 3 χαρακτήρες, χωρίς κενά</FieldHelp>
        )
      }
    />
  );
}
