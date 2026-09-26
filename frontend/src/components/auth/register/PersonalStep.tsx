import { LoaderCircle } from 'lucide-react';
import type { AvailabilityStatus } from '@/hooks/useUsernameAvailability';
import { EMAIL_INVALID_MESSAGE, EMAIL_TAKEN_MESSAGE } from '@/utils/authErrors';
import { MAX_LENGTH } from '@/utils/validation';
import { FormField } from '../FormField';
import { PhoneField } from '../PhoneField';
import { StepSection } from './StepSection';
import type { RegisterStepProps } from './types';

interface PersonalStepProps extends RegisterStepProps {
  emailStatus: AvailabilityStatus;
  onEmailBlur: () => void;
  onPhoneCountryChange: (iso: string) => void;
}

export function PersonalStep({
  headingRef,
  values,
  field,
  emailStatus,
  onEmailBlur,
  onPhoneCountryChange,
}: PersonalStepProps) {
  const email = field('email');

  return (
    <StepSection title="Προσωπικά στοιχεία" headingRef={headingRef}>
      <FormField
        {...field('name')}
        label="Όνομα"
        autoComplete="given-name"
        maxLength={MAX_LENGTH.name}
      />
      <FormField
        {...field('surname')}
        label="Επώνυμο"
        autoComplete="family-name"
        maxLength={MAX_LENGTH.name}
      />
      <FormField
        {...email}
        label="Email"
        type="email"
        autoComplete="email"
        maxLength={MAX_LENGTH.email}
        onBlur={onEmailBlur}
        error={
          email.error ??
          (emailStatus === 'taken'
            ? EMAIL_TAKEN_MESSAGE
            : emailStatus === 'invalid'
              ? EMAIL_INVALID_MESSAGE
              : undefined)
        }
        hint={
          emailStatus === 'checking' ? (
            <span className="flex items-center gap-1.5">
              <LoaderCircle aria-hidden className="size-4 animate-spin" /> Έλεγχος…
            </span>
          ) : undefined
        }
      />
      <PhoneField
        label="Τηλέφωνο επικοινωνίας"
        required={field('phone').required}
        countryIso={values.phoneCountry}
        onCountryChange={onPhoneCountryChange}
        value={values.phone}
        onChange={field('phone').onChange}
        error={field('phone').error}
      />
      <FormField
        {...field('vat')}
        label="ΑΦΜ"
        labelHint="(9 ψηφία)"
        inputMode="numeric"
        maxLength={MAX_LENGTH.vat}
      />
    </StepSection>
  );
}
