import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, CircleAlert, MessageSquare, Ticket } from 'lucide-react';
import { BookingStatusBadge } from '@/components/bookings/BookingStatusBadge';
import { EventStatusBadge } from '@/components/events/EventStatusBadge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useAsyncData } from '@/hooks/useAsyncData';
import { getMyBookings } from '@/services/bookingService';
import type { Booking } from '@/types/types';
import { formatEventWhen, formatPrice } from '@/utils/event';

const bookedAtFormat = new Intl.DateTimeFormat('el-GR', { dateStyle: 'medium', timeStyle: 'short' });

// Επερχόμενη = ενεργή κράτηση για εκδήλωση που δεν έχει ολοκληρωθεί ή ακυρωθεί
const isUpcoming = (b: Booking) =>
  b.status !== 'CANCELLED' && b.eventStatus !== 'COMPLETED' && b.eventStatus !== 'CANCELLED';

function BookingCard({ booking: b }: { booking: Booking }) {
  const eventPath = `/events/${encodeURIComponent(b.eventID)}`;
  return (
    <Card className="gap-3 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-semibold">
              <Link to={eventPath} className="hover:underline">
                {b.eventTitle ?? 'Εκδήλωση'}
              </Link>
            </h3>
            {(b.eventStatus === 'COMPLETED' || b.eventStatus === 'CANCELLED') && <EventStatusBadge status={b.eventStatus} />}
          </div>
          {b.eventStartDateTime && (
            <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <CalendarDays aria-hidden className="size-4 shrink-0" />
              {formatEventWhen(b.eventStartDateTime, null)}
            </p>
          )}
        </div>
        <BookingStatusBadge status={b.status} />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-3">
        <div className="space-y-0.5 text-sm">
          <p className="flex items-center gap-1.5">
            <Ticket aria-hidden className="size-4 text-muted-foreground" />
            <span className="font-medium">
              {b.numberOfTickets} × {b.ticketTypeName ?? 'Εισιτήριο'}
            </span>
            <span className="text-muted-foreground">· {formatPrice(b.totalCost) || formatPrice(0)}</span>
          </p>
          <p className="text-xs text-muted-foreground">Κράτηση: {bookedAtFormat.format(new Date(b.time))}</p>
        </div>
        <div className="flex gap-2">
          {b.eventOrganizerID && (
            <Button size="sm" variant="outline" asChild>
              <Link
                to={`/messages/new/${encodeURIComponent(b.eventID)}/${encodeURIComponent(b.eventOrganizerID)}`}
                state={{ eventTitle: b.eventTitle, username: b.eventOrganizerUsername }}
              >
                <MessageSquare aria-hidden />
                Μήνυμα στον διοργανωτή
              </Link>
            </Button>
          )}
          <Button size="sm" asChild>
            <Link to={eventPath}>Προβολή εκδήλωσης</Link>
          </Button>
        </div>
      </div>
    </Card>
  );
}

function Group({ title, bookings }: { title: string; bookings: Booking[] }) {
  if (bookings.length === 0) return null;
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold">
        {title} <span className="text-sm font-normal text-muted-foreground">({bookings.length})</span>
      </h2>
      <ul className="space-y-3">
        {bookings.map((b) => (
          <li key={b.bookingID}>
            <BookingCard booking={b} />
          </li>
        ))}
      </ul>
    </section>
  );
}

// Οι κρατήσεις του συνδεδεμένου χρήστη ως συμμετέχοντα
export default function MyBookings() {
  const { data, error, isLoading } = useAsyncData('my-bookings', getMyBookings);

  const { upcoming, past } = useMemo(() => {
    const all = data ?? [];
    return {
      // Οι επερχόμενες με πρώτη την πιο κοντινή εκδήλωση, οι παλαιότερες με πρώτη την πιο πρόσφατη κράτηση
      upcoming: all
        .filter(isUpcoming)
        .sort((a, b) => (a.eventStartDateTime ?? '').localeCompare(b.eventStartDateTime ?? '')),
      past: all.filter((b) => !isUpcoming(b)),
    };
  }, [data]);

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <div className="mb-6 space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Οι κρατήσεις μου</h1>
        <p className="text-muted-foreground">Τα εισιτήρια που έχεις κλείσει.</p>
      </div>

      {error ? (
        <Alert variant="destructive">
          <CircleAlert aria-hidden />
          <AlertDescription>Δεν ήταν δυνατή η φόρτωση των κρατήσεων.</AlertDescription>
        </Alert>
      ) : isLoading ? (
        <div className="space-y-3" aria-busy="true">
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} className="h-28 w-full" />
          ))}
        </div>
      ) : !data || data.length === 0 ? (
        <Card className="items-center gap-3 p-10 text-center">
          <Ticket aria-hidden className="size-10 text-muted-foreground" />
          <p className="text-muted-foreground">Δεν έχεις κάνει ακόμα καμία κράτηση.</p>
          <Button asChild>
            <Link to="/events">Δες τις εκδηλώσεις</Link>
          </Button>
        </Card>
      ) : (
        <div className="space-y-8">
          <Group title="Επερχόμενες" bookings={upcoming} />
          <Group title="Παλαιότερες και ακυρωμένες" bookings={past} />
        </div>
      )}
    </div>
  );
}
