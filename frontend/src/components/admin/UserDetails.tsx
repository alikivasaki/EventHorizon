import { CircleAlert } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { useAsyncData } from '@/hooks/useAsyncData';
import { getAdminUser } from '@/services/adminService';

const EMPTY = '—';

// Οι λεπτομέρειες φορτώνονται μόνο όταν ανοίξει η γραμμή του χρήστη
export function UserDetails({ userID }: { userID: string }) {
  const { data: user, error, isLoading } = useAsyncData(userID, (signal) =>
    getAdminUser(userID, signal)
  );

  if (isLoading) return <Skeleton className="h-20 w-full" />;
  if (error || !user) {
    return (
      <Alert variant="destructive">
        <CircleAlert aria-hidden />
        <AlertDescription>Δεν ήταν δυνατή η φόρτωση των στοιχείων του χρήστη.</AlertDescription>
      </Alert>
    );
  }

  const fields: [string, string | null][] = [
    ['ΑΦΜ', user.vat],
    ['Τηλέφωνο', user.phone],
    ['Χώρα', user.country],
    ['Πόλη', user.city],
    ['Διεύθυνση', user.address],
    [
      'Συντεταγμένες',
      user.geolocation
        ? `${user.geolocation.latitude.toFixed(5)}, ${user.geolocation.longtitude.toFixed(5)}`
        : null,
    ],
  ];

  return (
    <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
      {fields.map(([label, value]) => (
        <div key={label}>
          <dt className="text-xs text-muted-foreground">{label}</dt>
          <dd className="text-sm break-words">{value || EMPTY}</dd>
        </div>
      ))}
    </dl>
  );
}
