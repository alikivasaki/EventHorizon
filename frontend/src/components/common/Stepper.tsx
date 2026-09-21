import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface StepperStep {
  id: string;
  label: string;
}

interface StepperProps {
  steps: StepperStep[];
  currentIndex: number;
  /** Πόσα βήματα έχουν ολοκληρωθεί (ελέγχθηκαν με "Συνέχεια"): τα βήματα πριν από αυτό το πλήθος */
  completedCount: number;
  /** Βήματα με σφάλματα (σημαίνονται με "!") */
  errorIndexes?: number[];
  /** Μέχρι ποιο βήμα επιτρέπεται να πατηθεί (για επιστροφή ή επανάληψη ολοκληρωμένων) */
  clickableUpTo?: number;
  onStepClick?: (index: number) => void;
}

// Ένδειξη προόδου με ονόματα βημάτων. Σε στενές οθόνες: "Βήμα 2 από 3 · Όνομα" + λεπτή μπάρα.
export function Stepper({
  steps,
  currentIndex,
  completedCount,
  errorIndexes = [],
  clickableUpTo = -1,
  onStepClick,
}: StepperProps) {
  const total = steps.length;

  return (
    <nav aria-label="Βήματα εγγραφής">
      {/* Στενές οθόνες */}
      <div className="space-y-2 sm:hidden">
        <p className="text-sm font-medium">
          Βήμα {currentIndex + 1} από {total}
          <span className="text-muted-foreground"> · {steps[currentIndex].label}</span>
        </p>
        <div
          role="progressbar"
          aria-valuemin={1}
          aria-valuemax={total}
          aria-valuenow={currentIndex + 1}
          aria-label="Πρόοδος εγγραφής"
          className="h-1.5 overflow-hidden rounded-full bg-muted"
        >
          <div
            className="h-full rounded-full bg-primary transition-all"
            style={{ width: `${((currentIndex + 1) / total) * 100}%` }}
          />
        </div>
      </div>

      {/* Οθόνες από sm και πάνω */}
      <ol className="hidden sm:flex">
        {steps.map((step, i) => {
          const isCurrent = i === currentIndex;
          const hasError = errorIndexes.includes(i);
          const isCompleted = i < completedCount && !isCurrent && !hasError;
          const isClickable = !!onStepClick && !isCurrent && i <= clickableUpTo;
          const isLast = i === total - 1;

          const circle = (
            <span
              className={cn(
                'relative z-10 flex size-8 items-center justify-center rounded-full border-2 text-sm font-medium transition-colors',
                hasError
                  ? 'border-destructive bg-background text-destructive'
                  : isCurrent
                    ? 'border-primary bg-primary text-primary-foreground'
                    : isCompleted
                      ? 'border-primary bg-[color-mix(in_oklab,var(--primary)_15%,var(--background))] text-primary'
                      : 'border-border bg-background text-muted-foreground'
              )}
            >
              {hasError ? '!' : isCompleted ? <Check aria-hidden className="size-4" /> : i + 1}
            </span>
          );
          const label = (
            <span
              className={cn(
                'text-sm',
                isCurrent ? 'font-medium text-foreground' : 'text-muted-foreground',
                hasError && 'text-destructive'
              )}
            >
              {step.label}
              {isCompleted && <span className="sr-only"> (ολοκληρώθηκε)</span>}
              {hasError && <span className="sr-only"> (χρειάζεται διόρθωση)</span>}
            </span>
          );
          const content = (
            <>
              {circle}
              {label}
            </>
          );

          return (
            <li
              key={step.id}
              aria-current={isCurrent ? 'step' : undefined}
              className="relative flex flex-1 justify-center"
            >
              {/* Γραμμή σύνδεσης προς το επόμενο βήμα */}
              {!isLast && (
                <span
                  aria-hidden
                  className={cn(
                    'absolute top-4 left-1/2 h-0.5 w-full -translate-y-1/2',
                    i < completedCount ? 'bg-primary' : 'bg-border'
                  )}
                />
              )}
              {isClickable ? (
                <button
                  type="button"
                  onClick={() => onStepClick(i)}
                  className="relative flex flex-col items-center gap-2 rounded-md px-2 outline-none hover:opacity-80 focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  {content}
                </button>
              ) : (
                <div className="relative flex flex-col items-center gap-2 px-2">{content}</div>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
