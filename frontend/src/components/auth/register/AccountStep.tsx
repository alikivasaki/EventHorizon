import { Check, LoaderCircle, TriangleAlert } from 'lucide-react';
import type { AvailabilityStatus } from '@/hooks/useUsernameAvailability';
import { USERNAME_TAKEN_MESSAGE } from '@/utils/authErrors';
import { MAX_LENGTH } from '@/utils/validation';
import { FieldHelp } from '../FieldHelp';
import { FormField } from '../FormField';
import { PasswordRequirements } from '../PasswordRequirements';
import { StepSection } from './StepSection';
import type { RegisterStepProps } from './types';

interface AccountStepProps extends RegisterStepProps {
  usernameStatus: AvailabilityStatus;
  onRetryUsername: () => void;
}

export function AccountStep({
  headingRef,
  values,
  field,
  usernameStatus,
  onRetryUsername,
}: AccountStepProps) {
  const username = field('username');

  return (
    <StepSection title="Στοιχεία λογαριασμού" headingRef={headingRef}>
      <div className="sm:col-span-2">
        <FormField
          {...username}
          label="Όνομα χρήστη"
          autoComplete="username"
          maxLength={MAX_LENGTH.username}
          error={
            username.error ?? (usernameStatus === 'taken' ? USERNAME_TAKEN_MESSAGE : undefined)
          }
          hint={
            usernameStatus === 'checking' ? (
              <span className="flex items-center gap-1.5">
                <LoaderCircle aria-hidden className="size-4 animate-spin" /> Έλεγχος διαθεσιμότητας…
              </span>
            ) : usernameStatus === 'available' ? (
              <span className="flex items-center gap-1.5 text-emerald-400">
                <Check aria-hidden className="size-4" /> Το όνομα χρήστη είναι διαθέσιμο
              </span>
            ) : usernameStatus === 'unknown' ? (
              <span className="flex flex-wrap items-center gap-x-1.5 text-amber-400">
                <TriangleAlert aria-hidden className="size-4 shrink-0" />
                Δεν ήταν δυνατός ο έλεγχος διαθεσιμότητας.
                <button
                  type="button"
                  onClick={onRetryUsername}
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
    </StepSection>
  );
}
