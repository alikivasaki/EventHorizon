import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface PaginationProps {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}

// Π.χ. [1, '…', 4, 5, 6, '…', 20]: πάντα η πρώτη, η τελευταία και ο γείτονες της τρέχουσας
function pageItems(page: number, totalPages: number): (number | 'gap-start' | 'gap-end')[] {
  const pages = new Set([1, totalPages, page - 1, page, page + 1]);
  const sorted = [...pages].filter((p) => p >= 1 && p <= totalPages).sort((a, b) => a - b);
  const items: (number | 'gap-start' | 'gap-end')[] = [];
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) items.push(i === 1 ? 'gap-start' : 'gap-end');
    items.push(p);
  });
  return items;
}

export function Pagination({ page, totalPages, onPageChange }: PaginationProps) {
  if (totalPages <= 1) return null;

  return (
    <nav aria-label="Σελιδοποίηση" className="mt-8 flex items-center justify-center gap-1">
      <Button
        variant="outline"
        size="icon"
        aria-label="Προηγούμενη σελίδα"
        disabled={page <= 1}
        onClick={() => onPageChange(page - 1)}
      >
        <ChevronLeft aria-hidden />
      </Button>
      {pageItems(page, totalPages).map((item) =>
        typeof item === 'number' ? (
          <Button
            key={item}
            variant={item === page ? 'default' : 'ghost'}
            size="icon"
            aria-label={`Σελίδα ${item}`}
            aria-current={item === page ? 'page' : undefined}
            onClick={() => onPageChange(item)}
          >
            {item}
          </Button>
        ) : (
          <span key={item} aria-hidden className="px-1 text-muted-foreground">
            …
          </span>
        )
      )}
      <Button
        variant="outline"
        size="icon"
        aria-label="Επόμενη σελίδα"
        disabled={page >= totalPages}
        onClick={() => onPageChange(page + 1)}
      >
        <ChevronRight aria-hidden />
      </Button>
    </nav>
  );
}
