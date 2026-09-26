const dayFormat = new Intl.DateTimeFormat('el-GR', { day: 'numeric', month: 'short' });
const dayYearFormat = new Intl.DateTimeFormat('el-GR', { day: 'numeric', month: 'short', year: 'numeric' });
const timeFormat = new Intl.DateTimeFormat('el-GR', { hour: '2-digit', minute: '2-digit' });

// Σήμερα: "14:05", φέτος: "12 Σεπ", παλαιότερα: "12 Σεπ 2025"
export function formatMessageListTime(iso: string, now = new Date()): string {
  const date = new Date(iso);
  if (date.toDateString() === now.toDateString()) return timeFormat.format(date);
  return (date.getFullYear() === now.getFullYear() ? dayFormat : dayYearFormat).format(date);
}

// "12 Σεπ, 14:05" (ή μόνο ώρα για σημερινά)
export function formatMessageTime(iso: string, now = new Date()): string {
  const date = new Date(iso);
  if (date.toDateString() === now.toDateString()) return timeFormat.format(date);
  return `${formatMessageListTime(iso, now)}, ${timeFormat.format(date)}`;
}

export const MAX_MESSAGE_LENGTH = 2000;
