import { AlertTriangle, HelpCircle } from 'lucide-react';
import type { EvidenceStatus } from '@/types';

export function EvidenceBanner({ status }: { status: EvidenceStatus }) {
  if (status === 'answered') {
    return null;
  }

  if (status === 'conflicting_evidence') {
    return (
      <div
        role="status"
        className="flex items-start gap-2.5 rounded-[var(--radius-sm)] border border-[var(--color-warning-border)] bg-warning-soft px-3.5 py-2.5 text-xs text-warning"
      >
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <div>
          <p className="font-semibold">
            Conflicting rules detected across active policy documents
          </p>
          <p className="mt-0.5 text-ink-secondary">
            Both cited documents below are currently active in the corpus and
            state different requirements. Verify with the issuing office before
            acting.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      role="status"
      className="flex items-start gap-2.5 rounded-[var(--radius-sm)] border border-[var(--color-danger-border)] bg-danger-soft/75 px-3.5 py-2.5 text-xs text-danger"
    >
      <HelpCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <div>
        <p className="font-semibold">
          Insufficient evidence in approved college documents
        </p>
        <p className="mt-0.5 text-ink-secondary">
          No authoritative clause directly answers this question. Rather than
          speculating, the assistant flagged the documentation gap below.
        </p>
      </div>
    </div>
  );
}
