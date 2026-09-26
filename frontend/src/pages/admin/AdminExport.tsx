import { useState } from 'react';
import { CircleAlert, CircleCheck, Download } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { exportEvents } from '@/services/adminService';
import type { ExportFormat } from '@/types/types';
import { ApiError } from '@/services/api';
import { describeApiError } from '@/utils/apiErrors';

const FORMATS: { id: ExportFormat; label: string; hint: string }[] = [
  { id: 'xml', label: 'XML', hint: 'Σύμφωνα με το DTD της εκφώνησης (το DTD περιλαμβάνεται στο αρχείο).' },
  { id: 'json', label: 'JSON', hint: 'Η ίδια δομή σε JSON.' },
];

// Εξαγωγή των εκδηλώσεων (όλων ή ενός χρήστη) σε XML ή JSON
export default function AdminExport() {
  const [format, setFormat] = useState<ExportFormat>('xml');
  const [onlyUser, setOnlyUser] = useState(false);
  const [username, setUsername] = useState('');
  const [includeDrafts, setIncludeDrafts] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const canExport = !isExporting && (!onlyUser || username.trim() !== '');

  const handleExport = async () => {
    setIsExporting(true);
    setMessage(null);
    try {
      const { blob, filename } = await exportEvents({
        format,
        username: onlyUser ? username.trim() : undefined,
        includeDrafts,
      });
      // Λήψη μέσω προσωρινού link (το αίτημα χρειάζεται το token, οπότε δεν γίνεται με απλό href)
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename ?? `events.${format}`;
      link.click();
      URL.revokeObjectURL(url);
      setMessage({ ok: true, text: `Το αρχείο ${link.download} κατέβηκε.` });
    } catch (error) {
      setMessage({
        ok: false,
        text:
          error instanceof ApiError && error.status === 404
            ? 'Δεν υπάρχει χρήστης με αυτό το όνομα.'
            : describeApiError(error),
      });
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <Card className="max-w-xl gap-5 p-5">
      <div className="space-y-1">
        <h2 className="text-lg font-semibold">Εξαγωγή εκδηλώσεων</h2>
        <p className="text-sm text-muted-foreground">
          Οι εκδηλώσεις εξάγονται μαζί με τους τύπους εισιτηρίων, τις κρατήσεις και τις φωτογραφίες τους.
        </p>
      </div>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Μορφή</legend>
        {FORMATS.map(({ id, label, hint }) => (
          <label key={id} className="flex cursor-pointer items-start gap-2 text-sm">
            <input type="radio" name="format" className="mt-1 accent-primary" checked={format === id} onChange={() => setFormat(id)} />
            <span>
              <span className="font-medium">{label}</span>
              <span className="block text-muted-foreground">{hint}</span>
            </span>
          </label>
        ))}
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Ποιες εκδηλώσεις</legend>
        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <input type="radio" name="scope" className="accent-primary" checked={!onlyUser} onChange={() => setOnlyUser(false)} />
          Όλες
        </label>
        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <input type="radio" name="scope" className="accent-primary" checked={onlyUser} onChange={() => setOnlyUser(true)} />
          Ενός χρήστη (διοργανωτή)
        </label>
        {onlyUser && (
          <div className="space-y-1.5 pl-6">
            <Label htmlFor="export-username">Όνομα χρήστη</Label>
            <Input id="export-username" value={username} onChange={(e) => setUsername(e.target.value)} className="h-10" />
          </div>
        )}
      </fieldset>

      <label className="flex cursor-pointer items-start gap-2 text-sm">
        <input type="checkbox" className="mt-1 accent-primary" checked={includeDrafts} onChange={(e) => setIncludeDrafts(e.target.checked)} />
        <span>
          Συμπερίληψη πρόχειρων εκδηλώσεων
          <span className="block text-muted-foreground">Μπορεί να μην είναι έγκυρες ως προς το DTD (δεν έχουν απαραίτητα εισιτήρια).</span>
        </span>
      </label>

      {message && (
        <Alert variant={message.ok ? 'default' : 'destructive'} role={message.ok ? 'status' : 'alert'}>
          {message.ok ? <CircleCheck aria-hidden /> : <CircleAlert aria-hidden />}
          <AlertDescription>{message.text}</AlertDescription>
        </Alert>
      )}

      <Button size="lg" className="h-10 w-fit" disabled={!canExport} onClick={() => void handleExport()}>
        <Download aria-hidden />
        {isExporting ? 'Εξαγωγή…' : 'Λήψη αρχείου'}
      </Button>
    </Card>
  );
}
