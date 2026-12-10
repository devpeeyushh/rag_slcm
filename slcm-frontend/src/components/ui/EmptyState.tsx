import type { ReactNode } from 'react';

export interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[var(--radius-md)] border border-dashed border-border-subtle bg-surface-subtle/60 px-6 py-12 text-center">
      {icon ? (
        <div
          className="mb-3 flex h-10 w-10 items-center justify-center rounded-[var(--radius-md)] border border-border-hairline bg-surface text-accent shadow-[var(--shadow-xs)]"
          aria-hidden="true"
        >
          {icon}
        </div>
      ) : null}
      <h2 className="text-base font-semibold text-ink-primary">{title}</h2>
      <p className="mt-1.5 max-w-[46ch] text-sm text-ink-muted">
        {description}
      </p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

