import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { BrandMark } from './BrandMark';
import { SidebarContent } from './Sidebar';

export interface MobileNavDrawerProps {
  id: string;
  isOpen: boolean;
  onClose: () => void;
}

export function MobileNavDrawer({
  id,
  isOpen,
  onClose,
}: MobileNavDrawerProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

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
      id={id}
      aria-label="Mobile navigation"
      className="slcm-drawer"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (panelRef.current && !panelRef.current.contains(event.target as Node)) {
          onClose();
        }
      }}
    >
      <div
        ref={panelRef}
        className="slcm-drawer-panel flex flex-col overflow-y-auto"
      >
        <div className="flex h-[var(--topbar-height)] items-center justify-between border-b border-border-hairline px-4">
          <BrandMark />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation menu"
            className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-sm)] border border-border-hairline bg-surface text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <div className="flex-1">
          <SidebarContent onNavigate={onClose} showBrand={false} />
        </div>
      </div>
    </dialog>
  );
}

