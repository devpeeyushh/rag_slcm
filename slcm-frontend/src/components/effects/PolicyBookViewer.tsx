import { useEffect, useState } from 'react';
import { BookOpen, ChevronLeft, ChevronRight, ExternalLink } from 'lucide-react';
import { Badge, Button, ModalDialog } from '@/components/ui';
import {
  POLICY_FOLIOS,
  type FolioPage,
  type PolicyFolio,
} from '@/mock/policyFolioPages';

export interface PolicyBookViewerProps {
  isOpen: boolean;
  onClose: () => void;
  documentCode: string;
  documentTitle: string;
  effectiveTerm: string;
  sourceUrl: string;
  initialExcerpt?: string;
  initialSectionRef?: string;
  initialPageNumber?: number;
}

function FolioPageContent({
  page,
  documentCode,
  side,
}: {
  page: FolioPage | undefined;
  documentCode: string;
  side: 'left' | 'right';
}) {
  if (!page) {
    return (
      <div className="flex h-full flex-col justify-between text-ink-muted">
        <span className="font-mono text-[0.6875rem] uppercase tracking-[0.08em]">
          {documentCode} · Archival Folio
        </span>
        <p className="font-serif text-sm italic">
          End of selected policy excerpt.
        </p>
        <span className="font-mono text-[0.6875rem]">—</span>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col justify-between">
      <div>
        <div className="flex items-center justify-between gap-2 border-b border-border-hairline pb-2.5">
          <span className="font-mono text-[0.6875rem] font-medium uppercase tracking-[0.06em] text-accent">
            {page.sectionHeading}
          </span>
          <Badge variant="neutral">Page {page.pageNumber}</Badge>
        </div>

        <div className="mt-4 space-y-3 font-serif text-[0.95rem] leading-[1.7] text-ink-primary">
          {page.body.map((paragraph, idx) => (
            <p key={idx}>{paragraph}</p>
          ))}

          {page.highlightedClause ? (
            <blockquote className="rounded-[var(--radius-sm)] border border-accent-border/75 border-s-4 border-s-accent bg-accent-soft/55 p-3.5 font-sans text-xs leading-relaxed text-ink-primary">
              <span className="mb-1 block font-mono text-[0.625rem] font-semibold uppercase tracking-[0.08em] text-accent">
                Cited Policy Clause
              </span>
              {page.highlightedClause}
            </blockquote>
          ) : null}
        </div>
      </div>

      <div
        className={[
          'mt-5 flex items-center border-t border-border-hairline/70 pt-2.5 font-mono text-[0.6875rem] text-ink-muted',
          side === 'left' ? 'justify-between' : 'justify-end gap-3',
        ].join(' ')}
      >
        <span>{documentCode}</span>
        <span>p. {page.pageNumber}</span>
      </div>
    </div>
  );
}

export function PolicyBookViewer({
  isOpen,
  onClose,
  documentCode,
  documentTitle,
  effectiveTerm,
  sourceUrl,
  initialExcerpt,
  initialSectionRef,
  initialPageNumber,
}: PolicyBookViewerProps) {
  const folio: PolicyFolio = POLICY_FOLIOS[documentCode] ?? {
    documentCode,
    documentTitle,
    effectiveTerm,
    pages: [
      {
        pageNumber: initialPageNumber ?? 1,
        sectionHeading: initialSectionRef ?? 'Indexed Policy Excerpt',
        body: [
          'This archival folio previews the indexed section metadata for the selected institutional document.',
        ],
        highlightedClause: initialExcerpt,
      },
      {
        pageNumber: (initialPageNumber ?? 1) + 1,
        sectionHeading: 'Document Verification & Provenance',
        body: [
          `Recorded under ${documentCode} (${effectiveTerm}). Use the full source link below to inspect the complete archival ordinance.`,
        ],
      },
    ],
  };

  const matchedStart = initialPageNumber
    ? Math.max(
        0,
        folio.pages.findIndex((p) => p.pageNumber === initialPageNumber),
      )
    : 0;

  const [pageIndex, setPageIndex] = useState(matchedStart);
  const [flipState, setFlipState] = useState<{
    isFlipping: boolean;
    direction: 'forward' | 'backward';
    targetIndex: number;
    angle: number;
  }>({
    isFlipping: false,
    direction: 'forward',
    targetIndex: matchedStart,
    angle: 0,
  });

  useEffect(() => {
    if (!isOpen) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'ArrowRight') {
        setPageIndex((prev) => Math.min(folio.pages.length - 1, prev + 1));
      } else if (event.key === 'ArrowLeft') {
        setPageIndex((prev) => Math.max(0, prev - 1));
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, folio.pages.length]);

  function turnToPage(nextIndex: number) {
    if (
      flipState.isFlipping ||
      nextIndex === pageIndex ||
      nextIndex < 0 ||
      nextIndex >= folio.pages.length
    ) {
      return;
    }

    const prefersReducedMotion = Boolean(
      typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
    );

    if (prefersReducedMotion) {
      setPageIndex(nextIndex);
      return;
    }

    const direction = nextIndex > pageIndex ? 'forward' : 'backward';
    setFlipState({
      isFlipping: true,
      direction,
      targetIndex: nextIndex,
      angle: direction === 'forward' ? 0 : -180,
    });

    window.requestAnimationFrame(() => {
      setFlipState((prev) => ({
        ...prev,
        angle: direction === 'forward' ? -180 : 0,
      }));
    });

    window.setTimeout(() => {
      setPageIndex(nextIndex);
      setFlipState({
        isFlipping: false,
        direction,
        targetIndex: nextIndex,
        angle: 0,
      });
    }, 460);
  }

  const currentPage = folio.pages[pageIndex] ?? folio.pages[0];
  const previousPage = pageIndex > 0 ? folio.pages[pageIndex - 1] : undefined;
  const nextPage =
    pageIndex + 1 < folio.pages.length ? folio.pages[pageIndex + 1] : undefined;

  const progressPercent = Math.round(
    ((pageIndex + 1) / folio.pages.length) * 100,
  );

  return (
    <ModalDialog
      isOpen={isOpen}
      onClose={onClose}
      variant="lg"
      title={folio.documentTitle}
      description={`${folio.documentCode} · ${folio.effectiveTerm}`}
    >
      <div className="space-y-4">
        {/* Reading Progress Hairline */}
        <div className="h-0.5 w-full overflow-hidden rounded-full bg-surface-sunken">
          <div
            className="h-full bg-accent transition-[width] duration-300 ease-[var(--ease-silk)]"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        {/* Physical 3D Book Spread */}
        <div className="slcm-book-stage relative">
          {/* Stacked book thickness shadow underneath */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-3 -bottom-1.5 h-3 rounded-b-[var(--radius-md)] border border-border-subtle bg-[#e6e1d5]"
          />

          <div className="slcm-book-spread relative grid min-h-[21rem] overflow-hidden rounded-[var(--radius-md)] border border-border-subtle bg-[#f5f2ea] shadow-[0_18px_36px_-14px_rgba(20,24,31,0.22)] md:grid-cols-2">
            {/* Left Verso Page (Desktop spread context) */}
            <div className="relative hidden border-e border-border-hairline bg-gradient-to-l from-[#ede8dc] via-[#faf8f3] to-[#faf8f3] p-6 md:block">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 end-0 w-7 bg-gradient-to-l from-black/[0.08] to-transparent"
              />
              {previousPage ? (
                <FolioPageContent
                  page={previousPage}
                  documentCode={folio.documentCode}
                  side="left"
                />
              ) : (
                <div className="flex h-full flex-col justify-between">
                  <div>
                    <div className="inline-flex items-center gap-1.5 font-mono text-[0.6875rem] uppercase tracking-[0.08em] text-accent">
                      <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>MIT Manipal SLCM · Sample Policy Folio</span>
                    </div>
                    <h2 className="mt-4 font-serif text-xl font-medium leading-snug text-ink-primary">
                      {folio.documentTitle}
                    </h2>
                    <p className="mt-2 text-xs leading-relaxed text-ink-secondary">
                      Effective {folio.effectiveTerm}. Turn the right leaf to
                      examine indexed clauses across the ordinance.
                    </p>
                  </div>
                  <p className="font-mono text-[0.6875rem] text-ink-muted">
                    {folio.documentCode} · Title Verso
                  </p>
                </div>
              )}
            </div>

            {/* Right Recto Active Page */}
            <div className="relative bg-gradient-to-r from-[#f0ece1] via-[#ffffff] to-[#fdfcf9] p-5 sm:p-6">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 start-0 hidden w-7 bg-gradient-to-r from-black/[0.08] to-transparent md:block"
              />
              <FolioPageContent
                page={
                  flipState.isFlipping && flipState.direction === 'forward'
                    ? nextPage ?? currentPage
                    : currentPage
                }
                documentCode={folio.documentCode}
                side="right"
              />
            </div>

            {/* 3D Flipping Physical Sheet Hinged on Center Spine */}
            {flipState.isFlipping ? (
              <div
                aria-hidden="true"
                style={{
                  transform: `rotateY(${flipState.angle}deg)`,
                }}
                className="slcm-book-flipper pointer-events-none absolute inset-y-0 end-0 hidden w-1/2 origin-left md:block"
              >
                {/* Front Face (departing recto) */}
                <div className="slcm-book-face absolute inset-0 border-s border-border-hairline bg-gradient-to-r from-[#efeae0] via-white to-[#fcfaf5] p-6 shadow-[-8px_0_24px_rgba(20,24,31,0.12)]">
                  <FolioPageContent
                    page={
                      flipState.direction === 'forward'
                        ? currentPage
                        : folio.pages[flipState.targetIndex]
                    }
                    documentCode={folio.documentCode}
                    side="right"
                  />
                </div>
                {/* Back Face (incoming verso) */}
                <div className="slcm-book-face slcm-book-face-back absolute inset-0 border-e border-border-hairline bg-gradient-to-l from-[#ede8dc] via-[#faf8f3] to-[#faf8f3] p-6 shadow-[8px_0_24px_rgba(20,24,31,0.12)]">
                  <FolioPageContent
                    page={
                      flipState.direction === 'forward'
                        ? currentPage
                        : previousPage
                    }
                    documentCode={folio.documentCode}
                    side="left"
                  />
                </div>
              </div>
            ) : null}
          </div>
        </div>

        {/* Folio Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-hairline pt-3">
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={pageIndex === 0 || flipState.isFlipping}
              onClick={() => turnToPage(pageIndex - 1)}
              leftIcon={<ChevronLeft className="h-3.5 w-3.5" />}
            >
              Previous
            </Button>
            <span className="font-mono text-xs tabular-nums text-ink-muted">
              Folio {pageIndex + 1} of {folio.pages.length}
            </span>
            <Button
              variant="secondary"
              size="sm"
              disabled={
                pageIndex >= folio.pages.length - 1 || flipState.isFlipping
              }
              onClick={() => turnToPage(pageIndex + 1)}
              rightIcon={<ChevronRight className="h-3.5 w-3.5" />}
            >
              Next
            </Button>
          </div>

          <a
            href={sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline no-underline"
          >
            <span>Open full source</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>
      </div>
    </ModalDialog>
  );
}
