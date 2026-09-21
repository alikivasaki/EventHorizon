import { lazy, Suspense } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import type { PlaceResult } from '@/types/types';
import { MAX_LENGTH } from '@/utils/validation';
import { FormField } from '../FormField';
import { StepSection } from './StepSection';
import type { RegisterStepProps } from './types';

// Ο χάρτης (Leaflet) φορτώνει μόνο όταν ο χρήστης φτάσει σε αυτό το βήμα
const LocationPicker = lazy(() =>
  import('@/components/map/LocationPicker').then((m) => ({ default: m.LocationPicker }))
);

interface AddressStepProps extends RegisterStepProps {
  onPlaceSelect: (place: PlaceResult) => void;
  onClearLocation: () => void;
}

export function AddressStep({
  headingRef,
  values,
  field,
  onPlaceSelect,
  onClearLocation,
}: AddressStepProps) {
  const location =
    values.latitude && values.longitude
      ? { latitude: Number(values.latitude), longitude: Number(values.longitude) }
      : null;

  return (
    <StepSection title="Διεύθυνση και τοποθεσία" headingRef={headingRef}>
      <div className="space-y-2 sm:col-span-2">
        <p className="text-sm text-muted-foreground">
          Βρες τη διεύθυνσή σου στον χάρτη και θα συμπληρωθούν αυτόματα τα πεδία παρακάτω. Η
          τοποθεσία στον χάρτη είναι προαιρετική.
        </p>
        <Suspense fallback={<Skeleton className="h-64 w-full sm:h-72" />}>
          <LocationPicker value={location} onSelect={onPlaceSelect} onClear={onClearLocation} />
        </Suspense>
      </div>
      <FormField
        {...field('country')}
        label="Χώρα"
        autoComplete="country-name"
        maxLength={MAX_LENGTH.country}
      />
      <FormField
        {...field('city')}
        label="Πόλη"
        autoComplete="address-level2"
        maxLength={MAX_LENGTH.city}
      />
      <div className="sm:col-span-2">
        <FormField
          {...field('address')}
          label="Διεύθυνση"
          autoComplete="street-address"
          maxLength={MAX_LENGTH.address}
        />
      </div>
    </StepSection>
  );
}
