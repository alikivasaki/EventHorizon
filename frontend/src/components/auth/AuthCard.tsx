import type { ReactNode } from 'react';
import { HEADER_HEIGHT_PX } from '@/components/home/layout-constants';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';

interface AuthCardProps {
  title: string;
  description?: string;
  footer?: ReactNode;
  wide?: boolean;
  children: ReactNode;
}

// Κοινό περίβλημα για τις σελίδες σύνδεσης / εγγραφής (κεντραρισμένη κάρτα πάνω σε "διάστημα")
export function AuthCard({ title, description, footer, wide, children }: AuthCardProps) {
  return (
    <div
      className="starfield flex items-center justify-center px-4 py-10"
      style={{ minHeight: `calc(100svh - ${HEADER_HEIGHT_PX}px)` }}
    >
      <Card className={cn('w-full gap-6 p-6 sm:p-8', wide ? 'max-w-2xl' : 'max-w-md')}>
        <div className="space-y-1.5">
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          {description && <p className="text-muted-foreground">{description}</p>}
        </div>
        {children}
        {footer && <div className="border-t pt-4 text-center text-sm text-muted-foreground">{footer}</div>}
      </Card>
    </div>
  );
}
