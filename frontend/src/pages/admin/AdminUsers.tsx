import { Fragment, useMemo, useState } from 'react';
import { Check, ChevronDown, ChevronRight, CircleAlert, Search, X } from 'lucide-react';
import { STATUS_LABELS } from '@/components/admin/status';
import { StatusBadge } from '@/components/admin/StatusBadge';
import { UserDetails } from '@/components/admin/UserDetails';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { useAsyncData } from '@/hooks/useAsyncData';
import { cn } from '@/lib/utils';
import { getAdminUsers, setOnBoardingStatus } from '@/services/adminService';
import type { OnBoardingStatus } from '@/types/types';

type Filter = 'ALL' | OnBoardingStatus;

const FILTERS: Filter[] = ['ALL', 'PENDING', 'APPROVED', 'REJECTED'];

export default function AdminUsers() {
  const { data, error, isLoading } = useAsyncData('admin-users', getAdminUsers);

  const [filter, setFilter] = useState<Filter>('PENDING');
  const [search, setSearch] = useState('');
  const [openID, setOpenID] = useState<string | null>(null);
  // Νέες καταστάσεις μετά από ενέργεια του admin (χωρίς ξανα-φόρτωση της λίστας)
  const [statusOverrides, setStatusOverrides] = useState<Record<string, OnBoardingStatus>>({});
  const [busyID, setBusyID] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const users = useMemo(
    () =>
      (data?.all_users ?? []).map((u) => ({
        ...u,
        onBoarding_status: statusOverrides[u.userID] ?? u.onBoarding_status,
      })),
    [data, statusOverrides]
  );

  const counts = useMemo(() => {
    const result: Record<Filter, number> = { ALL: users.length, PENDING: 0, APPROVED: 0, REJECTED: 0 };
    for (const u of users) result[u.onBoarding_status] += 1;
    return result;
  }, [users]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter(
      (u) =>
        (filter === 'ALL' || u.onBoarding_status === filter) &&
        (!q || u.username.toLowerCase().includes(q) || u.email.toLowerCase().includes(q))
    );
  }, [users, filter, search]);

  const decide = async (userID: string, username: string, approved: boolean) => {
    // Η απόρριψη ενός ήδη εγκεκριμένου χρήστη τον αποκλείει από τη σύνδεση, γι' αυτό ζητάμε επιβεβαίωση
    const current = users.find((u) => u.userID === userID)?.onBoarding_status;
    if (
      !approved &&
      current === 'APPROVED' &&
      !window.confirm(`Ο χρήστης «${username}» είναι ήδη εγκεκριμένος. Να απορριφθεί;`)
    ) {
      return;
    }

    setBusyID(userID);
    setActionError(null);
    try {
      const result = await setOnBoardingStatus(userID, approved);
      setStatusOverrides((prev) => ({ ...prev, [userID]: result.onBoarding_status }));
    } catch {
      setActionError(`Δεν ήταν δυνατή η ενημέρωση του χρήστη «${username}». Δοκίμασε ξανά.`);
    } finally {
      setBusyID(null);
    }
  };

  if (error) {
    return (
      <Alert variant="destructive">
        <CircleAlert aria-hidden />
        <AlertDescription>Δεν ήταν δυνατή η φόρτωση των χρηστών. Δοκίμασε ξανά.</AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div role="group" aria-label="Φίλτρο κατάστασης" className="flex flex-wrap gap-2">
          {FILTERS.map((f) => (
            <Button
              key={f}
              size="sm"
              variant={filter === f ? 'default' : 'outline'}
              aria-pressed={filter === f}
              onClick={() => setFilter(f)}
            >
              {f === 'ALL' ? 'Όλοι' : STATUS_LABELS[f]}
              <span className="tabular-nums opacity-70">{isLoading ? '' : counts[f]}</span>
            </Button>
          ))}
        </div>
        <div className="relative sm:w-64">
          <Search
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            type="search"
            aria-label="Αναζήτηση χρήστη"
            placeholder="Όνομα χρήστη ή email"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-8"
          />
        </div>
      </div>

      {actionError && (
        <Alert variant="destructive">
          <CircleAlert aria-hidden />
          <AlertDescription>{actionError}</AlertDescription>
        </Alert>
      )}

      <Card className="p-0">
        {isLoading ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </div>
        ) : visible.length === 0 ? (
          <p className="p-8 text-center text-muted-foreground">
            {users.length === 0 ? 'Δεν υπάρχουν εγγεγραμμένοι χρήστες.' : 'Κανένας χρήστης δεν ταιριάζει.'}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-xs text-muted-foreground">
                  <th scope="col" className="px-4 py-3 font-medium">Χρήστης</th>
                  <th scope="col" className="px-4 py-3 font-medium">Email</th>
                  <th scope="col" className="px-4 py-3 font-medium">Κατάσταση</th>
                  <th scope="col" className="px-4 py-3 text-right font-medium">Ενέργειες</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((user) => {
                  const isOpen = openID === user.userID;
                  const isBusy = busyID === user.userID;
                  const Chevron = isOpen ? ChevronDown : ChevronRight;
                  return (
                    <Fragment key={user.userID}>
                      <tr className={cn('border-b last:border-b-0', isOpen && 'bg-muted/40')}>
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            aria-expanded={isOpen}
                            onClick={() => setOpenID(isOpen ? null : user.userID)}
                            className="flex items-center gap-1.5 rounded-md font-medium outline-none hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/50"
                          >
                            <Chevron aria-hidden className="size-4 text-muted-foreground" />
                            {user.username}
                          </button>
                        </td>
                        <td className="px-4 py-3 text-muted-foreground">{user.email}</td>
                        <td className="px-4 py-3">
                          <StatusBadge status={user.onBoarding_status} />
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex justify-end gap-2">
                            {user.onBoarding_status !== 'APPROVED' && (
                              <Button
                                size="sm"
                                disabled={isBusy}
                                onClick={() => decide(user.userID, user.username, true)}
                              >
                                <Check aria-hidden />
                                Έγκριση
                              </Button>
                            )}
                            {user.onBoarding_status !== 'REJECTED' && (
                              <Button
                                size="sm"
                                variant="destructive"
                                disabled={isBusy}
                                onClick={() => decide(user.userID, user.username, false)}
                              >
                                <X aria-hidden />
                                Απόρριψη
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                      {isOpen && (
                        <tr className="border-b bg-muted/40 last:border-b-0">
                          <td colSpan={4} className="px-4 pt-1 pb-4 pl-9">
                            <UserDetails userID={user.userID} />
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
