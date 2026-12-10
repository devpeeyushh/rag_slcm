import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  HelpCircle,
  MessageSquarePlus,
  MessageSquareText,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import {
  NavLink,
  useLocation,
  useNavigate,
  useParams,
} from 'react-router-dom';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  PageHeader,
} from '@/components/ui';
import {
  ChatComposer,
  ChatMessageItem,
  EVIDENCE_STATUS_CONFIG,
} from '@/components/chat';
import {
  chatService,
  createClientMessageId,
  studentService,
} from '@/services';
import type {
  ConversationSummary,
  ConversationThread,
  EvidenceStatus,
} from '@/types';

interface FailedAttempt {
  conversationId: string;
  prompt: string;
  clientMessageId: string;
  errorMessage: string;
}

interface ChatLocationState {
  initialPrompt?: string;
}

const DOT_COLOR_BY_STATUS: Record<EvidenceStatus, string> = {
  answered: 'bg-success',
  conflicting_evidence: 'bg-warning',
  insufficient_evidence: 'bg-danger',
};

export function ChatPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const locationState = location.state as ChatLocationState | null;

  const [threads, setThreads] = useState<ConversationSummary[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasMoreThreads, setHasMoreThreads] = useState(false);
  const [isLoadingMoreThreads, setIsLoadingMoreThreads] = useState(false);
  const [threadState, setThreadState] = useState<{
    requestedId: string;
    thread: ConversationThread | null;
  } | null>(null);
  const [composerValue, setComposerValue] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [pendingPrompt, setPendingPrompt] = useState<string | null>(null);
  const [failedAttempt, setFailedAttempt] = useState<FailedAttempt | null>(null);
  const [mobileHistoryOpen, setMobileHistoryOpen] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const handledInitialPromptRef = useRef<string | null>(null);

  const suggestedPrompts = studentService.getSuggestedPrompts();

  useEffect(() => {
    const controller = new AbortController();
    chatService
      .listConversationsPage({ limit: 15 }, controller.signal)
      .then((page) => {
        if (!controller.signal.aborted) {
          setThreads(page.items);
          setNextCursor(page.nextCursor);
          setHasMoreThreads(page.hasMore);
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  async function handleLoadMoreThreads() {
    if (!hasMoreThreads || !nextCursor || isLoadingMoreThreads) return;
    setIsLoadingMoreThreads(true);
    try {
      const page = await chatService.listConversationsPage({
        cursor: nextCursor,
        limit: 15,
      });
      setThreads((prev) => {
        const seen = new Set(prev.map((item) => item.id));
        const additions = page.items.filter((item) => !seen.has(item.id));
        return [...prev, ...additions];
      });
      setNextCursor(page.nextCursor);
      setHasMoreThreads(page.hasMore);
    } finally {
      setIsLoadingMoreThreads(false);
    }
  }

  useEffect(() => {
    if (!id) {
      return;
    }

    const controller = new AbortController();
    chatService
      .getConversationById(id, controller.signal)
      .then((thread) => {
        if (!controller.signal.aborted) {
          setThreadState({ requestedId: id, thread });
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setThreadState({ requestedId: id, thread: null });
        }
      });

    return () => controller.abort();
  }, [id]);

  const isLoadingThread = Boolean(id && threadState?.requestedId !== id);
  const activeThread =
    id && threadState?.requestedId === id ? threadState.thread : null;

  const sendToConversation = useCallback(
    async (
      targetConversationId: string,
      promptText: string,
      existingClientMessageId?: string,
    ) => {
      const trimmed = promptText.trim();
      if (!trimmed) return;

      const clientMessageId =
        existingClientMessageId ?? createClientMessageId();

      setIsSending(true);
      setPendingPrompt(trimmed);
      setFailedAttempt(null);

      try {
        await chatService.sendMessage(targetConversationId, {
          content: trimmed,
          clientMessageId,
        });
        const [updatedThread, page] = await Promise.all([
          chatService.getConversationById(targetConversationId),
          chatService.listConversationsPage({ limit: 15 }),
        ]);
        setThreadState({
          requestedId: targetConversationId,
          thread: updatedThread,
        });
        setThreads(page.items);
        setNextCursor(page.nextCursor);
        setHasMoreThreads(page.hasMore);
        setPendingPrompt(null);
      } catch (error) {
        setPendingPrompt(null);
        setFailedAttempt({
          conversationId: targetConversationId,
          prompt: trimmed,
          clientMessageId,
          errorMessage:
            error instanceof Error
              ? error.message
              : 'Unable to retrieve policy answer. Please retry.',
        });
      } finally {
        setIsSending(false);
      }
    },
    [],
  );

  // Auto-send initialPrompt if navigated from Dashboard Quick Policy Inquiries
  useEffect(() => {
    const initialPrompt = locationState?.initialPrompt;
    if (!id || !initialPrompt || handledInitialPromptRef.current === `${id}:${initialPrompt}`) {
      return;
    }
    handledInitialPromptRef.current = `${id}:${initialPrompt}`;
    navigate(location.pathname, { replace: true, state: null });
    void sendToConversation(id, initialPrompt);
  }, [id, location.pathname, locationState?.initialPrompt, navigate, sendToConversation]);

  // Auto-scroll to latest message, thinking state, or error state
  useEffect(() => {
    const el = messagesEndRef.current;
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [activeThread?.messages.length, pendingPrompt, failedAttempt]);

  async function handleStartBlankConversation() {
    setFailedAttempt(null);
    setPendingPrompt(null);
    setComposerValue('');
    setMobileHistoryOpen(false);
    navigate('/chat');
  }

  async function handleSendPrompt(rawPrompt?: string) {
    const text = (rawPrompt ?? composerValue).trim();
    if (!text || isSending) return;

    if (!rawPrompt) {
      setComposerValue('');
    }

    if (!id) {
      setIsSending(true);
      setPendingPrompt(text);
      const clientMessageId = createClientMessageId();
      try {
        const created = await chatService.createConversation({
          initialMessage: text,
        });
        const page = await chatService.listConversationsPage({ limit: 15 });
        setThreads(page.items);
        setNextCursor(page.nextCursor);
        setHasMoreThreads(page.hasMore);
        navigate(`/chat/${created.id}`, {
          state: { initialPrompt: text },
        });
      } catch (error) {
        setIsSending(false);
        setPendingPrompt(null);
        setFailedAttempt({
          conversationId: 'new',
          prompt: text,
          clientMessageId,
          errorMessage:
            error instanceof Error
              ? error.message
              : 'Failed to create conversation.',
        });
      }
      return;
    }

    await sendToConversation(id, text);
  }

  async function handleRetryFailed() {
    if (!failedAttempt || isSending) return;
    if (failedAttempt.conversationId === 'new') {
      await handleSendPrompt(failedAttempt.prompt);
      return;
    }
    await sendToConversation(
      failedAttempt.conversationId,
      failedAttempt.prompt,
      failedAttempt.clientMessageId,
    );
  }

  const activeThreadSummary = threads.find((t) => t.id === id);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={id ? `Conversation · ${activeThread?.topic ?? 'Policy Inquiry'}` : 'Policy RAG Workspace'}
        title={activeThread ? activeThread.title : 'College Policy Assistant'}
        description="Ask questions grounded in approved college ordinances. Answers cite document titles, page locators, and excerpts, and distinguish conflicting or insufficient evidence."
        actions={
          <Button
            variant={id ? 'primary' : 'secondary'}
            size="sm"
            onClick={() => void handleStartBlankConversation()}
            leftIcon={<MessageSquarePlus className="h-4 w-4" />}
          >
            New Conversation
          </Button>
        }
      />

      {/* Mobile Conversation Switcher */}
      <div className="lg:hidden">
        <button
          type="button"
          aria-expanded={mobileHistoryOpen}
          onClick={() => setMobileHistoryOpen((prev) => !prev)}
          className="flex w-full items-center justify-between rounded-[var(--radius-md)] border border-border-hairline bg-surface px-4 py-3 text-start text-sm font-medium text-ink-primary shadow-[var(--shadow-xs)] cursor-pointer"
        >
          <span className="truncate">
            {activeThreadSummary
              ? `Thread: ${activeThreadSummary.title}`
              : `Conversation History (${threads.length})`}
          </span>
          <ChevronDown
            className={[
              'h-4 w-4 shrink-0 text-ink-muted transition-transform duration-[var(--duration-fast)]',
              mobileHistoryOpen ? 'rotate-180' : '',
            ].join(' ')}
            aria-hidden="true"
          />
        </button>

        {mobileHistoryOpen ? (
          <Card padding="none" className="mt-2 overflow-hidden">
            <ul className="divide-y divide-border-hairline">
              {threads.map((item) => (
                <li key={item.id}>
                  <NavLink
                    to={`/chat/${item.id}`}
                    onClick={() => setMobileHistoryOpen(false)}
                    className={({ isActive }) =>
                      [
                        'flex items-start gap-2.5 px-4 py-3 no-underline',
                        isActive ? 'bg-accent-soft/75' : 'hover:bg-surface-subtle',
                      ].join(' ')
                    }
                  >
                    <span
                      className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${DOT_COLOR_BY_STATUS[item.lastEvidenceStatus]}`}
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-ink-primary">
                        {item.title}
                      </p>
                      <p className="mt-0.5 font-mono text-[0.6875rem] text-ink-muted">
                        {item.topic} · {item.updatedAt}
                      </p>
                    </div>
                  </NavLink>
                </li>
              ))}
            </ul>
          </Card>
        ) : null}
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Desktop Conversation History Rail */}
        <aside
          aria-label="Conversation history"
          className="hidden lg:block lg:col-span-4 xl:col-span-3"
        >
          <Card padding="none" className="sticky top-[calc(var(--topbar-height)+1.5rem)]">
            <div className="flex items-center justify-between border-b border-border-hairline px-4 py-3">
              <h2 className="font-mono text-xs font-medium uppercase tracking-[0.08em] text-ink-muted">
                History ({threads.length})
              </h2>
              <button
                type="button"
                onClick={() => void handleStartBlankConversation()}
                className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline cursor-pointer"
              >
                <MessageSquarePlus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>New</span>
              </button>
            </div>
            {threads.length === 0 ? (
              <div className="px-4 py-6 text-center text-xs text-ink-muted">
                No previous policy inquiries yet.
              </div>
            ) : (
              <ul className="max-h-[34rem] divide-y divide-border-hairline overflow-y-auto">
                {threads.map((item) => {
                  const statusMeta = EVIDENCE_STATUS_CONFIG[item.lastEvidenceStatus];
                  return (
                    <li key={item.id}>
                      <NavLink
                        to={`/chat/${item.id}`}
                        className={({ isActive }) =>
                          [
                            'group relative block px-4 py-3.5 text-start no-underline transition-colors duration-[var(--duration-fast)]',
                            isActive
                              ? 'bg-accent-soft/75 border-s-2 border-accent'
                              : 'hover:bg-surface-subtle/60',
                          ].join(' ')
                        }
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-sm font-medium leading-snug text-ink-primary group-hover:text-accent">
                            {item.title}
                          </p>
                          <span
                            title={statusMeta.label}
                            aria-label={statusMeta.label}
                            className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${DOT_COLOR_BY_STATUS[item.lastEvidenceStatus]}`}
                          />
                        </div>
                        <p className="mt-1 font-mono text-[0.6875rem] text-ink-muted">
                          {item.topic} · {item.updatedAt}
                        </p>
                      </NavLink>
                    </li>
                  );
                })}
              </ul>
            )}
            {hasMoreThreads ? (
              <div className="border-t border-border-hairline p-3">
                <Button
                  variant="ghost"
                  size="sm"
                  fullWidth
                  loading={isLoadingMoreThreads}
                  onClick={() => void handleLoadMoreThreads()}
                >
                  {isLoadingMoreThreads
                    ? 'Loading older threads…'
                    : 'Load older threads'}
                </Button>
              </div>
            ) : null}
          </Card>
        </aside>

        {/* Active Conversation Workspace */}
        <section
          aria-label="Policy conversation thread"
          className="lg:col-span-8 xl:col-span-9"
        >
          <Card padding="none" className="flex min-h-[34rem] flex-col justify-between overflow-hidden">
            <div className="flex-1 space-y-5 p-4 sm:p-7">
              {!id ? (
                <div className="space-y-8 py-2">
                  <div className="border-b border-border-hairline pb-6">
                    <div className="flex items-start gap-3.5">
                      <span
                        className="mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-sm)] border border-accent-border bg-accent-soft text-accent"
                        aria-hidden="true"
                      >
                        <MessageSquareText className="h-4 w-4" />
                      </span>
                      <div>
                        <h2 className="font-serif text-2xl font-medium text-ink-primary">
                          Ask an institutional policy question
                        </h2>
                        <p className="mt-1.5 max-w-[58ch] text-sm leading-relaxed text-ink-secondary">
                          Answers cite specific document titles, pages, and
                          clauses, and clearly distinguish direct answers,
                          conflicting circulars, and missing policy records.
                        </p>
                      </div>
                    </div>

                    <div className="mt-5 flex flex-wrap gap-2">
                      <Badge
                        variant="success"
                        icon={<CheckCircle2 className="h-3 w-3" />}
                      >
                        Answered from Policy
                      </Badge>
                      <Badge
                        variant="warning"
                        icon={<AlertTriangle className="h-3 w-3" />}
                      >
                        Conflicting Evidence
                      </Badge>
                      <Badge
                        variant="danger"
                        icon={<HelpCircle className="h-3 w-3" />}
                      >
                        Insufficient Evidence
                      </Badge>
                    </div>
                  </div>

                  <div>
                    <div className="mb-3 flex items-center gap-2">
                      <Sparkles className="h-4 w-4 text-accent" aria-hidden="true" />
                      <h3 className="font-mono text-xs font-medium uppercase tracking-[0.08em] text-ink-muted">
                        Suggested Policy Prompts
                      </h3>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      {suggestedPrompts.map((item) => {
                        const modeConfig = EVIDENCE_STATUS_CONFIG[item.expectedMode];
                        const ModeIcon = modeConfig.icon;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            disabled={isSending}
                            onClick={() => void handleSendPrompt(item.prompt)}
                            className="group flex flex-col justify-between gap-2.5 rounded-[var(--radius-md)] border border-border-hairline bg-surface p-4 text-start transition-colors duration-[var(--duration-fast)] hover:border-accent-border hover:bg-accent-soft/35 cursor-pointer disabled:opacity-60"
                          >
                            <div>
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-mono text-[0.6875rem] uppercase tracking-[0.06em] text-ink-muted">
                                  {item.topic}
                                </span>
                                <Badge
                                  variant={modeConfig.variant}
                                  icon={<ModeIcon className="h-3 w-3" />}
                                >
                                  {modeConfig.label}
                                </Badge>
                              </div>
                              <p className="mt-2 text-sm font-semibold text-ink-primary group-hover:text-accent">
                                {item.label}
                              </p>
                              <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                                “{item.prompt}”
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              ) : isLoadingThread ? (
                <div className="space-y-4 py-6">
                  <div className="h-24 animate-pulse rounded-[var(--radius-md)] bg-surface-subtle" />
                  <div className="h-36 animate-pulse rounded-[var(--radius-md)] bg-surface-subtle" />
                </div>
              ) : !activeThread ? (
                <EmptyState
                  icon={<HelpCircle className="h-5 w-5" />}
                  title="Conversation not found"
                  description={`No conversation record matches identifier "${id}". Start a new inquiry or select a thread from the history panel.`}
                  action={
                    <Button
                      variant="secondary"
                      onClick={() => void handleStartBlankConversation()}
                    >
                      Start New Inquiry
                    </Button>
                  }
                />
              ) : (
                <div className="space-y-5">
                  {activeThread.messages.length === 0 && !pendingPrompt ? (
                    <EmptyState
                      icon={<MessageSquareText className="h-5 w-5" />}
                      title="Ready for your policy question"
                      description="Enter a question below to search approved college ordinances, handbooks, and active circulars."
                    />
                  ) : null}

                  {activeThread.messages.map((message) => (
                    <ChatMessageItem key={message.id} message={message} />
                  ))}
                </div>
              )}

              {/* Optimistic Pending User Prompt + Thinking Indicator */}
              {pendingPrompt ? (
                <div className="space-y-4">
                  <article className="slcm-message-enter ms-auto max-w-[44rem] rounded-[var(--radius-md)] border border-accent-border/50 bg-accent-soft/45 p-4 sm:p-5">
                    <span className="font-mono text-xs font-medium uppercase tracking-[0.06em] text-ink-muted">
                      You · Sending
                    </span>
                    <p className="mt-2 text-sm leading-relaxed text-ink-primary">
                      {pendingPrompt}
                    </p>
                  </article>

                  <div
                    role="status"
                    aria-live="polite"
                    className="flex items-center gap-3 rounded-[var(--radius-md)] border border-border-hairline bg-surface-subtle/65 px-4 py-3.5 text-sm text-ink-secondary"
                  >
                    <span className="flex items-center gap-1" aria-hidden="true">
                      <span className="slcm-pulse-dot h-2 w-2 rounded-full bg-accent" />
                      <span className="slcm-pulse-dot h-2 w-2 rounded-full bg-accent [animation-delay:180ms]" />
                      <span className="slcm-pulse-dot h-2 w-2 rounded-full bg-accent [animation-delay:360ms]" />
                    </span>
                    <span>
                      Searching approved college documents &amp; verifying
                      citations…
                    </span>
                  </div>
                </div>
              ) : null}

              {/* Request Failure Banner with Retry */}
              {failedAttempt && (!id || failedAttempt.conversationId === id || failedAttempt.conversationId === 'new') ? (
                <div
                  role="alert"
                  className="rounded-[var(--radius-md)] border border-[var(--color-danger-border)] bg-danger-soft/75 p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5">
                      <AlertCircle
                        className="mt-0.5 h-4 w-4 shrink-0 text-danger"
                        aria-hidden="true"
                      />
                      <div className="text-xs">
                        <p className="font-semibold text-danger">
                          Failed to send inquiry
                        </p>
                        <p className="mt-0.5 text-ink-secondary">
                          {failedAttempt.errorMessage}
                        </p>
                        <p className="mt-1.5 font-mono text-[0.6875rem] text-ink-muted">
                          Prompt: “{failedAttempt.prompt}”
                        </p>
                      </div>
                    </div>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => void handleRetryFailed()}
                      leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                    >
                      Retry
                    </Button>
                  </div>
                </div>
              ) : null}

              <div ref={messagesEndRef} />
            </div>

            <ChatComposer
              value={composerValue}
              onChange={setComposerValue}
              onSubmit={() => void handleSendPrompt()}
              disabled={Boolean(id && !isLoadingThread && !activeThread)}
              isSending={isSending}
            />
          </Card>
        </section>
      </div>
    </div>
  );
}
