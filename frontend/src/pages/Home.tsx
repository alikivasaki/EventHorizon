import { CategoriesSection } from '@/components/home/CategoriesSection';
import { CategoryEventsSection } from '@/components/home/CategoryEventsSection';
import { ForYouSection } from '@/components/home/ForYouSection';
import { HeroSection } from '@/components/home/HeroSection';
import { STICKY_OFFSET_PX } from '@/components/home/layout-constants';
import {
  CATEGORIES_SECTION_ID,
  categorySectionId,
  FOR_YOU_SECTION_ID,
} from '@/components/home/section-ids';
import { SectionTabs, type SectionTab } from '@/components/home/SectionTabs';
import { useActiveSection } from '@/hooks/useActiveSection';
import { useAsyncData } from '@/hooks/useAsyncData';
import { useAuth } from '@/hooks/useAuth';
import { getCategories } from '@/services/categoryService';

export default function Home() {
  const { data: categories, error, isLoading } = useAsyncData('categories', getCategories);
  // Οι προτάσεις "Για εσένα" αφορούν χρήστες που κάνουν κρατήσεις, όχι τον διαχειριστή
  const { isAdmin } = useAuth();

  const tabs: SectionTab[] = [
    ...(isAdmin ? [] : [{ id: FOR_YOU_SECTION_ID, label: 'Για εσένα' }]),
    { id: CATEGORIES_SECTION_ID, label: 'Κατηγορίες' },
    ...(categories ?? []).map((c) => ({ id: categorySectionId(c), label: c.name })),
  ];
  const { activeId, scrollToSection } = useActiveSection(
    tabs.map((t) => t.id),
    STICKY_OFFSET_PX
  );

  return (
    <>
      <HeroSection />
      <SectionTabs tabs={tabs} activeId={activeId} onSelect={scrollToSection} />
      {!isAdmin && <ForYouSection />}
      <CategoriesSection categories={categories} isLoading={isLoading} error={error} />
      {categories?.map((category) => (
        <CategoryEventsSection key={category.categoryID} category={category} />
      ))}
    </>
  );
}
