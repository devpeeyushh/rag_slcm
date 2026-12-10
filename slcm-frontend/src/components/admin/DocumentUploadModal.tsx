import { useRef, useState, type DragEvent, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  FileUp,
  Trash2,
} from 'lucide-react';
import {
  Button,
  ModalDialog,
  SelectField,
  TextField,
} from '@/components/ui';
import {
  mapDocumentServiceError,
  validateDocumentExtractionLimits,
  validatePolicyFile,
} from '@/services';
import {
  DOCUMENT_CATEGORY_LABELS,
  DOCUMENT_VISIBILITY_LABELS,
  type DocumentCategory,
  type DocumentUploadResponse,
  type DocumentVisibility,
} from '@/types';

export interface DocumentUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUploadSuccess: (result: DocumentUploadResponse) => void;
  uploadAction: (
    file: File,
    metadata: {
      title: string;
      category: DocumentCategory;
      department: string;
      academicYear: string;
      effectiveDate: string;
      expiryDate?: string;
      visibility: DocumentVisibility;
      sourceUrl?: string;
    },
    onProgress: (percent: number) => void,
  ) => Promise<DocumentUploadResponse>;
}

const CATEGORY_OPTIONS = (
  Object.keys(DOCUMENT_CATEGORY_LABELS) as DocumentCategory[]
).map((key) => ({
  value: key,
  label: DOCUMENT_CATEGORY_LABELS[key],
}));

const VISIBILITY_OPTIONS = (
  Object.keys(DOCUMENT_VISIBILITY_LABELS) as DocumentVisibility[]
).map((key) => ({
  value: key,
  label: DOCUMENT_VISIBILITY_LABELS[key],
}));

