import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/hooks/useAuth';

// Δείχνει τα child routes μόνο σε συνδεδεμένους χρήστες (διοργανωτές/συμμετέχοντες). Ο επισκέπτης πηγαίνει στη
// σύνδεση και μετά γυρνάει πίσω (βλ. Login). Ο διαχειριστής δεν έχει αυτές τις λειτουργίες, οπότε πηγαίνει στη
// σελίδα διαχείρισης. Ο πραγματικός έλεγχος γίνεται στο backend (JWT), εδώ απλώς δεν δείχνουμε τις σελίδες.
export function RequireAuth() {
  const { isAuthenticated, isProfileLoading, isAdmin } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  // Το προφίλ (και άρα ο ρόλος) δεν έχει φορτώσει ακόμα
  if (isProfileLoading) {
    return (
      <div className="mx-auto max-w-3xl space-y-4 px-4 py-8 sm:px-6" aria-busy="true">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }
  if (isAdmin) return <Navigate to="/admin" replace />;
  return <Outlet />;
}
