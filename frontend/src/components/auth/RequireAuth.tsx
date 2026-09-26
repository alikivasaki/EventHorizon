import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';

// Δείχνει τα child routes μόνο σε συνδεδεμένους χρήστες. Ο πραγματικός έλεγχος γίνεται στο backend (JWT),
// εδώ απλώς στέλνουμε τον επισκέπτη στη σύνδεση και μετά τον γυρνάμε πίσω (βλ. Login).
export function RequireAuth() {
  const { isAuthenticated } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return <Outlet />;
}
