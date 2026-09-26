import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { MessageComposer } from '@/components/messages/MessageComposer';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { sendMessage } from '@/services/messageService';
import Placeholder from './Placeholder';

// Πληροφορίες που στέλνουν οι σύνδεσμοι προς αυτή τη σελίδα (για να φαίνεται σε ποιον και για ποια εκδήλωση γράφεις)
interface ComposeState {
  eventTitle?: string | null;
  username?: string | null;
}

// Νέο μήνυμα ή απάντηση. Ο server επιτρέπει την αποστολή μόνο ανάμεσα στον διοργανωτή και σε χρήστες με κράτηση.
export default function MessageCompose() {
  const { eventID, userID } = useParams<{ eventID: string; userID: string }>();
  const navigate = useNavigate();
  const state = (useLocation().state as ComposeState | null) ?? {};

  if (!eventID || !userID) {
    return <Placeholder title="Δεν βρέθηκε ο παραλήπτης" description="Το URL που άνοιξες δεν είναι σωστό." />;
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <Button variant="ghost" size="sm" asChild className="-ml-2 mb-4">
        <Link to="/messages">
          <ArrowLeft aria-hidden />
          Μηνύματα
        </Link>
      </Button>

      <div className="mb-4 space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Νέο μήνυμα</h1>
        <p className="text-sm text-muted-foreground">
          Προς <strong className="text-foreground">{state.username ?? 'τον χρήστη'}</strong>
          {' · '}
          Εκδήλωση{' '}
          <Link to={`/events/${encodeURIComponent(eventID)}`} className="font-medium text-foreground hover:underline">
            {state.eventTitle ?? 'χωρίς τίτλο'}
          </Link>
        </p>
      </div>

      <Card className="p-4">
        <MessageComposer
          onSend={async (text) => {
            await sendMessage({ eventID, toUserID: userID, text });
            navigate('/messages?box=sent', { replace: true });
          }}
        />
      </Card>
    </div>
  );
}
