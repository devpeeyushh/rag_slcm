import { useRef, type FormEvent, type KeyboardEvent } from 'react';
import { Loader2, Send } from 'lucide-react';
import { Button } from '@/components/ui';

export interface ChatComposerProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  disabled?: boolean;
  isSending?: boolean;
  placeholder?: string;
}

export function ChatComposer({
  value,
  onChange,
  onSubmit,
  disabled = false,
  isSending = false,
  placeholder = 'Ask about attendance condonation, make-up exams, scholarships, or hostel rules…',
}: ChatComposerProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  function handleFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!value.trim() || disabled || isSending) return;
    onSubmit();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      if (!value.trim() || disabled || isSending) return;
      onSubmit();
    }
  }

  return (
    <form
      onSubmit={handleFormSubmit}
      className="border-t border-border-hairline bg-surface-subtle/50 p-4 sm:px-6"
    >
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-end">
        <div className="flex-1">
          <label htmlFor="policy-chat-input" className="visually-hidden">
            Ask a college policy question
          </label>
          <textarea
            ref={textareaRef}
            id="policy-chat-input"
            rows={2}
            value={value}
            disabled={disabled || isSending}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            className="w-full resize-none rounded-[var(--radius-sm)] border border-border-control bg-surface px-3.5 py-2.5 text-sm text-ink-primary placeholder:text-ink-muted focus:border-accent focus:shadow-[var(--shadow-focus)] focus:outline-none disabled:cursor-not-allowed disabled:opacity-70"
          />
        </div>
        <Button
          type="submit"
          size="lg"
          disabled={!value.trim() || disabled}
          loading={isSending}
          rightIcon={
            isSending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )
          }
          className="sm:shrink-0"
        >
          {isSending ? 'Sending…' : 'Send'}
        </Button>
      </div>
      <div className="mt-2 flex items-center justify-between text-[0.6875rem] text-ink-muted">
        <span>
          Press <kbd className="rounded border border-border-subtle bg-surface px-1 py-0.5 font-mono">Enter</kbd> to send ·{' '}
          <kbd className="rounded border border-border-subtle bg-surface px-1 py-0.5 font-mono">Shift+Enter</kbd> for a new line
        </span>
      </div>
    </form>
  );
}
