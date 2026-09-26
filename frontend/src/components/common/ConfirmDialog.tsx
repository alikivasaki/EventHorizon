import { useState, type ReactNode } from 'react';
import { LoaderCircle } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { describeApiError } from '@/utils/apiErrors';

interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: ReactNode;
  /** Επιπλέον περιεχόμενο κάτω από την περιγραφή (π.χ. προαιρετικό πεδίο κειμένου) */
  extra?: ReactNode;
  confirmLabel: string;
  /** Κόκκινο κουμπί για ενέργειες που δεν αναιρούνται */
  destructive?: boolean;
  /** Αν πετάξει σφάλμα, το παράθυρο μένει ανοιχτό και δείχνει το μήνυμα. Αλλιώς κλείνει. */
  onConfirm: () => Promise<void>;
}

// Παράθυρο επιβεβαίωσης για ενέργειες που δεν αναιρούνται (κράτηση, ακύρωση, διαγραφή)
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  extra,
  confirmLabel,
  destructive = false,
  onConfirm,
}: ConfirmDialogProps) {
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleOpenChange = (next: boolean) => {
    if (isPending) return; // όσο τρέχει το αίτημα δεν κλείνει
    if (!next) setError(null);
    onOpenChange(next);
  };

  const confirm = async () => {
    setIsPending(true);
    setError(null);
    try {
      await onConfirm();
      onOpenChange(false);
    } catch (err) {
      setError(describeApiError(err));
    } finally {
      setIsPending(false);
    }
  };

  return (
    <AlertDialog open={open} onOpenChange={handleOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div>{description}</div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        {extra}
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel asChild>
            <Button variant="outline" disabled={isPending}>
              Άκυρο
            </Button>
          </AlertDialogCancel>
          {/* Όχι AlertDialogAction: θα έκλεινε το παράθυρο πριν τελειώσει το αίτημα */}
          <Button
            variant={destructive ? 'destructive' : 'default'}
            onClick={() => void confirm()}
            disabled={isPending}
          >
            {isPending && <LoaderCircle aria-hidden className="animate-spin" />}
            {confirmLabel}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
