import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  HelpCircle,
  MessageSquarePlus,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import {
  FollowText,
  PondRippleOverlay,
  usePondRipple,
} from '@/components/effects';
import {
  Badge,
  Button,
  EmptyState,
  type BadgeVariant,
} from '@/components/ui';
import { useSession } from '@/context/useSession';
import { authService, chatService, studentService } from '@/services';
import type {
  AcademicActivityItem,
  ConversationSummary,
  EvidenceStatus,
  UserProfile,
} from '@/types';

const EVIDENCE_META: Record<
  EvidenceStatus,
  { label: string; variant: BadgeVariant; icon: typeof CheckCircle2 }
> = {
  answered: {
    label: 'Answered',
    variant: 'success',
    icon: CheckCircle2,
  },
  conflicting_evidence: {
    label: 'Conflicting Evidence',
    variant: 'warning',
    icon: AlertTriangle,
  },
  insufficient_evidence: {
    label: 'Insufficient Evidence',
    variant: 'danger',
    icon: HelpCircle,
  },
};

function getGreetingByHour(date: Date = new Date()): string {
  const hour = date.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function DashboardPage() {
  const navigate = useNavigate();
  const { user: sessionUser } = useSession();
  const { ripples, triggerRipple, clearRipple } = usePondRipple();

  const [profile, setProfile] = useState<UserProfile | null>(sessionUser);
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [activities, setActivities] = useState<AcademicActivityItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isStartingChat, setIsStartingChat] = useState<boolean>(false);

  const suggestedPrompts = studentService.getSuggestedPrompts();

  useEffect(() => {
    const controller = new AbortController();

    async function loadDashboard() {
      setIsLoading(true);
      setLoadError(null);
      try {
        const [studentProfile, conversationList, activityItems] =
          await Promise.all([
            studentService.getProfile(controller.signal),
            chatService.listConversations(controller.signal),
            studentService.getAcademicActivity(controller.signal),
          ]);
        if (!controller.signal.aborted) {
          setProfile(sessionUser?.role === 'admin' ? sessionUser : studentProfile);
          setConversations(conversationList);
          setActivities(activityItems);
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setLoadError(
            error instanceof Error
              ? error.message
              : 'Unable to load dashboard records.',
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }

    void loadDashboard();
    return () => controller.abort();
  }, [sessionUser]);

  async function handleStartNewConversation(initialPrompt?: string) {
    setIsStartingChat(true);
    try {
      const created = await chatService.createConversation(
        initialPrompt ? { initialMessage: initialPrompt } : {},
      );
      navigate(`/chat/${created.id}`, {
        state: initialPrompt ? { initialPrompt } : undefined,
      });
    } finally {
      setIsStartingChat(false);
    }
  }

  const displayUser = profile ?? sessionUser;
  const firstName = displayUser?.name.split(' ')[0] ?? 'Student';
  const creditPercent = displayUser?.creditsRequired
    ? Math.min(
        100,
        Math.round(
          ((displayUser.creditsCompleted ?? 0) / displayUser.creditsRequired) *
            100,
        ),
      )
    : 0;

  return (
    <div className="space-y-12 pb-6">
      {/* Editorial Hero Masthead with Follow Text + Pond Ripple surface */}
      <section
        aria-label="Academic welcome"
        onPointerDown={triggerRipple}
        className="relative overflow-hidden rounded-[var(--radius-lg)] border-b border-border-hairline pb-9 pt-4 sm:pt-6"
      >
        <PondRippleOverlay ripples={ripples} onDone={clearRipple} tone="accent" />

        <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-b border-border-hairline pb-3 font-mono text-[0.6875rem] uppercase tracking-[0.1em] text-ink-muted">
          <span>
            {displayUser?.academicYear || '—'} ·{' '}
            {displayUser?.registrationNumber || 'Not provided'}
          </span>
          <span className="text-accent">
            {displayUser?.semester
              ? `Semester ${displayUser.semester} · ${displayUser.standing ?? 'Active'}`
              : displayUser?.standing ?? 'Academic Office'}
          </span>
        </div>

        <div className="relative z-10 mt-7 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <h1 className="font-serif text-[clamp(2.25rem,1.4rem+2.8vw,3.5rem)] font-medium leading-[1.08] tracking-[-0.028em] text-ink-primary">
              <FollowText text={`${getGreetingByHour()}, ${firstName}`} />
            </h1>
            <p className="mt-4 max-w-[54ch] text-[0.975rem] leading-relaxed text-ink-secondary">
              Your academic standing, policy inquiry ledger, and active college
              ordinances—organized for direct verification without guesswork.
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-4">
            <Button
              size="lg"
              onClick={() => void handleStartNewConversation()}
              loading={isStartingChat}
              leftIcon={<MessageSquarePlus className="h-4 w-4" />}
            >
              Ask Policy Assistant
            </Button>
            <Link
              to="/chat"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-primary hover:text-accent no-underline"
            >
              <span>Browse archive</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      {loadError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--color-danger-border)] bg-danger-soft/65 p-4"
        >
          <p className="text-sm font-medium text-danger">{loadError}</p>
          <Button variant="secondary" size="sm" onClick={() => navigate(0)}>
            Reload
          </Button>
        </div>
      ) : null}

      {/* Open Typographic Academic Dossier (Rule-separated, no boxed card container) */}
      <section aria-labelledby="student-profile-heading">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h2 id="student-profile-heading" className="visually-hidden">
            Student Academic Profile
          </h2>
          {!authService.isRemoteMode() ? (
            <p className="font-mono text-[0.6875rem] text-ink-muted">
              Sample student record shown for local preview (not live institutional data).
            </p>
          ) : null}
        </div>
        <dl className="grid gap-y-6 border-y border-border-hairline py-6 sm:grid-cols-2 sm:gap-x-8 lg:grid-cols-4 lg:gap-x-0 lg:divide-x lg:divide-border-hairline">
          <div className="lg:pe-7">
            <dt className="font-mono text-[0.6875rem] uppercase tracking-[0.09em] text-ink-muted">
              Student
            </dt>
            <dd className="mt-2 font-serif text-xl font-medium text-ink-primary">
              {displayUser?.name ?? '—'}
            </dd>
            <dd className="mt-1 truncate font-mono text-xs text-ink-secondary">
              {displayUser?.email ?? '—'}
            </dd>
          </div>

          <div className="lg:px-7">
            <dt className="font-mono text-[0.6875rem] uppercase tracking-[0.09em] text-ink-muted">
              Department
            </dt>
            <dd className="mt-2 text-base font-semibold leading-snug text-ink-primary">
              {displayUser?.department ?? '—'}
            </dd>
            <dd className="mt-1 text-xs text-ink-secondary">
              {displayUser?.program ?? '—'}
            </dd>
          </div>

          <div className="lg:px-7">
            <dt className="font-mono text-[0.6875rem] uppercase tracking-[0.09em] text-ink-muted">
              Term &amp; Advisor
            </dt>
            <dd className="mt-2 text-base font-semibold text-ink-primary">
              {displayUser?.semester
                ? `Semester ${displayUser.semester}`
                : 'Administrative Role'}
            </dd>
            <dd className="mt-1 text-xs text-ink-secondary">
              {displayUser?.advisorName ?? 'Office of Academic Affairs'}
            </dd>
          </div>

          <div className="lg:ps-7">
            <dt className="font-mono text-[0.6875rem] uppercase tracking-[0.09em] text-ink-muted">
              Academic Progress
            </dt>
            <dd className="mt-1.5 flex items-baseline gap-2.5">
              <span className="font-serif text-2xl font-medium tabular-nums text-ink-primary">
                {displayUser?.cgpa ?? '—'}
              </span>
              <span className="font-mono text-xs tabular-nums text-ink-muted">
                {displayUser?.creditsCompleted ?? 0}/
                {displayUser?.creditsRequired ?? 160} cr
              </span>
            </dd>
            {displayUser?.creditsRequired ? (
              <dd className="mt-2.5" aria-hidden="true">
                <div className="h-1 w-full overflow-hidden rounded-full bg-surface-sunken">
                  <div
                    className="h-full rounded-full bg-accent transition-[width] duration-300"
                    style={{ width: `${creditPercent}%` }}
                  />
                </div>
              </dd>
            ) : null}
          </div>
        </dl>
      </section>

      {/* Asymmetric Editorial Spread */}
      <div className="grid gap-10 lg:grid-cols-12 lg:gap-12">
        {/* Left: Open Policy Conversation Ledger */}
        <section
          aria-labelledby="recent-conversations-heading"
          className="lg:col-span-7"
        >
          <div className="flex items-end justify-between gap-4 border-b border-ink-primary/15 pb-3.5">
            <div>
              <p className="font-mono text-[0.6875rem] uppercase tracking-[0.09em] text-accent">
                Inquiry Ledger
              </p>
              <h2
                id="recent-conversations-heading"
                className="mt-1 font-serif text-2xl font-medium tracking-[-0.015em] text-ink-primary"
              >
                Recent Policy Conversations
              </h2>
            </div>
            <Link
              to="/chat"
              className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline no-underline"
            >
              <span>View all</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          {isLoading ? (
            <div className="space-y-4 pt-5">
              <div className="h-20 animate-pulse rounded-[var(--radius-sm)] bg-surface-subtle" />
              <div className="h-20 animate-pulse rounded-[var(--radius-sm)] bg-surface-subtle" />
            </div>
          ) : conversations.length === 0 ? (
            <div className="pt-6">
              <EmptyState
                title="No policy conversations yet"
                description="Start a conversation with the MIT Manipal SLCM Policy Assistant to inspect ordinances and verified citations."
                action={
                  <Button
                    onClick={() => void handleStartNewConversation()}
                    leftIcon={<MessageSquarePlus className="h-4 w-4" />}
                  >
                    Start conversation
                  </Button>
                }
              />
            </div>
          ) : (
            <ul className="divide-y divide-border-hairline">
              {conversations.map((thread, idx) => {
                const status = EVIDENCE_META[thread.lastEvidenceStatus];
                const StatusIcon = status.icon;

                return (
                  <li key={thread.id}>
                    <Link
                      to={`/chat/${thread.id}`}
                      className="group flex gap-4 py-5 transition-transform duration-[var(--duration-fast)] ease-[var(--ease-silk)] hover:translate-x-1 no-underline"
                    >
                      <span
                        aria-hidden="true"
                        className="mt-0.5 font-mono text-xs font-medium tabular-nums text-ink-muted group-hover:text-accent"
                      >
                        {String(idx + 1).padStart(2, '0')}
                      </span>

                      <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-serif text-lg font-medium leading-snug text-ink-primary group-hover:text-accent">
                            {thread.title}
                          </span>
                          <Badge
                            variant={status.variant}
                            icon={<StatusIcon className="h-3 w-3" />}
                          >
                            {status.label}
                          </Badge>
                        </div>

                        <p className="line-clamp-2 text-sm leading-relaxed text-ink-secondary">
                          {thread.preview}
                        </p>

                        <div className="flex flex-wrap items-center gap-2.5 font-mono text-[0.6875rem] text-ink-muted">
                          <span>{thread.topic}</span>
                          <span aria-hidden="true">·</span>
                          <time dateTime={thread.updatedAtIso}>
                            {thread.updatedAt}
                          </time>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">
                            {thread.messageCount} messages
                          </span>
                        </div>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Right: Deep Oxford Pine Inquiry Anchor + Open Bulletins */}
        <aside
          aria-label="Policy starters and bulletins"
          className="space-y-10 lg:col-span-5"
        >
          <div className="rounded-[var(--radius-lg)] bg-accent p-6 text-white shadow-[var(--shadow-md)] sm:p-7">
            <p className="font-mono text-[0.6875rem] uppercase tracking-[0.1em] text-white/75">
              Policy Advisory
            </p>
            <h2 className="mt-1.5 font-serif text-2xl font-medium leading-snug text-white">
              Consult the ordinance corpus
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-white/80">
              Launch a new conversation pre-filled with common academic
              questions.
            </p>

            <div className="mt-5 divide-y divide-white/15 border-t border-white/15">
              {suggestedPrompts.slice(0, 3).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  disabled={isStartingChat}
                  onClick={() => void handleStartNewConversation(item.prompt)}
                  className="group flex w-full items-center justify-between gap-3 py-3 text-start transition-colors hover:bg-white/[0.06] cursor-pointer disabled:opacity-60"
                >
                  <div className="min-w-0">
                    <span className="block text-sm font-medium text-white">
                      {item.label}
                    </span>
                    <span className="mt-0.5 block font-mono text-[0.6875rem] text-white/65">
                      {item.topic}
                    </span>
                  </div>
                  <ArrowUpRight
                    className="h-4 w-4 shrink-0 text-white/70 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-white"
                    aria-hidden="true"
                  />
                </button>
              ))}
            </div>
          </div>

          {/* Open Bulletins Timeline (No outer card border) */}
          <div className="space-y-4">
            <div className="border-b border-border-hairline pb-2.5">
              <p className="font-mono text-[0.6875rem] uppercase tracking-[0.09em] text-ink-muted">
                Institutional Feed
              </p>
              <h2 className="mt-1 font-serif text-xl font-medium text-ink-primary">
                Academic &amp; Policy Notices
              </h2>
            </div>

            <ul className="space-y-5">
              {activities.map((item) => (
                <li
                  key={item.id}
                  className="border-s border-border-subtle ps-4"
                >
                  <div className="flex items-center gap-2 font-mono text-[0.6875rem] text-ink-muted">
                    <span>{item.timestamp}</span>
                    {item.documentCode ? (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-accent">{item.documentCode}</span>
                      </>
                    ) : null}
                  </div>
                  <p className="mt-1 text-sm font-semibold text-ink-primary">
                    {item.title}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                    {item.detail}
                  </p>
                  {item.actionTo && item.actionLabel ? (
                    <Link
                      to={item.actionTo}
                      className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline no-underline"
                    >
                      <span>{item.actionLabel}</span>
                      <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                    </Link>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}

