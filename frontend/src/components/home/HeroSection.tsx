import { HEADER_HEIGHT_PX, TABS_HEIGHT_PX } from './layout-constants';
import { SearchBar } from './SearchBar';

// Διακοσμητική "μαύρη τρύπα": σκοτεινός δίσκος με φωτεινό δακτύλιο προσαύξησης
function EventHorizonBackdrop() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      <div className="starfield absolute inset-0 opacity-80" />
      <div className="absolute top-1/2 left-1/2 size-[min(120vw,44rem)] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[conic-gradient(from_200deg,var(--primary),var(--nebula),transparent_55%,var(--primary))] opacity-35 blur-3xl" />
      <div className="absolute top-1/2 left-1/2 size-[min(85vw,30rem)] -translate-x-1/2 -translate-y-1/2 rounded-full bg-background shadow-[0_0_70px_8px_color-mix(in_oklab,var(--primary)_45%,transparent),inset_0_0_60px_10px_var(--background)] ring-1 ring-primary/50" />
    </div>
  );
}

export function HeroSection() {
  return (
    // Το ύψος είναι τέτοιο ώστε το tab bar να εμφανίζεται στο κάτω μέρος της πρώτης οθόνης
    <section
      className="relative isolate flex flex-col items-center justify-center gap-6 px-4 py-16 text-center"
      style={{ minHeight: `calc(100svh - ${HEADER_HEIGHT_PX + TABS_HEIGHT_PX}px)` }}
    >
      <EventHorizonBackdrop />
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
