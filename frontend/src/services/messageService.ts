import type { MessageBox, MessageItem, SendMessagePayload } from '@/types/types';
import { apiDelete, apiGet, apiPatchJson, apiPostJson } from './api';

const messagePath = (messageID: string) => `/messages/${encodeURIComponent(messageID)}`;

// Καταλόγοι Εισερχόμενα (inbox) και Απεσταλμένα (sent), το νεότερο πρώτο
export function getMessages(box: MessageBox, signal?: AbortSignal) {
  return apiGet<MessageItem[]>(`/messages/${box}`, { signal });
}

export function getMessage(messageID: string, signal?: AbortSignal) {
  return apiGet<MessageItem>(messagePath(messageID), { signal });
}

// Μόνο ο παραλήπτης μπορεί να σημάνει ένα μήνυμα ως διαβασμένο
export function markMessageRead(messageID: string) {
  return apiPatchJson<MessageItem>(`${messagePath(messageID)}/read`, {});
}

// Διαγραφή από τον δικό μου κατάλογο (ο άλλος χρήστης το κρατά)
export function deleteMessage(messageID: string) {
  return apiDelete(messagePath(messageID));
}

// Επιτρέπεται μόνο ανάμεσα στον διοργανωτή και σε χρήστες που έχουν κάνει κράτηση στην εκδήλωση
export function sendMessage(payload: SendMessagePayload) {
  return apiPostJson<MessageItem>('/messages', payload);
}

export function getUnreadCount(signal?: AbortSignal) {
  return apiGet<{ unread: number }>('/messages/unread-count', { signal });
}
