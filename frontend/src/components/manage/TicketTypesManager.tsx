import { useState, type FormEvent } from 'react';
import { CircleAlert, Pencil, Trash2, X, Check } from 'lucide-react';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { createTicketType, deleteTicketType, updateTicketType } from '@/services/ticketTypeService';
import type { TicketTypeAdmin } from '@/types/types';
import { describeApiError } from '@/utils/apiErrors';
import { formatPrice } from '@/utils/event';

interface TicketTypesManagerProps {
  eventID: string;
  /** Συνολική χωρητικότητα της εκδήλωσης: το άθροισμα των ποσοτήτων δεν μπορεί να την ξεπεράσει */
  capacity: number | null;
  ticketTypes: TicketTypeAdmin[];
  /** false για ακυρωμένη/ολοκληρωμένη εκδήλωση */
  editable: boolean;
  onChanged: () => void;
}

interface Draft {
  name: string;
  price: string;
  quantity: string;
}

const EMPTY_DRAFT: Draft = { name: '', price: '', quantity: '' };
const sold = (t: TicketTypeAdmin) => (t.quantity ?? 0) - (t.available ?? 0);

// Έλεγχος πριν σταλεί το αίτημα (ο server ξαναελέγχει τα ίδια)
function validate(draft: Draft, room: number | null, minQuantity = 1): string | null {
  const price = Number(draft.price);
  const quantity = Number(draft.quantity);
  if (!draft.name.trim()) return 'Δώσε όνομα στον τύπο εισιτηρίου.';
  if (draft.price.trim() === '' || !Number.isFinite(price) || price < 0) return 'Η τιμή πρέπει να είναι 0 ή μεγαλύτερη.';
  if (!Number.isInteger(quantity) || quantity < 1) return 'Το πλήθος πρέπει να είναι ακέραιος από 1 και πάνω.';
  if (quantity < minQuantity) return `Έχουν ήδη πουληθεί ${minQuantity} εισιτήρια, το πλήθος δεν μπορεί να είναι μικρότερο.`;
  if (room !== null && quantity > room) {
    return room > 0
      ? `Μπορείς να ορίσεις έως ${room} ακόμα εισιτήρια, για να μην ξεπεραστεί η χωρητικότητα.`
      : 'Η χωρητικότητα της εκδήλωσης έχει ήδη κατανεμηθεί πλήρως.';
  }
  return null;
}

