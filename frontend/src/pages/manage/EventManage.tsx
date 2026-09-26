import type { ReactNode } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CircleAlert, Eye, Info } from 'lucide-react';
import { EventStatusBadge } from '@/components/events/EventStatusBadge';
import { BookingsTable } from '@/components/manage/BookingsTable';
import { EventActions } from '@/components/manage/EventActions';
import { EventForm } from '@/components/manage/EventForm';
import { MediaManager } from '@/components/manage/MediaManager';
import { TicketTypesManager } from '@/components/manage/TicketTypesManager';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/hooks/useAuth';
import { useResource } from '@/hooks/useResource';
import { ApiError } from '@/services/api';
import { getEventBookings } from '@/services/bookingService';
import { getCategories } from '@/services/categoryService';
import { getEvent, updateEvent } from '@/services/eventService';
import { getTicketTypes } from '@/services/ticketTypeService';
import { eventToFormValues } from '@/utils/eventForm';
import { formatEventWhen } from '@/utils/event';
import Placeholder from '../Placeholder';

function Section({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <Card className="gap-4 p-5">
      <div className="space-y-1">
        <h2 className="text-lg font-semibold">{title}</h2>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </div>
      {children}
    </Card>
  );
}

function ManageSkeleton() {
  return (
    <div className="mx-auto max-w-4xl space-y-4 px-4 py-8 sm:px-6" aria-busy="true">
      <Skeleton className="h-5 w-40" />
      <Skeleton className="h-10 w-2/3" />
      <Skeleton className="h-96 w-full" />
    </div>
  );
}

// Διαχείριση μιας εκδήλωσης: στοιχεία, τύποι εισιτηρίων, φωτογραφίες, κρατήσεις, δημοσίευση/ακύρωση/διαγραφή
export default function EventManage() {
  const { eventID } = useParams<{ eventID: string }>();
  const navigate = useNavigate();
  const justCreated = (useLocation().state as { created?: boolean } | null)?.created === true;
  const { isProfileLoading, userID } = useAuth();

  const id = eventID ?? '';
  const event = useResource(`manage-event:${id}`, (signal) => getEvent(id, signal));
  const categories = useResource('categories', getCategories);
  const ticketTypes = useResource(`manage-ticket-types:${id}`, (signal) => getTicketTypes(id, signal));
  const bookings = useResource(`manage-bookings:${id}`, (signal) => getEventBookings(id, signal));

  if (event.error instanceof ApiError && event.error.status === 404) {
    return <Placeholder title="Η εκδήλωση δεν βρέθηκε" description="Ίσως έχει διαγραφεί ή το link δεν είναι σωστό." />;
  }
  if (event.error || categories.error) {
    return <Placeholder title="Κάτι πήγε στραβά" description="Δεν ήταν δυνατή η φόρτωση της εκδήλωσης. Δοκίμασε ξανά σε λίγο." />;
  }
  if (!event.data || !categories.data || isProfileLoading) return <ManageSkeleton />;

  const data = event.data;
  // Το GET /events/{id} είναι δημόσιο, οπότε ελέγχουμε εδώ ότι ο χρήστης είναι ο διοργανωτής
  if (userID !== data.organizerID) {
    return <Placeholder title="Δεν είσαι ο διοργανωτής" description="Μόνο ο διοργανωτής μιας εκδήλωσης μπορεί να τη διαχειριστεί." />;
  }

  const editable = data.status === 'DRAFT' || data.status === 'PUBLISHED';
  const reloadAll = () => {
    event.reload();
    ticketTypes.reload();
    bookings.reload();
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6">
      <div>
        <Button variant="ghost" size="sm" asChild className="-ml-2 mb-3">
          <Link to="/manage">
            <ArrowLeft aria-hidden />
            Οι εκδηλώσεις μου
          </Link>
        </Button>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-2xl font-semibold tracking-tight">{data.title}</h1>
              <EventStatusBadge status={data.status} />
            </div>
            <p className="text-sm text-muted-foreground">{formatEventWhen(data.startDateTime, data.endDateTime)}</p>
          </div>
          <Button variant="outline" asChild>
            <Link to={`/events/${encodeURIComponent(data.eventID)}`}>
              <Eye aria-hidden />
              Προβολή σελίδας
            </Link>
          </Button>
        </div>
      </div>

      {justCreated && data.status === 'DRAFT' && (
        <Alert role="status">
          <Info aria-hidden />
          <AlertDescription>
            Η εκδήλωση δημιουργήθηκε ως πρόχειρη. Πρόσθεσε τουλάχιστον έναν τύπο εισιτηρίου (και προαιρετικά
            φωτογραφίες) και μετά δημοσίευσέ τη από την ενότητα «Κατάσταση».
          </AlertDescription>
        </Alert>
      )}

      {ticketTypes.error && bookings.error && (
        <Alert variant="destructive">
          <CircleAlert aria-hidden />
          <AlertDescription>Δεν ήταν δυνατή η φόρτωση των εισιτηρίων και των κρατήσεων.</AlertDescription>
        </Alert>
      )}

      <Section title="Κατάσταση" description="Δημοσίευση, ακύρωση ή διαγραφή της εκδήλωσης.">
        <EventActions
          event={data}
          ticketTypeCount={ticketTypes.data?.length ?? 0}
          bookingCount={bookings.data?.length ?? 0}
          onChanged={reloadAll}
          onDeleted={() => navigate('/manage', { replace: true })}
        />
      </Section>

      <Section
        title="Στοιχεία εκδήλωσης"
        description={editable ? undefined : 'Η εκδήλωση είναι ακυρωμένη ή ολοκληρωμένη και δεν επιτρέπονται αλλαγές.'}
      >
        <EventForm
          key={data.eventID}
          categories={categories.data}
          initialValues={eventToFormValues(data, categories.data)}
          submitLabel="Αποθήκευση αλλαγών"
          readOnly={!editable}
          onSubmit={async (payload) => {
            await updateEvent(data.eventID, payload);
            reloadAll();
          }}
        />
      </Section>

      <Section title="Τύποι εισιτηρίων" description="Ορίζεις έναν ή περισσότερους τύπους, με τιμή και πλήθος.">
        <TicketTypesManager
          eventID={data.eventID}
          capacity={data.capacity}
          ticketTypes={ticketTypes.data ?? []}
          editable={editable}
          onChanged={reloadAll}
        />
      </Section>

      <Section title="Φωτογραφίες">
        <MediaManager eventID={data.eventID} editable={editable} />
      </Section>

      <Section title="Κρατήσεις" description="Οι κρατήσεις που έχουν υποβληθεί για την εκδήλωση.">
        <BookingsTable eventID={data.eventID} eventTitle={data.title} bookings={bookings.data ?? []} />
      </Section>
    </div>
  );
}
