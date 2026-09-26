import type { AvailabilityStatus } from '@/hooks/useUsernameAvailability';
import { FormField } from '../FormField';
import { PasswordRequirements } from '../PasswordRequirements';
import { UsernameField } from '../UsernameField';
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
        <UsernameField {...username} status={usernameStatus} onRetry={onRetryUsername} />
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
