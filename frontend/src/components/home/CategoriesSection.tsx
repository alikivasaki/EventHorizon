import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import type { Category } from '@/types/types';
import { CategoryCard } from './CategoryCard';
import { HomeSection } from './HomeSection';
import { CATEGORIES_SECTION_ID } from './section-ids';

interface CategoriesSectionProps {
  categories: Category[] | undefined;
  isLoading: boolean;
  error?: Error;
}

export function CategoriesSection({ categories, isLoading, error }: CategoriesSectionProps) {
  return (
    <HomeSection id={CATEGORIES_SECTION_ID} title="Κατηγορίες">
      {isLoading ? (
        <div className="grid grid-cols-2 gap-4 sm:gap-6 md:grid-cols-3" aria-busy="true">
          {Array.from({ length: 6 }, (_, i) => (
            <Card key={i} className="h-32 py-0 sm:h-40">
              <Skeleton className="size-full rounded-none" />
            </Card>
          ))}
        </div>
      ) : error ? (
        <p className="text-muted-foreground">Δεν ήταν δυνατή η φόρτωση των κατηγοριών.</p>
      ) : !categories?.length ? (
        <p className="text-muted-foreground">Δεν υπάρχουν κατηγορίες ακόμα.</p>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:gap-6 md:grid-cols-3">
          {categories.map((category) => (
            <CategoryCard key={category.categoryID} category={category} />
          ))}
        </div>
      )}
    </HomeSection>
  );
}
