import { MOCK_POLICY_DOCUMENTS } from '@/mock';
import type {
  DocumentCategory,
  DocumentUploadMetadata,
  DocumentUploadResponse,
  IngestionJob,
  PaginatedResponse,
  PolicyDocument,
  SupportedFileExtension,
} from '@/types';
import { ApiError, apiClient } from './apiClient';
import { mapApiDocument, mapApiJob, type ApiDocument, type ApiJob } from './backendAdapter';

const USE_REMOTE_API = import.meta.env.VITE_API_MODE === 'remote' || Boolean(import.meta.env.VITE_API_BASE_URL);

export const MAX_UPLOAD_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_DOCUMENT_PAGES = 100;
export const MAX_EXTRACTED_CHARS = 1_000_000;

const ALLOWED_EXTENSIONS = new Set<SupportedFileExtension>(['pdf', 'docx', 'txt']);
const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
]);

export function extractFileExtension(fileName: string): SupportedFileExtension | null {
  const ext = fileName.split('.').pop()?.toLowerCase();
  if (ext === 'pdf' || ext === 'docx' || ext === 'txt') {
    return ext;
  }
  return null;
}

export function validatePolicyFile(file: File): {
  valid: boolean;
  extension?: SupportedFileExtension;
  error?: string;
} {
  const ext = extractFileExtension(file.name);
  const mimeAllowed = !file.type || ALLOWED_MIME_TYPES.has(file.type);

  if (!ext || !ALLOWED_EXTENSIONS.has(ext) || !mimeAllowed) {
    return {
      valid: false,
      error:
        'Unsupported file format (415). Only PDF, DOCX, and TXT files are accepted.',
    };
  }

  if (file.size === 0) {
    return {
      valid: false,
      error: 'Selected file is empty. Choose a valid policy document.',
    };
  }

  if (file.size > MAX_UPLOAD_SIZE_BYTES) {
    return {
      valid: false,
      error: 'File exceeds the 10 MB upload limit (413 Payload Too Large).',
    };
  }

  return { valid: true, extension: ext };
}

export async function validateDocumentExtractionLimits(file: File): Promise<{
  valid: boolean;
  error?: string;
}> {
  const ext = extractFileExtension(file.name);
  if (ext === 'txt' && typeof file.text === 'function') {
    const content = await file.text();
    if (content.length > MAX_EXTRACTED_CHARS) {
      return {
        valid: false,
        error: `Text document exceeds the ${MAX_EXTRACTED_CHARS.toLocaleString()}-character extraction limit.`,
      };
    }
  }
  return { valid: true };
}

export function mapDocumentServiceError(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.isOffline) {
      return 'You appear to be offline. Reconnect and retry the document action.';
    }
    if (error.isNetworkError) {
      return 'Network error while reaching the document service. Check connectivity and try again.';
    }
    switch (error.status) {
      case 401:
        return 'Your session has expired (401). Please sign in again to manage documents.';
      case 403:
        return 'Administrator privileges are required for this action (403 Forbidden).';
      case 409:
        return 'A policy document with this title or version already exists (409 Conflict).';
      case 413:
        return 'Uploaded file exceeds the 10 MB server limit (413 Payload Too Large).';
      case 415:
        return 'Unsupported media type (415). Upload a PDF, DOCX, or TXT file.';
      case 422:
        return (
          error.message ||
          `Document exceeds parsing limits (max ${MAX_DOCUMENT_PAGES} pages or ${MAX_EXTRACTED_CHARS.toLocaleString()} extracted characters).`
        );
      default:
        return error.message || `Document operation failed (${error.status}).`;
    }
  }

  if (error instanceof TypeError) {
    return 'Network error while reaching the document service. Check connectivity and try again.';
  }

  if (error instanceof Error) {
    return error.message;
  }

  return 'An unexpected error occurred while processing the document request.';
}

// ============================================================================
// Mock Store & Simulator (decoupled from remote fetch API calls)
// ============================================================================

interface MockJobState {
  job: IngestionJob;
  pollTicks: number;
  shouldFail: boolean;
}

let mockDocuments: PolicyDocument[] = MOCK_POLICY_DOCUMENTS.map((doc) => ({
  ...doc,
}));

const mockJobs = new Map<string, MockJobState>([
  [
    'job-circ-019',
    {
      job: {
        id: 'job-circ-019',
        documentId: 'doc-circ-2026',
        status: 'processing',
        progressPercent: 65,
        stepLabel: 'Embedding policy sections',
        chunkCount: 12,
        updatedAt: new Date().toISOString(),
      },
      pollTicks: 1,
      shouldFail: false,
    },
  ],
]);

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function categoryCodePrefix(category: DocumentCategory): string {
  switch (category) {
    case 'admissions':
      return 'POL-ADM';
    case 'academics':
      return 'POL-ACD';
    case 'exams':
      return 'POL-EXM';
    case 'fees':
      return 'POL-FEE';
    case 'scholarships':
      return 'POL-FIN';
    case 'placements':
      return 'POL-PLC';
    case 'general':
      return 'POL-GEN';
  }
}

