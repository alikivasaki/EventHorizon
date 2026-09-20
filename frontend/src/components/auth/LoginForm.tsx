import { useState, type ChangeEvent, type FormEvent } from 'react';
import { CircleAlert } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/useAuth';
import { login } from '@/services/authService';
import { getLoginErrorMessage } from '@/utils/authErrors';
import { validateLogin, type FieldErrors, type LoginValues } from '@/utils/validation';
import { FormField } from './FormField';

export function LoginForm() {
  const { login: saveToken } = useAuth();
  const [values, setValues] = useState<LoginValues>({ username: '', password: '' });
  const [errors, setErrors] = useState<FieldErrors<keyof LoginValues>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setValues((v) => ({ ...v, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: undefined }));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const found = validateLogin(values);
    setErrors(found);
    setFormError(null);
    if (Object.keys(found).length > 0) return;

    setIsSubmitting(true);
    try {
      const { access_token } = await login(values.username.trim(), values.password);
      // Η σελίδα ανακατευθύνει μόλις γίνει ο χρήστης authenticated
      saveToken(access_token);
    } catch (error) {
      setFormError(getLoginErrorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      {formError && (
        <Alert variant="destructive" role="alert">
          <CircleAlert aria-hidden />
          <AlertDescription>{formError}</AlertDescription>
        </Alert>
      )}
      <FormField
        name="username"
        label="Όνομα χρήστη"
        autoComplete="username"
        autoFocus
        value={values.username}
        onChange={handleChange}
        error={errors.username}
      />
      <FormField
        name="password"
        label="Κωδικός"
        type="password"
        autoComplete="current-password"
        value={values.password}
        onChange={handleChange}
        error={errors.password}
      />
      <Button type="submit" size="lg" className="h-10 w-full" disabled={isSubmitting}>
        {isSubmitting ? 'Σύνδεση…' : 'Σύνδεση'}
      </Button>
    </form>
  );
}
