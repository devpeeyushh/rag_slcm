import { Link } from 'react-router-dom';

export interface BrandMarkProps {
  to?: string;
  subtitle?: string;
}

export function BrandMark({
  to = '/dashboard',
  subtitle = 'Manipal Institute of Technology',
}: BrandMarkProps) {
  return (
    <Link
      to={to}
      className="group inline-flex items-center gap-3 rounded-[var(--radius-sm)] text-ink-primary no-underline"
    >
      <span
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-sm)] border border-accent/20 bg-accent text-white shadow-[var(--shadow-xs)]"
        aria-hidden="true"
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M4 19V5l8 5 8-5v14" />
          <path d="M12 10v10" />
        </svg>
      </span>
      <span className="flex flex-col leading-tight">
        <span className="flex items-baseline gap-1.5">
          <span className="font-serif text-lg font-semibold tracking-[-0.015em] text-ink-primary">
            MIT Manipal
          </span>
          <span className="font-mono text-[0.6875rem] font-medium uppercase tracking-[0.08em] text-accent">
            SLCM
          </span>
        </span>
        <span className="text-[0.6875rem] text-ink-muted">{subtitle}</span>
      </span>
    </Link>
  );
}
