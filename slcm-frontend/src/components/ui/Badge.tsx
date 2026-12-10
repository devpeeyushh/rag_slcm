import type { ReactNode } from 'react';

export type BadgeVariant =
  | 'neutral'
  | 'accent'
  | 'success'
  | 'warning'
  | 'danger'
  | 'brass';

export interface BadgeProps {
  variant?: BadgeVariant;
  icon?: ReactNode;
  children: ReactNode;
  className?: string;
}

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  neutral:
    'bg-neutral-soft text-neutral border-[var(--color-neutral-border)]',
  accent:
    'bg-accent-soft text-accent border-accent-border',
  success:
    'bg-success-soft text-success border-[var(--color-success-border)]',
  warning:
    'bg-warning-soft text-warning border-[var(--color-warning-border)]',
  danger:
    'bg-danger-soft text-danger border-[var(--color-danger-border)]',
  brass:
    'bg-brass-soft text-brass border-[var(--color-brass-border)]',
};

const DOT_CLASSES: Record<BadgeVariant, string> = {
  neutral: 'bg-neutral',
  accent: 'bg-accent',
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-danger',
  brass: 'bg-brass',
};

export function Badge({
  variant = 'neutral',
  icon,
  children,
  className = '',
}: BadgeProps) {
  return (
    <span
      className={[
        'slcm-badge inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[var(--radius-sm)] border px-2 py-0.5 text-xs font-medium leading-5',
        VARIANT_CLASSES[variant],
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {icon ? (
        <span className="inline-flex shrink-0 items-center" aria-hidden="true">
          {icon}
        </span>
      ) : (
        <span
          className={`h-1.5 w-1.5 shrink-0 rounded-full ${DOT_CLASSES[variant]}`}
          aria-hidden="true"
        />
      )}
      <span>{children}</span>
    </span>
  );
}

