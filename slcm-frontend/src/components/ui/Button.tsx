import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { PondRippleOverlay, usePondRipple } from '@/components/effects';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
  fullWidth?: boolean;
  loading?: boolean;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-accent text-white border border-accent hover:bg-accent-hover active:bg-accent-active shadow-[var(--shadow-xs)]',
  secondary:
    'bg-surface text-ink-primary border border-border-subtle hover:bg-surface-subtle hover:border-border-control shadow-[var(--shadow-xs)]',
  ghost:
    'bg-transparent text-ink-secondary border border-transparent hover:bg-surface-subtle hover:text-ink-primary',
  danger:
    'bg-danger text-white border border-danger hover:opacity-95 shadow-[var(--shadow-xs)]',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'min-h-8 px-3 py-1.5 text-xs gap-1.5',
  md: 'min-h-9.5 px-4 py-2 text-sm gap-2',
  lg: 'min-h-11 px-5 py-2.5 text-sm gap-2',
};

export function Button({
  variant = 'primary',
  size = 'md',
  leftIcon,
  rightIcon,
  fullWidth = false,
  loading = false,
  disabled,
  className = '',
  type = 'button',
  onPointerDown,
  children,
  ...props
}: ButtonProps) {
  const isDisabled = Boolean(disabled || loading);
  const { ripples, triggerRipple, clearRipple } = usePondRipple();

  return (
    <button
      type={type}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      onPointerDown={(e) => {
        if (!isDisabled) {
          triggerRipple(e);
        }
        onPointerDown?.(e);
      }}
      className={[
        'relative inline-flex items-center justify-center overflow-hidden rounded-[var(--radius-sm)] font-medium',
        'transition-[background-color,border-color,color,box-shadow,transform] duration-[var(--duration-fast)] ease-[var(--ease-silk)]',
        'active:scale-[0.99] disabled:opacity-55 disabled:cursor-not-allowed cursor-pointer select-none',
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        fullWidth ? 'w-full' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...props}
    >
      <PondRippleOverlay
        ripples={ripples}
        onDone={clearRipple}
        tone={variant === 'primary' || variant === 'danger' ? 'light' : 'accent'}
      />
      {leftIcon ? (
        <span className="relative z-10 inline-flex shrink-0 items-center" aria-hidden="true">
          {leftIcon}
        </span>
      ) : null}
      <span className="relative z-10">{children}</span>
      {rightIcon ? (
        <span className="relative z-10 inline-flex shrink-0 items-center" aria-hidden="true">
          {rightIcon}
        </span>
      ) : null}
    </button>
  );
}
