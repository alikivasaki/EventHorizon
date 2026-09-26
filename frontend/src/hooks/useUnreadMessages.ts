import { useEffect, useState } from 'react';
import { getUnreadCount } from '@/services/messageService';

const MESSAGES_CHANGED = 'messages:changed';
const POLL_INTERVAL_MS = 30_000;

// Καλείται όταν διαβάστηκε ή στάλθηκε μήνυμα, ώστε το badge στο header να ενημερωθεί αμέσως
export function notifyMessagesChanged() {
  window.dispatchEvent(new Event(MESSAGES_CHANGED));
}

/** Πλήθος αδιάβαστων μηνυμάτων. Ανανεώνεται περιοδικά και όταν κληθεί το notifyMessagesChanged(). */
export function useUnreadMessages(enabled: boolean): number {
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    let controller = new AbortController();

    const refresh = () => {
      controller.abort();
      controller = new AbortController();
      const { signal } = controller;
      // Σφάλμα δικτύου/λήξης token: κρατάμε την προηγούμενη τιμή, δεν αξίζει να ενοχλήσουμε τον χρήστη
      getUnreadCount(signal).then(
        (result) => setUnread(result.unread),
        () => {}
      );
    };

    refresh();
    const interval = window.setInterval(refresh, POLL_INTERVAL_MS);
    window.addEventListener(MESSAGES_CHANGED, refresh);
    return () => {
      controller.abort();
      window.clearInterval(interval);
      window.removeEventListener(MESSAGES_CHANGED, refresh);
    };
  }, [enabled]);

  return enabled ? unread : 0;
}
