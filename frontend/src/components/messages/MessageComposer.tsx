import { useState, type FormEvent, type KeyboardEvent } from 'react';
import { CircleAlert, SendHorizontal } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { describeApiError } from '@/utils/apiErrors';
import { MAX_MESSAGE_LENGTH } from '@/utils/messages';

interface MessageComposerProps {
  /** Πρέπει να πετάξει σφάλμα αν η αποστολή αποτύχει. Αν πετύχει, το κείμενο καθαρίζει. */
  onSend: (text: string) => Promise<void>;
}

export function MessageComposer({ onSend }: MessageComposerProps) {
  const [text, setText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const trimmed = text.trim();
  const canSend = trimmed.length > 0 && !isSending;
  const remaining = MAX_MESSAGE_LENGTH - text.length;

  const submit = async () => {
    if (!canSend) return;
    setIsSending(true);
    setError(null);
    try {
      await onSend(trimmed);
      setText('');
    } catch (err) {
      setError(describeApiError(err));
    } finally {
      setIsSending(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void submit();
  };

  // Enter = νέα γραμμή, Ctrl/Cmd+Enter = αποστολή
  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      void submit();
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-2">
      {error && (
        <Alert variant="destructive">
          <CircleAlert aria-hidden />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      <div className="flex items-end gap-2">
        <Textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={handleKeyDown}
          maxLength={MAX_MESSAGE_LENGTH}
          rows={2}
          placeholder="Γράψε ένα μήνυμα…"
          aria-label="Μήνυμα"
          className="max-h-40 resize-none"
        />
        <Button type="submit" size="lg" className="h-10" disabled={!canSend}>
          <SendHorizontal aria-hidden />
          Αποστολή
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">
        Ctrl+Enter για αποστολή
        {remaining <= 200 && ` · ${remaining} χαρακτήρες ακόμα`}
      </p>
    </form>
  );
}
