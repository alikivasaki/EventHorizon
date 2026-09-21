import type { RegisterValues } from '@/utils/validation';

export interface RegisterStep {
  id: 'account' | 'personal' | 'address';
  label: string;
  fields: readonly (keyof RegisterValues)[];
}

// Ποια πεδία ανήκουν σε κάθε βήμα: από εδώ προκύπτουν validation, focus και σήμανση σφαλμάτων
export const REGISTER_STEPS: readonly RegisterStep[] = [
  { id: 'account', label: 'Λογαριασμός', fields: ['username', 'password', 'confirmPassword'] },
  {
    id: 'personal',
    label: 'Προσωπικά στοιχεία',
    fields: ['name', 'surname', 'email', 'phone', 'vat'],
  },
  {
    id: 'address',
    label: 'Διεύθυνση',
    fields: ['country', 'city', 'address', 'latitude', 'longitude'],
  },
];