export function TicketTypesManager({ eventID, capacity, ticketTypes, editable, onChanged }: TicketTypesManagerProps) {
  const [adding, setAdding] = useState<Draft>(EMPTY_DRAFT);
  const [editingID, setEditingID] = useState<string | null>(null);
  const [editing, setEditing] = useState<Draft>(EMPTY_DRAFT);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState<TicketTypeAdmin | null>(null);

  const allocated = ticketTypes.reduce((sum, t) => sum + (t.quantity ?? 0), 0);
  const remaining = capacity === null ? null : capacity - allocated;

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
      onChanged();
    } catch (err) {
      setError(describeApiError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleAdd = (e: FormEvent) => {
    e.preventDefault();
    const problem = validate(adding, remaining);
    if (problem) return setError(problem);
    void run(async () => {
      await createTicketType(eventID, { name: adding.name.trim(), price: Number(adding.price), quantity: Number(adding.quantity) });
      setAdding(EMPTY_DRAFT);
    });
  };

  const startEdit = (t: TicketTypeAdmin) => {
    setEditingID(t.ticketTypeID);
    setEditing({ name: t.name ?? '', price: String(t.price ?? 0), quantity: String(t.quantity ?? 0) });
    setError(null);
  };

  const saveEdit = (t: TicketTypeAdmin) => {
    // Το υπόλοιπο χωρητικότητας για αυτόν τον τύπο περιλαμβάνει και την τρέχουσα ποσότητά του
    const room = remaining === null ? null : remaining + (t.quantity ?? 0);
    const problem = validate(editing, room, sold(t) || 1);
    if (problem) return setError(problem);
    void run(async () => {
      await updateTicketType(eventID, t.ticketTypeID, {
        name: editing.name.trim(),
        price: Number(editing.price),
        quantity: Number(editing.quantity),
      });
      setEditingID(null);
    });
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Κατανεμημένα εισιτήρια: <strong className="text-foreground">{allocated}</strong>
        {capacity !== null && (
          <>
            {' '}
            από <strong className="text-foreground">{capacity}</strong> (συνολική χωρητικότητα)
          </>
        )}
        . Το άθροισμα των εισιτηρίων δεν μπορεί να ξεπεράσει τη χωρητικότητα.
      </p>

      {error && (
        <Alert variant="destructive" role="alert">
          <CircleAlert aria-hidden />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {ticketTypes.length === 0 ? (
        <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
          Δεν υπάρχουν τύποι εισιτηρίων. Κάθε εκδήλωση χρειάζεται τουλάχιστον έναν.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
              <tr>
                <th className="px-3 py-2 font-medium">Όνομα</th>
                <th className="px-3 py-2 font-medium">Τιμή</th>
                <th className="px-3 py-2 font-medium">Πλήθος</th>
                <th className="px-3 py-2 font-medium">Πουλήθηκαν</th>
                <th className="px-3 py-2 font-medium">Διαθέσιμα</th>
                {editable && <th className="px-3 py-2" />}
              </tr>
            </thead>
            <tbody className="divide-y">
              {ticketTypes.map((t) =>
                editingID === t.ticketTypeID ? (
                  <tr key={t.ticketTypeID}>
                    <td className="px-3 py-2">
                      <Input aria-label="Όνομα" value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} />
                    </td>
                    <td className="px-3 py-2">
                      <Input aria-label="Τιμή" type="number" min={0} step="0.01" className="w-24" value={editing.price} onChange={(e) => setEditing({ ...editing, price: e.target.value })} />
                    </td>
                    <td className="px-3 py-2">
                      <Input aria-label="Πλήθος" type="number" min={1} step={1} className="w-24" value={editing.quantity} onChange={(e) => setEditing({ ...editing, quantity: e.target.value })} />
                    </td>
                    <td className="px-3 py-2 tabular-nums">{sold(t)}</td>
                    <td className="px-3 py-2" />
                    <td className="px-3 py-2">
                      <div className="flex justify-end gap-1">
                        <Button size="icon" aria-label="Αποθήκευση" disabled={busy} onClick={() => saveEdit(t)}>
                          <Check aria-hidden />
                        </Button>
                        <Button size="icon" variant="outline" aria-label="Άκυρο" disabled={busy} onClick={() => setEditingID(null)}>
                          <X aria-hidden />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ) : (
                  <tr key={t.ticketTypeID}>
                    <td className="px-3 py-2 font-medium">{t.name}</td>
                    <td className="px-3 py-2 tabular-nums">{formatPrice(t.price)}</td>
                    <td className="px-3 py-2 tabular-nums">{t.quantity}</td>
                    <td className="px-3 py-2 tabular-nums">{sold(t)}</td>
                    <td className="px-3 py-2 tabular-nums">{t.available}</td>
                    {editable && (
                      <td className="px-3 py-2">
                        <div className="flex justify-end gap-1">
                          <Button size="icon" variant="outline" aria-label={`Επεξεργασία ${t.name}`} disabled={busy} onClick={() => startEdit(t)}>
                            <Pencil aria-hidden />
                          </Button>
                          <Button
                            size="icon"
                            variant="outline"
                            aria-label={`Διαγραφή ${t.name}`}
                            title={
                              sold(t) > 0
                                ? 'Έχει ήδη κρατήσεις, δεν μπορεί να διαγραφεί'
                                : ticketTypes.length <= 1
                                  ? 'Η εκδήλωση χρειάζεται τουλάχιστον έναν τύπο εισιτηρίου'
                                  : undefined
                            }
                            disabled={busy || sold(t) > 0 || ticketTypes.length <= 1}
                            onClick={() => setDeleting(t)}
                          >
                            <Trash2 aria-hidden />
                          </Button>
                        </div>
                      </td>
                    )}
                  </tr>
                )
              )}
            </tbody>
          </table>
        </div>
      )}

      {editable ? (
        <form onSubmit={handleAdd} className="flex flex-wrap items-end gap-3 rounded-lg border p-3">
          <label className="min-w-40 flex-1 space-y-1 text-sm font-medium">
            Όνομα
            <Input value={adding.name} maxLength={255} placeholder="π.χ. Γενική είσοδος" onChange={(e) => setAdding({ ...adding, name: e.target.value })} />
          </label>
          <label className="w-28 space-y-1 text-sm font-medium">
            Τιμή (€)
            <Input type="number" min={0} step="0.01" value={adding.price} onChange={(e) => setAdding({ ...adding, price: e.target.value })} />
          </label>
          <label className="w-28 space-y-1 text-sm font-medium">
            Πλήθος
            <Input type="number" min={1} step={1} value={adding.quantity} onChange={(e) => setAdding({ ...adding, quantity: e.target.value })} />
          </label>
          <Button type="submit" size="lg" className="h-8" disabled={busy}>
            Προσθήκη
          </Button>
        </form>
      ) : (
        <p className="text-sm text-muted-foreground">Η εκδήλωση δεν δέχεται πια αλλαγές στα εισιτήρια.</p>
      )}

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Διαγραφή τύπου εισιτηρίου"
        description={<>Ο τύπος «{deleting?.name}» θα διαγραφεί οριστικά.</>}
        confirmLabel="Διαγραφή"
        destructive
        onConfirm={async () => {
          if (!deleting) return;
          await deleteTicketType(eventID, deleting.ticketTypeID);
          onChanged();
        }}
      />
    </div>
  );
}
