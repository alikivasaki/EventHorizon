import { useState, type FormEvent } from 'react';
import { CircleAlert, LocateFixed, Search, SlidersHorizontal, X } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';
import type { Category, EventFilters } from '@/types/types';
import { countActiveFilters, DEFAULT_RADIUS_KM, RADIUS_OPTIONS_KM } from '@/utils/eventFilters';

const ALL_CATEGORIES = '__all__';

interface EventFiltersBarProps {
  filters: EventFilters;
  categories: Category[] | undefined;
  /** Αλλάζει όταν καθαρίζονται τα φίλτρα, ώστε να επαναφέρονται τα πεδία που κρατούν τοπική τιμή */
  resetKey: number;
  onChange: (changes: Partial<EventFilters>) => void;
  onClear: () => void;
}

// Οι συντεταγμένες πάνε στο URL, γι' αυτό κρατάμε μόνο ~1 km ακρίβεια (2 δεκαδικά)
const roundCoord = (n: number) => Math.round(n * 100) / 100;

function parsePrice(value: string): number | undefined {
  const n = Number(value);
  return value.trim() !== '' && Number.isFinite(n) && n >= 0 ? n : undefined;
}

export function EventFiltersBar({
  filters,
  categories,
  resetKey,
  onChange,
  onClear,
}: EventFiltersBarProps) {
  const [showFilters, setShowFilters] = useState(false);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);

  const activeCount = countActiveFilters(filters);
  const hasAnyFilter = activeCount > 0 || Boolean(filters.title);
  const nearMe = filters.lat !== undefined;

  const submitSearch = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const title = String(new FormData(e.currentTarget).get('title') ?? '').trim();
    onChange({ title: title || undefined });
  };

  const toggleNearMe = () => {
    if (nearMe) {
      onChange({ lat: undefined, lng: undefined, radius: undefined });
      return;
    }
    if (!('geolocation' in navigator)) {
      setLocationError('Ο browser σου δεν υποστηρίζει εντοπισμό τοποθεσίας.');
      return;
    }
    setLocating(true);
    setLocationError(null);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocating(false);
        onChange({
          lat: roundCoord(coords.latitude),
          lng: roundCoord(coords.longitude),
          radius: DEFAULT_RADIUS_KM,
        });
      },
      () => {
        setLocating(false);
        setLocationError('Δεν ήταν δυνατός ο εντοπισμός της τοποθεσίας σου. Έλεγξε τα δικαιώματα του browser.');
      },
      { timeout: 10_000 }
    );
  };

  const commitPrice = (key: 'price_min' | 'price_max') => (e: { currentTarget: HTMLInputElement }) => {
    const value = parsePrice(e.currentTarget.value);
    if (value !== filters[key]) onChange({ [key]: value });
  };

  const priceKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') e.currentTarget.blur();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row">
        {/* key: μετά από «Καθαρισμός» το πεδίο ξαναπαίρνει την τιμή του URL */}
        <form
          key={resetKey}
          role="search"
          onSubmit={submitSearch}
          className="relative flex-1"
        >
          <Search
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            name="title"
            type="search"
            defaultValue={filters.title ?? ''}
            placeholder="Αναζήτηση εκδήλωσης"
            aria-label="Αναζήτηση εκδήλωσης"
            className="h-10 pl-10"
          />
        </form>
        <Button
          variant="outline"
          className="h-10"
          aria-expanded={showFilters}
          aria-controls="event-filters"
          onClick={() => setShowFilters((v) => !v)}
        >
          <SlidersHorizontal aria-hidden />
          Φίλτρα
          {activeCount > 0 && (
            <span className="rounded-full bg-primary px-1.5 text-xs text-primary-foreground tabular-nums">
              {activeCount}
            </span>
          )}
        </Button>
      </div>

      <div
        id="event-filters"
        hidden={!showFilters}
        className={cn(
          'grid gap-4 rounded-xl border bg-card p-4 sm:grid-cols-2 lg:grid-cols-4',
          !showFilters && 'hidden'
        )}
      >
        <div className="space-y-1.5">
          <Label>Κατηγορία</Label>
          <Select
            value={filters.category ?? ALL_CATEGORIES}
            onValueChange={(v) => onChange({ category: v === ALL_CATEGORIES ? undefined : v })}
          >
            <SelectTrigger className="h-10 w-full" aria-label="Κατηγορία">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_CATEGORIES}>Όλες οι κατηγορίες</SelectItem>
              {/* Κατηγορία από URL που δεν υπάρχει (ακόμα) στη λίστα εμφανίζεται πάντως */}
              {filters.category && !categories?.some((c) => c.name === filters.category) && (
                <SelectItem value={filters.category}>{filters.category}</SelectItem>
              )}
              {categories?.map((c) => (
                <SelectItem key={c.categoryID} value={c.name}>
                  {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="date-from">Από</Label>
          <Input
            id="date-from"
            type="date"
            className="h-10"
            value={filters.date_from ?? ''}
            max={filters.date_to}
            onChange={(e) => onChange({ date_from: e.target.value || undefined })}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="date-to">Έως</Label>
          <Input
            id="date-to"
            type="date"
            className="h-10"
            value={filters.date_to ?? ''}
            min={filters.date_from}
            onChange={(e) => onChange({ date_to: e.target.value || undefined })}
          />
        </div>

        <fieldset key={resetKey} className="space-y-1.5">
          <legend className="text-sm leading-none font-medium">Τιμή (€)</legend>
          <div className="flex items-center gap-2 pt-1.5">
            <Input
              type="number"
              inputMode="decimal"
              min={0}
              step="any"
              placeholder="Από"
              aria-label="Ελάχιστη τιμή"
              className="h-10"
              defaultValue={filters.price_min ?? ''}
              onBlur={commitPrice('price_min')}
              onKeyDown={priceKeyDown}
            />
            <span aria-hidden className="text-muted-foreground">
              –
            </span>
            <Input
              type="number"
              inputMode="decimal"
              min={0}
              step="any"
              placeholder="Έως"
              aria-label="Μέγιστη τιμή"
              className="h-10"
              defaultValue={filters.price_max ?? ''}
              onBlur={commitPrice('price_max')}
              onKeyDown={priceKeyDown}
            />
          </div>
        </fieldset>

        <div className="flex flex-wrap items-center gap-2 sm:col-span-2 lg:col-span-4">
          <Button
            variant={nearMe ? 'default' : 'outline'}
            aria-pressed={nearMe}
            disabled={locating}
            onClick={toggleNearMe}
          >
            <LocateFixed aria-hidden />
            {locating ? 'Εντοπισμός…' : 'Κοντά μου'}
          </Button>
          {nearMe && (
            <Select
              value={String(filters.radius ?? DEFAULT_RADIUS_KM)}
              onValueChange={(v) => onChange({ radius: Number(v) })}
            >
              <SelectTrigger aria-label="Ακτίνα αναζήτησης">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {RADIUS_OPTIONS_KM.map((km) => (
                  <SelectItem key={km} value={String(km)}>
                    Σε ακτίνα {km} km
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>
        {locationError && (
          <Alert variant="destructive" className="sm:col-span-2 lg:col-span-4">
            <CircleAlert aria-hidden />
            <AlertDescription>{locationError}</AlertDescription>
          </Alert>
        )}
      </div>

      {hasAnyFilter && (
        <Button variant="ghost" size="sm" onClick={onClear}>
          <X aria-hidden />
          Καθαρισμός φίλτρων
        </Button>
      )}
    </div>
  );
}
