import { Link } from 'react-router-dom';

// Placeholder πλαίσιο για το λογότυπο. Όταν υπάρξει το εικονίδιο, αντικαθίσταται εδώ.
export function Logo() {
  return (
    <Link
      to="/"
      aria-label="Αρχική"
      className="flex h-10 w-24 items-center justify-center rounded-xl border-2 text-sm font-medium"
    >
      Logo
    </Link>
  );
}
