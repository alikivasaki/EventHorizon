import { Ticket } from 'lucide-react';
import type { TicketType } from '@/types/types';
import { formatPrice } from '@/utils/event';

const LOW_STOCK_THRESHOLD = 10;

function Availability({ available }: { available: number | null }) {
  if (available === null) return null;
  if (available <= 0) return <span className="text-destructive">Εξαντλήθηκε</span>;
  if (available <= LOW_STOCK_THRESHOLD) {
    return <span className="text-primary">Μόνο {available} διαθέσιμα</span>;
  }
  return <span>{available} διαθέσιμα</span>;
}

export function TicketTypesList({ ticketTypes }: { ticketTypes: TicketType[] }) {
  if (ticketTypes.length === 0) {
    return <p className="text-sm text-muted-foreground">Δεν έχουν οριστεί ακόμα εισιτήρια.</p>;
  }

  return (
    <ul className="divide-y rounded-lg border">
      {ticketTypes.map((t) => (
        <li key={t.ticketTypeID} className="flex items-center justify-between gap-3 p-3">
          <div className="flex min-w-0 items-center gap-3">
            <Ticket aria-hidden className="size-5 shrink-0 text-muted-foreground" />
            <div className="min-w-0">
              <p className="truncate font-medium">{t.name}</p>
              <p className="text-xs text-muted-foreground">
                <Availability available={t.available} />
              </p>
            </div>
          </div>
          <p className="font-semibold whitespace-nowrap tabular-nums">{formatPrice(t.price)}</p>
        </li>
      ))}
    </ul>
  );
}
