import type { UserProfile } from '@/types';
import type {
  DocumentCategory,
  IngestionJob,
  IngestionStatus,
  PolicyDocument,
  SupportedFileExtension,
} from '@/types';
import type { ChatMessage, ConversationSummary, SourceCitation } from '@/types';

export interface ApiUser {
  id: string;
  name: string;
  email: string;
  role: 'student' | 'admin';
  department?: string | null;
  semester?: number | null;
}

export interface ApiCitation {
  document_id: string;
  version: number;
  chunk_id: string;
  title: string;
  locator: {
    kind: 'pdf' | 'docx' | 'txt';
    page?: number | null;
    section?: string | null;
    paragraph?: number | null;
    line_start?: number | null;
    line_end?: number | null;
  };
  excerpt: string;
  citation_id: string;
  url: string;
  academic_year?: string | null;
  available: boolean;
}

export interface ApiMessage {
  id: string;
  conversation_id: string;
  role: 'user' | 'assistant';
  content: string;
  created_at: string;
  status?: ChatMessage['evidenceStatus'] | null;
  sources: ApiCitation[];
}

export interface ApiDocument {
  id: string;
  title: string;
  category: DocumentCategory;
  department: string;
  issuing_department?: string | null;
  academic_year: string | null;
  effective_date: string | null;
  expires_on: string | null;
  visibility: 'students';
  source_url: string | null;
  version: number;
  status: string;
  original_filename: string;
  file_type: SupportedFileExtension;
  uploaded_by: string;
  job_id: string | null;
  chunk_count: number;
  retired_at: string | null;
  created_at: string;
}

export interface ApiJob {
  id: string;
  document_id: string;
  status: string;
  error: { code?: string; message?: string } | null;
  updated_at: string;
  chunk_count?: number;
}

export function mapApiUser(user: ApiUser): UserProfile {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    registrationNumber: '',
    department: user.department ?? '',
    program: '',
    semester: user.semester ?? null,
    academicYear: '',
  };
}

function clockTime(iso: string): string {
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function mapApiCitation(item: ApiCitation): SourceCitation {
  const locator = item.locator;
  const sectionRef = locator.section
    ?? (locator.page ? `Page ${locator.page}` : undefined)
    ?? (locator.paragraph ? `Paragraph ${locator.paragraph}` : undefined)
    ?? (locator.line_start ? `Lines ${locator.line_start}–${locator.line_end ?? locator.line_start}` : locator.kind.toUpperCase());
  return {
    id: item.citation_id,
    documentId: item.document_id,
    documentCode: `DOC-${item.document_id.slice(0, 8).toUpperCase()}`,
    documentTitle: item.title,
    documentVersion: `v${item.version}`,
    sectionRef,
    pageNumber: locator.page ?? undefined,
    excerpt: item.available ? item.excerpt : 'This source is no longer available.',
    effectiveTerm: item.academic_year ?? 'Current',
    sourceUrl: item.url,
  };
}

export function mapApiMessage(item: ApiMessage): ChatMessage {
  return {
    id: item.id,
    conversationId: item.conversation_id,
    role: item.role,
    content: item.content,
    timestamp: clockTime(item.created_at),
    createdAtIso: item.created_at,
    evidenceStatus: item.status ?? undefined,
    citations: item.sources.map(mapApiCitation),
  };
}

export function mapApiConversation(item: {
  id: string;
  title: string;
  created_at: string;
  updated_at?: string | null;
  message_count?: number;
  last_status?: ChatMessage["evidenceStatus"] | null;
  preview?: string | null;
}): ConversationSummary {
  const updatedAtIso = item.updated_at ?? item.created_at;
  const date = new Date(updatedAtIso);
  return {
    id: item.id,
    title: item.title,
    topic: 'Policy Inquiry',
    updatedAt: date.toLocaleDateString(),
    updatedAtIso,
    messageCount: item.message_count ?? 0,
    lastEvidenceStatus: item.last_status ?? 'insufficient_evidence',
    preview: item.preview ?? 'Start a conversation about college policy.',
    isSeededDemo: false,
  };
}
function mapStatus(status: string, retired: boolean): IngestionStatus {
  if (retired) return 'ready';
  if (status === 'ready') return 'ready';
  if (status === 'processing') return 'processing';
  if (status === 'failed' || status === 'retirement_failed') return 'failed';
  return 'queued';
}

export function mapApiDocument(item: ApiDocument): PolicyDocument {
  const isRetired = Boolean(item.retired_at) || item.status === 'retired' || item.status === 'retiring';
  return {
    id: item.id,
    code: `DOC-${item.id.slice(0, 8).toUpperCase()}`,
    title: item.title,
    category: item.category,
    department: item.issuing_department ?? item.department,
    academicYear: item.academic_year ?? '',
    effectiveDate: item.effective_date ?? '',
    expiryDate: item.expires_on ?? undefined,
    visibility: 'all_students',
    sourceUrl: item.source_url ?? `/api/v1/documents/${item.id}/file?version=${item.version}`,
    version: `v${item.version}`,
    fileName: item.original_filename,
    fileType: item.file_type,
    fileSizeLabel: '—',
    uploadedAt: item.created_at,
    uploadedBy: item.uploaded_by,
    status: mapStatus(item.status, isRetired),
    jobId: item.job_id ?? undefined,
    chunkCount: item.chunk_count,
    isRetired,
    retiredAt: item.retired_at ?? undefined,
  };
}

export function mapApiJob(item: ApiJob): IngestionJob {
  const status: IngestionStatus = item.status === 'ready' || item.status === 'retired'
    ? 'ready'
    : item.status === 'processing'
      ? 'processing'
      : item.status === 'failed' || item.status === 'retirement_failed' || item.status === 'cancelled'
        ? 'failed'
        : 'queued';
  const progressPercent = status === 'ready' || status === 'failed' ? 100 : status === 'processing' ? 55 : 10;
  return {
    id: item.id,
    documentId: item.document_id,
    status,
    progressPercent,
    stepLabel: item.error?.message ?? (status === 'ready' ? 'Indexed and active in corpus' : status === 'failed' ? 'Ingestion failed' : status === 'processing' ? 'Extracting and indexing policy text' : 'Queued for processing'),
    chunkCount: item.chunk_count,
    errorMessage: item.error?.message,
    updatedAt: item.updated_at,
  };
}

