import { Link } from 'react-router-dom';
import { CircleAlert, MessageSquare } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useResource } from '@/hooks/useResource';
import { cn } from '@/lib/utils';
import { getConversations } from '@/services/messageService';
import type { ConversationItem } from '@/types/types';
import { formatMessageListTime } from '@/utils/messages';

// Αρχικά της συζήτησης, για το κυκλικό avatar (χωρίς φωτογραφίες χρηστών στο σύστημα)
function initials(name: string | null): string {
  return (name ?? '?').trim().slice(0, 2).toUpperCase();
}

function ConversationRow({ conversation: c }: { conversation: ConversationItem }) {
  const isNew = c.unread > 0;

  return (
    <li>
      <Link
        to={`/messages/${encodeURIComponent(c.eventID)}/${encodeURIComponent(c.otherUserID)}`}
        state={{ eventTitle: c.eventTitle, username: c.otherUsername }}
        className="flex min-w-0 items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:outline-none"
      >
        <span
          aria-hidden
          className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary"
        >
          {initials(c.otherUsername)}
        </span>
        <div className="min-w-0 flex-1 space-y-0.5">
          <div className="flex items-baseline justify-between gap-3">
            <p className={cn('truncate text-sm', isNew ? 'font-semibold' : 'font-medium')}>
              {c.otherUsername ?? 'Άγνωστος χρήστης'}
            </p>
            <time dateTime={c.lastSentAt} className="shrink-0 text-xs text-muted-foreground">
              {formatMessageListTime(c.lastSentAt)}
            </time>
          </div>
          <p className="truncate text-xs text-muted-foreground">{c.eventTitle ?? 'Εκδήλωση'}</p>
          <p className={cn('truncate text-sm', isNew ? 'font-medium text-foreground' : 'text-muted-foreground')}>
            {c.lastIsMine && <span className="text-muted-foreground">Εσύ: </span>}
            {c.lastText}
          </p>
        </div>
        {isNew && (
          <span
            className="ml-1 min-w-5 shrink-0 rounded-full bg-primary px-1.5 text-center text-xs leading-5 font-medium text-primary-foreground"
            aria-label={`${c.unread} νέα μηνύματα`}
          >
            {c.unread}
          </span>
        )}
      </Link>
    </li>
  );
}

// Λίστα συζητήσεων (μία ανά εκδήλωση + άλλο χρήστη), σαν εφαρμογή chat
export default function Messages() {
  const { data, error, isLoading } = useResource('messages:conversations', getConversations);

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <div className="mb-6 space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Μηνύματα</h1>
        <p className="text-muted-foreground">
          Επικοινωνία με τον διοργανωτή μιας εκδήλωσης, αφού κάνεις κράτηση, ή με τους συμμετέχοντες στις δικές σου.
        </p>
      </div>

      <Card className="gap-0 p-0">
        {error ? (
          <Alert variant="destructive" className="m-4 w-auto">
            <CircleAlert aria-hidden />
            <AlertDescription>Δεν ήταν δυνατή η φόρτωση των μηνυμάτων.</AlertDescription>
          </Alert>
        ) : isLoading ? (
          <div className="space-y-3 p-4" aria-busy="true">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="h-16 w-full" />
            ))}
          </div>
        ) : !data || data.length === 0 ? (
          <div className="flex flex-col items-center gap-3 p-10 text-center">
            <MessageSquare aria-hidden className="size-10 text-muted-foreground" />
            <p className="text-muted-foreground">Δεν έχεις ακόμα καμία συζήτηση.</p>
            <p className="max-w-sm text-sm text-muted-foreground">
              Μπορείς να γράψεις στον διοργανωτή μιας εκδήλωσης μόλις κάνεις κράτηση σε αυτήν.
            </p>
            <Button asChild>
              <Link to="/bookings">Οι κρατήσεις μου</Link>
            </Button>
          </div>
        ) : (
          <ul className="divide-y">
            {data.map((c) => (
              <ConversationRow key={`${c.eventID}:${c.otherUserID}`} conversation={c} />
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
