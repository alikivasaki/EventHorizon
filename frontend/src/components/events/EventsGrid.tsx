import type { Event } from '@/types/types';
import { EventCard } from './EventCard';
import { EventCardSkeleton } from './EventCardSkeleton';

interface EventsGridProps {
  events: Event[] | undefined;
  isLoading: boolean;
  error?: Error;
  errorMessage?: string;
  emptyMessage: string;
  /** Πόσα skeletons να δείξει όσο φορτώνει */
  skeletonCount?: number;
}

const GRID_CLASS = 'grid gap-6 sm:grid-cols-2 lg:grid-cols-3';

// Grid από κάρτες εκδηλώσεων με τις καταστάσεις loading / error / κενό
export function EventsGrid({
  events,
  isLoading,
  error,
  errorMessage = 'Δεν ήταν δυνατή η φόρτωση των εκδηλώσεων.',
  emptyMessage,
  skeletonCount = 3,
}: EventsGridProps) {
  if (isLoading) {
    return (
      <div className={GRID_CLASS} aria-busy="true">
        {Array.from({ length: skeletonCount }, (_, i) => (
          <EventCardSkeleton key={i} />
        ))}
      </div>
    );
  }

  if (error) return <p className="text-muted-foreground">{errorMessage}</p>;
  if (!events?.length) return <p className="text-muted-foreground">{emptyMessage}</p>;

  return (
    <div className={GRID_CLASS}>
      {events.map((event) => (
        <EventCard key={event.eventID} event={event} />
      ))}
    </div>
  );
}
