import type { ReactNode, Ref } from 'react';

interface StepSectionProps {
  title: string;
  headingRef: Ref<HTMLHeadingElement>;
  children: ReactNode;
}

// Περίβλημα βήματος. Ο τίτλος παίρνει focus όταν αλλάζει το βήμα (για screen readers και πληκτρολόγιο).
export function StepSection({ title, headingRef, children }: StepSectionProps) {
  return (
    <section aria-labelledby="register-step-title" className="space-y-4">
      <h2
        id="register-step-title"
        ref={headingRef}
        tabIndex={-1}
        className="text-lg font-medium outline-none"
      >
        {title}
      </h2>
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
    </section>
  );
}
