import { Link } from 'react-router-dom';
import { MessageSquare } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { BookingStatusBadge } from '@/components/bookings/BookingStatusBadge';
import type { Booking } from '@/types/types';
import { formatPrice } from '@/utils/event';

const dateTime = new Intl.DateTimeFormat('el-GR', { dateStyle: 'short', timeStyle: 'short' });

// Επισκόπηση των κρατήσεων μιας εκδήλωσης (για τον διοργανωτή)
export function BookingsTable({ eventID, eventTitle, bookings }: { eventID: string; eventTitle: string | null; bookings: Booking[] }) {
  if (bookings.length === 0) {
    return (
      <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
        Δεν υπάρχουν κρατήσεις ακόμα.
      </p>
    );
  }

  const active = bookings.filter((b) => b.status === 'CONFIRMED');
  const tickets = active.reduce((sum, b) => sum + b.numberOfTickets, 0);
  const revenue = active.reduce((sum, b) => sum + b.totalCost, 0);

  return (
    <div className="space-y-4">
      <dl className="grid grid-cols-3 gap-3 text-sm">
        {[
          ['Κρατήσεις', String(bookings.length)],
          ['Εισιτήρια (ενεργά)', String(tickets)],
          ['Έσοδα (ενεργά)', formatPrice(revenue) || formatPrice(0)],
        ].map(([label, value]) => (
          <div key={label} className="rounded-lg border p-3">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="text-lg font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>

      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
            <tr>
              <th className="px-3 py-2 font-medium">Συμμετέχων</th>
              <th className="px-3 py-2 font-medium">Ώρα κράτησης</th>
              <th className="px-3 py-2 font-medium">Τύπος</th>
              <th className="px-3 py-2 font-medium">Πλήθος</th>
              <th className="px-3 py-2 font-medium">Κόστος</th>
              <th className="px-3 py-2 font-medium">Κατάσταση</th>
              <th className="px-3 py-2" />
            </tr>
          </thead>
          <tbody className="divide-y">
            {bookings.map((b) => (
              <tr key={b.bookingID}>
                <td className="px-3 py-2 font-medium">{b.attendeeUsername ?? '—'}</td>
                <td className="px-3 py-2 whitespace-nowrap">{dateTime.format(new Date(b.time))}</td>
                <td className="px-3 py-2">{b.ticketTypeName ?? '—'}</td>
                <td className="px-3 py-2 tabular-nums">{b.numberOfTickets}</td>
                <td className="px-3 py-2 tabular-nums">{formatPrice(b.totalCost) || formatPrice(0)}</td>
                <td className="px-3 py-2">
                  <BookingStatusBadge status={b.status} />
                </td>
                <td className="px-3 py-2 text-right">
                  <Button size="sm" variant="ghost" asChild>
                    <Link
                      to={`/messages/new/${encodeURIComponent(eventID)}/${encodeURIComponent(b.userID)}`}
                      state={{ eventTitle, username: b.attendeeUsername }}
                    >
                      <MessageSquare aria-hidden />
                      Μήνυμα
                    </Link>
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
