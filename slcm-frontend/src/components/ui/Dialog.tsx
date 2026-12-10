import { useEffect, useId, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';

export type DialogVariant = 'md' | 'lg' | 'drawer-right';

export interface ModalDialogProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  variant?: DialogVariant;
  preventClose?: boolean;
  children: ReactNode;
}

const PANEL_CLASSES: Record<DialogVariant, string> = {
  md: 'm-auto w-[min(32rem,calc(100vw-2rem))] max-h-[calc(100dvh-2rem)] rounded-[var(--radius-lg)] border border-border-hairline bg-surface shadow-[var(--shadow-md)]',
  lg: 'm-auto w-[min(42rem,calc(100vw-2rem))] max-h-[calc(100dvh-2rem)] rounded-[var(--radius-lg)] border border-border-hairline bg-surface shadow-[var(--shadow-md)]',
  'drawer-right':
    'ms-auto me-0 my-0 h-[100dvh] w-[min(34rem,100vw)] max-h-none rounded-none border-s border-border-hairline bg-surface shadow-[var(--shadow-md)]',
};

export function ModalDialog({
  isOpen,
  onClose,
  title,
  description,
  variant = 'md',
  preventClose = false,
  children,
}: ModalDialogProps) {
  const titleId = useId();
  const descId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const pressedBackdropRef = useRef(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen) {
      if (!dialog.open) {
        if (typeof dialog.showModal === 'function') {
          dialog.showModal();
        } else {
          dialog.setAttribute('open', '');
        }
      }
    } else if (dialog.open) {
      if (typeof dialog.close === 'function') {
        dialog.close();
      } else {
        dialog.removeAttribute('open');
      }
    }
  }, [isOpen]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={description ? descId : undefined}
      className="slcm-modal inset-0 m-0 h-full w-full max-h-none max-w-none border-0 bg-transparent p-0 open:flex"
      onCancel={(event) => {
        event.preventDefault();
        if (!preventClose) {
          onClose();
        }
      }}
      onPointerDown={(event) => {
        pressedBackdropRef.current = Boolean(
          panelRef.current && !panelRef.current.contains(event.target as Node),
        );
      }}
      onPointerUp={(event) => {
        const releasedOutside = Boolean(
          panelRef.current && !panelRef.current.contains(event.target as Node),
        );
        if (pressedBackdropRef.current && releasedOutside && !preventClose) {
          onClose();
        }
        pressedBackdropRef.current = false;
      }}
    >
      <div
        ref={panelRef}
        className={`flex flex-col overflow-hidden text-ink-primary ${PANEL_CLASSES[variant]}`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-border-hairline px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <h1
              id={titleId}
              className="font-serif text-xl font-medium tracking-[-0.015em] text-ink-primary"
            >
              {title}
            </h1>
            {description ? (
              <p id={descId} className="mt-1 text-xs leading-relaxed text-ink-secondary">
                {description}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            disabled={preventClose}
            onClick={onClose}
            aria-label={`Close ${title}`}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-sm)] border border-border-hairline bg-surface text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary disabled:opacity-50 cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6">
          {children}
        </div>
      </div>
    </dialog>
  );
}

