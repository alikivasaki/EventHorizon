import { Check, Circle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { PASSWORD_RULES } from '@/utils/validation';

// Live λίστα των προϋποθέσεων του κωδικού: γίνονται πράσινες όσο ικανοποιούνται
export function PasswordRequirements({ password }: { password: string }) {
  return (
    <ul aria-label="Προϋποθέσεις κωδικού" className="grid gap-1.5 text-sm sm:grid-cols-2">
      {PASSWORD_RULES.map((rule) => {
        const met = rule.test(password);
        return (
          <li
            key={rule.id}
            className={cn(
              'flex items-center gap-2 transition-colors',
              met ? 'text-emerald-400' : 'text-muted-foreground'
            )}
          >
            {met ? (
              <Check aria-hidden className="size-4 shrink-0" />
            ) : (
              <Circle aria-hidden className="size-4 shrink-0" />
            )}
            {rule.label}
            <span className="sr-only">{met ? '(ικανοποιείται)' : '(δεν ικανοποιείται)'}</span>
          </li>
        );
      })}
    </ul>
  );
}
