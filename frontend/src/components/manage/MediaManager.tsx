import { useRef, useState, type ChangeEvent } from 'react';
import { CircleAlert, ImagePlus, Trash2 } from 'lucide-react';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useResource } from '@/hooks/useResource';
import { deleteEventPhoto, getEventMedia, uploadEventPhoto } from '@/services/mediaService';
import type { EventMedia } from '@/types/types';
import { describeApiError } from '@/utils/apiErrors';

const MAX_PHOTOS = 10;
const MAX_BYTES = 5 * 1024 * 1024;
const ACCEPT = 'image/jpeg,image/png,image/gif,image/webp';

interface MediaManagerProps {
  eventID: string;
  editable: boolean;
}

// Φωτογραφίες της εκδήλωσης (Media/Photo). Η πρώτη είναι το εξώφυλλο.
export function MediaManager({ eventID, editable }: MediaManagerProps) {
  const { data: photos, error, isLoading, reload } = useResource(`media:${eventID}`, (signal) =>
    getEventMedia(eventID, signal)
  );
  const inputRef = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<string | null>(null);
  const [problems, setProblems] = useState<string[]>([]);
  const [deleting, setDeleting] = useState<EventMedia | null>(null);

  const count = photos?.length ?? 0;

  const handleFiles = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = ''; // ώστε να ξαναδιαλεχτεί το ίδιο αρχείο
    if (files.length === 0) return;

    const found: string[] = [];
    let slots = MAX_PHOTOS - count;
    for (const [index, file] of files.entries()) {
      if (slots <= 0) {
        found.push(`«${file.name}»: μια εκδήλωση μπορεί να έχει έως ${MAX_PHOTOS} φωτογραφίες.`);
        continue;
      }
      if (file.size > MAX_BYTES) {
        found.push(`«${file.name}»: η φωτογραφία πρέπει να είναι έως 5 MB.`);
        continue;
      }
      setProgress(`Ανέβασμα ${index + 1} από ${files.length}…`);
      try {
        await uploadEventPhoto(eventID, file);
        slots -= 1;
      } catch (err) {
        found.push(`«${file.name}»: ${describeApiError(err)}`);
      }
    }
    setProgress(null);
    setProblems(found);
    reload();
  };

  return (
    <div className="space-y-4">
      {error && (
        <Alert variant="destructive">
          <CircleAlert aria-hidden />
          <AlertDescription>Δεν ήταν δυνατή η φόρτωση των φωτογραφιών.</AlertDescription>
        </Alert>
      )}
      {problems.length > 0 && (
        <Alert variant="destructive" role="alert">
          <CircleAlert aria-hidden />
          <AlertDescription>
            <ul className="list-disc pl-4">
              {problems.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      )}

      {isLoading ? (
        <Skeleton className="h-32 w-full" />
      ) : count === 0 ? (
        <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
          Δεν έχεις προσθέσει φωτογραφίες. Είναι προαιρετικές, αλλά κάνουν την εκδήλωση πιο ελκυστική.
        </p>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {photos!.map((photo, index) => (
            <li key={photo.mediaID} className="group relative aspect-4/3 overflow-hidden rounded-lg bg-muted ring-1 ring-foreground/10">
              <img src={photo.url} alt="" className="size-full object-cover" loading="lazy" />
              {index === 0 && (
                <span className="absolute top-2 left-2 rounded-full bg-background/90 px-2 py-0.5 text-xs font-medium">Εξώφυλλο</span>
              )}
              {editable && (
                <Button
                  size="icon"
                  variant="outline"
                  className="absolute top-2 right-2 bg-background/90"
                  aria-label="Διαγραφή φωτογραφίας"
                  onClick={() => setDeleting(photo)}
                >
                  <Trash2 aria-hidden />
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}

      {editable ? (
        <div className="flex flex-wrap items-center gap-3">
          <input ref={inputRef} type="file" accept={ACCEPT} multiple hidden onChange={(e) => void handleFiles(e)} />
          <Button variant="outline" disabled={progress !== null || count >= MAX_PHOTOS} onClick={() => inputRef.current?.click()}>
            <ImagePlus aria-hidden />
            {progress ?? 'Προσθήκη φωτογραφιών'}
          </Button>
          <p className="text-xs text-muted-foreground">
            JPEG, PNG, GIF ή WebP, έως 5 MB η καθεμία · {count}/{MAX_PHOTOS}
          </p>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">Η εκδήλωση δεν δέχεται πια αλλαγές στις φωτογραφίες.</p>
      )}

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Διαγραφή φωτογραφίας"
        description="Η φωτογραφία θα διαγραφεί οριστικά."
        confirmLabel="Διαγραφή"
        destructive
        onConfirm={async () => {
          if (!deleting) return;
          await deleteEventPhoto(eventID, deleting.mediaID);
          reload();
        }}
      />
    </div>
  );
}
