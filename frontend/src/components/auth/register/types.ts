import type { ComponentProps, Ref } from 'react';
import type { RegisterValues } from '@/utils/validation';
import type { FormField } from '../FormField';

type FieldProps = Pick<
  ComponentProps<typeof FormField>,
  'name' | 'value' | 'onChange' | 'error' | 'required'
>;

// Κοινά props των βημάτων: το state ζει στο RegisterForm, τα βήματα μόνο το εμφανίζουν
export interface RegisterStepProps {
  headingRef: Ref<HTMLHeadingElement>;
  values: RegisterValues;
  field: (name: keyof RegisterValues) => FieldProps;
}
