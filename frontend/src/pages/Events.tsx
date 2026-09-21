import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { EventFiltersBar } from '@/components/events/EventFiltersBar';
import { EventsGrid } from '@/components/events/EventsGrid';
import { Pagination } from '@/components/events/Pagination';
import { useAsyncData } from '@/hooks/useAsyncData';
import { getCategories } from '@/services/categoryService';
import { getEvents } from '@/services/eventService';
import type { EventFilters } from '@/types/types';
import {
  EVENTS_PAGE_SIZE,
  parseEventFilters,
  serializeEventFilters,
  toApiFilters,
} from '@/utils/eventFilters';

export default function Events() {
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = parseEventFilters(searchParams);
  const page = filters.page ?? 1;
  const [resetKey, setResetKey] = useState(0);

  const { data: categories } = useAsyncData('categories', getCategories);
  // Το query string είναι και το key: κάθε αλλαγή φίλτρου/σελίδας ξαναφορτώνει τα αποτελέσματα
  const { data, error, isLoading } = useAsyncData(serializeEventFilters(filters).toString(), (signal) =>
    getEvents(toApiFilters(filters), signal)
  );

  const totalPages = data ? Math.max(1, Math.ceil(data.total / EVENTS_PAGE_SIZE)) : 0;

  // Νέο φίλτρο -> πίσω στην 1η σελίδα. Το `page` αλλάζει μόνο μέσω του goToPage.
  const updateFilters = (changes: Partial<EventFilters>) => {
    setSearchParams(serializeEventFilters({ ...filters, ...changes, page: undefined }));
  };

  const heading = useRef<HTMLHeadingElement>(null);
  const goToPage = (next: number) => {
    setSearchParams(serializeEventFilters({ ...filters, page: next }));
    heading.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // Αν η σελίδα του URL ξεπερνά τις διαθέσιμες (π.χ. παλιό link), πήγαινε στην τελευταία
  useEffect(() => {
    if (data && data.total > 0 && page > totalPages) {
      setSearchParams(serializeEventFilters({ ...filters, page: totalPages }), { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, page, totalPages]);

  const clearFilters = () => {
    setSearchParams({});
    setResetKey((k) => k + 1);
  };

  const hasFilters = searchParams.size > 0;

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      <div className="space-y-1">
        <h1 ref={heading} className="scroll-mt-20 text-3xl font-semibold tracking-tight">
          Εκδηλώσεις
        </h1>
        <p className="text-muted-foreground" aria-live="polite">
          {data
            ? data.total === 0
              ? 'Καμία εκδήλωση'
              : `${data.total} ${data.total === 1 ? 'εκδήλωση' : 'εκδηλώσεις'}`
            : ' '}
        </p>
      </div>

      <EventFiltersBar
        filters={filters}
        categories={categories}
        resetKey={resetKey}
        onChange={updateFilters}
        onClear={clearFilters}
      />

      <EventsGrid
        events={data?.items}
        isLoading={isLoading}
        error={error}
        skeletonCount={6}
        emptyMessage={
          hasFilters
            ? 'Καμία εκδήλωση δεν ταιριάζει με αυτά τα φίλτρα. Δοκίμασε να τα χαλαρώσεις.'
            : 'Δεν υπάρχουν προσεχείς εκδηλώσεις ακόμα.'
        }
      />

      <Pagination page={page} totalPages={totalPages} onPageChange={goToPage} />
    </div>
  );
}
