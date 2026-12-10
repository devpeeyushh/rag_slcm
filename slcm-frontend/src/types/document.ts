export type IngestionStatus = 'queued' | 'processing' | 'ready' | 'failed';

export type DocumentCategory =
  | 'admissions'
  | 'academics'
  | 'exams'
  | 'fees'
  | 'scholarships'
  | 'placements'
  | 'general';

export type DocumentVisibility =
  | 'all_students'
  | 'undergraduate'
  | 'postgraduate'
  | 'faculty_and_admin';

export type SupportedFileExtension = 'pdf' | 'docx' | 'txt';

export interface PolicyDocument {
  id: string;
  code: string;
  title: string;
  category: DocumentCategory;
  department: string;
  academicYear: string;
  effectiveDate: string;
  expiryDate?: string;
  visibility: DocumentVisibility;
  sourceUrl: string;
  version: string;
  fileName: string;
  fileType: SupportedFileExtension;
  fileSizeLabel: string;
  uploadedAt: string;
  uploadedBy: string;
  status: IngestionStatus;
  jobId?: string;
  chunkCount: number;
  isRetired: boolean;
  retiredAt?: string;
  retiredBy?: string;
  errorNote?: string;
}

export interface DocumentUploadMetadata {
  title: string;
  category: DocumentCategory;
  department: string;
  academicYear: string;
  effectiveDate: string;
  expiryDate?: string;
  visibility: DocumentVisibility;
  sourceUrl?: string;
}

export interface IngestionJob {
  id: string;
  documentId: string;
  status: IngestionStatus;
  progressPercent: number;
  stepLabel: string;
  chunkCount?: number;
  errorMessage?: string;
  updatedAt: string;
}

export interface DocumentUploadResponse {
  document: PolicyDocument;
  job: IngestionJob;
}

export const DOCUMENT_CATEGORY_LABELS: Record<DocumentCategory, string> = {
  admissions: 'Admissions',
  academics: 'Academics',
  exams: 'Exams',
  fees: 'Fees',
  scholarships: 'Scholarships',
  placements: 'Placements',
  general: 'General',
};

export const DOCUMENT_VISIBILITY_LABELS: Record<DocumentVisibility, string> = {
  all_students: 'All Students',
  undergraduate: 'Undergraduate Only',
  postgraduate: 'Postgraduate Only',
  faculty_and_admin: 'Faculty & Admin',
};
