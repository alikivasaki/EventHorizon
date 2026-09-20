import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';

interface PlaceholderProps {
  title: string;
  description: string;
}

// Προσωρινή σελίδα για routes που δεν έχουν φτιαχτεί ακόμα (και για άγνωστα URLs)
export default function Placeholder({ title, description }: PlaceholderProps) {
  return (
    <div className="mx-auto flex min-h-[60svh] max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
      <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
      <p className="text-muted-foreground">{description}</p>
      <Button asChild>
        <Link to="/">Επιστροφή στην αρχική</Link>
      </Button>
    </div>
  );
}
