import { useState } from 'react';
import { Archive, BookOpenText, ExternalLink, RotateCcw } from 'lucide-react';
import { PolicyBookViewer } from '@/components/effects';
import { Badge, Button, ModalDialog } from '@/components/ui';
import {
  DOCUMENT_CATEGORY_LABELS,
  DOCUMENT_VISIBILITY_LABELS,
  type PolicyDocument,
} from '@/types';
import { DocumentStatusBadge } from './DocumentStatusBadge';

export interface DocumentDetailDialogProps {
  document: PolicyDocument | null;
  onClose: () => void;
  onRetry: (document: PolicyDocument) => void;
  onRequestRetire: (document: PolicyDocument) => void;
  isRetrying?: boolean;
}

export function DocumentDetailDialog({
  document,
  onClose,
  onRetry,
  onRequestRetire,
  isRetrying = false,
}: DocumentDetailDialogProps) {
  const [isFolioOpen, setIsFolioOpen] = useState(false);

  return (
    <>
      <ModalDialog
        isOpen={Boolean(document)}
        onClose={onClose}
        variant="lg"
        title={document?.title ?? 'Document Details'}
        description={
          document
            ? `${document.code} · ${document.version} · ${document.fileName}`
            : undefined
        }
      >
        {document ? (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center gap-2">
              <DocumentStatusBadge status={document.status} />
              {document.isRetired ? (
                <Badge variant="neutral" icon={<Archive className="h-3 w-3" />}>
                  Retired from Active RAG
                </Badge>
              ) : (
                <Badge variant="accent">Active Policy Record</Badge>
              )}
              <Badge variant="neutral">
                {DOCUMENT_CATEGORY_LABELS[document.category]}
              </Badge>
            </div>

            {document.errorNote ? (
              <div
                role="alert"
                className="rounded-[var(--radius-sm)] border border-[var(--color-danger-border)] bg-danger-soft/75 p-3.5 text-xs text-danger"
              >
                <p className="font-semibold">Ingestion Failure Diagnostic</p>
                <p className="mt-1 text-ink-secondary">{document.errorNote}</p>
              </div>
            ) : null}

            <dl className="grid gap-4 rounded-[var(--radius-md)] border border-border-hairline bg-surface-subtle/50 p-4 sm:grid-cols-2">
              <div>
                <dt className="font-mono text-[0.6875rem] uppercase tracking-[0.08em] text-ink-muted">
                  Department
                </dt>
                <dd className="mt-1 text-sm font-medium text-ink-primary">
                  {document.department}
                </dd>
              </div>

              <div>
                <dt className="font-mono text-[0.6875rem] uppercase tracking-[0.08em] text-ink-muted">
                  Academic Year &amp; Visibility
                </dt>
                <dd className="mt-1 text-sm text-ink-primary">
                  {document.academicYear} ·{' '}
                  {DOCUMENT_VISIBILITY_LABELS[document.visibility]}
                </dd>
              </div>

              <div>
                <dt className="font-mono text-[0.6875rem] uppercase tracking-[0.08em] text-ink-muted">
                  Effective Window
                </dt>
                <dd className="mt-1 font-mono text-xs text-ink-primary">
                  {document.effectiveDate}
                  {document.expiryDate ? ` → ${document.expiryDate}` : ' → No expiry'}
                </dd>
              </div>

              <div>
                <dt className="font-mono text-[0.6875rem] uppercase tracking-[0.08em] text-ink-muted">
                  Uploaded By &amp; Date
                </dt>
                <dd className="mt-1 text-sm text-ink-primary">
                  {document.uploadedBy}{' '}
                  <span className="font-mono text-xs text-ink-muted">
                    ({document.uploadedAt})
                  </span>
                </dd>
              </div>

              <div>
                <dt className="font-mono text-[0.6875rem] uppercase tracking-[0.08em] text-ink-muted">
                  File &amp; Indexed Chunks
                </dt>
                <dd className="mt-1 font-mono text-xs text-ink-primary">
                  {document.fileType.toUpperCase()} · {document.fileSizeLabel} ·{' '}
                  {document.chunkCount > 0 ? `${document.chunkCount} chunks` : 'Not indexed'}
                </dd>
              </div>

              <div>
                <dt className="font-mono text-[0.6875rem] uppercase tracking-[0.08em] text-ink-muted">
                  Job Identifier
                </dt>
                <dd className="mt-1 font-mono text-xs text-ink-secondary">
                  {document.jobId ?? 'Completed prior to telemetry tracking'}
                </dd>
              </div>

              {document.isRetired ? (
                <div className="sm:col-span-2 border-t border-border-hairline pt-3">
                  <dt className="font-mono text-[0.6875rem] uppercase tracking-[0.08em] text-ink-muted">
                    Retirement Audit
                  </dt>
                  <dd className="mt-1 text-xs text-ink-secondary">
                    Retired on <span className="font-mono">{document.retiredAt ?? '—'}</span>{' '}
                    by {document.retiredBy ?? 'Policy Administrator'}.
                  </dd>
                </div>
              ) : null}
            </dl>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-hairline pt-4">
              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => setIsFolioOpen(true)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-accent hover:underline cursor-pointer"
                >
                  <BookOpenText className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Read in Folio</span>
                </button>
                <a
                  href={document.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-secondary hover:text-accent hover:underline no-underline"
                >
                  <span>Open source document</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {document.status === 'failed' && !document.isRetired ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    loading={isRetrying}
                    onClick={() => onRetry(document)}
                    leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                  >
                    Retry Ingestion
                  </Button>
                ) : null}

                {!document.isRetired ? (
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => onRequestRetire(document)}
                    leftIcon={<Archive className="h-3.5 w-3.5" />}
                  >
                    Retire Document
                  </Button>
                ) : null}

                <Button variant="primary" size="sm" autoFocus onClick={onClose}>
                  Close
                </Button>
              </div>
            </div>
          </div>
        ) : null}
      </ModalDialog>

      {document && isFolioOpen ? (
        <PolicyBookViewer
          isOpen={isFolioOpen}
          onClose={() => setIsFolioOpen(false)}
          documentCode={document.code}
          documentTitle={document.title}
          effectiveTerm={document.academicYear}
          sourceUrl={document.sourceUrl}
        />
      ) : null}
    </>
  );
}
