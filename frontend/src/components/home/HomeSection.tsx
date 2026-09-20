import type { ReactNode } from 'react';

interface HomeSectionProps {
  id: string;
  title: string;
  action?: ReactNode;
  children: ReactNode;
}

// Κοινό περίβλημα των ενοτήτων της αρχικής (anchor για τα tabs + τίτλος)
export function HomeSection({ id, title, action, children }: HomeSectionProps) {
  return (
    <section id={id} className="scroll-mt-30 py-8 sm:py-10">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mb-5 flex items-end justify-between gap-4">
          <h2 className="text-2xl font-semibold tracking-tight">{title}</h2>
          {action}
        </div>
        {children}
      </div>
    </section>
  );
}
