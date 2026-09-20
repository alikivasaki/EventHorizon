import { HEADER_HEIGHT_PX, TABS_HEIGHT_PX } from './layout-constants';
import { SearchBar } from './SearchBar';

export function HeroSection() {
  return (
    // Το ύψος είναι τέτοιο ώστε το tab bar να εμφανίζεται στο κάτω μέρος της πρώτης οθόνης
    <section
      className="flex flex-col items-center justify-center gap-6 px-4 py-16 text-center"
      style={{ minHeight: `calc(100svh - ${HEADER_HEIGHT_PX + TABS_HEIGHT_PX}px)` }}
    >
      <div className="space-y-3">
        <h1 className="mx-auto max-w-3xl text-3xl font-semibold tracking-tight text-balance sm:text-5xl">
          Σύλλεξε την επόμενη σου αξέχαστη ανάμνηση εδώ
        </h1>
        <p className="text-base text-muted-foreground sm:text-lg">
          Κλείσε τώρα το εισιτήριό σου γρήγορα κι οικονομικά
        </p>
      </div>
      <SearchBar />
    </section>
  );
}
