import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, CircleAlert } from 'lucide-react';
import { EventForm } from '@/components/manage/EventForm';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useAsyncData } from '@/hooks/useAsyncData';
import { getCategories } from '@/services/categoryService';
import { createEvent } from '@/services/eventService';
import { EMPTY_EVENT_FORM } from '@/utils/eventForm';

export default function EventCreate() {
  const navigate = useNavigate();
  const { data: categories, error, isLoading } = useAsyncData('categories', getCategories);

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <Button variant="ghost" size="sm" asChild className="-ml-2 mb-4">
        <Link to="/manage">
          <ArrowLeft aria-hidden />
          Οι εκδηλώσεις μου
        </Link>
      </Button>
      <div className="mb-6 space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Νέα εκδήλωση</h1>
        <p className="text-muted-foreground">
          Συμπλήρωσε τα στοιχεία της εκδήλωσης και τους τύπους εισιτηρίων της. Στο επόμενο βήμα μπορείς να προσθέσεις
          φωτογραφίες και να τη δημοσιεύσεις.
        </p>
      </div>

      <Card className="p-5">
        {error ? (
          <Alert variant="destructive">
            <CircleAlert aria-hidden />
            <AlertDescription>Δεν ήταν δυνατή η φόρτωση των κατηγοριών.</AlertDescription>
          </Alert>
        ) : isLoading || !categories ? (
          <div className="space-y-3" aria-busy="true">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-40 w-full" />
          </div>
        ) : (
          <EventForm
            categories={categories}
            initialValues={EMPTY_EVENT_FORM}
            submitLabel="Δημιουργία εκδήλωσης"
            withTicketTypes
            onSubmit={async (payload, ticketTypes) => {
              const created = await createEvent({ ...payload, ticketTypes });
              navigate(`/manage/${encodeURIComponent(created.eventID)}`, { state: { created: true } });
            }}
          />
        )}
      </Card>
    </div>
  );
}
