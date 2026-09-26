import { CircleAlert } from 'lucide-react';
import { ProfileForm } from '@/components/profile/ProfileForm';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useResource } from '@/hooks/useResource';
import { getMyProfile } from '@/services/userService';

function ReadOnlyItem({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="space-y-0.5">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="font-medium">{value || '—'}</dd>
    </div>
  );
}

// Το προφίλ του συνδεδεμένου χρήστη: προβολή των στοιχείων και επεξεργασία όσων επιτρέπονται
export default function Profile() {
  const { data: profile, error, isLoading, reload } = useResource('my-profile', getMyProfile);

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-8 sm:px-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Το προφίλ μου</h1>
        <p className="text-muted-foreground">Τα στοιχεία του λογαριασμού σου.</p>
      </div>

      {error ? (
        <Alert variant="destructive">
          <CircleAlert aria-hidden />
          <AlertDescription>Δεν ήταν δυνατή η φόρτωση του προφίλ.</AlertDescription>
        </Alert>
      ) : isLoading || !profile ? (
        <div className="space-y-4" aria-busy="true">
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-96 w-full" />
        </div>
      ) : (
        <>
          <Card className="gap-4 p-5">
            <div className="space-y-1">
              <h2 className="text-lg font-semibold">Ταυτότητα</h2>
              <p className="text-sm text-muted-foreground">
                Αυτά τα στοιχεία δηλώθηκαν στην εγγραφή και δεν αλλάζουν από εδώ.
              </p>
            </div>
            <dl className="grid gap-4 sm:grid-cols-3">
              <ReadOnlyItem label="Όνομα" value={profile.name} />
              <ReadOnlyItem label="Επώνυμο" value={profile.surname} />
              <ReadOnlyItem label="ΑΦΜ" value={profile.vat} />
            </dl>
          </Card>

          <Card className="gap-4 p-5">
            <div className="space-y-1">
              <h2 className="text-lg font-semibold">Στοιχεία λογαριασμού και επικοινωνίας</h2>
              <p className="text-sm text-muted-foreground">Μπορείς να τα αλλάξεις όποτε θέλεις.</p>
            </div>
            <ProfileForm profile={profile} onSaved={reload} />
          </Card>
        </>
      )}
    </div>
  );
}
