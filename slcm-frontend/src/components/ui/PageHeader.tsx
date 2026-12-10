import type { ReactNode } from 'react';
import { FollowText } from '@/components/effects';

export interface PageHeaderProps {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
  interactiveTitle?: boolean;
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  interactiveTitle = false,
}: PageHeaderProps) {
  return (
    <header className="flex flex-col gap-4 border-b border-border-hairline pb-6 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow ? (
          <p className="font-mono text-xs font-medium uppercase tracking-[0.08em] text-accent">
            {eyebrow}
          </p>
        ) : null}
        <h1 className="mt-1.5 font-serif text-2xl font-medium tracking-[-0.02em] text-ink-primary sm:text-3xl">
          {interactiveTitle ? <FollowText text={title} /> : title}
        </h1>
        {description ? (
          <p className="mt-2 max-w-[65ch] text-sm leading-relaxed text-ink-secondary">
            {description}
          </p>
        ) : null}
      </div>
      {actions ? (
        <div className="flex shrink-0 flex-wrap items-center gap-2.5">
          {actions}
        </div>
      ) : null}
    </header>
  );
}
