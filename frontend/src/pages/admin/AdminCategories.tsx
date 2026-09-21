import { useState, type FormEvent } from 'react';
import { CircleAlert, Plus } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { useAsyncData } from '@/hooks/useAsyncData';
import { ApiError } from '@/services/api';
import { createCategory } from '@/services/adminService';
import { getCategories } from '@/services/categoryService';
import type { Category } from '@/types/types';

function getCreateErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.message === 'Category already exists') return 'Υπάρχει ήδη κατηγορία με αυτό το όνομα.';
    if (error.message === 'Category name is required') return 'Γράψε ένα όνομα για την κατηγορία.';
  }
  return 'Η κατηγορία δεν δημιουργήθηκε. Δοκίμασε ξανά.';
}

export default function AdminCategories() {
  const { data, error, isLoading } = useAsyncData('categories', getCategories);
  const [created, setCreated] = useState<Category[]>([]);
  const [name, setName] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const categories = [...(data ?? []), ...created];

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setFormError(getCreateErrorMessage(new ApiError(400, 'Category name is required')));
      return;
    }

    setIsSubmitting(true);
    setFormError(null);
    try {
      const { categoryID, name: savedName } = await createCategory(trimmed);
      setCreated((prev) => [...prev, { categoryID, name: savedName }]);
      setName('');
    } catch (err) {
      setFormError(getCreateErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
      <Card className="gap-0 p-0">
        <div className="border-b px-4 py-3 text-sm font-medium">
          Κατηγορίες{!isLoading && !error && ` (${categories.length})`}
        </div>
        {error ? (
          <Alert variant="destructive" className="m-4 w-auto">
            <CircleAlert aria-hidden />
            <AlertDescription>Δεν ήταν δυνατή η φόρτωση των κατηγοριών.</AlertDescription>
          </Alert>
        ) : isLoading ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="h-8 w-full" />
            ))}
          </div>
        ) : categories.length === 0 ? (
          <p className="p-8 text-center text-muted-foreground">Δεν υπάρχουν κατηγορίες ακόμα.</p>
        ) : (
          <ul className="divide-y">
            {categories.map((c) => (
              <li key={c.categoryID} className="px-4 py-3 text-sm">
                {c.name}
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card className="h-fit p-4">
        <form onSubmit={handleSubmit} noValidate className="space-y-3">
          <h2 className="font-medium">Νέα κατηγορία</h2>
          {formError && (
            <Alert variant="destructive">
              <CircleAlert aria-hidden />
              <AlertDescription>{formError}</AlertDescription>
            </Alert>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="category-name">Όνομα</Label>
            <Input
              id="category-name"
              className="h-10"
              value={name}
              maxLength={100}
              onChange={(e) => {
                setName(e.target.value);
                setFormError(null);
              }}
            />
          </div>
          <Button type="submit" className="h-10 w-full" disabled={isSubmitting}>
            <Plus aria-hidden />
            {isSubmitting ? 'Δημιουργία…' : 'Δημιουργία'}
          </Button>
        </form>
      </Card>
    </div>
  );
}
