import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { EventsGrid } from '@/components/events/EventsGrid';
import { useAsyncData } from '@/hooks/useAsyncData';
import { useAuth } from '@/hooks/useAuth';
import { getRecommendations } from '@/services/recommendationService';
import { HomeSection } from './HomeSection';
import { FOR_YOU_SECTION_ID } from './section-ids';

export function ForYouSection() {
  const { isAuthenticated } = useAuth();
  // Οι προτάσεις απαιτούν σύνδεση (GET /recommendations: JWT)
  const { data, error, isLoading } = useAsyncData(
    isAuthenticated ? 'recommendations' : null,
    getRecommendations
  );

  return (
    <HomeSection id={FOR_YOU_SECTION_ID} title="Για εσένα">
      {isAuthenticated ? (
        <EventsGrid
          events={data}
          isLoading={isLoading}
          error={error}
          errorMessage="Οι προτάσεις δεν είναι διαθέσιμες αυτή τη στιγμή."
          emptyMessage="Δεν έχουμε ακόμα προτάσεις για εσένα. Εξερεύνησε εκδηλώσεις και κάνε την πρώτη σου κράτηση!"
        />
      ) : (
        <div className="flex flex-col items-start gap-4 rounded-xl border border-dashed p-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-muted-foreground">
            Συνδέσου για να δεις εκδηλώσεις προσαρμοσμένες στα ενδιαφέροντά σου.
          </p>
          <div className="flex gap-2">
            <Button asChild>
              <Link to="/login">Σύνδεση</Link>
            </Button>
            <Button variant="outline" asChild>
              <Link to="/register">Εγγραφή</Link>
            </Button>
          </div>
        </div>
      )}
    </HomeSection>
  );
}
