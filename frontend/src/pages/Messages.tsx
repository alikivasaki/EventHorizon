import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CircleAlert, MessageSquare, Trash2 } from 'lucide-react';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { notifyMessagesChanged, useUnreadMessages } from '@/hooks/useUnreadMessages';
import { useResource } from '@/hooks/useResource';
import { cn } from '@/lib/utils';
import { deleteMessage, getMessages } from '@/services/messageService';
import type { MessageBox, MessageItem } from '@/types/types';
import { formatMessageListTime } from '@/utils/messages';

const BOXES: { id: MessageBox; label: string }[] = [
  { id: 'inbox', label: 'Εισερχόμενα' },
  { id: 'sent', label: 'Απεσταλμένα' },
];

interface RowProps {
  message: MessageItem;
  box: MessageBox;
  onDelete: (message: MessageItem) => void;
}

function MessageRow({ message: m, box, onDelete }: RowProps) {
  // Στα εισερχόμενα φαίνεται ο αποστολέας, στα απεσταλμένα ο παραλήπτης
  const other = box === 'inbox' ? m.fromUsername : m.toUsername;
  const isNew = box === 'inbox' && !m.isRead;

  return (
    <li className="flex items-stretch">
      <Link
        to={`/messages/${encodeURIComponent(m.messageID)}`}
        className="flex min-w-0 flex-1 items-start gap-3 px-4 py-3 transition-colors hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:outline-none"
      >
        <span
          aria-hidden={!isNew}
          aria-label={isNew ? 'Νέο μήνυμα' : undefined}
          className={cn('mt-1.5 size-2 shrink-0 rounded-full', isNew ? 'bg-primary' : 'bg-transparent')}
        />
        <div className="min-w-0 flex-1 space-y-0.5">
          <div className="flex items-baseline justify-between gap-3">
            <p className={cn('truncate text-sm', isNew ? 'font-semibold' : 'font-medium')}>
              <span className="text-muted-foreground">{box === 'inbox' ? 'Από ' : 'Προς '}</span>
              {other ?? 'Άγνωστος χρήστης'}
            </p>
            <time dateTime={m.sentAt} className="shrink-0 text-xs text-muted-foreground">
              {formatMessageListTime(m.sentAt)}
            </time>
          </div>
          <p className="truncate text-xs text-muted-foreground">{m.eventTitle ?? 'Εκδήλωση'}</p>
          <p className={cn('truncate text-sm', isNew ? 'text-foreground' : 'text-muted-foreground')}>{m.text}</p>
        </div>
      </Link>
      <div className="flex items-center pr-3">
        <Button size="icon" variant="ghost" aria-label="Διαγραφή μηνύματος" onClick={() => onDelete(m)}>
          <Trash2 aria-hidden />
        </Button>
      </div>
    </li>
  );
}

// Messaging: κατάλογοι Εισερχόμενα / Απεσταλμένα, ένδειξη νέων μηνυμάτων και διαγραφή
export default function Messages() {
  const [searchParams, setSearchParams] = useSearchParams();
  const box: MessageBox = searchParams.get('box') === 'sent' ? 'sent' : 'inbox';
  const { data, error, isLoading, reload } = useResource(`messages:${box}`, (signal) => getMessages(box, signal));
  const unread = useUnreadMessages(true);
  const [deleting, setDeleting] = useState<MessageItem | null>(null);

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <div className="mb-6 space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Μηνύματα</h1>
        <p className="text-muted-foreground">
          Επικοινωνία με τον διοργανωτή μιας εκδήλωσης, αφού κάνεις κράτηση, ή με τους συμμετέχοντες στις δικές σου.
        </p>
      </div>

      <div role="tablist" aria-label="Κατάλογοι μηνυμάτων" className="mb-4 flex gap-1 border-b">
        {BOXES.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={box === id}
            onClick={() => setSearchParams(id === 'inbox' ? {} : { box: id })}
            className={cn(
              '-mb-px flex items-center gap-2 border-b-2 px-3 py-2 text-sm font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
              box === id ? 'border-primary text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground'
            )}
          >
            {label}
            {id === 'inbox' && unread > 0 && (
              <span
                className="min-w-5 rounded-full bg-primary px-1.5 text-center text-xs leading-5 font-medium text-primary-foreground"
                aria-label={`${unread} νέα μηνύματα`}
              >
                {unread}
              </span>
            )}
          </button>
        ))}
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
            <p className="text-muted-foreground">
              {box === 'inbox' ? 'Δεν έχεις εισερχόμενα μηνύματα.' : 'Δεν έχεις απεσταλμένα μηνύματα.'}
            </p>
            <p className="max-w-sm text-sm text-muted-foreground">
              Μπορείς να γράψεις στον διοργανωτή μιας εκδήλωσης μόλις κάνεις κράτηση σε αυτήν.
            </p>
            <Button asChild>
              <Link to="/bookings">Οι κρατήσεις μου</Link>
            </Button>
          </div>
        ) : (
          <ul className="divide-y">
            {data.map((m) => (
              <MessageRow key={m.messageID} message={m} box={box} onDelete={setDeleting} />
            ))}
          </ul>
        )}
      </Card>

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Διαγραφή μηνύματος"
        description={
          box === 'inbox'
            ? 'Το μήνυμα θα διαγραφεί από τα εισερχόμενά σου. Ο αποστολέας θα συνεχίσει να το βλέπει στα απεσταλμένα του.'
            : 'Το μήνυμα θα διαγραφεί από τα απεσταλμένά σου. Ο παραλήπτης θα συνεχίσει να το βλέπει στα εισερχόμενά του.'
        }
        confirmLabel="Διαγραφή"
        destructive
        onConfirm={async () => {
          if (!deleting) return;
          await deleteMessage(deleting.messageID);
          reload();
          notifyMessagesChanged();
        }}
      />
    </div>
  );
}
