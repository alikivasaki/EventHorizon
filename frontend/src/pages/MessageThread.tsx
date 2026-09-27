import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { ArrowLeft, Trash2 } from 'lucide-react';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/hooks/useAuth';
import { notifyMessagesChanged } from '@/hooks/useUnreadMessages';
import { useResource } from '@/hooks/useResource';
import { cn } from '@/lib/utils';
import { MessageComposer } from '@/components/messages/MessageComposer';
import { deleteMessage, getThread, sendMessage } from '@/services/messageService';
import type { MessageItem } from '@/types/types';
import { formatMessageTime } from '@/utils/messages';

// Πληροφορίες από τον σύνδεσμο που άνοιξε αυτή τη συζήτηση (ώστε να φαίνεται τίτλος/όνομα πριν φορτώσουν τα μηνύματα)
interface ThreadLinkState {
  eventTitle?: string | null;
  username?: string | null;
}

function Bubble({ message, isMine, onDelete }: { message: MessageItem; isMine: boolean; onDelete: () => void }) {
  return (
    <li className={cn('group flex', isMine ? 'justify-end' : 'justify-start')}>
      <div className={cn('flex max-w-[80%] items-end gap-1.5', isMine && 'flex-row-reverse')}>
        <div
          className={cn(
            'rounded-2xl px-3.5 py-2 text-sm whitespace-pre-wrap wrap-anywhere',
            isMine
              ? 'rounded-br-sm bg-primary text-primary-foreground'
              : 'rounded-bl-sm bg-muted text-foreground'
          )}
        >
          {message.text}
          <div
            className={cn(
              'mt-1 flex items-center gap-1 text-[11px]',
              isMine ? 'text-primary-foreground/70' : 'text-muted-foreground'
            )}
          >
            <time dateTime={message.sentAt}>{formatMessageTime(message.sentAt)}</time>
            {isMine && message.isRead && <span>· Διαβάστηκε</span>}
          </div>
        </div>
        <button
          type="button"
          aria-label="Διαγραφή μηνύματος"
          onClick={onDelete}
          className="mb-1 rounded-full p-1.5 text-muted-foreground opacity-0 transition-opacity hover:bg-muted hover:text-destructive focus-visible:opacity-100 group-hover:opacity-100"
        >
          <Trash2 aria-hidden className="size-3.5" />
        </button>
      </div>
    </li>
  );
}

// Μια συζήτηση (εκδήλωση + άλλος χρήστης) σε μορφή chat: φυσαλίδες + πεδίο αποστολής κάτω.
export default function MessageThread() {
  const { eventID, otherUserID } = useParams<{ eventID: string; otherUserID: string }>();
  const state = (useLocation().state as ThreadLinkState | null) ?? {};
  const { userID } = useAuth();
  const bottomRef = useRef<HTMLDivElement>(null);

  const key = eventID && otherUserID ? `messages:thread:${eventID}:${otherUserID}` : '';
  const { data, error, isLoading, reload } = useResource(key, (signal) =>
    eventID && otherUserID ? getThread(eventID, otherUserID, signal) : Promise.resolve([] as MessageItem[])
  );
  const [deleting, setDeleting] = useState<MessageItem | null>(null);

  // Άνοιγμα της συζήτησης = διαβάστηκαν τα εισερχόμενα (το κάνει ο server), ενημέρωση του badge στο header
  useEffect(() => {
    if (data) notifyMessagesChanged();
  }, [data]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: 'end' });
  }, [data]);

  if (!eventID || !otherUserID) {
    return <p className="mx-auto max-w-3xl px-4 py-8 text-center text-muted-foreground">Η συζήτηση δεν βρέθηκε.</p>;
  }

  const firstMessage = data?.[0];
  const otherFromData =
    firstMessage && (firstMessage.from_userID === otherUserID ? firstMessage.fromUsername : firstMessage.toUsername);
  const otherUsername = state.username ?? otherFromData ?? null;
  const eventTitle = state.eventTitle ?? firstMessage?.eventTitle ?? null;

  return (
    <div className="mx-auto flex h-[calc(100vh-4rem)] max-w-3xl flex-col px-4 py-4 sm:px-6">
      <div className="mb-3 flex items-center gap-2">
        <Button variant="ghost" size="icon" asChild>
          <Link to="/messages">
            <ArrowLeft aria-hidden />
          </Link>
        </Button>
        <div className="min-w-0">
          <p className="truncate font-semibold">{otherUsername ?? 'Άγνωστος χρήστης'}</p>
          <Link
            to={`/events/${encodeURIComponent(eventID)}`}
            className="block truncate text-xs text-muted-foreground hover:underline"
          >
            {eventTitle ?? 'Εκδήλωση'}
          </Link>
        </div>
      </div>

      <Card className="flex min-h-0 flex-1 flex-col gap-0 overflow-hidden p-0">
        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          {error ? (
            <p className="text-center text-sm text-muted-foreground">Δεν ήταν δυνατή η φόρτωση των μηνυμάτων.</p>
          ) : isLoading ? (
            <div className="space-y-3" aria-busy="true">
              <Skeleton className="ml-auto h-10 w-2/3" />
              <Skeleton className="h-10 w-1/2" />
              <Skeleton className="ml-auto h-10 w-3/5" />
            </div>
          ) : !data || data.length === 0 ? (
            <p className="text-center text-sm text-muted-foreground">
              Δεν υπάρχουν ακόμα μηνύματα. Γράψε το πρώτο μήνυμα παρακάτω.
            </p>
          ) : (
            <ul className="space-y-2">
              {data.map((m) => (
                <Bubble key={m.messageID} message={m} isMine={m.from_userID === userID} onDelete={() => setDeleting(m)} />
              ))}
              <div ref={bottomRef} />
            </ul>
          )}
        </div>

        <div className="border-t p-3">
          <MessageComposer
            onSend={async (text) => {
              await sendMessage({ eventID, toUserID: otherUserID, text });
              reload();
            }}
          />
        </div>
      </Card>

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Διαγραφή μηνύματος"
        description="Το μήνυμα θα διαγραφεί μόνο από τη δική σου πλευρά της συζήτησης· ο άλλος χρήστης θα συνεχίσει να το βλέπει."
        confirmLabel="Διαγραφή"
        destructive
        onConfirm={async () => {
          if (!deleting) return;
          await deleteMessage(deleting.messageID);
          reload();
        }}
      />
    </div>
  );
}
