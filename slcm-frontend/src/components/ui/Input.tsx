import {
  useId,
  useState,
  type InputHTMLAttributes,
  type ReactNode,
} from 'react';
import { AlertCircle, Eye, EyeOff } from 'lucide-react';

export interface TextFieldProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> {
  id?: string;
  label: string;
  hint?: string;
  errorMessage?: string;
  externalError?: string;
  trailingAction?: ReactNode;
}

export function TextField({
  id,
  label,
  hint,
  errorMessage = 'Please enter a valid value.',
  externalError,
  trailingAction,
  className = '',
  onBlur,
  onInput,
  onInvalid,
  ...props
}: TextFieldProps) {
  const generatedId = useId();
  const inputId = id ?? `field-${generatedId}`;
  const hintId = `${inputId}-hint`;
  const errorId = `${inputId}-error`;
  const [hasClientError, setHasClientError] = useState(false);

  const describedBy = [
    hint ? hintId : null,
    hasClientError || externalError ? errorId : null,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className="slcm-field-group flex flex-col gap-1.5">
      <label
        htmlFor={inputId}
        className="text-sm font-medium text-ink-primary"
      >
        {label}
        {props.required ? (
          <span className="ml-1 text-danger" aria-hidden="true">
            *
          </span>
        ) : null}
      </label>

      {hint ? (
        <span id={hintId} className="text-xs text-ink-muted">
          {hint}
        </span>
      ) : null}

      <div className="relative flex items-center">
        <input
          id={inputId}
          aria-invalid={hasClientError || Boolean(externalError)}
          aria-describedby={describedBy || undefined}
          data-error={errorId}
          onBlur={(e) => {
            setHasClientError(!e.currentTarget.validity.valid);
            onBlur?.(e);
          }}
          onInput={(e) => {
            if (hasClientError && e.currentTarget.validity.valid) {
              setHasClientError(false);
            }
            onInput?.(e);
          }}
          onInvalid={(e) => {
            setHasClientError(true);
            onInvalid?.(e);
          }}
          className={[
            'slcm-control w-full rounded-[var(--radius-sm)] border border-border-control bg-surface px-3 py-2 text-sm text-ink-primary placeholder:text-ink-muted',
            'transition-[border-color,box-shadow,background-color] duration-[var(--duration-fast)] ease-[var(--ease-silk)]',
            'focus:border-accent focus:shadow-[var(--shadow-focus)] focus:outline-none',
            trailingAction ? 'pr-11' : '',
            externalError ? 'border-danger bg-[#fffafa]' : '',
            className,
          ]
            .filter(Boolean)
            .join(' ')}
          {...props}
        />
        {trailingAction ? (
          <div className="absolute inset-y-0 right-1.5 flex items-center">
            {trailingAction}
          </div>
        ) : null}
      </div>

      <div
        id={errorId}
        role="alert"
        className={[
          'slcm-error-msg items-start gap-1.5 text-xs font-medium text-danger',
          externalError || hasClientError ? '!flex' : '',
        ]
          .filter(Boolean)
          .join(' ')}
      >
        <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{externalError ?? errorMessage}</span>
      </div>
    </div>
  );
}

export interface PasswordFieldProps
  extends Omit<TextFieldProps, 'type' | 'trailingAction'> {}

export function PasswordField(props: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);

  return (
    <TextField
      {...props}
      type={visible ? 'text' : 'password'}
      trailingAction={
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          aria-pressed={visible}
          aria-label={visible ? 'Hide password' : 'Show password'}
          className="inline-flex h-7 w-7 items-center justify-center rounded-[var(--radius-sm)] text-ink-muted hover:bg-surface-subtle hover:text-ink-primary cursor-pointer"
        >
          {visible ? (
            <EyeOff className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Eye className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      }
    />
  );
}

