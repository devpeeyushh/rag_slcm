import type { HTMLAttributes, ReactNode } from 'react';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  padding?: 'none' | 'sm' | 'md' | 'lg';
  tone?: 'default' | 'subtle';
  children: ReactNode;
}

const PADDING_MAP = {
  none: '',
  sm: 'p-4',
  md: 'p-5 sm:p-6',
  lg: 'p-6 sm:p-8',
};

const TONE_MAP = {
  default: 'bg-surface border-border-hairline shadow-[var(--shadow-xs)]',
  subtle: 'bg-surface-subtle border-border-hairline',
};

export function Card({
  padding = 'md',
  tone = 'default',
  className = '',
  children,
  ...props
}: CardProps) {
  return (
    <div
      data-surface="card"
      className={[
        'slcm-card rounded-[var(--radius-md)] border',
        TONE_MAP[tone],
        PADDING_MAP[padding],
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardHeader({
  className = '',
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={`flex flex-wrap items-start justify-between gap-3 border-b border-border-hairline pb-4 ${className}`}
    >
      {children}
    </div>
  );
}

export function CardTitle({
  className = '',
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <h2
      className={`text-base font-semibold tracking-[-0.01em] text-ink-primary ${className}`}
    >
      {children}
    </h2>
  );
}

export function CardDescription({
  className = '',
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <p className={`mt-1 text-sm text-ink-muted ${className}`}>{children}</p>
  );
}

