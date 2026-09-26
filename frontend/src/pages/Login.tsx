import { Link, Navigate, useLocation } from 'react-router-dom';
import { AuthCard, AuthLayout } from '@/components/auth/AuthCard';
import { LoginForm } from '@/components/auth/LoginForm';
import { useAuth } from '@/hooks/useAuth';

export default function Login() {
  const { isAuthenticated, isProfileLoading, isAdmin } = useAuth();
  // Το RequireAuth (και το κουμπί "Ρώτα τον διοργανωτή") στέλνουν το path που ζήτησε ο χρήστης
  const from = (useLocation().state as { from?: unknown } | null)?.from;
  const returnTo = typeof from === 'string' && from.startsWith('/') ? from : null;
  // Περιμένουμε το προφίλ για να ξέρουμε πού θα πάει ο χρήστης (admin -> /admin)
  if (isAuthenticated && isProfileLoading) return null;
  if (isAuthenticated) return <Navigate to={returnTo ?? (isAdmin ? '/admin' : '/')} replace />;

  return (
    <AuthLayout>
      <AuthCard
        title="Καλώς ήρθες ξανά"
        description="Συνδέσου για να κλείσεις εισιτήρια και να διαχειριστείς τις εκδηλώσεις σου."
        footer={
          <>
            Δεν έχεις λογαριασμό;{' '}
            <Link to="/register" className="font-medium text-primary hover:underline">
              Εγγραφή
            </Link>
          </>
        }
      >
        <LoginForm />
      </AuthCard>
    </AuthLayout>
  );
}
