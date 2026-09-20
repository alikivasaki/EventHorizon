import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search } from 'lucide-react';
import { Input } from '@/components/ui/input';

export function SearchBar() {
  const [query, setQuery] = useState('');
  const navigate = useNavigate();

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const title = query.trim();
    // Η σελίδα πλοήγησης/αναζήτησης διαβάζει το ?title= (ίδιο όνομα με το GET /events)
    navigate(title ? `/events?title=${encodeURIComponent(title)}` : '/events');
  };

  return (
    <form role="search" onSubmit={handleSubmit} className="relative w-full max-w-xl">
      <Search
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted-foreground"
      />
      <Input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Αναζήτηση εκδήλωσης"
        aria-label="Αναζήτηση εκδήλωσης"
        className="h-12 rounded-2xl bg-background/70 pr-4 pl-12 text-base shadow-sm backdrop-blur dark:bg-background/70"
      />
    </form>
  );
}
