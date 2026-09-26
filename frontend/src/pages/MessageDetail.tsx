import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Reply, Trash2 } from 'lucide-react';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/hooks/useAuth';
import { useAsyncData } from '@/hooks/useAsyncData';
import { notifyMessagesChanged } from '@/hooks/useUnreadMessages';
import { ApiError } from '@/services/api';
import { deleteMessage, getMessage, markMessageRead } from '@/services/messageService';
import { formatMessageTime } from '@/utils/messages';
import Placeholder from './Placeholder';

// Ένα μήνυμα. Όταν το ανοίγει ο παραλήπτης σημαίνεται ως διαβασμένο.
export default function MessageDetail() {
  const { messageID } = useParams<{ messageID: string }>();
  const navigate = useNavigate();
  const { userID, isProfileLoading } = useAuth();
  const { data: message, error, isLoading } = useAsyncData(messageID ? `message:${messageID}` : null, (signal) =>
    getMessage(messageID!, signal)
  );
  const [isDeleting, setIsDeleting] = useState(false);

  const isRecipient = message !== undefined && userID !== null && message.to_userID === userID;
  const needsRead = isRecipient && !message.isRead;

  // Το άνοιγμα από τον παραλήπτη σημαίνει το μήνυμα ως διαβασμένο και ενημερώνει το badge του header
  useEffect(() => {
    if (!needsRead || !messageID) return;
    void markMessageRead(messageID)
      .then(notifyMessagesChanged)
      .catch(() => {});
  }, [needsRead, messageID]);

  if (error) {
    const notFound = error instanceof ApiError && error.status === 404;
    return (
      <Placeholder
        title={notFound ? 'Το μήνυμα δεν βρέθηκε' : 'Κάτι πήγε στραβά'}
        description={
          notFound
            ? 'Ίσως έχει διαγραφεί ή δεν είναι δικό σου μήνυμα.'
            : 'Δεν ήταν δυνατή η φόρτωση του μηνύματος. Δοκίμασε ξανά σε λίγο.'
        }
      />
    );
  }
  if (isLoading || !message || isProfileLoading) {
    return (
      <div className="mx-auto max-w-3xl space-y-4 px-4 py-8 sm:px-6" aria-busy="true">
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  const backTo = isRecipient ? '/messages' : '/messages?box=sent';
  const fields: [string, string | null][] = [
    ['Από', message.fromUsername],
    ['Προς', message.toUsername],
  ];

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <Button variant="ghost" size="sm" asChild className="-ml-2 mb-4">
        <Link to={backTo}>
          <ArrowLeft aria-hidden />
          {isRecipient ? 'Εισερχόμενα' : 'Απεσταλμένα'}
        </Link>
      </Button>

      <Card className="gap-4 p-5">
        <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[auto_1fr]">
          {fields.map(([label, value]) => (
            <div key={label} className="contents">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="font-medium">{value ?? 'Άγνωστος χρήστης'}</dd>
            </div>
          ))}
          <dt className="text-muted-foreground">Εκδήλωση</dt>
          <dd className="font-medium">
            <Link to={`/events/${encodeURIComponent(message.eventID)}`} className="hover:underline">
              {message.eventTitle ?? 'Εκδήλωση'}
            </Link>
          </dd>
          <dt className="text-muted-foreground">Ημερομηνία</dt>
          <dd>
            <time dateTime={message.sentAt}>{formatMessageTime(message.sentAt)}</time>
            {!isRecipient && message.isRead && <span className="ml-2 text-muted-foreground">· Διαβάστηκε</span>}
          </dd>
        </dl>

        <p className="border-t pt-4 whitespace-pre-wrap wrap-anywhere">{message.text}</p>

        <div className="flex flex-wrap gap-2 border-t pt-4">
          {isRecipient && (
            <Button asChild>
              <Link
                to={`/messages/new/${encodeURIComponent(message.eventID)}/${encodeURIComponent(message.from_userID)}`}
                state={{ eventTitle: message.eventTitle, username: message.fromUsername }}
              >
                <Reply aria-hidden />
                Απάντηση
              </Link>
            </Button>
          )}
          <Button variant="outline" onClick={() => setIsDeleting(true)}>
            <Trash2 aria-hidden />
            Διαγραφή
          </Button>
        </div>
      </Card>

      <ConfirmDialog
        open={isDeleting}
        onOpenChange={setIsDeleting}
        title="Διαγραφή μηνύματος"
        description={
          isRecipient
            ? 'Το μήνυμα θα διαγραφεί από τα εισερχόμενά σου. Ο αποστολέας θα συνεχίσει να το βλέπει στα απεσταλμένα του.'
            : 'Το μήνυμα θα διαγραφεί από τα απεσταλμένά σου. Ο παραλήπτης θα συνεχίσει να το βλέπει στα εισερχόμενά του.'
        }
        confirmLabel="Διαγραφή"
        destructive
        onConfirm={async () => {
          await deleteMessage(message.messageID);
          notifyMessagesChanged();
          navigate(backTo, { replace: true });
        }}
      />
    </div>
  );
}
