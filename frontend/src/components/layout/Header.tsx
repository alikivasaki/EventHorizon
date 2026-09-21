import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/useAuth';
import { Logo } from './Logo';

export function Header() {
  const { isAuthenticated, isAdmin, logout } = useAuth();

  return (
    <header className="sticky top-0 z-40 h-16 border-b bg-background/90 backdrop-blur">
      <div className="mx-auto flex h-full max-w-6xl items-center justify-between px-4 sm:px-6">
        <Logo />
        <nav className="flex items-center gap-2">
          {isAuthenticated ? (
            <>
              {isAdmin && (
                <Button variant="ghost" asChild>
                  <Link to="/admin">Διαχείριση</Link>
                </Button>
              )}
              <Button variant="outline" onClick={logout}>
                Αποσύνδεση
              </Button>
            </>
          ) : (
            <>
              <Button variant="ghost" asChild>
                <Link to="/register">Εγγραφή</Link>
              </Button>
              <Button variant="outline" asChild>
                <Link to="/login">Σύνδεση</Link>
              </Button>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
