import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, CircleAlert, ImageIcon, MapPin, Plus } from 'lucide-react';
import { EventStatusBadge } from '@/components/events/EventStatusBadge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useAsyncData } from '@/hooks/useAsyncData';
import { cn } from '@/lib/utils';
import { getMyEvents } from '@/services/eventService';
import type { Event, EventStatus } from '@/types/types';
import { formatEventPlace, formatEventWhen } from '@/utils/event';

type Filter = 'ACTIVE' | 'ALL' | EventStatus;

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'ACTIVE', label: 'Ενεργές' },
  { id: 'DRAFT', label: 'Πρόχειρες' },
  { id: 'PUBLISHED', label: 'Δημοσιευμένες' },
  { id: 'COMPLETED', label: 'Ολοκληρωμένες' },
  { id: 'CANCELLED', label: 'Ακυρωμένες' },
  { id: 'ALL', label: 'Όλες' },
];

const matches = (event: Event, filter: Filter) =>
  filter === 'ALL' ||
  (filter === 'ACTIVE' ? event.status === 'DRAFT' || event.status === 'PUBLISHED' : event.status === filter);

// Οι εκδηλώσεις που έχει δημιουργήσει ο χρήστης ως διοργανωτής
export default function MyEvents() {
  const { data, error, isLoading } = useAsyncData('my-events', getMyEvents);
  const [filter, setFilter] = useState<Filter>('ACTIVE');

  const counts = useMemo(
    () => Object.fromEntries(FILTERS.map(({ id }) => [id, (data ?? []).filter((e) => matches(e, id)).length])) as Record<Filter, number>,
    [data]
  );
  const visible = (data ?? []).filter((e) => matches(e, filter));

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">Οι εκδηλώσεις μου</h1>
          <p className="text-muted-foreground">Δημιούργησε και διαχειρίσου τις εκδηλώσεις που διοργανώνεις.</p>
        </div>
        <Button asChild>
          <Link to="/manage/new">
            <Plus aria-hidden />
            Νέα εκδήλωση
          </Link>
        </Button>
      </div>

      <div role="tablist" aria-label="Φίλτρο κατάστασης" className="mb-4 flex flex-wrap gap-1 border-b">
        {FILTERS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={filter === id}
            onClick={() => setFilter(id)}
            className={cn(
              '-mb-px border-b-2 px-3 py-2 text-sm font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
              filter === id ? 'border-primary text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground'
            )}
          >
            {label}
            {data && <span className="ml-1.5 text-xs text-muted-foreground">{counts[id]}</span>}
          </button>
        ))}
      </div>

      {error ? (
        <Alert variant="destructive">
          <CircleAlert aria-hidden />
          <AlertDescription>Δεν ήταν δυνατή η φόρτωση των εκδηλώσεων.</AlertDescription>
        </Alert>
      ) : isLoading ? (
        <div className="space-y-3" aria-busy="true">
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} className="h-24 w-full" />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <Card className="items-center gap-3 p-10 text-center">
          <p className="text-muted-foreground">
            {data && data.length === 0 ? 'Δεν έχεις δημιουργήσει ακόμα καμία εκδήλωση.' : 'Δεν υπάρχουν εκδηλώσεις σε αυτή την κατηγορία.'}
          </p>
          {data && data.length === 0 && (
            <Button asChild>
              <Link to="/manage/new">Δημιούργησε την πρώτη σου εκδήλωση</Link>
            </Button>
          )}
        </Card>
      ) : (
        <ul className="space-y-3">
          {visible.map((event) => (
            <li key={event.eventID}>
              <Card className="flex-row items-center gap-4 p-3">
                <div className="size-20 shrink-0 overflow-hidden rounded-lg bg-muted">
                  {event.media?.[0] ? (
                    <img src={event.media[0]} alt="" className="size-full object-cover" loading="lazy" />
                  ) : (
                    <div className="flex size-full items-center justify-center text-muted-foreground">
                      <ImageIcon aria-hidden className="size-6" />
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="truncate text-base font-semibold">{event.title}</h2>
                    <EventStatusBadge status={event.status} />
                  </div>
                  {event.startDateTime && (
                    <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                      <CalendarDays aria-hidden className="size-4 shrink-0" />
                      <span className="truncate">{formatEventWhen(event.startDateTime, event.endDateTime)}</span>
                    </p>
                  )}
                  {formatEventPlace(event) && (
                    <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                      <MapPin aria-hidden className="size-4 shrink-0" />
                      <span className="truncate">{formatEventPlace(event)}</span>
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 flex-col gap-2 sm:flex-row">
                  <Button size="sm" asChild>
                    <Link to={`/manage/${encodeURIComponent(event.eventID)}`}>Διαχείριση</Link>
                  </Button>
                  <Button size="sm" variant="outline" asChild>
                    <Link to={`/events/${encodeURIComponent(event.eventID)}`}>Προβολή</Link>
                  </Button>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
