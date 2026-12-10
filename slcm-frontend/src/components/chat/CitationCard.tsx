import { useState } from 'react';
import {
  BookOpenText,
  Download,
  ExternalLink,
  GitCompare,
} from 'lucide-react';
import { PolicyBookViewer } from '@/components/effects';
import { Badge } from '@/components/ui';
import { documentService } from '@/services';
import type { SourceCitation } from '@/types';

export interface CitationCardProps {
  citation: SourceCitation;
  index: number;
  isConflict?: boolean;
}

export function CitationCard({
  citation,
  index,
  isConflict = false,
}: CitationCardProps) {
  const [isFolioOpen, setIsFolioOpen] = useState(false);

  const locator = citation.pageNumber
    ? `p. ${citation.pageNumber} · ${citation.sectionRef}`
    : citation.sectionRef;

  return (
    <>
      <li
        data-surface="card"
        className={[
          'group flex flex-col justify-between rounded-[var(--radius-sm)] border p-4 text-xs transition-[border-color,box-shadow,transform] duration-[var(--duration-fast)] ease-[var(--ease-silk)] hover:-translate-y-0.5 hover:shadow-[var(--shadow-sm)]',
          isConflict
            ? 'border-[var(--color-warning-border)] bg-warning-soft/35'
            : 'border-border-hairline bg-canvas hover:border-accent-border/80',
        ].join(' ')}
      >
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 font-mono font-medium text-accent">
              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded bg-accent-soft px-1 text-[0.6875rem] font-semibold text-accent">
                {String(index + 1).padStart(2, '0')}
              </span>
              <span>
                {citation.documentCode}
                {citation.documentVersion ? ` · ${citation.documentVersion}` : ''}
              </span>
            </span>
            <Badge variant={isConflict ? 'warning' : 'neutral'}>
              {citation.effectiveTerm}
            </Badge>
          </div>

          <h4 className="mt-2.5 font-serif text-base font-medium leading-snug text-ink-primary">
            {citation.documentTitle}
          </h4>
          <p className="mt-0.5 font-mono text-[0.6875rem] text-ink-muted">
            {locator}
          </p>

          {citation.conflictPosition ? (
            <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--color-warning-border)] bg-warning-soft px-2 py-1 text-[0.6875rem] font-medium text-warning">
              <GitCompare className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>{citation.conflictPosition}</span>
            </div>
          ) : null}

          <blockquote className="mt-3 border-s-2 border-accent-border ps-3 italic leading-relaxed text-ink-secondary">
            “{citation.excerpt}”
          </blockquote>
        </div>

        <div className="mt-3.5 flex flex-wrap items-center gap-4 border-t border-border-hairline pt-2.5">
          <button
            type="button"
            onClick={() => setIsFolioOpen(true)}
            className="inline-flex items-center gap-1.5 font-medium text-accent hover:text-accent-hover hover:underline cursor-pointer"
          >
            <BookOpenText className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Read in Folio</span>
          </button>

          <a
            href={citation.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-medium text-ink-secondary hover:text-accent hover:underline no-underline"
          >
            <span>Open source</span>
            <ExternalLink className="h-3 w-3" aria-hidden="true" />
          </a>

          <button
            type="button"
            onClick={() =>
              void documentService.downloadDocumentVersion(
                citation.documentId,
                citation.documentVersion,
                citation.sourceUrl,
                `${citation.documentCode}${citation.documentVersion ? `-${citation.documentVersion}` : ''}.html`,
              )
            }
            className="inline-flex items-center gap-1 font-medium text-ink-secondary hover:text-ink-primary hover:underline cursor-pointer"
          >
            <Download className="h-3 w-3" aria-hidden="true" />
            <span>Download excerpt</span>
          </button>
        </div>
      </li>

      {isFolioOpen ? (
        <PolicyBookViewer
          isOpen={isFolioOpen}
          onClose={() => setIsFolioOpen(false)}
          documentCode={citation.documentCode}
          documentTitle={citation.documentTitle}
          effectiveTerm={citation.effectiveTerm}
          sourceUrl={citation.sourceUrl}
          initialExcerpt={citation.excerpt}
          initialSectionRef={citation.sectionRef}
          initialPageNumber={citation.pageNumber}
        />
      ) : null}
    </>
  );
}
