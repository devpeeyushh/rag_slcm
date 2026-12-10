import { CITATION_LIBRARY, MOCK_CONVERSATIONS } from '@/mock';
import type {
  ChatMessage,
  ConversationSummary,
  ConversationThread,
  CreateConversationRequest,
  EvidenceStatus,
  PaginatedResponse,
  SendMessageRequest,
  SendMessageResponse,
  SourceCitation,
} from '@/types';
import { ApiError, apiClient } from './apiClient';
import { mapApiConversation, mapApiMessage, type ApiMessage, type ApiCitation } from './backendAdapter';

const USE_REMOTE_API = import.meta.env.VITE_API_MODE === 'remote' || Boolean(import.meta.env.VITE_API_BASE_URL);

// Stateful in-memory conversation store for standalone mock interactions.
let mockThreads: ConversationThread[] = MOCK_CONVERSATIONS.map((thread) => ({
  ...thread,
  messages: [...thread.messages],
}));

// Deduplication log keyed by `${conversationId}:${clientMessageId}` for retry safety.
const processedClientMessages = new Map<string, SendMessageResponse>();

export function createClientMessageId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `msg-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
}

function formatClockTime(date: Date): string {
  return date.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function delay(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener(
      'abort',
      () => {
        clearTimeout(timer);
        reject(new DOMException('Aborted', 'AbortError'));
      },
      { once: true },
    );
  });
}

function buildMockAssistantReply(prompt: string): {
  content: string;
  evidenceStatus: EvidenceStatus;
  citations: SourceCitation[];
  topic: string;
} {
  const lower = prompt.toLowerCase();

  if (
    lower.includes('makeup') ||
    lower.includes('make-up') ||
    lower.includes('exam') ||
    lower.includes('deadline')
  ) {
    return {
      topic: 'Examinations & Grading',
      evidenceStatus: 'conflicting_evidence',
      citations: [CITATION_LIBRARY.makeupBase, CITATION_LIBRARY.makeupCircular],
      content: [
        'Conflicting policy guidance exists across two currently active examination records:',
        '',
        '- **Examination & Grading Handbook (`POL-EXM-201`):** Specifies a **5-working-day** filing deadline and limits fee waivers to bereavement or hospitalization.',
        '- **Autumn 2026 Examination Addendum (`CIR-EXM-019`):** Extends the Autumn 2026 window to **7 working days** and grants an automatic waiver for first-time medical filings.',
        '',
        'Consult the **Controller of Examinations** to confirm which deadline governs your specific course code.',
      ].join('\n'),
    };
  }

  if (
    lower.includes('scholarship') ||
    lower.includes('cgpa') ||
    lower.includes('merit') ||
    lower.includes('remission')
  ) {
    return {
      topic: 'Financial Aid & Scholarships',
      evidenceStatus: 'answered',
      citations: [CITATION_LIBRARY.scholarship],
      content: [
        'To renew a **Merit-cum-Means Scholarship** under `POL-FIN-088`:',
        '',
        '- Maintain a cumulative GPA (**CGPA**) of **7.00 or higher** at the end of each academic year.',
        '- Carry **zero active disciplinary sanctions**.',
        '- Clear any backlog courses within **two consecutive semesters**.',
      ].join('\n'),
    };
  }

  if (
    lower.includes('overload') ||
    lower.includes('credit') ||
    lower.includes('elective')
  ) {
    return {
      topic: 'Academic Regulations',
      evidenceStatus: 'answered',
      citations: [CITATION_LIBRARY.overload],
      content: [
        'Under **Section 9.1 of `POL-ACD-104`**, students in **Good Academic Standing** with a **CGPA of 7.50 or above** may register for up to **4 additional elective credits** in a regular semester, subject to faculty advisor endorsement.',
      ].join('\n'),
    };
  }

  if (
    lower.includes('attendance') ||
    lower.includes('medical') ||
    lower.includes('condonation') ||
    lower.includes('lab')
  ) {
    return {
      topic: 'Attendance & Leave',
      evidenceStatus: 'answered',
      citations: [CITATION_LIBRARY.attendance],
      content: [
        'Per **Section 6.3 of `POL-ACD-104`**:',
        '',
        '- Minimum attendance is **75%** per registered theory or laboratory course.',
        '- Up to **10% medical condonation** (down to **65%**) is permitted when countersigned by the Institute Medical Officer within **7 working days** of resuming classes.',
      ].join('\n'),
    };
  }

  if (
    lower.includes('hostel') ||
    lower.includes('internship') ||
    lower.includes('summer') ||
    lower.includes('unpaid')
  ) {
    return {
      topic: 'Hostel & Campus Life',
      evidenceStatus: 'insufficient_evidence',
      citations: [CITATION_LIBRARY.hostelRetention],
      content: [
        'The approved document corpus does **not contain sufficient evidence** to confirm fee exemptions for your specific scenario.',
        '',
        'The **Hostel Residency Policy (`POL-HST-302`)** governs on-campus faculty-mentored research retention, but off-campus internship fee exemptions are not indexed in approved circulars. Please contact the **Chief Warden Office** for an official ruling.',
      ].join('\n'),
    };
  }

  return {
    topic: 'General Policy Inquiry',
    evidenceStatus: 'insufficient_evidence',
    citations: [],
    content: [
      '**Insufficient evidence** found in the currently indexed college policy documents to give a verified answer for this question.',
      '',
      'To avoid unverified guidance, try narrowing your question to **attendance condonation**, **make-up exams**, **credit overload**, **scholarship CGPA criteria**, or **hostel retention**—or consult your Faculty Advisor (`Dr. Meera Subramanian`).',
    ].join('\n'),
  };
}

function toSummary(thread: ConversationThread): ConversationSummary {
  const { messages: _messages, ...summary } = thread;
  return summary;
}

export const chatService = {
  async listConversationsPage(
    params: { cursor?: string | null; limit?: number } = {},
    signal?: AbortSignal,
  ): Promise<PaginatedResponse<ConversationSummary>> {
    const limit = params.limit ?? 20;

    if (USE_REMOTE_API) {
      const search = new URLSearchParams();
      if (params.cursor) search.set('cursor', params.cursor);
      search.set('limit', String(limit));
      const page = await apiClient.get<{ items: Array<{ id: string; title: string; created_at: string; updated_at?: string | null; message_count?: number; last_status?: EvidenceStatus | null; preview?: string | null }>; next_cursor: string | null }>(`/api/v1/conversations?${search.toString()}`, { signal });
      return { items: page.items.map(mapApiConversation), nextCursor: page.next_cursor, hasMore: Boolean(page.next_cursor) };
    }

    const sorted = [...mockThreads]
      .sort((a, b) => b.updatedAtIso.localeCompare(a.updatedAtIso))
      .map(toSummary);

    const startIndex = params.cursor
      ? Math.max(
          0,
          sorted.findIndex((item) => item.id === params.cursor) + 1,
        )
      : 0;
    const slice = sorted.slice(startIndex, startIndex + limit);
    const hasMore = startIndex + limit < sorted.length;
    const nextCursor =
      hasMore && slice.length > 0 ? slice[slice.length - 1].id : null;

    return {
      items: slice,
      nextCursor,
      hasMore,
      totalCount: sorted.length,
    };
  },

  async listConversations(signal?: AbortSignal): Promise<ConversationSummary[]> {
    const page = await chatService.listConversationsPage({ limit: 50 }, signal);
    return page.items;
  },

  async createConversation(
    payload: CreateConversationRequest = {},
    signal?: AbortSignal,
  ): Promise<ConversationThread> {
    if (USE_REMOTE_API) {
      const item = await apiClient.post<{ id: string; title: string; created_at: string; updated_at?: string | null; message_count?: number; last_status?: EvidenceStatus | null; preview?: string | null }>(
        '/api/v1/conversations',
        { title: payload.title?.trim() || payload.initialMessage?.trim() || 'New Policy Inquiry' },
        { signal },
      );
      return { ...mapApiConversation(item), messages: [] };
    }

    await delay(180, signal);
    const now = new Date();
    const id = `conv-${now.getTime()}`;
    const rawTitle = payload.title?.trim() || payload.initialMessage?.trim();
    const title =
      rawTitle && rawTitle.length > 0
        ? rawTitle.slice(0, 64) + (rawTitle.length > 64 ? '…' : '')
        : 'New Policy Inquiry';

    const newThread: ConversationThread = {
      id,
      title,
      topic: payload.topic ?? 'Policy Inquiry',
      updatedAt: 'Just now',
      updatedAtIso: now.toISOString(),
      messageCount: 0,
      lastEvidenceStatus: 'answered',
      preview: 'New inquiry started — awaiting first policy question.',
      isSeededDemo: false,
      messages: [],
    };

    mockThreads = [newThread, ...mockThreads];
    return newThread;
  },

  async getConversationMessages(
    conversationId: string,
    signal?: AbortSignal,
  ): Promise<ChatMessage[]> {
    if (USE_REMOTE_API) {
      const messages: ChatMessage[] = [];
      let cursor: string | null = null;
      do {
        const search = new URLSearchParams({ limit: '100' });
        if (cursor) search.set('cursor', cursor);
        const page = await apiClient.get<{ items: ApiMessage[]; next_cursor: string | null }>(
          `/api/v1/conversations/${encodeURIComponent(conversationId)}/messages?${search.toString()}`,
          { signal },
        );
        messages.push(...page.items.map(mapApiMessage));
        cursor = page.next_cursor;
      } while (cursor && messages.length < 1000);
      return messages;
    }

    await delay(140, signal);
    const found = mockThreads.find((t) => t.id === conversationId);
    if (!found) {
      throw new ApiError('Conversation not found', 404);
    }
    return [...found.messages];
  },

  async getConversationById(
    conversationId: string,
    signal?: AbortSignal,
  ): Promise<ConversationThread | null> {
    if (USE_REMOTE_API) {
      const [conversations, messages] = await Promise.all([
        chatService.listConversations(signal),
        chatService.getConversationMessages(conversationId, signal),
      ]);
      const summary = conversations.find((c) => c.id === conversationId);
      if (!summary) return null;
      return { ...summary, messages };
    }

    await delay(100, signal);
    const found = mockThreads.find((t) => t.id === conversationId);
    return found ? { ...found, messages: [...found.messages] } : null;
  },

  async sendMessage(
    conversationId: string,
    payload: SendMessageRequest,
    signal?: AbortSignal,
  ): Promise<SendMessageResponse> {
    if (USE_REMOTE_API) {
      const result = await apiClient.post<{
        conversation_id: string; message_id: string; status: EvidenceStatus;
        answer: string; sources: ApiCitation[]; created_at: string;
      }>(
        `/api/v1/conversations/${encodeURIComponent(conversationId)}/messages`,
        { client_message_id: payload.clientMessageId, question: payload.content },
        { signal },
      );
      const assistantMessage = mapApiMessage({
        id: result.message_id, conversation_id: result.conversation_id, role: 'assistant',
        content: result.answer, created_at: result.created_at, status: result.status,
        sources: result.sources,
      });
      const userMessage: ChatMessage = {
        id: payload.clientMessageId, clientMessageId: payload.clientMessageId,
        conversationId, role: 'user', content: payload.content,
        timestamp: formatClockTime(new Date(result.created_at)), createdAtIso: result.created_at,
      };
      const page = await chatService.listConversationsPage({ limit: 100 }, signal);
      const stored = page.items.find((item) => item.id === conversationId);
      const conversation = stored
        ? { ...stored, lastEvidenceStatus: result.status, preview: result.answer.slice(0, 140) }
        : {
            ...mapApiConversation({ id: conversationId, title: payload.content.slice(0, 64) || 'Policy Inquiry', created_at: result.created_at }),
            updatedAt: 'Just now', messageCount: 2, lastEvidenceStatus: result.status,
            preview: result.answer.slice(0, 140),
          };
      return { userMessage, assistantMessage, conversation };
    }

    await delay(650, signal);

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      throw new ApiError(
        'You appear to be offline. Your prompt is preserved—reconnect and retry.',
        0,
        undefined,
        { code: 'OFFLINE', isNetworkError: true, isOffline: true },
      );
    }

    const dedupeKey = `${conversationId}:${payload.clientMessageId}`;
    const existingResponse = processedClientMessages.get(dedupeKey);
    if (existingResponse) {
      return existingResponse;
    }

    const content = payload.content.trim();
    const lower = content.toLowerCase();

    if (lower.includes('simulate error') || lower.includes('trigger error')) {
      throw new ApiError(
        'Policy retrieval service temporarily timed out. Your prompt is preserved—please retry.',
        503,
      );
    }

    const threadIndex = mockThreads.findIndex((t) => t.id === conversationId);
    if (threadIndex === -1) {
      throw new ApiError('Conversation not found', 404);
    }

    const now = new Date();
    const timestamp = formatClockTime(now);
    const reply = buildMockAssistantReply(content);

    const userMessage: ChatMessage = {
      id: `msg-u-${now.getTime()}`,
      clientMessageId: payload.clientMessageId,
      conversationId,
      role: 'user',
      content,
      timestamp,
      createdAtIso: now.toISOString(),
    };

    const assistantMessage: ChatMessage = {
      id: `msg-a-${now.getTime() + 1}`,
      conversationId,
      role: 'assistant',
      content: reply.content,
      timestamp,
      createdAtIso: new Date(now.getTime() + 1).toISOString(),
      evidenceStatus: reply.evidenceStatus,
      citations: reply.citations,
    };

    const currentThread = mockThreads[threadIndex];
    const updatedTitle =
      currentThread.messages.length === 0
        ? content.slice(0, 62) + (content.length > 62 ? '…' : '')
        : currentThread.title;

    const updatedThread: ConversationThread = {
      ...currentThread,
      title: updatedTitle,
      topic:
        currentThread.messages.length === 0
          ? reply.topic
          : currentThread.topic,
      updatedAt: `Today, ${timestamp}`,
      updatedAtIso: assistantMessage.createdAtIso,
      messageCount: currentThread.messages.length + 2,
      lastEvidenceStatus: reply.evidenceStatus,
      preview: reply.content.replace(/[*#`>-]/g, '').slice(0, 140),
      messages: [...currentThread.messages, userMessage, assistantMessage],
    };

    mockThreads = mockThreads.map((t, idx) =>
      idx === threadIndex ? updatedThread : t,
    );

    const result: SendMessageResponse = {
      userMessage,
      assistantMessage,
      conversation: toSummary(updatedThread),
    };
    processedClientMessages.set(dedupeKey, result);
    return result;
  },

  resetMockStore(): void {
    processedClientMessages.clear();
    mockThreads = MOCK_CONVERSATIONS.map((thread) => ({
      ...thread,
      messages: [...thread.messages],
    }));
  },
};



