import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { EventsGrid } from '@/components/events/EventsGrid';
import { useAsyncData } from '@/hooks/useAsyncData';
import { getEvents } from '@/services/eventService';
import type { Category } from '@/types/types';
import { HomeSection } from './HomeSection';
import { categorySectionId } from './section-ids';

const EVENTS_PER_CATEGORY = 6;

export function CategoryEventsSection({ category }: { category: Category }) {
  const { data, error, isLoading } = useAsyncData(`category-events:${category.name}`, (signal) =>
    getEvents({ category: category.name, page_size: EVENTS_PER_CATEGORY }, signal)
  );

  return (
    <HomeSection
      id={categorySectionId(category)}
      title={category.name}
      action={
        <Link
          to={`/events?category=${encodeURIComponent(category.name)}`}
          className="flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground"
        >
          Δες όλα <ArrowRight aria-hidden className="size-4" />
        </Link>
      }
    >
      <EventsGrid
        events={data?.items}
        isLoading={isLoading}
        error={error}
        emptyMessage="Δεν υπάρχουν προσεχείς εκδηλώσεις σε αυτή την κατηγορία ακόμα."
      />
    </HomeSection>
  );
}