export function DocumentUploadModal({
  isOpen,
  onClose,
  onUploadSuccess,
  uploadAction,
}: DocumentUploadModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<DocumentCategory>('academics');
  const [department, setDepartment] = useState('Office of Academic Affairs');
  const [academicYear, setAcademicYear] = useState('2026–27');
  const [effectiveDate, setEffectiveDate] = useState('2026-12-10');
  const [expiryDate, setExpiryDate] = useState('');
  const [visibility, setVisibility] = useState<DocumentVisibility>('all_students');
  const [sourceUrl, setSourceUrl] = useState('');

  const [fieldErrors, setFieldErrors] = useState<{
    title?: string;
    department?: string;
    academicYear?: string;
    effectiveDate?: string;
    expiryDate?: string;
    sourceUrl?: string;
  }>({});

  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [submitError, setSubmitError] = useState<string | null>(null);

  function resetForm() {
    setSelectedFile(null);
    setFileError(null);
    setTitle('');
    setCategory('academics');
    setDepartment('Office of Academic Affairs');
    setAcademicYear('2026–27');
    setEffectiveDate('2026-12-10');
    setExpiryDate('');
    setVisibility('all_students');
    setSourceUrl('');
    setFieldErrors({});
    setUploadProgress(0);
    setSubmitError(null);
  }

  function handleClose() {
    if (isUploading) return;
    resetForm();
    onClose();
  }

  async function acceptFile(file: File | undefined) {
    setSubmitError(null);
    if (!file) return;
    const validation = validatePolicyFile(file);
    if (!validation.valid) {
      setSelectedFile(null);
      setFileError(validation.error ?? 'Invalid file selected.');
      return;
    }
    const limitValidation = await validateDocumentExtractionLimits(file);
    if (!limitValidation.valid) {
      setSelectedFile(null);
      setFileError(limitValidation.error ?? 'Document exceeds extraction limits.');
      return;
    }
    setFileError(null);
    setSelectedFile(file);
    if (!title.trim()) {
      const derived = file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ');
      setTitle(derived.charAt(0).toUpperCase() + derived.slice(1));
    }
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);
    const droppedFile = event.dataTransfer.files?.[0];
    void acceptFile(droppedFile);
  }

  function validateForm(): boolean {
    const errors: typeof fieldErrors = {};
    let validFile = true;

    if (!selectedFile) {
      setFileError('Select or drop a PDF, DOCX, or TXT policy document.');
      validFile = false;
    }

    if (!title.trim() || title.trim().length < 4) {
      errors.title = 'Enter a descriptive document title (minimum 4 characters).';
    }
    if (!department.trim()) {
      errors.department = 'Specify the issuing department or office.';
    }
    if (!academicYear.trim()) {
      errors.academicYear = 'Enter the applicable academic year (e.g., 2026–27).';
    }
    if (!effectiveDate) {
      errors.effectiveDate = 'Select an effective date.';
    }
    if (expiryDate && effectiveDate && expiryDate < effectiveDate) {
      errors.expiryDate = 'Expiry date must be on or after the effective date.';
    }
    if (sourceUrl.trim()) {
      const trimmed = sourceUrl.trim();
      const validRelative = trimmed.startsWith('/') && !trimmed.startsWith('//');
      let validHttp = false;
      try {
        const parsed = new URL(trimmed);
        validHttp = parsed.protocol === 'https:' || parsed.protocol === 'http:';
      } catch {
        validHttp = false;
      }
      if (!validRelative && !validHttp) {
        errors.sourceUrl = 'Enter a valid http(s) URL or relative path starting with /.';
      }
    }

    setFieldErrors(errors);
    return validFile && Object.keys(errors).length === 0;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitError(null);

    if (!validateForm() || !selectedFile) {
      return;
    }

    setIsUploading(true);
    setUploadProgress(10);

    try {
      const result = await uploadAction(
        selectedFile,
        {
          title: title.trim(),
          category,
          department: department.trim(),
          academicYear: academicYear.trim(),
          effectiveDate,
          expiryDate: expiryDate || undefined,
          visibility,
          sourceUrl: sourceUrl.trim() || undefined,
        },
        setUploadProgress,
      );
      resetForm();
      onUploadSuccess(result);
    } catch (error) {
      setSubmitError(mapDocumentServiceError(error));
      setUploadProgress(0);
    } finally {
      setIsUploading(false);
    }
  }

  return (
    <ModalDialog
      isOpen={isOpen}
      onClose={handleClose}
      variant="drawer-right"
      preventClose={isUploading}
      title="Upload Policy Document"
      description="Ingest an approved PDF, DOCX, or TXT ordinance into the MIT Manipal SLCM retrieval corpus via multipart upload."
    >
      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
        {submitError ? (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-[var(--radius-sm)] border border-[var(--color-danger-border)] bg-danger-soft px-3.5 py-3 text-xs font-medium text-danger"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{submitError}</span>
          </div>
        ) : null}

        {/* Drag-and-Drop File Picker */}
        <div className="space-y-2">
          <span className="block text-sm font-medium text-ink-primary">
            Policy document file <span className="text-danger">*</span>
          </span>

          <div
            onDragEnter={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={[
              'rounded-[var(--radius-md)] border border-dashed p-5 text-center transition-colors duration-[var(--duration-fast)]',
              isDragging
                ? 'border-accent bg-accent-soft/60'
                : fileError
                  ? 'border-danger bg-danger-soft/30'
                  : 'border-border-control bg-surface-subtle/50 hover:bg-surface-subtle',
            ].join(' ')}
          >
            <input
              ref={fileInputRef}
              id="admin-doc-file-input"
              type="file"
              accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
              className="visually-hidden"
              disabled={isUploading}
              onChange={(e) => {
                void acceptFile(e.target.files?.[0]);
                e.target.value = '';
              }}
            />

            {selectedFile ? (
              <div className="flex items-center justify-between gap-3 text-start">
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-sm)] border border-accent-border bg-accent-soft text-accent"
                    aria-hidden="true"
                  >
                    <FileText className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-ink-primary">
                      {selectedFile.name}
                    </p>
                    <p className="font-mono text-xs text-ink-muted">
                      {Math.max(1, Math.round(selectedFile.size / 1024))} KB · Ready
                      to upload
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={isUploading}
                  onClick={() => setSelectedFile(null)}
                  aria-label="Remove selected file"
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-sm)] text-ink-muted hover:bg-surface hover:text-danger cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                <div
                  className="mx-auto flex h-10 w-10 items-center justify-center rounded-[var(--radius-sm)] border border-border-hairline bg-surface text-accent shadow-[var(--shadow-xs)]"
                  aria-hidden="true"
                >
                  <FileUp className="h-4 w-4" />
                </div>
                <div className="text-xs text-ink-secondary">
                  <button
                    type="button"
                    disabled={isUploading}
                    onClick={() => fileInputRef.current?.click()}
                    className="font-semibold text-accent underline-offset-4 hover:underline cursor-pointer"
                  >
                    Choose a file
                  </button>{' '}
                  or drag and drop here
                </div>
                <p className="font-mono text-[0.6875rem] text-ink-muted">
                  PDF, DOCX, or TXT · Max 10 MB · Up to 100 pages / 1M chars
                </p>
              </div>
            )}
          </div>

          {fileError ? (
            <p
              role="alert"
              className="flex items-start gap-1.5 text-xs font-medium text-danger"
            >
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{fileError}</span>
            </p>
          ) : null}
        </div>

        {/* Metadata Fields */}
        <TextField
          id="upload-doc-title"
          label="Document title"
          hint="Official ordinance or circular title"
          required
          autoFocus
          disabled={isUploading}
          value={title}
          externalError={fieldErrors.title}
          onChange={(e) => {
            setTitle(e.target.value);
            if (fieldErrors.title) {
              setFieldErrors((prev) => ({ ...prev, title: undefined }));
            }
          }}
          placeholder="e.g., Undergraduate Attendance & Leave Ordinance 2027"
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField
            id="upload-doc-category"
            label="Category"
            value={category}
            disabled={isUploading}
            onChange={(e) => setCategory(e.target.value as DocumentCategory)}
            options={CATEGORY_OPTIONS}
          />

          <SelectField
            id="upload-doc-visibility"
            label="Visibility"
            value={visibility}
            disabled={isUploading}
            onChange={(e) => setVisibility(e.target.value as DocumentVisibility)}
            options={VISIBILITY_OPTIONS}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            id="upload-doc-department"
            label="Issuing department"
            required
            disabled={isUploading}
            value={department}
            externalError={fieldErrors.department}
            onChange={(e) => {
              setDepartment(e.target.value);
              if (fieldErrors.department) {
                setFieldErrors((prev) => ({ ...prev, department: undefined }));
              }
            }}
          />

          <TextField
            id="upload-doc-academic-year"
            label="Academic year"
            required
            disabled={isUploading}
            value={academicYear}
            externalError={fieldErrors.academicYear}
            onChange={(e) => {
              setAcademicYear(e.target.value);
              if (fieldErrors.academicYear) {
                setFieldErrors((prev) => ({ ...prev, academicYear: undefined }));
              }
            }}
            placeholder="2026–27"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            id="upload-doc-effective-date"
            type="date"
            label="Effective date"
            required
            disabled={isUploading}
            value={effectiveDate}
            externalError={fieldErrors.effectiveDate}
            onChange={(e) => {
              setEffectiveDate(e.target.value);
              if (fieldErrors.effectiveDate) {
                setFieldErrors((prev) => ({ ...prev, effectiveDate: undefined }));
              }
            }}
          />

          <TextField
            id="upload-doc-expiry-date"
            type="date"
            label="Expiry date (optional)"
            disabled={isUploading}
            value={expiryDate}
            externalError={fieldErrors.expiryDate}
            onChange={(e) => {
              setExpiryDate(e.target.value);
              if (fieldErrors.expiryDate) {
                setFieldErrors((prev) => ({ ...prev, expiryDate: undefined }));
              }
            }}
          />
        </div>

        <TextField
          id="upload-doc-source-url"
          type="url"
          label="Source URL (optional)"
          hint="Canonical institutional link or /policies/... path"
          disabled={isUploading}
          value={sourceUrl}
          externalError={fieldErrors.sourceUrl}
          onChange={(e) => {
            setSourceUrl(e.target.value);
            if (fieldErrors.sourceUrl) {
              setFieldErrors((prev) => ({ ...prev, sourceUrl: undefined }));
            }
          }}
          placeholder="https://example.edu/policies/ordinance-2027.pdf"
        />

        {/* Upload Progress */}
        {isUploading ? (
          <div className="space-y-1.5 rounded-[var(--radius-sm)] border border-accent-border bg-accent-soft/50 p-3">
            <div className="flex items-center justify-between text-xs font-medium text-accent">
              <span>Uploading document &amp; queueing ingestion…</span>
              <span className="font-mono tabular-nums">{uploadProgress}%</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface">
              <div
                className="h-full bg-accent transition-[width] duration-200"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
          </div>
        ) : null}

        <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-border-hairline pt-4">
          <Button
            type="button"
            variant="secondary"
            disabled={isUploading}
            onClick={handleClose}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            loading={isUploading}
            leftIcon={<CheckCircle2 className="h-4 w-4" />}
          >
            {isUploading ? 'Uploading…' : 'Upload & Queue Ingestion'}
          </Button>
        </div>
      </form>
    </ModalDialog>
  );
}

