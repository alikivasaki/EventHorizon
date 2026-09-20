import { Link } from 'react-router-dom';
import { Card } from '@/components/ui/card';
import type { Category } from '@/types/types';

export function CategoryCard({ category }: { category: Category }) {
  return (
    // Οδηγεί στα events της κατηγορίας (το ?category= δέχεται το όνομα, όπως το GET /events)
    <Link
      to={`/events?category=${encodeURIComponent(category.name)}`}
      className="group block rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <Card className="flex h-32 items-center justify-center text-center transition group-hover:shadow-[0_0_28px_-8px_var(--primary)] group-hover:ring-primary/60 sm:h-40">
        <span className="px-4 text-xl font-semibold">{category.name}</span>
      </Card>
    </Link>
  );
}
