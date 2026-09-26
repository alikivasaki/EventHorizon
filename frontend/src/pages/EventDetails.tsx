import { lazy, Suspense, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CalendarDays, ImageIcon, MapPin, MessageCircle } from 'lucide-react';
import { BookingPanel } from '@/components/events/BookingPanel';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useAsyncData } from '@/hooks/useAsyncData';
import { useAuth } from '@/hooks/useAuth';
import { ApiError } from '@/services/api';
import { getEvent } from '@/services/eventService';
import type { EventDetail } from '@/types/types';
import { formatEventAddress, formatEventWhen } from '@/utils/event';
import Placeholder from './Placeholder';

// Ο χάρτης (Leaflet) φορτώνει μόνο όταν η εκδήλωση έχει συντεταγμένες
const EventLocationMap = lazy(() =>
  import('@/components/map/EventLocationMap').then((m) => ({ default: m.EventLocationMap }))
);

// Ειδοποίηση για εκδηλώσεις που δεν είναι ενεργές (οι πρόχειρες φαίνονται μόνο στον διοργανωτή/διαχειριστή)
const STATUS_NOTICES: Record<string, string> = {
  DRAFT: 'Πρόχειρη εκδήλωση: δεν είναι ακόμα ορατή στο κοινό.',
  COMPLETED: 'Η εκδήλωση έχει ολοκληρωθεί.',
  CANCELLED: 'Η εκδήλωση ακυρώθηκε.',
};

function EventDetailsSkeleton() {
  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6" aria-busy="true">
      <Skeleton className="h-5 w-32" />
      <Skeleton className="aspect-21/9 w-full" />
      <Skeleton className="h-10 w-2/3" />
      <Skeleton className="h-24 w-full" />
    </div>
  );
}

function EventBody({ event }: { event: EventDetail }) {
  const cover = event.media?.[0];
  const when = formatEventWhen(event.startDateTime, event.endDateTime);
  const address = formatEventAddress(event);
  const notice = event.status ? STATUS_NOTICES[event.status] : undefined;
  const { isAuthenticated, isProfileLoading, userID } = useAuth();
  // Η επικοινωνία με τον διοργανωτή ανοίγει μετά την κράτηση (εκφώνηση, σημείο 10). Το justBooked καλύπτει
  // την κράτηση που μόλις έγινε σε αυτή τη σελίδα, πριν ξαναφορτωθεί η εκδήλωση.
  const [justBooked, setJustBooked] = useState(false);
  const canContactOrganizer =
    isAuthenticated &&
    !isProfileLoading &&
    event.organizerID !== null &&
    userID !== event.organizerID &&
    (event.hasBooked || justBooked);
  const hasLocation = event.latitude !== null && event.longitude !== null;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <Button variant="ghost" size="sm" asChild className="-ml-2 mb-4">
        <Link to="/events">
          <ArrowLeft aria-hidden />
          Όλες οι εκδηλώσεις
        </Link>
      </Button>

      <div className="grid gap-8 lg:grid-cols-[1fr_22rem]">
        <div className="min-w-0 space-y-8">
          <div className="aspect-21/9 w-full overflow-hidden rounded-xl bg-muted ring-1 ring-foreground/10">
            {cover ? (
              <img src={cover} alt="" className="size-full object-cover" />
            ) : (
              <div className="flex size-full items-center justify-center text-muted-foreground">
                <ImageIcon aria-hidden className="size-12" />
              </div>
            )}
          </div>

          <div className="space-y-4">
            {notice && (
              <p role="status" className="rounded-lg border border-primary/40 bg-primary/10 px-3 py-2 text-sm">
                {notice}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-2">
              {event.eventType && (
                <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-medium">
                  {event.eventType}
                </span>
              )}
              {event.categories.map((name) => (
                <Link
                  key={name}
                  to={`/events?category=${encodeURIComponent(name)}`}
                  className="rounded-full bg-primary/15 px-2.5 py-0.5 text-xs font-medium text-primary hover:bg-primary/25"
                >
                  {name}
                </Link>
              ))}
            </div>
            <h1 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
              {event.title}
            </h1>
            <ul className="space-y-2 text-sm sm:text-base">
              {when && (
                <li className="flex items-start gap-2">
                  <CalendarDays aria-hidden className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
                  {when}
                </li>
              )}
              {(event.venue || address) && (
                <li className="flex items-start gap-2">
                  <MapPin aria-hidden className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
                  <span>
                    {event.venue && <span className="font-medium">{event.venue}</span>}
                    {event.venue && address && <br />}
                    {address && <span className="text-muted-foreground">{address}</span>}
                  </span>
                </li>
              )}
            </ul>
          </div>

          {event.description && (
            <section className="space-y-2">
              <h2 className="text-xl font-semibold">Σχετικά με την εκδήλωση</h2>
              <p className="whitespace-pre-line text-muted-foreground">{event.description}</p>
            </section>
          )}

          {hasLocation && (
            <section className="space-y-3">
              <h2 className="text-xl font-semibold">Τοποθεσία</h2>
              <Suspense fallback={<Skeleton className="h-64 w-full sm:h-72" />}>
                <EventLocationMap
                  latitude={event.latitude!}
                  longitude={event.longitude!}
                  label={event.venue ?? address}
                />
              </Suspense>
            </section>
          )}
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <Card className="gap-4 p-4">
            <h2 className="text-lg font-semibold">Εισιτήρια</h2>
            <BookingPanel event={event} onBooked={() => setJustBooked(true)} />
            {canContactOrganizer && (
              <Button variant="outline" size="lg" className="h-10 w-full" asChild>
                <Link
                  to={`/messages/new/${encodeURIComponent(event.eventID)}/${encodeURIComponent(event.organizerID!)}`}
                  state={{ eventTitle: event.title, username: event.organizerUsername }}
                >
                  <MessageCircle aria-hidden />
                  Επικοινωνία με τον διοργανωτή
                </Link>
              </Button>
            )}
          </Card>
        </aside>
      </div>
    </div>
  );
}

export default function EventDetails() {
  const { eventID } = useParams<{ eventID: string }>();
  const { data, error, isLoading } = useAsyncData(eventID ? `event:${eventID}` : null, (signal) =>
    getEvent(eventID!, signal)
  );

  if (isLoading) return <EventDetailsSkeleton />;
  if (error instanceof ApiError && error.status === 404) {
    return (
      <Placeholder
        title="Η εκδήλωση δεν βρέθηκε"
        description="Ίσως έχει αφαιρεθεί ή το link δεν είναι σωστό."
      />
    );
  }
  if (error || !data) {
    return (
      <Placeholder
        title="Κάτι πήγε στραβά"
        description="Δεν ήταν δυνατή η φόρτωση της εκδήλωσης. Δοκίμασε ξανά σε λίγο."
      />
    );
  }
  return <EventBody event={data} />;
}
