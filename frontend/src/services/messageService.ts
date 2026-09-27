import type { ConversationItem, MessageItem, SendMessagePayload } from '@/types/types';
import { apiDelete, apiGet, apiPostJson } from './api';

const messagePath = (messageID: string) => `/messages/${encodeURIComponent(messageID)}`;

// Λίστα συζητήσεων (μια ανά εκδήλωση + άλλο χρήστη), το πιο πρόσφατο πρώτο
export function getConversations(signal?: AbortSignal) {
  return apiGet<ConversationItem[]>('/messages/conversations', { signal });
}

// Όλη η συζήτηση με έναν χρήστη για μια εκδήλωση, σε σειρά chat (παλιότερο -> νεότερο).
// Το άνοιγμά της σημαίνει αυτόματα ως διαβασμένα τα εισερχόμενα μηνύματα.
export function getThread(eventID: string, otherUserID: string, signal?: AbortSignal) {
  return apiGet<MessageItem[]>(
    `/messages/thread/${encodeURIComponent(eventID)}/${encodeURIComponent(otherUserID)}`,
    { signal }
  );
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
