import { useState } from 'react';
import { Ban, Rocket, Trash2 } from 'lucide-react';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { cancelEvent, deleteEvent, publishEvent } from '@/services/eventService';
import type { EventDetail } from '@/types/types';

interface EventActionsProps {
  event: EventDetail;
  ticketTypeCount: number;
  /** null όσο δεν έχουν φορτωθεί οι κρατήσεις */
  bookingCount: number | null;
  onChanged: () => void;
  onDeleted: () => void;
}

type Pending = 'publish' | 'cancel' | 'delete' | null;

// Δημοσίευση, ακύρωση και διαγραφή, με τους κανόνες της εκφώνησης:
//  - διαγραφή πριν τη δημοσίευση ή, το αργότερο, πριν την πρώτη κράτηση (επιλογή του διοργανωτή, ποτέ αυτόματα)
//  - ακύρωση μόνο για δημοσιευμένη εκδήλωση (status CANCELLED, τα δεδομένα μένουν)
export function EventActions({ event, ticketTypeCount, bookingCount, onChanged, onDeleted }: EventActionsProps) {
  const [pending, setPending] = useState<Pending>(null);
  const [cancelNote, setCancelNote] = useState('');
  const { eventID, status } = event;

  // Τι λείπει για να δημοσιευτεί (τα ίδια ελέγχει και το backend)
  const blockers: string[] = [];
  if (event.categories.length === 0) blockers.push('Πρόσθεσε τουλάχιστον μία κατηγορία.');
  if (ticketTypeCount === 0) blockers.push('Πρόσθεσε τουλάχιστον έναν τύπο εισιτηρίου.');
  if (event.endDateTime && new Date(event.endDateTime) < new Date()) blockers.push('Η λήξη της εκδήλωσης είναι στο παρελθόν.');

  // Διαγράφεται όσο δεν υπάρχει καμία κράτηση, σε οποιαδήποτε κατάσταση. Μετά, μόνο ακύρωση.
  const canDelete = bookingCount === 0;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {status === 'DRAFT' && (
          <Button disabled={blockers.length > 0} onClick={() => setPending('publish')}>
            <Rocket aria-hidden />
            Δημοσίευση
          </Button>
        )}
        {status === 'PUBLISHED' && (
          <Button variant="destructive" onClick={() => setPending('cancel')}>
            <Ban aria-hidden />
            Ακύρωση εκδήλωσης
          </Button>
        )}
        {canDelete && (
          <Button variant="destructive" onClick={() => setPending('delete')}>
            <Trash2 aria-hidden />
            Διαγραφή
          </Button>
        )}
      </div>

      {status === 'DRAFT' && blockers.length > 0 && (
        <ul className="list-disc space-y-0.5 pl-5 text-sm text-muted-foreground">
          {blockers.map((b) => (
            <li key={b}>{b}</li>
          ))}
        </ul>
      )}
      {bookingCount !== null && bookingCount > 0 && (
        <p className="text-sm text-muted-foreground">
          Η εκδήλωση έχει κρατήσεις, οπότε δεν μπορεί να διαγραφεί.
          {status === 'PUBLISHED' && ' Μπορείς να την ακυρώσεις.'} Οι κρατήσεις παραμένουν αποθηκευμένες για ιστορικούς λόγους.
        </p>
      )}
      {status === 'PUBLISHED' && bookingCount === 0 && (
        <p className="text-sm text-muted-foreground">
          Η εκδήλωση δεν έχει ακόμα κρατήσεις, οπότε μπορείς να τη διαγράψεις. Μόλις γίνει η πρώτη κράτηση, θα μπορείς μόνο
          να την ακυρώσεις.
        </p>
      )}

      <ConfirmDialog
        open={pending === 'publish'}
        onOpenChange={(open) => !open && setPending(null)}
        title="Δημοσίευση εκδήλωσης"
        description="Μετά τη δημοσίευση η εκδήλωση θα είναι ορατή σε όλους και θα δέχεται κρατήσεις. Δεν θα μπορεί πια να διαγραφεί, μόνο να ακυρωθεί."
        confirmLabel="Δημοσίευση"
        onConfirm={async () => {
          await publishEvent(eventID);
          onChanged();
        }}
      />
      <ConfirmDialog
        open={pending === 'cancel'}
        onOpenChange={(open) => !open && setPending(null)}
        title="Ακύρωση εκδήλωσης"
        description={
          <>
            Δεν θα επιτρέπονται νέες κρατήσεις και θα σταλεί ενημερωτικό μήνυμα σε όλους όσους έχουν κάνει
            κράτηση{bookingCount ? ` (${bookingCount} κρατήσεις)` : ''}. Τα δεδομένα της εκδήλωσης
            παραμένουν αποθηκευμένα. <strong>Η ακύρωση δεν αναιρείται.</strong>
          </>
        }
        extra={
          <div className="space-y-1.5">
            <Label htmlFor="cancel-note">Μήνυμα προς τους συμμετέχοντες (προαιρετικό)</Label>
            <Textarea
              id="cancel-note"
              value={cancelNote}
              onChange={(e) => setCancelNote(e.target.value)}
              maxLength={1500}
              rows={3}
              placeholder="π.χ. Θα γίνει επιστροφή των χρημάτων σας εντός 5 ημερών."
            />
            <p className="text-xs text-muted-foreground">
              Προστίθεται στο ενημερωτικό μήνυμα ακύρωσης που θα λάβουν όσοι έχουν κράτηση.
            </p>
          </div>
        }
        confirmLabel="Ακύρωση εκδήλωσης"
        destructive
        onConfirm={async () => {
          await cancelEvent(eventID, cancelNote);
          setCancelNote('');
          onChanged();
        }}
      />
      <ConfirmDialog
        open={pending === 'delete'}
        onOpenChange={(open) => !open && setPending(null)}
        title="Διαγραφή εκδήλωσης"
        description="Η εκδήλωση θα διαγραφεί οριστικά μαζί με τους τύπους εισιτηρίων και τις φωτογραφίες της. Δεν αναιρείται."
        confirmLabel="Διαγραφή"
        destructive
        onConfirm={async () => {
          await deleteEvent(eventID);
          onDeleted();
        }}
      />
    </div>
  );
}
