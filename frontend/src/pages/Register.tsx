import { Link, Navigate } from 'react-router-dom';
import { AuthCard } from '@/components/auth/AuthCard';
import { RegisterForm } from '@/components/auth/RegisterForm';
import { useAuth } from '@/hooks/useAuth';

export default function Register() {
  const { isAuthenticated } = useAuth();
  if (isAuthenticated) return <Navigate to="/" replace />;

  return (
    <AuthCard
      wide
      title="Δημιουργία λογαριασμού"
      description="Συμπλήρωσε τα στοιχεία σου. Η εγγραφή ολοκληρώνεται μόλις την εγκρίνει ο διαχειριστής."
      footer={
        <>
          Έχεις ήδη λογαριασμό;{' '}
          <Link to="/login" className="font-medium text-primary hover:underline">
            Σύνδεση
          </Link>
        </>
      }
    >
      <RegisterForm />
    </AuthCard>
  );
}
