import { NavLink, Navigate, Outlet } from 'react-router-dom';
import { FileDown, Shapes, Users, type LucideIcon } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/hooks/useAuth';
import { cn } from '@/lib/utils';

const NAV_ITEMS: { to: string; label: string; icon: LucideIcon; end?: boolean }[] = [
  { to: '/admin', label: 'Χρήστες', icon: Users, end: true },
  { to: '/admin/categories', label: 'Κατηγορίες', icon: Shapes },
  { to: '/admin/export', label: 'Εξαγωγή', icon: FileDown },
];

// Φρουρός + πλαίσιο του admin panel. Ο πραγματικός έλεγχος γίνεται στο backend (require_admin),
// εδώ απλώς δεν δείχνουμε τη σελίδα σε όσους δεν είναι διαχειριστές.
export function AdminLayout() {
  const { isAuthenticated, isProfileLoading, isAdmin } = useAuth();

  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (isProfileLoading) {
    return (
      <div className="mx-auto max-w-6xl space-y-4 px-4 py-8 sm:px-6">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }
  if (!isAdmin) return <Navigate to="/" replace />;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="mb-6 space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Πίνακας διαχείρισης</h1>
        <p className="text-muted-foreground">Διαχείριση χρηστών και κατηγοριών, και εξαγωγή των εκδηλώσεων της πλατφόρμας.</p>
      </div>

      <nav aria-label="Διαχείριση" className="mb-6 flex gap-1 border-b">
        {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              cn(
                '-mb-px flex items-center gap-2 border-b-2 px-3 py-2 text-sm font-medium transition-colors',
                isActive
                  ? 'border-primary text-foreground'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              )
            }
          >
            <Icon aria-hidden className="size-4" />
            {label}
          </NavLink>
        ))}
      </nav>

      <Outlet />
    </div>
  );
}
