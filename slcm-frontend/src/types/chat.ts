export type EvidenceStatus =
  | 'answered'
  | 'insufficient_evidence'
  | 'conflicting_evidence';

export interface PaginatedResponse<T> {
  items: T[];
  nextCursor: string | null;
  hasMore: boolean;
  totalCount?: number;
}

export interface SourceCitation {
  id: string;
  documentId: string;
  documentCode: string;
  documentTitle: string;
  documentVersion?: string;
  sectionRef: string;
  pageNumber?: number;
  excerpt: string;
  effectiveTerm: string;
  sourceUrl: string;
  conflictPosition?: string;
}

export interface ChatMessage {
  id: string;
  clientMessageId?: string;
  conversationId: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  createdAtIso: string;
  evidenceStatus?: EvidenceStatus;
  citations?: SourceCitation[];
  errorMessage?: string;
}

export interface ConversationSummary {
  id: string;
  title: string;
  topic: string;
  updatedAt: string;
  updatedAtIso: string;
  messageCount: number;
  lastEvidenceStatus: EvidenceStatus;
  preview: string;
  isSeededDemo?: boolean;
}

export interface ConversationThread extends ConversationSummary {
  messages: ChatMessage[];
}

export interface CreateConversationRequest {
  title?: string;
  topic?: string;
  initialMessage?: string;
}

export interface SendMessageRequest {
  content: string;
  clientMessageId: string;
}

export interface SendMessageResponse {
  userMessage: ChatMessage;
  assistantMessage: ChatMessage;
  conversation: ConversationSummary;
}
