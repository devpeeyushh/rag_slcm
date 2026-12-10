import { useId, type SelectHTMLAttributes } from 'react';

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectFieldProps
  extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'id'> {
  id?: string;
  label: string;
  hint?: string;
  options: SelectOption[];
}

export function SelectField({
  id,
  label,
  hint,
  options,
  className = '',
  ...props
}: SelectFieldProps) {
  const generatedId = useId();
  const selectId = id ?? `select-${generatedId}`;
  const hintId = `${selectId}-hint`;

  return (
    <div className="flex flex-col gap-1.5">
      <label
        htmlFor={selectId}
        className="text-sm font-medium text-ink-primary"
      >
        {label}
      </label>
      {hint ? (
        <span id={hintId} className="text-xs text-ink-muted">
          {hint}
        </span>
      ) : null}
      <select
        id={selectId}
        aria-describedby={hint ? hintId : undefined}
        className={[
          'w-full rounded-[var(--radius-sm)] border border-border-control bg-surface px-3 py-2 text-sm text-ink-primary',
          'focus:border-accent focus:shadow-[var(--shadow-focus)] focus:outline-none',
          className,
        ]
          .filter(Boolean)
          .join(' ')}
        {...props}
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </div>
  );
}

