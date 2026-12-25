import { Check, Circle } from 'lucide-react';
import { evaluatePasswordStrength } from '@/schemas';
import { cn } from '@/utils';

export function PasswordStrengthMeter({ password }: { password: string }) {
  if (!password) return null;

  const { score, label, rules } = evaluatePasswordStrength(password);

  const barColor =
    score === 5
      ? 'bg-civic-600'
      : score >= 4
        ? 'bg-lime-500'
        : score >= 3
          ? 'bg-amber-500'
          : 'bg-red-500';

  const labelColor =
    score === 5
      ? 'text-civic-800'
      : score >= 4
        ? 'text-lime-800'
        : score >= 3
          ? 'text-amber-800'
          : 'text-red-700';

  return (
    <div className="mt-2 rounded-xl border border-border-subtle bg-canvas p-3">
      <div className="flex items-center justify-between text-xs font-medium">
        <span className="text-ink-secondary">Password strength</span>
        <span className={labelColor}>{label}</span>
      </div>

      <div className="mt-2 grid grid-cols-5 gap-1.5" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((segment) => (
          <div
            key={segment}
            className={cn(
              'h-1.5 rounded-full transition-colors',
              segment <= score ? barColor : 'bg-slate-200',
            )}
          />
        ))}
      </div>

      <ul className="mt-2.5 grid gap-1 sm:grid-cols-2">
        {rules.map((rule) => (
          <li
            key={rule.label}
            className={cn(
              'flex items-center gap-1.5 text-xs',
              rule.passed ? 'text-civic-800' : 'text-ink-muted',
            )}
          >
            {rule.passed ? (
              <Check className="h-3.5 w-3.5 shrink-0 text-civic-700" aria-hidden="true" />
            ) : (
              <Circle className="h-3 w-3 shrink-0 text-slate-400" aria-hidden="true" />
            )}
            <span>{rule.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
