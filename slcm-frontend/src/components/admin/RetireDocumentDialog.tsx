import { AlertTriangle, Archive } from 'lucide-react';
import { Button, ModalDialog } from '@/components/ui';
import type { PolicyDocument } from '@/types';

export interface RetireDocumentDialogProps {
  document: PolicyDocument | null;
  isSubmitting: boolean;
  errorMessage: string | null;
  onCancel: () => void;
  onConfirm: (document: PolicyDocument) => void;
}

export function RetireDocumentDialog({
  document,
  isSubmitting,
  errorMessage,
  onCancel,
  onConfirm,
}: RetireDocumentDialogProps) {
  return (
    <ModalDialog
      isOpen={Boolean(document)}
      onClose={onCancel}
      variant="md"
      preventClose={isSubmitting}
      title="Retire Policy Document?"
      description="Retiring removes this document from active student RAG answers while preserving its historical citation record."
    >
      {document ? (
        <div className="space-y-5">
          <div className="rounded-[var(--radius-sm)] border border-[var(--color-warning-border)] bg-warning-soft/75 p-3.5 text-xs text-ink-secondary">
            <div className="flex items-start gap-2.5">
              <AlertTriangle
                className="mt-0.5 h-4 w-4 shrink-0 text-warning"
                aria-hidden="true"
              />
              <div>
                <p className="font-semibold text-ink-primary">
                  {document.code} · {document.title}
                </p>
                <p className="mt-1">
                  Version <span className="font-mono">{document.version}</span>{' '}
                  ({document.department}) will immediately stop serving new
                  policy citations.
                </p>
              </div>
            </div>
          </div>

          {errorMessage ? (
            <p role="alert" className="text-xs font-medium text-danger">
              {errorMessage}
            </p>
          ) : null}

          <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-border-hairline pt-4">
            {/* autofocus placed on the safe Cancel action per Modern Web Guidance */}
            <Button
              type="button"
              variant="secondary"
              autoFocus
              disabled={isSubmitting}
              onClick={onCancel}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              loading={isSubmitting}
              leftIcon={<Archive className="h-4 w-4" />}
              onClick={() => onConfirm(document)}
            >
              {isSubmitting ? 'Retiring…' : 'Retire Document'}
            </Button>
          </div>
        </div>
      ) : null}
    </ModalDialog>
  );
}

