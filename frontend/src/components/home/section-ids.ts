import type { Category } from '@/types/types';

// Τα ids των ενοτήτων της αρχικής: anchors για τα tabs και το scroll-spy
export const FOR_YOU_SECTION_ID = 'for-you';
export const CATEGORIES_SECTION_ID = 'categories';
export const categorySectionId = (category: Category) => `category-${category.categoryID}`;
