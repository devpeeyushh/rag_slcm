import { Fragment } from 'react';
import {
  parseSanitizedMarkdown,
  type InlineToken,
} from '@/utils/sanitizeMarkdown';

function renderInline(tokens: InlineToken[]) {
  return tokens.map((token, idx) => {
    switch (token.type) {
      case 'text':
        return <Fragment key={idx}>{token.value}</Fragment>;
      case 'bold':
        return (
          <strong key={idx} className="font-semibold text-ink-primary">
            {renderInline(token.children)}
          </strong>
        );
      case 'italic':
        return <em key={idx}>{renderInline(token.children)}</em>;
      case 'code':
        return (
          <code
            key={idx}
            className="rounded-[var(--radius-sm)] border border-border-hairline bg-surface-subtle px-1.5 py-0.5 font-mono text-[0.8125em] text-accent"
          >
            {token.value}
          </code>
        );
      case 'link':
        return (
          <a
            key={idx}
            href={token.href}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-accent underline underline-offset-3 hover:text-accent-hover"
          >
            {token.label}
          </a>
        );
    }
  });
}

export function MarkdownContent({ content }: { content: string }) {
  const blocks = parseSanitizedMarkdown(content);

  return (
    <div className="space-y-3 max-w-[66ch] text-sm leading-[1.65] text-ink-primary">
      {blocks.map((block, idx) => {
        switch (block.type) {
          case 'heading':
            return block.level === 3 ? (
              <h3
                key={idx}
                className="pt-1 font-serif text-lg font-medium text-ink-primary"
              >
                {renderInline(block.tokens)}
              </h3>
            ) : (
              <h4
                key={idx}
                className="pt-1 text-sm font-semibold text-ink-primary"
              >
                {renderInline(block.tokens)}
              </h4>
            );
          case 'paragraph':
            return <p key={idx}>{renderInline(block.tokens)}</p>;
          case 'blockquote':
            return (
              <blockquote
                key={idx}
                className="border-s-2 border-accent-border bg-surface-subtle/60 px-3.5 py-2 italic text-ink-secondary"
              >
                {renderInline(block.tokens)}
              </blockquote>
            );
          case 'unordered_list':
            return (
              <ul key={idx} className="list-disc space-y-1.5 ps-5 text-ink-primary">
                {block.items.map((item, itemIdx) => (
                  <li key={itemIdx}>{renderInline(item)}</li>
                ))}
              </ul>
            );
          case 'ordered_list':
            return (
              <ol key={idx} className="list-decimal space-y-1.5 ps-5 text-ink-primary">
                {block.items.map((item, itemIdx) => (
                  <li key={itemIdx}>{renderInline(item)}</li>
                ))}
              </ol>
            );
        }
      })}
    </div>
  );
}

