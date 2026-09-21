import type { ReactNode } from 'react';

// Αχνό κείμενο βοήθειας (π.χ. "(9 ψηφία)", "(προαιρετικό)"). Τα μηνύματα κατάστασης
// (έλεγχος, διαθέσιμο, σφάλμα) έχουν δικά τους χρώματα και δεν το χρησιμοποιούν.
export function FieldHelp({ children }: { children: ReactNode }) {
  return <span className="font-normal text-muted-foreground/75">{children}</span>;
}
