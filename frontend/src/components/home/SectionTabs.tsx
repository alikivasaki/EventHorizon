import { useEffect, useRef } from 'react';
import { cn } from '@/lib/utils';

export interface SectionTab {
  id: string;
  label: string;
}

interface SectionTabsProps {
  tabs: SectionTab[];
  activeId: string | null;
}

export function SectionTabs({ tabs, activeId }: SectionTabsProps) {
  const listRef = useRef<HTMLDivElement>(null);

  // Όταν τα tabs ξεπερνούν το πλάτος, κρατάμε το ενεργό ορατό
  useEffect(() => {
    const list = listRef.current;
    const active = activeId && list?.querySelector<HTMLElement>(`[data-tab-id="${activeId}"]`);
    if (!list || !active) return;
    list.scrollTo({
      left: active.offsetLeft - (list.clientWidth - active.clientWidth) / 2,
      behavior: 'smooth',
    });
  }, [activeId]);

  const goTo = (id: string) => {
    // Το scroll-mt των sections αφήνει χώρο για το sticky header + tabs
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <nav
      aria-label="Ενότητες"
      className="sticky top-16 z-30 h-14 border-y bg-background/90 backdrop-blur"
    >
      <div
        ref={listRef}
        className="relative mx-auto flex h-full max-w-6xl items-stretch gap-2 overflow-x-auto px-4 [scrollbar-width:none] sm:px-6 [&::-webkit-scrollbar]:hidden"
      >
        {tabs.map((tab) => {
          const isActive = tab.id === activeId;
          return (
            <button
              key={tab.id}
              type="button"
              data-tab-id={tab.id}
              aria-current={isActive ? 'true' : undefined}
              onClick={() => goTo(tab.id)}
              className={cn(
                'shrink-0 border-b-2 px-3 text-base font-medium whitespace-nowrap transition-colors',
                isActive
                  ? 'border-blue-600 text-blue-600 dark:border-blue-400 dark:text-blue-400'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              )}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
