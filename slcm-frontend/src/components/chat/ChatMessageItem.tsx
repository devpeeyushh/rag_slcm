import { Badge } from '@/components/ui';
import type { ChatMessage } from '@/types';
import { CitationCard } from './CitationCard';
import { EvidenceBanner } from './EvidenceBanner';
import { EVIDENCE_STATUS_CONFIG } from './evidenceConfig';
import { MarkdownContent } from './MarkdownContent';

export function ChatMessageItem({ message }: { message: ChatMessage }) {
  const isUser = message.role === 'user';
  const evidenceConfig = message.evidenceStatus
    ? EVIDENCE_STATUS_CONFIG[message.evidenceStatus]
    : null;
  const StatusIcon = evidenceConfig?.icon;
  const isConflict = message.evidenceStatus === 'conflicting_evidence';

  return (
    <article
      className={[
        'slcm-message-enter rounded-[var(--radius-md)] border p-4 sm:p-5 transition-[border-color,box-shadow] duration-[var(--duration-fast)]',
        isUser
          ? 'ms-auto max-w-[44rem] border-accent-border/55 bg-accent-soft/45'
          : 'border-border-hairline border-s-2 border-s-accent/70 bg-surface shadow-[var(--shadow-xs)] hover:shadow-[var(--shadow-sm)]',
      ].join(' ')}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-xs font-medium uppercase tracking-[0.06em] text-ink-muted">
          {isUser ? 'You · Student Inquiry' : 'MIT Manipal Policy Assistant'}
        </span>

        <div className="flex flex-wrap items-center gap-2">
          {evidenceConfig && StatusIcon ? (
            <Badge
              variant={evidenceConfig.variant}
              icon={<StatusIcon className="h-3 w-3" />}
            >
              {evidenceConfig.label}
            </Badge>
          ) : null}
          <time
            dateTime={message.createdAtIso}
            className="font-mono text-xs text-ink-muted"
          >
            {message.timestamp}
          </time>
        </div>
      </div>

      {!isUser && message.evidenceStatus ? (
        <div className="mt-3">
          <EvidenceBanner status={message.evidenceStatus} />
        </div>
      ) : null}

      <div className="mt-3">
        {isUser ? (
          <p className="max-w-[65ch] text-sm leading-relaxed text-ink-primary whitespace-pre-wrap">
            {message.content}
          </p>
        ) : (
          <MarkdownContent content={message.content} />
        )}
      </div>

      {!isUser && message.citations && message.citations.length > 0 ? (
        <div className="mt-4 border-t border-border-hairline pt-4">
          <p className="font-mono text-[0.6875rem] font-medium uppercase tracking-[0.08em] text-ink-muted">
            {isConflict
              ? `Conflicting Sources (${message.citations.length})`
              : `Source Citations (${message.citations.length})`}
          </p>
          <ul
            className={[
              'mt-2.5 grid gap-3',
              message.citations.length > 1 ? 'sm:grid-cols-2' : 'grid-cols-1',
            ].join(' ')}
          >
            {message.citations.map((citation, index) => (
              <CitationCard
                key={citation.id}
                citation={citation}
                index={index}
                isConflict={isConflict}
              />
            ))}
          </ul>
        </div>
      ) : null}
    </article>
  );
}
