import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Archive,
  CheckCircle2,
  Eye,
  FileUp,
  RefreshCw,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import {
  DocumentDetailDialog,
  DocumentStatusBadge,
  DocumentUploadModal,
  RetireDocumentDialog,
} from '@/components/admin';
import {
  Badge,
  Button,
  Card,
  DataTable,
  EmptyState,
  PageHeader,
  type TableColumn,
} from '@/components/ui';
import {
  documentService,
  mapDocumentServiceError,
} from '@/services';
import {
  DOCUMENT_CATEGORY_LABELS,
  type DocumentCategory,
  type DocumentUploadResponse,
  type IngestionStatus,
  type PolicyDocument,
} from '@/types';

type StatusFilter = IngestionStatus | 'all' | 'retired';

const STATUS_FILTER_OPTIONS: Array<{ value: StatusFilter; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'ready', label: 'Ready' },
  { value: 'processing', label: 'Processing' },
  { value: 'queued', label: 'Queued' },
  { value: 'failed', label: 'Failed' },
  { value: 'retired', label: 'Retired' },
];

const CATEGORY_FILTER_OPTIONS: Array<{
  value: DocumentCategory | 'all';
  label: string;
}> = [
  { value: 'all', label: 'All Categories' },
  ...(Object.keys(DOCUMENT_CATEGORY_LABELS) as DocumentCategory[]).map((key) => ({
    value: key,
    label: DOCUMENT_CATEGORY_LABELS[key],
  })),
];

interface ActionFeedback {
  tone: 'success' | 'warning' | 'error';
  message: string;
}

