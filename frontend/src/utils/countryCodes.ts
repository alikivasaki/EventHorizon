export interface CountryCode {
  iso: string;
  name: string;
  dial: string;
}

const COUNTRIES: CountryCode[] = [
  { iso: 'AL', name: 'Αλβανία', dial: '+355' },
  { iso: 'AR', name: 'Αργεντινή', dial: '+54' },
  { iso: 'AU', name: 'Αυστραλία', dial: '+61' },
  { iso: 'AT', name: 'Αυστρία', dial: '+43' },
  { iso: 'AE', name: 'Αραβικά Εμιράτα', dial: '+971' },
  { iso: 'BE', name: 'Βέλγιο', dial: '+32' },
  { iso: 'BA', name: 'Βοσνία-Ερζεγοβίνη', dial: '+387' },
  { iso: 'BR', name: 'Βραζιλία', dial: '+55' },
  { iso: 'BG', name: 'Βουλγαρία', dial: '+359' },
  { iso: 'MK', name: 'Βόρεια Μακεδονία', dial: '+389' },
  { iso: 'FR', name: 'Γαλλία', dial: '+33' },
  { iso: 'DE', name: 'Γερμανία', dial: '+49' },
  { iso: 'GE', name: 'Γεωργία', dial: '+995' },
  { iso: 'DK', name: 'Δανία', dial: '+45' },
  { iso: 'EG', name: 'Αίγυπτος', dial: '+20' },
  { iso: 'CH', name: 'Ελβετία', dial: '+41' },
  { iso: 'EE', name: 'Εσθονία', dial: '+372' },
  { iso: 'US', name: 'ΗΠΑ', dial: '+1' },
  { iso: 'GB', name: 'Ηνωμένο Βασίλειο', dial: '+44' },
  { iso: 'IN', name: 'Ινδία', dial: '+91' },
  { iso: 'ES', name: 'Ισπανία', dial: '+34' },
  { iso: 'IL', name: 'Ισραήλ', dial: '+972' },
  { iso: 'IT', name: 'Ιταλία', dial: '+39' },
  { iso: 'IE', name: 'Ιρλανδία', dial: '+353' },
  { iso: 'JP', name: 'Ιαπωνία', dial: '+81' },
  { iso: 'CA', name: 'Καναδάς', dial: '+1' },
  { iso: 'CN', name: 'Κίνα', dial: '+86' },
  { iso: 'HR', name: 'Κροατία', dial: '+385' },
  { iso: 'LV', name: 'Λετονία', dial: '+371' },
  { iso: 'LB', name: 'Λίβανος', dial: '+961' },
  { iso: 'LT', name: 'Λιθουανία', dial: '+370' },
  { iso: 'LU', name: 'Λουξεμβούργο', dial: '+352' },
  { iso: 'MT', name: 'Μάλτα', dial: '+356' },
  { iso: 'MX', name: 'Μεξικό', dial: '+52' },
  { iso: 'MD', name: 'Μολδαβία', dial: '+373' },
  { iso: 'ME', name: 'Μαυροβούνιο', dial: '+382' },
  { iso: 'ZA', name: 'Νότια Αφρική', dial: '+27' },
  { iso: 'NO', name: 'Νορβηγία', dial: '+47' },
  { iso: 'HU', name: 'Ουγγαρία', dial: '+36' },
  { iso: 'UA', name: 'Ουκρανία', dial: '+380' },
  { iso: 'NL', name: 'Ολλανδία', dial: '+31' },
  { iso: 'PL', name: 'Πολωνία', dial: '+48' },
  { iso: 'PT', name: 'Πορτογαλία', dial: '+351' },
  { iso: 'RO', name: 'Ρουμανία', dial: '+40' },
  { iso: 'RU', name: 'Ρωσία', dial: '+7' },
  { iso: 'SA', name: 'Σαουδική Αραβία', dial: '+966' },
  { iso: 'RS', name: 'Σερβία', dial: '+381' },
  { iso: 'SK', name: 'Σλοβακία', dial: '+421' },
  { iso: 'SI', name: 'Σλοβενία', dial: '+386' },
  { iso: 'SE', name: 'Σουηδία', dial: '+46' },
  { iso: 'TR', name: 'Τουρκία', dial: '+90' },
  { iso: 'CZ', name: 'Τσεχία', dial: '+420' },
  { iso: 'FI', name: 'Φινλανδία', dial: '+358' },
];

// Ελλάδα και Κύπρος πρώτες, οι υπόλοιπες αλφαβητικά
export const COUNTRY_CODES: CountryCode[] = [
  { iso: 'GR', name: 'Ελλάδα', dial: '+30' },
  { iso: 'CY', name: 'Κύπρος', dial: '+357' },
  ...COUNTRIES.sort((a, b) => a.name.localeCompare(b.name, 'el')),
];

export const DEFAULT_PHONE_COUNTRY = 'GR';

export function dialCodeOf(iso: string): string {
  return COUNTRY_CODES.find((c) => c.iso === iso)?.dial ?? '+30';
}

// Emoji σημαίας από τον κωδικό ISO (σε λειτουργικά χωρίς emoji σημαιών φαίνονται τα γράμματα)
export function flagOf(iso: string): string {
  return String.fromCodePoint(...[...iso.toUpperCase()].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
}

// Το τηλέφωνο αποθηκεύεται στο user.phone ως "<κωδικός χώρας> <αριθμός>", π.χ. "+30 6912345678"
export function composePhone(countryIso: string, national: string): string {
  return `${dialCodeOf(countryIso)} ${national.trim()}`;
}

// Οι κωδικοί με το μακρύτερο πρόθεμα πρώτοι, ώστε π.χ. το "+357" να μη διαβαστεί ως "+35"
const DIAL_CODES_LONGEST_FIRST = [...COUNTRY_CODES].sort((a, b) => b.dial.length - a.dial.length);

// Το αντίστροφο του composePhone. Αν ο κωδικός δεν αναγνωρίζεται, ο αριθμός μένει ως έχει με την προεπιλεγμένη χώρα.
export function splitPhone(phone: string | null): { countryIso: string; national: string } {
  const value = (phone ?? '').trim();
  const country = DIAL_CODES_LONGEST_FIRST.find((c) => value.startsWith(c.dial));
  if (!country) return { countryIso: DEFAULT_PHONE_COUNTRY, national: value };
  return { countryIso: country.iso, national: value.slice(country.dial.length).trim() };
}