function delay(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener(
      'abort',
      () => {
        clearTimeout(timer);
        reject(new DOMException('Aborted', 'AbortError'));
      },
      { once: true },
    );
  });
}

// ============================================================================
// Service Boundary (switches cleanly on VITE_API_BASE_URL)
// ============================================================================

export const documentService = {
  async listDocumentsPage(
    params: { cursor?: string | null; limit?: number } = {},
    signal?: AbortSignal,
  ): Promise<PaginatedResponse<PolicyDocument>> {
    const limit = params.limit ?? 20;

    if (USE_REMOTE_API) {
      const search = new URLSearchParams();
      if (params.cursor) search.set('cursor', params.cursor);
      search.set('limit', String(limit));
      const page = await apiClient.get<{ items: ApiDocument[]; next_cursor: string | null }>(`/api/v1/documents?${search.toString()}`, { signal });
      return { items: page.items.map(mapApiDocument), nextCursor: page.next_cursor, hasMore: Boolean(page.next_cursor) };
    }

    const startIndex = params.cursor
      ? Math.max(
          0,
          mockDocuments.findIndex((item) => item.id === params.cursor) + 1,
        )
      : 0;
    const slice = mockDocuments
      .slice(startIndex, startIndex + limit)
      .map((doc) => ({ ...doc }));
    const hasMore = startIndex + limit < mockDocuments.length;
    const nextCursor =
      hasMore && slice.length > 0 ? slice[slice.length - 1].id : null;

    return {
      items: slice,
      nextCursor,
      hasMore,
      totalCount: mockDocuments.length,
    };
  },

  async listDocuments(signal?: AbortSignal): Promise<PolicyDocument[]> {
    const page = await documentService.listDocumentsPage({ limit: 50 }, signal);
    return page.items;
  },

  async downloadDocumentVersion(
    documentId: string,
    version: string | undefined,
    fallbackUrl: string,
    fileName: string,
  ): Promise<void> {
    if (USE_REMOTE_API) {
      const numericVersion = version?.replace(/^v/i, '');
      const query = numericVersion ? `?version=${encodeURIComponent(numericVersion)}` : '';
      const blob = await apiClient.downloadBlob(`/api/v1/documents/${encodeURIComponent(documentId)}/file${query}`);
      const blobUrl = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = blobUrl;
      anchor.download = fileName;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
      return;
    }

    const anchor = document.createElement('a');
    anchor.href = fallbackUrl;
    anchor.download = fileName;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  },

  async uploadDocument(
    file: File,
    metadata: DocumentUploadMetadata,
    onProgress?: (percent: number) => void,
    signal?: AbortSignal,
  ): Promise<DocumentUploadResponse> {
    const fileValidation = validatePolicyFile(file);
    if (!fileValidation.valid || !fileValidation.extension) {
      throw new ApiError(
        fileValidation.error ?? 'Unsupported file format.',
        file.size > MAX_UPLOAD_SIZE_BYTES ? 413 : 415,
      );
    }

    const limitValidation = await validateDocumentExtractionLimits(file);
    if (!limitValidation.valid) {
      throw new ApiError(
        limitValidation.error ?? 'Document exceeds extraction limits.',
        422,
      );
    }

    const formData = new FormData();
    formData.append('file', file);
    const academicYear = metadata.academicYear.trim().replace(/[–—]/g, '-');
    if (USE_REMOTE_API && metadata.visibility !== 'all_students') {
      throw new ApiError('This backend currently supports documents visible to all students only.', 422);
    }
    const apiMetadata = {
      title: metadata.title.trim(),
      category: metadata.category,
      department: 'ALL',
      issuing_department: metadata.department.trim(),
      academic_year: academicYear,
      effective_date: metadata.effectiveDate || null,
      expires_on: metadata.expiryDate || null,
      visibility: 'students',
      source_url: metadata.sourceUrl?.startsWith('http') ? metadata.sourceUrl : null,
    };
    formData.append('metadata', JSON.stringify(apiMetadata));
    if (USE_REMOTE_API) {
      onProgress?.(40);
      const queued = await apiClient.post<{ document_id: string; job_id: string; status: string }>('/api/v1/documents', formData, { signal });
      onProgress?.(100);
      const now = new Date().toISOString();
      const document = mapApiDocument({
        id: queued.document_id, title: metadata.title, category: metadata.category,
        department: 'ALL', issuing_department: metadata.department.trim(), academic_year: academicYear,
        effective_date: metadata.effectiveDate || null, expires_on: metadata.expiryDate || null,
        visibility: 'students', source_url: apiMetadata.source_url, version: 1,
        status: 'queued', original_filename: file.name, file_type: fileValidation.extension,
        uploaded_by: 'Current administrator', job_id: queued.job_id, chunk_count: 0,
        retired_at: null, created_at: now,
      });
      const job = mapApiJob({ id: queued.job_id, document_id: queued.document_id,
        status: queued.status, error: null, updated_at: now, chunk_count: 0 });
      return { document, job };
    }

    onProgress?.(20);
    await delay(140, signal);

    const lowerName = file.name.toLowerCase();
    const lowerTitle = metadata.title.toLowerCase();

    if (lowerName.includes('unauthorized') || lowerTitle.includes('401')) {
      throw new ApiError('Unauthorized session.', 401);
    }
    if (lowerName.includes('forbidden') || lowerTitle.includes('403')) {
      throw new ApiError('Forbidden.', 403);
    }
    if (lowerName.includes('conflict') || lowerTitle.includes('409')) {
      throw new ApiError('Duplicate policy version conflict.', 409);
    }
    if (lowerName.includes('toolarge') || lowerTitle.includes('413')) {
      throw new ApiError('Payload too large.', 413);
    }
    if (lowerName.includes('network-error') || lowerTitle.includes('network-error')) {
      throw new TypeError('Failed to fetch');
    }

    const duplicateActive = mockDocuments.some(
      (doc) =>
        !doc.isRetired &&
        doc.title.trim().toLowerCase() === metadata.title.trim().toLowerCase(),
    );
    if (duplicateActive) {
      throw new ApiError(
        'An active policy document with this title already exists.',
        409,
      );
    }

    onProgress?.(65);
    await delay(160, signal);
    onProgress?.(100);

    const now = new Date();
    const id = `doc-${now.getTime()}`;
    const jobId = `job-${now.getTime()}`;
    const codeNumber = String(100 + mockDocuments.length + 1);
    const shouldFail = lowerName.includes('fail') || lowerTitle.includes('fail');

    const newDocument: PolicyDocument = {
      id,
      code: `${categoryCodePrefix(metadata.category)}-${codeNumber}`,
      title: metadata.title.trim(),
      category: metadata.category,
      department: metadata.department.trim(),
      academicYear: metadata.academicYear.trim(),
      effectiveDate: metadata.effectiveDate,
      expiryDate: metadata.expiryDate?.trim() || undefined,
      visibility: metadata.visibility,
      sourceUrl:
        metadata.sourceUrl?.trim() || '/policies/POL-ACD-104.html',
      version: 'v1.0',
      fileName: file.name,
      fileType: fileValidation.extension,
      fileSizeLabel: formatFileSize(file.size),
      uploadedAt: now.toISOString().slice(0, 10),
      uploadedBy: 'Prof. Nandini Deshmukh',
      status: 'queued',
      jobId,
      chunkCount: 0,
      isRetired: false,
    };

    const job: IngestionJob = {
      id: jobId,
      documentId: id,
      status: 'queued',
      progressPercent: 10,
      stepLabel: 'Queued for text extraction',
      updatedAt: now.toISOString(),
    };

    mockDocuments = [newDocument, ...mockDocuments];
    mockJobs.set(jobId, { job, pollTicks: 0, shouldFail });

    return {
      document: { ...newDocument },
      job: { ...job },
    };
  },

  async getJobStatus(jobId: string, signal?: AbortSignal): Promise<IngestionJob> {
    if (USE_REMOTE_API) {
      const job = await apiClient.get<ApiJob>(`/api/v1/jobs/${encodeURIComponent(jobId)}`, { signal });
      return mapApiJob(job);
    }

    await delay(80, signal);
    const entry = mockJobs.get(jobId);
    if (!entry) {
      throw new ApiError('Ingestion job not found', 404);
    }

    entry.pollTicks += 1;
    const nowIso = new Date().toISOString();

    if (entry.pollTicks === 1 && entry.job.status === 'queued') {
      entry.job = {
        ...entry.job,
        status: 'processing',
        progressPercent: 55,
        stepLabel: 'Chunking & generating embeddings',
        updatedAt: nowIso,
      };
    } else if (entry.job.status === 'processing' || entry.pollTicks >= 2) {
      if (entry.shouldFail) {
        entry.job = {
          ...entry.job,
          status: 'failed',
          progressPercent: 100,
          stepLabel: 'Ingestion failed',
          errorMessage:
            'Parser failed while extracting tabular schedules. You may retry this job.',
          updatedAt: nowIso,
        };
      } else {
        const chunkCount = entry.job.chunkCount ?? 44;
        entry.job = {
          ...entry.job,
          status: 'ready',
          progressPercent: 100,
          stepLabel: 'Indexed and active in corpus',
          chunkCount,
          updatedAt: nowIso,
        };
      }
    }

    mockDocuments = mockDocuments.map((doc) => {
      if (doc.id !== entry.job.documentId) return doc;
      return {
        ...doc,
        status: entry.job.status,
        chunkCount: entry.job.chunkCount ?? doc.chunkCount,
        errorNote: entry.job.errorMessage,
      };
    });

    return { ...entry.job };
  },

  async retryDocument(
    documentId: string,
    signal?: AbortSignal,
  ): Promise<DocumentUploadResponse> {
    if (USE_REMOTE_API) {
      const queued = await apiClient.post<{ document_id: string; job_id: string; status: string }>(`/api/v1/documents/${encodeURIComponent(documentId)}/retry`, undefined, { signal });
      const page = await documentService.listDocumentsPage({ limit: 100 }, signal);
      const existing = page.items.find((item) => item.id === documentId);
      if (!existing) throw new ApiError('Document not found after retry was queued.', 404);
      const now = new Date().toISOString();
      return {
        document: { ...existing, status: 'queued', jobId: queued.job_id },
        job: mapApiJob({ id: queued.job_id, document_id: queued.document_id, status: queued.status, error: null, updated_at: now }),
      };
    }

    await delay(180, signal);
    const target = mockDocuments.find((doc) => doc.id === documentId);
    if (!target) {
      throw new ApiError('Document not found', 404);
    }
    if (target.isRetired) {
      throw new ApiError('Retired documents cannot be reprocessed.', 409);
    }

    const now = new Date();
    const jobId = `job-retry-${now.getTime()}`;

    const updatedDoc: PolicyDocument = {
      ...target,
      status: 'queued',
      jobId,
      errorNote: undefined,
      uploadedAt: now.toISOString().slice(0, 10),
    };

    const job: IngestionJob = {
      id: jobId,
      documentId: target.id,
      status: 'queued',
      progressPercent: 15,
      stepLabel: 'Re-queued for OCR & chunking',
      chunkCount: 64,
      updatedAt: now.toISOString(),
    };

    mockDocuments = mockDocuments.map((doc) =>
      doc.id === documentId ? updatedDoc : doc,
    );
    mockJobs.set(jobId, { job, pollTicks: 0, shouldFail: false });

    return {
      document: { ...updatedDoc },
      job: { ...job },
    };
  },

  async retireDocument(
    documentId: string,
    signal?: AbortSignal,
  ): Promise<PolicyDocument> {
    if (USE_REMOTE_API) {
      const queued = await apiClient.delete<{ document_id: string; job_id: string; status: string }>(`/api/v1/documents/${encodeURIComponent(documentId)}`, { signal });
      const page = await documentService.listDocumentsPage({ limit: 100 }, signal);
      const existing = page.items.find((item) => item.id === documentId);
      if (!existing) throw new ApiError('Document was retired but could not be refreshed.', 404);
      return { ...existing, isRetired: true, retiredAt: new Date().toISOString(), status: 'queued', jobId: queued.job_id };
    }

    await delay(180, signal);
    const target = mockDocuments.find((doc) => doc.id === documentId);
    if (!target) {
      throw new ApiError('Document not found', 404);
    }
    if (target.isRetired) {
      throw new ApiError('Document is already retired.', 409);
    }

    const retiredDoc: PolicyDocument = {
      ...target,
      isRetired: true,
      retiredAt: new Date().toISOString().slice(0, 10),
      retiredBy: 'Prof. Nandini Deshmukh',
    };

    mockDocuments = mockDocuments.map((doc) =>
      doc.id === documentId ? retiredDoc : doc,
    );

    return { ...retiredDoc };
  },

  resetMockStore(): void {
    mockDocuments = MOCK_POLICY_DOCUMENTS.map((doc) => ({ ...doc }));
    mockJobs.clear();
    mockJobs.set('job-circ-019', {
      job: {
        id: 'job-circ-019',
        documentId: 'doc-circ-2026',
        status: 'processing',
        progressPercent: 65,
        stepLabel: 'Embedding policy sections',
        chunkCount: 12,
        updatedAt: new Date().toISOString(),
      },
      pollTicks: 1,
      shouldFail: false,
    });
  },
};


