import { Link, Navigate } from 'react-router-dom';
import { AuthCard, AuthLayout } from '@/components/auth/AuthCard';
import { LoginForm } from '@/components/auth/LoginForm';
import { useAuth } from '@/hooks/useAuth';

export default function Login() {
  const { isAuthenticated } = useAuth();
  if (isAuthenticated) return <Navigate to="/" replace />;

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