export function AdminDocumentsPage() {
  const [documents, setDocuments] = useState<PolicyDocument[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasMoreDocs, setHasMoreDocs] = useState(false);
  const [isLoadingMoreDocs, setIsLoadingMoreDocs] = useState(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<DocumentCategory | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [detailDoc, setDetailDoc] = useState<PolicyDocument | null>(null);
  const [retireTarget, setRetireTarget] = useState<PolicyDocument | null>(null);
  const [isRetiring, setIsRetiring] = useState(false);
  const [retireError, setRetireError] = useState<string | null>(null);
  const [retryingId, setRetryingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<ActionFeedback | null>(null);

  const [isPageVisible, setIsPageVisible] = useState<boolean>(() =>
    typeof document !== 'undefined'
      ? document.visibilityState !== 'hidden'
      : true,
  );

  const documentsRef = useRef<PolicyDocument[]>(documents);
  useEffect(() => {
    documentsRef.current = documents;
  }, [documents]);

  const reloadDocuments = useCallback(async (signal?: AbortSignal) => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const page = await documentService.listDocumentsPage(
        { limit: 20 },
        signal,
      );
      if (!signal?.aborted) {
        setDocuments(page.items);
        setNextCursor(page.nextCursor);
        setHasMoreDocs(page.hasMore);
      }
    } catch (error) {
      if (!signal?.aborted) {
        setLoadError(mapDocumentServiceError(error));
      }
    } finally {
      if (!signal?.aborted) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    documentService
      .listDocumentsPage({ limit: 20 }, controller.signal)
      .then((page) => {
        if (!controller.signal.aborted) {
          setDocuments(page.items);
          setNextCursor(page.nextCursor);
          setHasMoreDocs(page.hasMore);
          setLoadError(null);
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setLoadError(mapDocumentServiceError(error));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      });
    return () => controller.abort();
  }, []);

  async function handleLoadMoreDocuments() {
    if (!hasMoreDocs || !nextCursor || isLoadingMoreDocs) return;
    setIsLoadingMoreDocs(true);
    try {
      const page = await documentService.listDocumentsPage({
        cursor: nextCursor,
        limit: 20,
      });
      setDocuments((prev) => {
        const seen = new Set(prev.map((d) => d.id));
        const additions = page.items.filter((d) => !seen.has(d.id));
        return [...prev, ...additions];
      });
      setNextCursor(page.nextCursor);
      setHasMoreDocs(page.hasMore);
    } catch (error) {
      setFeedback({
        tone: 'error',
        message: mapDocumentServiceError(error),
      });
    } finally {
      setIsLoadingMoreDocs(false);
    }
  }

  // Track tab visibility so polling pauses when the page is hidden.
  useEffect(() => {
    function handleVisibilityChange() {
      setIsPageVisible(document.visibilityState !== 'hidden');
    }
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () =>
      document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, []);

  const activeJobs = useMemo(
    () =>
      documents.filter(
        (doc) =>
          !doc.isRetired &&
          Boolean(doc.jobId) &&
          (doc.status === 'queued' || doc.status === 'processing'),
      ),
    [documents],
  );

  const hasActiveJobs = activeJobs.length > 0;

  // Poll GET /api/v1/jobs/{id} every 2 seconds while active jobs exist and page is visible.
  useEffect(() => {
    if (!hasActiveJobs || !isPageVisible) {
      return;
    }

    const controller = new AbortController();

    async function pollActiveJobs() {
      const currentActive = documentsRef.current.filter(
        (doc) =>
          !doc.isRetired &&
          Boolean(doc.jobId) &&
          (doc.status === 'queued' || doc.status === 'processing'),
      );

      if (currentActive.length === 0) return;

      const results = await Promise.allSettled(
        currentActive.map((doc) =>
          documentService.getJobStatus(doc.jobId!, controller.signal),
        ),
      );

      if (controller.signal.aborted) return;

      const updatedByDocId = new Map<
        string,
        {
          status: IngestionStatus;
          chunkCount?: number;
          errorMessage?: string;
        }
      >();
      let completedTitle: string | null = null;
      let failedTitle: string | null = null;

      results.forEach((res, idx) => {
        if (res.status !== 'fulfilled') return;
        const job = res.value;
        const sourceDoc = currentActive[idx];
        updatedByDocId.set(job.documentId, {
          status: job.status,
          chunkCount: job.chunkCount,
          errorMessage: job.errorMessage,
        });

        if (sourceDoc.status !== 'ready' && job.status === 'ready') {
          completedTitle = sourceDoc.title;
        } else if (sourceDoc.status !== 'failed' && job.status === 'failed') {
          failedTitle = sourceDoc.title;
        }
      });

      if (updatedByDocId.size > 0) {
        setDocuments((prev) =>
          prev.map((doc) => {
            const next = updatedByDocId.get(doc.id);
            if (!next) return doc;
            return {
              ...doc,
              status: next.status,
              chunkCount: next.chunkCount ?? doc.chunkCount,
              errorNote: next.errorMessage,
            };
          }),
        );

        setDetailDoc((prev) => {
          if (!prev) return null;
          const next = updatedByDocId.get(prev.id);
          if (!next) return prev;
          return {
            ...prev,
            status: next.status,
            chunkCount: next.chunkCount ?? prev.chunkCount,
            errorNote: next.errorMessage,
          };
        });
      }

      if (failedTitle) {
        setFeedback({
          tone: 'error',
          message: `Ingestion failed for "${failedTitle}". Inspect details or retry the job.`,
        });
      } else if (completedTitle) {
        setFeedback({
          tone: 'success',
          message: `"${completedTitle}" finished indexing and is now Ready for policy queries.`,
        });
      }
    }

    const intervalId = window.setInterval(() => {
      void pollActiveJobs();
    }, 2000);

    return () => {
      window.clearInterval(intervalId);
      controller.abort();
    };
  }, [hasActiveJobs, isPageVisible]);

  const counts = useMemo(() => {
    const active = documents.filter((d) => !d.isRetired);
    return {
      total: documents.length,
      ready: active.filter((d) => d.status === 'ready').length,
      processing: active.filter(
        (d) => d.status === 'queued' || d.status === 'processing',
      ).length,
      failed: active.filter((d) => d.status === 'failed').length,
    };
  }, [documents]);

  const filteredDocuments = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return documents.filter((doc) => {
      if (statusFilter === 'retired' && !doc.isRetired) {
        return false;
      }
      if (statusFilter !== 'all' && statusFilter !== 'retired') {
        if (doc.isRetired || doc.status !== statusFilter) {
          return false;
        }
      }

      if (categoryFilter !== 'all' && doc.category !== categoryFilter) {
        return false;
      }

      if (query) {
        const haystack = [
          doc.title,
          doc.code,
          doc.department,
          doc.uploadedBy,
          doc.fileName,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(query)) {
          return false;
        }
      }

      return true;
    });
  }, [documents, searchQuery, categoryFilter, statusFilter]);

  function handleUploadSuccess(result: DocumentUploadResponse) {
    setDocuments((prev) => [result.document, ...prev]);
    setIsUploadOpen(false);
    setStatusFilter('all');
    setFeedback({
      tone: 'success',
      message: `"${result.document.title}" uploaded and queued for ingestion (${result.job.id}).`,
    });
  }

  async function handleRetryDocument(doc: PolicyDocument) {
    setRetryingId(doc.id);
    setFeedback(null);
    try {
      const result = await documentService.retryDocument(doc.id);
      setDocuments((prev) =>
        prev.map((item) => (item.id === doc.id ? result.document : item)),
      );
      setDetailDoc((prev) =>
        prev?.id === doc.id ? result.document : prev,
      );
      setFeedback({
        tone: 'warning',
        message: `Re-queued "${doc.title}" for ingestion. Monitoring job status every 2 seconds.`,
      });
    } catch (error) {
      setFeedback({
        tone: 'error',
        message: mapDocumentServiceError(error),
      });
    } finally {
      setRetryingId(null);
    }
  }

  async function handleConfirmRetire(doc: PolicyDocument) {
    setIsRetiring(true);
    setRetireError(null);
    try {
      const retiredDoc = await documentService.retireDocument(doc.id);
      setDocuments((prev) =>
        prev.map((item) => (item.id === doc.id ? retiredDoc : item)),
      );
      setDetailDoc((prev) => (prev?.id === doc.id ? retiredDoc : prev));
      setRetireTarget(null);
      setFeedback({
        tone: 'success',
        message: `"${retiredDoc.title}" has been retired from active policy retrieval.`,
      });
    } catch (error) {
      setRetireError(mapDocumentServiceError(error));
    } finally {
      setIsRetiring(false);
    }
  }

  const columns: TableColumn<PolicyDocument>[] = [
    {
      key: 'title',
      header: 'Document',
      isRowHeader: true,
      render: (doc) => (
        <div className="min-w-[12.5rem] max-w-[19rem]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-medium text-accent">
              {doc.code}
            </span>
            <span className="font-mono text-[0.6875rem] uppercase text-ink-muted">
              {doc.fileType} · {doc.fileSizeLabel}
            </span>
            {doc.isRetired ? (
              <Badge variant="neutral" icon={<Archive className="h-3 w-3" />}>
                Retired
              </Badge>
            ) : null}
          </div>
          <p
            className={[
              'mt-0.5 font-medium',
              doc.isRetired
                ? 'line-through decoration-ink-muted/60 text-ink-muted'
                : 'text-ink-primary',
            ].join(' ')}
          >
            {doc.title}
          </p>
          {doc.errorNote && !doc.isRetired ? (
            <p className="mt-1 text-xs text-danger">{doc.errorNote}</p>
          ) : null}
        </div>
      ),
    },
    {
      key: 'category',
      header: 'Category',
      render: (doc) => (
        <span className="whitespace-nowrap">
          {DOCUMENT_CATEGORY_LABELS[doc.category]}
        </span>
      ),
    },
    {
      key: 'department',
      header: 'Department',
      render: (doc) => <span className="block max-w-[10.5rem] text-xs leading-snug">{doc.department}</span>,
    },
    {
      key: 'version',
      header: 'Version',
      render: (doc) => (
        <span className="font-mono text-xs">{doc.version}</span>
      ),
    },
    {
      key: 'uploadedAt',
      header: 'Uploaded',
      render: (doc) => (
        <time dateTime={doc.uploadedAt} className="font-mono text-xs whitespace-nowrap">
          {doc.uploadedAt}
        </time>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (doc) =>
        doc.isRetired ? (
          <Badge variant="neutral" icon={<Archive className="h-3 w-3" />}>
            Retired
          </Badge>
        ) : (
          <DocumentStatusBadge status={doc.status} />
        ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'end',
      render: (doc) => (
        <div className="inline-flex items-center justify-end gap-1.5 whitespace-nowrap">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setDetailDoc(doc)}
            leftIcon={<Eye className="h-3.5 w-3.5" />}
          >
            Details
          </Button>

          {doc.status === 'failed' && !doc.isRetired ? (
            <Button
              variant="secondary"
              size="sm"
              loading={retryingId === doc.id}
              onClick={() => void handleRetryDocument(doc)}
              leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
            >
              Retry
            </Button>
          ) : null}

          {!doc.isRetired ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setRetireError(null);
                setRetireTarget(doc);
              }}
              leftIcon={<Archive className="h-3.5 w-3.5" />}
              className="text-ink-secondary hover:text-danger"
            >
              Retire
            </Button>
          ) : null}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Policy Corpus"
        title="College Policy Documents"
        description="Upload institutional PDF, DOCX, and TXT ordinances, monitor ingestion status, retry failed jobs, and retire superseded policies."
        actions={
          <>
            {hasActiveJobs && isPageVisible ? (
              <Badge
                variant="warning"
                icon={<RefreshCw className="h-3 w-3 animate-spin" />}
              >
                Polling active · 2s
              </Badge>
            ) : null}
            <Button
              onClick={() => setIsUploadOpen(true)}
              leftIcon={<FileUp className="h-4 w-4" />}
            >
              Upload Document
            </Button>
          </>
        }
      />

      {/* Action Feedback Banner */}
      {feedback ? (
        <div
          role={feedback.tone === 'error' ? 'alert' : 'status'}
          className={[
            'flex items-start justify-between gap-3 rounded-[var(--radius-md)] border px-4 py-3 text-xs font-medium',
            feedback.tone === 'success'
              ? 'border-[var(--color-success-border)] bg-success-soft text-success'
              : feedback.tone === 'warning'
                ? 'border-[var(--color-warning-border)] bg-warning-soft text-warning'
                : 'border-[var(--color-danger-border)] bg-danger-soft text-danger',
          ].join(' ')}
        >
          <div className="flex items-start gap-2.5">
            {feedback.tone === 'success' ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span className="leading-relaxed">{feedback.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Dismiss notification"
            className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded hover:bg-black/5 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      ) : null}

      {loadError ? (
        <Card padding="md" className="border-[var(--color-danger-border)] bg-danger-soft/65">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm font-medium text-danger">{loadError}</p>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void reloadDocuments()}
            >
              Retry Load
            </Button>
          </div>
        </Card>
      ) : null}

      {/* Document Statistics (Rule-separated typographic ledger) */}
      <section aria-label="Document corpus statistics">
        <dl className="grid grid-cols-2 gap-y-5 border-y border-border-hairline py-5 lg:grid-cols-4 lg:divide-x lg:divide-border-hairline">
          <div className="lg:pe-6">
            <dt className="font-mono text-[0.6875rem] uppercase tracking-[0.08em] text-ink-muted">
              Total Documents
            </dt>
            <dd className="mt-1.5 font-serif text-3xl font-medium tabular-nums text-ink-primary">
              {counts.total}
            </dd>
          </div>
          <div className="lg:px-6">
            <dt className="font-mono text-[0.6875rem] uppercase tracking-[0.08em] text-ink-muted">
              Ready
            </dt>
            <dd className="mt-1.5 font-serif text-3xl font-medium tabular-nums text-success">
              {counts.ready}
            </dd>
          </div>
          <div className="lg:px-6">
            <dt className="font-mono text-[0.6875rem] uppercase tracking-[0.08em] text-ink-muted">
              Processing
            </dt>
            <dd className="mt-1.5 font-serif text-3xl font-medium tabular-nums text-warning">
              {counts.processing}
            </dd>
          </div>
          <div className="lg:ps-6">
            <dt className="font-mono text-[0.6875rem] uppercase tracking-[0.08em] text-ink-muted">
              Failed
            </dt>
            <dd className="mt-1.5 font-serif text-3xl font-medium tabular-nums text-danger">
              {counts.failed}
            </dd>
          </div>
        </dl>
      </section>

      {/* Search, Category Filter, Status Pills & Document Table */}
      <section aria-labelledby="corpus-registry-heading" className="space-y-4">
        <div className="flex flex-col gap-3 rounded-[var(--radius-md)] border border-border-hairline bg-surface p-4 shadow-[var(--shadow-xs)]">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h2
              id="corpus-registry-heading"
              className="text-base font-semibold text-ink-primary"
            >
              Document Registry ({filteredDocuments.length})
            </h2>

            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <div className="relative">
                <label htmlFor="admin-doc-search" className="visually-hidden">
                  Search policy documents
                </label>
                <Search
                  className="pointer-events-none absolute start-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted"
                  aria-hidden="true"
                />
                <input
                  id="admin-doc-search"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search title, code, or department…"
                  className="w-full rounded-[var(--radius-sm)] border border-border-control bg-surface py-1.5 pe-3 ps-8 text-xs text-ink-primary placeholder:text-ink-muted focus:border-accent focus:shadow-[var(--shadow-focus)] focus:outline-none sm:w-64"
                />
              </div>

              <div>
                <label htmlFor="admin-doc-category-filter" className="visually-hidden">
                  Filter by category
                </label>
                <select
                  id="admin-doc-category-filter"
                  value={categoryFilter}
                  onChange={(e) =>
                    setCategoryFilter(e.target.value as DocumentCategory | 'all')
                  }
                  className="w-full rounded-[var(--radius-sm)] border border-border-control bg-surface px-3 py-1.5 text-xs text-ink-primary focus:border-accent focus:shadow-[var(--shadow-focus)] focus:outline-none sm:w-auto"
                >
                  {CATEGORY_FILTER_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div
            role="group"
            aria-label="Filter documents by status"
            className="flex flex-wrap items-center gap-1.5 border-t border-border-hairline pt-3"
          >
            {STATUS_FILTER_OPTIONS.map((option) => {
              const selected = statusFilter === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setStatusFilter(option.value)}
                  className={[
                    'rounded-[var(--radius-sm)] border px-3 py-1 text-xs font-medium cursor-pointer',
                    'transition-colors duration-[var(--duration-fast)]',
                    selected
                      ? 'border-accent bg-accent text-white'
                      : 'border-border-hairline bg-surface-subtle/60 text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary',
                  ].join(' ')}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>

        {isLoading ? (
          <Card padding="lg">
            <div className="space-y-3">
              <div className="h-10 animate-pulse rounded-[var(--radius-sm)] bg-surface-subtle" />
              <div className="h-10 animate-pulse rounded-[var(--radius-sm)] bg-surface-subtle" />
              <div className="h-10 animate-pulse rounded-[var(--radius-sm)] bg-surface-subtle" />
            </div>
          </Card>
        ) : filteredDocuments.length === 0 ? (
          <EmptyState
            title="No matching policy documents"
            description="Adjust your search query or status/category filters, or upload a new approved college policy document."
            action={
              searchQuery || categoryFilter !== 'all' || statusFilter !== 'all' ? (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setSearchQuery('');
                    setCategoryFilter('all');
                    setStatusFilter('all');
                  }}
                >
                  Clear Filters
                </Button>
              ) : (
                <Button
                  size="sm"
                  onClick={() => setIsUploadOpen(true)}
                  leftIcon={<FileUp className="h-4 w-4" />}
                >
                  Upload Document
                </Button>
              )
            }
          />
        ) : (
          <div className="space-y-4">
            <DataTable
              caption="College policy documents and ingestion status"
              rows={filteredDocuments}
              columns={columns}
              getRowKey={(doc) => doc.id}
              getRowClassName={(doc) =>
                doc.isRetired ? 'bg-surface-subtle/45 opacity-80' : ''
              }
            />
            {hasMoreDocs ? (
              <div className="flex justify-center">
                <Button
                  variant="secondary"
                  size="sm"
                  loading={isLoadingMoreDocs}
                  onClick={() => void handleLoadMoreDocuments()}
                >
                  {isLoadingMoreDocs
                    ? 'Loading documents…'
                    : 'Load more documents'}
                </Button>
              </div>
            ) : null}
          </div>
        )}
      </section>

      {/* Modals & Drawers */}
      <DocumentUploadModal
        isOpen={isUploadOpen}
        onClose={() => setIsUploadOpen(false)}
        onUploadSuccess={handleUploadSuccess}
        uploadAction={(file, metadata, onProgress) =>
          documentService.uploadDocument(file, metadata, onProgress)
        }
      />

      <DocumentDetailDialog
        document={detailDoc}
        onClose={() => setDetailDoc(null)}
        onRetry={(doc) => void handleRetryDocument(doc)}
        onRequestRetire={(doc) => {
          setRetireError(null);
          setRetireTarget(doc);
        }}
        isRetrying={Boolean(detailDoc && retryingId === detailDoc.id)}
      />

      <RetireDocumentDialog
        document={retireTarget}
        isSubmitting={isRetiring}
        errorMessage={retireError}
        onCancel={() => {
          if (!isRetiring) {
            setRetireTarget(null);
            setRetireError(null);
          }
        }}
        onConfirm={(doc) => void handleConfirmRetire(doc)}
      />
    </div>
  );
}
