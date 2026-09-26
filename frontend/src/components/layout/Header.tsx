import { Link } from 'react-router-dom';
import { CalendarCog, MessageSquare, Ticket, UserRound } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/useAuth';
import { useUnreadMessages } from '@/hooks/useUnreadMessages';
import { Logo } from './Logo';

export function Header() {
  const { isAuthenticated, isProfileLoading, isAdmin, logout } = useAuth();
  // Ο διαχειριστής δεν διοργανώνει, δεν κάνει κρατήσεις και δεν στέλνει μηνύματα: βλέπει μόνο τη διαχείριση της
  // εφαρμογής και την πλοήγηση στις εκδηλώσεις. Μέχρι να φορτωθεί το προφίλ δεν δείχνουμε συνδέσμους ρόλου.
  const isUser = isAuthenticated && !isProfileLoading && !isAdmin;
  const unread = useUnreadMessages(isUser);

  return (
    <header className="sticky top-0 z-40 h-16 border-b bg-background/90 backdrop-blur">
      <div className="mx-auto flex h-full max-w-6xl items-center justify-between px-4 sm:px-6">
        <Logo />
        <nav className="flex items-center gap-2">
          {isAuthenticated ? (
            <>
              <Button variant="ghost" asChild>
                <Link to="/events">Εκδηλώσεις</Link>
              </Button>
              {isAdmin && (
                <Button variant="ghost" asChild>
                  <Link to="/admin">Διαχείριση</Link>
                </Button>
              )}
              {isUser && (
                <>
                  <Button variant="ghost" asChild>
                    <Link to="/manage" aria-label="Οι εκδηλώσεις μου">
                      <CalendarCog aria-hidden />
                      <span className="hidden sm:inline">Οι εκδηλώσεις μου</span>
                    </Link>
                  </Button>
                  <Button variant="ghost" asChild>
                    <Link to="/bookings" aria-label="Οι κρατήσεις μου">
                      <Ticket aria-hidden />
                      <span className="hidden sm:inline">Οι κρατήσεις μου</span>
                    </Link>
                  </Button>
                  <Button variant="ghost" asChild>
                    <Link
                      to="/messages"
                      aria-label={unread > 0 ? `Μηνύματα, ${unread} αδιάβαστα` : 'Μηνύματα'}
                    >
                      <MessageSquare aria-hidden />
                      <span className="hidden sm:inline">Μηνύματα</span>
                      {unread > 0 && (
                        <span className="min-w-5 rounded-full bg-primary px-1.5 text-center text-xs leading-5 font-medium text-primary-foreground">
                          {unread > 99 ? '99+' : unread}
                        </span>
                      )}
                    </Link>
                  </Button>
                  <Button variant="ghost" asChild>
                    <Link to="/profile" aria-label="Το προφίλ μου">
                      <UserRound aria-hidden />
                      <span className="hidden sm:inline">Προφίλ</span>
                    </Link>
                  </Button>
                </>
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
