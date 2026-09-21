import { useId, useState, type ComponentProps, type ReactNode } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { FieldHelp } from './FieldHelp';

interface FormFieldProps extends Omit<ComponentProps<'input'>, 'id'> {
  name: string;
  label: string;
  /** Αχνή βοήθεια δίπλα στο label, π.χ. "(9 ψηφία)" */
  labelHint?: string;
  error?: string;
  hint?: ReactNode;
}

// Label + Input + μήνυμα σφάλματος. Τα type="password" παίρνουν κουμπί εμφάνισης/απόκρυψης.
export function FormField({
  name,
  label,
  labelHint,
  error,
  hint,
  type,
  ...inputProps
}: FormFieldProps) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const isPassword = type === 'password';
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;

  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>
        {label}
        {labelHint && <FieldHelp>{labelHint}</FieldHelp>}
        {inputProps.required && (
          <span aria-hidden className="text-destructive">
            *
          </span>
        )}
      </Label>
      <div className="relative">
        <Input
          {...inputProps}
          id={id}
          name={name}
          type={isPassword && visible ? 'text' : type}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={isPassword ? 'h-10 pr-10' : 'h-10'}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            aria-label={visible ? 'Απόκρυψη κωδικού' : 'Εμφάνιση κωδικού'}
            className="absolute top-1/2 right-2 -translate-y-1/2 rounded-md p-1 text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            {visible ? (
              <EyeOff aria-hidden className="size-4" />
            ) : (
              <Eye aria-hidden className="size-4" />
            )}
          </button>
        )}
      </div>
      {error ? (
        <p id={`${id}-error`} className="text-sm text-destructive">
          {error}
        </p>
      ) : (
        hint && (
          <p id={`${id}-hint`} className="text-sm text-muted-foreground">
            {hint}
          </p>
        )
      )}
    </div>
  );
}
