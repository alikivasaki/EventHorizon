import { Link } from 'react-router-dom';
import { Hourglass } from 'lucide-react';
import { AuthCard, AuthLayout } from '@/components/auth/AuthCard';
import { Button } from '@/components/ui/button';

// Εμφανίζεται μετά την επιτυχή εγγραφή: η αίτηση περιμένει έγκριση από τον διαχειριστή
export default function RegisterPending() {
  return (
    <AuthLayout>
      <AuthCard title="Η αίτησή σου εκκρεμεί" centered>
        <div className="flex flex-col items-center gap-4 text-center">
          <span className="flex size-14 items-center justify-center rounded-full bg-primary/15 text-primary">
            <Hourglass aria-hidden className="size-7" />
          </span>
          <p className="text-muted-foreground">
            Η εγγραφή σου καταχωρήθηκε. Ο διαχειριστής θα εξετάσει την αίτησή σου και θα μπορείς να
            συνδεθείς μόλις εγκριθεί.
          </p>
          <Button asChild variant="outline">
            <Link to="/">Επιστροφή στην αρχική</Link>
          </Button>
        </div>
      </AuthCard>
    </AuthLayout>
  );
}
