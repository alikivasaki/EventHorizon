import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CircleCheck, Minus, Plus, Settings2, Ticket } from 'lucide-react';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { TicketTypesList } from '@/components/events/TicketTypesList';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/useAuth';
import { cn } from '@/lib/utils';
import { createBooking } from '@/services/bookingService';
import type { Booking, EventDetail, TicketType } from '@/types/types';
import { formatPrice } from '@/utils/event';

const NOT_BOOKABLE_NOTICES: Record<string, string> = {
  COMPLETED: 'Η εκδήλωση έχει ολοκληρωθεί και δεν δέχεται κρατήσεις.',
  CANCELLED: 'Η εκδήλωση ακυρώθηκε και δεν δέχεται κρατήσεις.',
  DRAFT: 'Η εκδήλωση δεν έχει δημοσιευτεί ακόμα.',
};

const formatTotal = (amount: number) => formatPrice(amount) || formatPrice(0);

interface Confirmation {
  booking: Booking;
  ticketTypeName: string;
}

// Εισιτήρια της εκδήλωσης: λίστα για όλους, και φόρμα κράτησης με επιβεβαίωση για εγγεγραμμένους χρήστες
export function BookingPanel({ event, onBooked }: { event: EventDetail; onBooked?: () => void }) {
  const { isAuthenticated, isProfileLoading, isAdmin, userID } = useAuth();
  // Τοπικό αντίγραφο, ώστε μετά από κράτηση να φαίνονται αμέσως τα νέα διαθέσιμα
  const [ticketTypes, setTicketTypes] = useState<TicketType[]>(event.ticketTypes);
  const [selectedID, setSelectedID] = useState<string | null>(
    () => event.ticketTypes.find((t) => (t.available ?? 0) > 0)?.ticketTypeID ?? null
  );
  const [quantity, setQuantity] = useState(1);
  const [isConfirming, setIsConfirming] = useState(false);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);

  if (event.status !== 'PUBLISHED') {
    return (
      <>
        <TicketTypesList ticketTypes={ticketTypes} />
        {event.status && (
          <p className="text-center text-sm text-muted-foreground">
            {NOT_BOOKABLE_NOTICES[event.status]}
          </p>
        )}
      </>
    );
  }

  // Ο διαχειριστής της εφαρμογής δεν κάνει κρατήσεις
  if (isAdmin) {
    return (
      <>
        <TicketTypesList ticketTypes={ticketTypes} />
        <p className="text-center text-sm text-muted-foreground">Οι κρατήσεις γίνονται από τους χρήστες της εφαρμογής.</p>
      </>
    );
  }

  // Ο διοργανωτής διαχειρίζεται την εκδήλωση, δεν κάνει κράτηση σε αυτήν
  if (isAuthenticated && !isProfileLoading && userID === event.organizerID) {
    return (
      <>
        <TicketTypesList ticketTypes={ticketTypes} />
        <Button variant="outline" size="lg" className="h-10 w-full" asChild>
          <Link to={`/manage/${encodeURIComponent(event.eventID)}`}>
            <Settings2 aria-hidden />
            Διαχείριση εκδήλωσης
          </Link>
        </Button>
      </>
    );
  }

  const selected = ticketTypes.find((t) => t.ticketTypeID === selectedID) ?? null;
  const maxQuantity = selected?.available ?? 0;
  const total = (selected?.price ?? 0) * quantity;
  const soldOut = ticketTypes.length > 0 && ticketTypes.every((t) => (t.available ?? 0) <= 0);

  const select = (ticketTypeID: string) => {
    setSelectedID(ticketTypeID);
    setQuantity(1);
  };

  const submit = async () => {
    if (!selected) return;
    const booking = await createBooking(event.eventID, selected.ticketTypeID, quantity);
    setTicketTypes((prev) =>
      prev.map((t) =>
        t.ticketTypeID === selected.ticketTypeID
          ? { ...t, available: Math.max((t.available ?? 0) - quantity, 0) }
          : t
      )
    );
    setConfirmation({ booking, ticketTypeName: selected.name ?? '' });
    onBooked?.();
    setQuantity(1);
  };

  if (confirmation) {
    const { booking, ticketTypeName } = confirmation;
    return (
      <div className="space-y-3">
        <Alert role="status">
          <CircleCheck aria-hidden />
          <AlertTitle>Η κράτησή σου ολοκληρώθηκε</AlertTitle>
          <AlertDescription>
            {booking.numberOfTickets} × {ticketTypeName} · {formatTotal(booking.totalCost)}
          </AlertDescription>
        </Alert>
        <Button variant="ghost" className="w-full" onClick={() => setConfirmation(null)}>
          Νέα κράτηση
        </Button>
      </div>
    );
  }

  if (ticketTypes.length === 0) {
    return <p className="text-sm text-muted-foreground">Δεν έχουν οριστεί ακόμα εισιτήρια.</p>;
  }

  return (
    <div className="space-y-4">
      <fieldset className="space-y-2">
        <legend className="sr-only">Τύπος εισιτηρίου</legend>
        {ticketTypes.map((t) => {
          const available = t.available ?? 0;
          const checked = t.ticketTypeID === selectedID;
          return (
            <label
              key={t.ticketTypeID}
              className={cn(
                'flex cursor-pointer items-center justify-between gap-3 rounded-lg border p-3 transition-colors has-focus-visible:ring-3 has-focus-visible:ring-ring/50',
                checked ? 'border-primary bg-primary/10' : 'hover:bg-muted/50',
                available <= 0 && 'cursor-not-allowed opacity-50 hover:bg-transparent'
              )}
            >
              <span className="flex min-w-0 items-center gap-3">
                <input
                  type="radio"
                  name="ticketType"
                  className="sr-only"
                  checked={checked}
                  disabled={available <= 0}
                  onChange={() => select(t.ticketTypeID)}
                />
                <Ticket aria-hidden className="size-5 shrink-0 text-muted-foreground" />
                <span className="min-w-0">
                  <span className="block truncate font-medium">{t.name}</span>
                  <span className="block text-xs text-muted-foreground">
                    {available <= 0 ? 'Εξαντλήθηκε' : `${available} διαθέσιμα`}
                  </span>
                </span>
              </span>
              <span className="font-semibold whitespace-nowrap tabular-nums">{formatPrice(t.price)}</span>
            </label>
          );
        })}
      </fieldset>

      {soldOut ? (
        <p className="text-center text-sm text-muted-foreground">Τα εισιτήρια εξαντλήθηκαν.</p>
      ) : (
        <>
          <div className="flex items-center justify-between gap-3">
            <span id="quantity-label" className="text-sm font-medium">
              Πλήθος εισιτηρίων
            </span>
            <div role="group" aria-labelledby="quantity-label" className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label="Ένα εισιτήριο λιγότερο"
                disabled={quantity <= 1}
                onClick={() => setQuantity((q) => Math.max(q - 1, 1))}
              >
                <Minus aria-hidden />
              </Button>
              <span className="w-8 text-center font-semibold tabular-nums" aria-live="polite">
                {quantity}
              </span>
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label="Ένα εισιτήριο περισσότερο"
                disabled={quantity >= maxQuantity}
                onClick={() => setQuantity((q) => Math.min(q + 1, maxQuantity))}
              >
                <Plus aria-hidden />
              </Button>
            </div>
          </div>

          <p className="flex items-baseline justify-between border-t pt-3">
            <span className="text-sm text-muted-foreground">Σύνολο</span>
            <span className="text-lg font-semibold tabular-nums">{formatTotal(total)}</span>
          </p>

          {isAuthenticated ? (
            <Button
              size="lg"
              className="h-10 w-full"
              disabled={!selected || maxQuantity < 1}
              onClick={() => setIsConfirming(true)}
            >
              Κράτηση
            </Button>
          ) : (
            <div className="space-y-2">
              <Button size="lg" className="h-10 w-full" asChild>
                <Link to="/login" state={{ from: `/events/${event.eventID}` }}>
                  Σύνδεση για κράτηση
                </Link>
              </Button>
              <p className="text-center text-xs text-muted-foreground">
                Οι κρατήσεις γίνονται μόνο από εγγεγραμμένους χρήστες.
              </p>
            </div>
          )}
        </>
      )}

      <ConfirmDialog
        open={isConfirming}
        onOpenChange={setIsConfirming}
        title="Επιβεβαίωση κράτησης"
        confirmLabel="Επιβεβαίωση κράτησης"
        description={
          <div className="space-y-2">
            <p>
              Θα κλείσεις <strong>{quantity}</strong> × <strong>{selected?.name}</strong> για την
              εκδήλωση «{event.title}», συνολικού κόστους <strong>{formatTotal(total)}</strong>.
            </p>
            <p className="font-medium text-foreground">
              Η κράτηση δεν μπορεί να αναιρεθεί μετά την υποβολή της.
            </p>
          </div>
        }
        onConfirm={submit}
      />
    </div>
  );
}
