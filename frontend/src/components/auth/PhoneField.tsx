import { useId, type ChangeEventHandler } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { FieldHelp } from './FieldHelp';
import { COUNTRY_CODES, dialCodeOf, flagOf } from '@/utils/countryCodes';
import { MAX_LENGTH } from '@/utils/validation';

interface PhoneFieldProps {
  label: string;
  labelHint?: string;
  countryIso: string;
  onCountryChange: (iso: string) => void;
  value: string;
  onChange?: ChangeEventHandler<HTMLInputElement>;
  error?: string;
  required?: boolean;
}

// Τηλέφωνο με επιλογή κωδικού χώρας μπροστά. Στη βάση αποθηκεύεται ως "<κωδικός> <αριθμός>".
export function PhoneField({
  label,
  labelHint,
  countryIso,
  onCountryChange,
  value,
  onChange,
  error,
  required,
}: PhoneFieldProps) {
  const id = useId();
  const dial = dialCodeOf(countryIso);

  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>
        {label}
        {labelHint && <FieldHelp>{labelHint}</FieldHelp>}
        {required && (
          <span aria-hidden className="text-destructive">
            *
          </span>
        )}
      </Label>
      <div className="flex gap-2">
        <Select value={countryIso} onValueChange={onCountryChange}>
          <SelectTrigger
            aria-label="Κωδικός χώρας"
            className="h-10 w-28 shrink-0 data-[size=default]:h-10"
          >
            <SelectValue>
              {flagOf(countryIso)} {dial}
            </SelectValue>
          </SelectTrigger>
          <SelectContent className="max-h-72">
            {COUNTRY_CODES.map((country) => (
              <SelectItem key={country.iso} value={country.iso}>
                {flagOf(country.iso)} {country.name} ({country.dial})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Input
          id={id}
          name="phone"
          type="tel"
          required={required}
          inputMode="tel"
          autoComplete="tel-national"
          value={value}
          onChange={onChange}
          maxLength={MAX_LENGTH.phone - dial.length - 1}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          className="h-10 min-w-0 flex-1"
        />
      </div>
      {error && (
        <p id={`${id}-error`} className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
