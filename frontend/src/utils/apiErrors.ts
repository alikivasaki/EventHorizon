import { ApiError } from '@/services/api';

// Μηνύματα σφάλματος του backend (στα αγγλικά) -> κείμενο για τον χρήστη
const KNOWN_ERRORS: [RegExp, string][] = [
  [/without a category/, 'Πρόσθεσε τουλάχιστον μία κατηγορία πριν τη δημοσίευση.'],
  [/without at least one ticket type/, 'Πρόσθεσε τουλάχιστον έναν τύπο εισιτηρίου πριν τη δημοσίευση.'],
  [/publish an event that has already ended/, 'Η εκδήλωση έχει ήδη λήξει, δεν μπορεί να δημοσιευτεί.'],
  [/Cannot publish/, 'Η εκδήλωση δεν μπορεί να δημοσιευτεί στην τρέχουσα κατάστασή της.'],
  [/Cannot cancel/, 'Μόνο δημοσιευμένη εκδήλωση μπορεί να ακυρωθεί.'],
  [/already ended/, 'Η εκδήλωση έχει ήδη λήξει.'],
  [/not published/, 'Η εκδήλωση δεν είναι δημοσιευμένη.'],
  [/only after booking/, 'Μπορείς να στείλεις μήνυμα στον διοργανωτή μόνο αφού κάνεις κράτηση.'],
  [/users who have booked/, 'Ο διοργανωτής μπορεί να γράψει μόνο σε όσους έχουν κάνει κράτηση στην εκδήλωση.'],
  [/only allowed between the organizer/, 'Τα μηνύματα ανταλλάσσονται μόνο ανάμεσα στον διοργανωτή και τους συμμετέχοντες.'],
  [/message yourself/, 'Δεν μπορείς να στείλεις μήνυμα στον εαυτό σου.'],
  [/Message not found/, 'Το μήνυμα δεν βρέθηκε (ίσως έχει διαγραφεί).'],
  [/Username already taken/, 'Το όνομα χρήστη χρησιμοποιείται ήδη. Διάλεξε ένα άλλο.'],
  [/Email already in use/, 'Αυτό το email χρησιμοποιείται ήδη από άλλον λογαριασμό.'],
  [/No fields to update/, 'Δεν άλλαξες κάποιο στοιχείο.'],
  [/Not enough tickets available/, 'Δεν υπάρχουν αρκετά διαθέσιμα εισιτήρια. Ανανέωσε τη σελίδα και δοκίμασε ξανά.'],
  [/would exceed event capacity/, 'Το άθροισμα των εισιτηρίων ξεπερνά τη χωρητικότητα της εκδήλωσης.'],
  [/Capacity cannot be lower/, 'Η χωρητικότητα δεν μπορεί να είναι μικρότερη από το άθροισμα των εισιτηρίων που έχεις ορίσει.'],
  [/Cannot set quantity below/, 'Δεν μπορείς να ορίσεις πλήθος μικρότερο από τα εισιτήρια που έχουν ήδη πουληθεί.'],
  [/ticket type that already has bookings/, 'Ο τύπος εισιτηρίου έχει ήδη κρατήσεις και δεν μπορεί να διαγραφεί.'],
  [/delete an event that already has bookings/, 'Η εκδήλωση έχει κρατήσεις και δεν μπορεί να διαγραφεί. Μπορείς να την ακυρώσεις.'],
  [/at least one ticket type/, 'Η εκδήλωση χρειάζεται τουλάχιστον έναν τύπο εισιτηρίου.'],
  [/can be edited|can only be changed/, 'Η εκδήλωση δεν μπορεί πια να τροποποιηθεί (είναι ακυρωμένη ή ολοκληρωμένη).'],
  [/endDateTime must be after/, 'Η λήξη πρέπει να είναι μετά την έναρξη.'],
  [/at most 5 MB/, 'Η φωτογραφία πρέπει να είναι έως 5 MB.'],
  [/Only JPEG, PNG, GIF or WebP/, 'Δεκτές μορφές: JPEG, PNG, GIF ή WebP.'],
  [/at most \d+ photos/, 'Μια εκδήλωση μπορεί να έχει έως 10 φωτογραφίες.'],
];

const BY_STATUS: Record<number, string> = {
  401: 'Η συνεδρία έληξε. Συνδέσου ξανά.',
  403: 'Δεν έχεις δικαίωμα για αυτή την ενέργεια.',
  404: 'Δεν βρέθηκε αυτό που ζήτησες.',
  422: 'Έλεγξε τα στοιχεία που συμπλήρωσες.',
};

/** Ένα κατανοητό ελληνικό μήνυμα για οποιοδήποτε σφάλμα ενός αιτήματος προς το backend. */
export function describeApiError(error: unknown): string {
  if (error instanceof ApiError) {
    const known = KNOWN_ERRORS.find(([pattern]) => pattern.test(error.message));
    return known?.[1] ?? BY_STATUS[error.status] ?? 'Κάτι πήγε στραβά. Δοκίμασε ξανά.';
  }
  if (error instanceof TypeError) return 'Δεν ήταν δυνατή η επικοινωνία με τον server. Έλεγξε τη σύνδεσή σου.';
  return 'Κάτι πήγε στραβά. Δοκίμασε ξανά.';
}
