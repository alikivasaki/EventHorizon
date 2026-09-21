import type { ReactNode } from 'react';
import { HEADER_HEIGHT_PX } from '@/components/home/layout-constants';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';

interface AuthLayoutProps {
  wide?: boolean;
  children: ReactNode;
}

// Κεντραρισμένη στήλη πάνω σε "διάστημα". Ό,τι μπαίνει εδώ στοιχίζεται κάθετα με κενό ανάμεσα,
// π.χ. ένα Stepper πάνω από το AuthCard.
export function AuthLayout({ wide, children }: AuthLayoutProps) {
  return (
    <div
      className="starfield flex items-center justify-center px-4 py-10"
      style={{ minHeight: `calc(100svh - ${HEADER_HEIGHT_PX}px)` }}
    >
      <div className={cn('w-full space-y-6', wide ? 'max-w-2xl' : 'max-w-md')}>{children}</div>
    </div>
  );
}

interface AuthCardProps {
  title: string;
  description?: string;
  footer?: ReactNode;
  /** Κεντραρισμένος τίτλος και περιγραφή (για σελίδες ενημέρωσης) */
  centered?: boolean;
  children: ReactNode;
}

export function AuthCard({ title, description, footer, centered, children }: AuthCardProps) {
  return (
    <Card className="w-full gap-6 p-6 sm:p-8">
      <div className={cn('space-y-1.5', centered && 'text-center')}>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {description && <p className="text-muted-foreground">{description}</p>}
      </div>
      {children}
      {footer && (
        <div className="border-t pt-4 text-center text-sm text-muted-foreground">{footer}</div>
      )}
    </Card>
  );
}
