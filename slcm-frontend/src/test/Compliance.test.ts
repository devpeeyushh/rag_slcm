import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ApiError,
  chatService,
  createApiClient,
  createClientMessageId,
  documentService,
  MAX_DOCUMENT_PAGES,
  MAX_EXTRACTED_CHARS,
  MAX_UPLOAD_SIZE_BYTES,
  setCsrfToken,
  validateDocumentExtractionLimits,
  validatePolicyFile,
} from '@/services';

describe('Implementation Guide Compliance Contracts', () => {
  beforeEach(() => {
    chatService.resetMockStore();
    documentService.resetMockStore();
    setCsrfToken(null);
  });

  it('enforces 10 MB upload limit, 100-page constant, and 1M-character TXT validation', async () => {
    expect(MAX_UPLOAD_SIZE_BYTES).toBe(10 * 1024 * 1024);
    expect(MAX_DOCUMENT_PAGES).toBe(100);
    expect(MAX_EXTRACTED_CHARS).toBe(1_000_000);

    const oversizedPdf = new File(['x'], 'oversized.pdf', {
      type: 'application/pdf',
    });
    Object.defineProperty(oversizedPdf, 'size', { value: 11 * 1024 * 1024 });
    const sizeCheck = validatePolicyFile(oversizedPdf);
    expect(sizeCheck.valid).toBe(false);
    expect(sizeCheck.error).toMatch(/10 MB/);

    const hugeTxt = new File(['a'.repeat(1_000_005)], 'huge.txt', {
      type: 'text/plain',
    });
    Object.defineProperty(hugeTxt, 'text', {
      value: async () => 'a'.repeat(1_000_005),
    });
    const charCheck = await validateDocumentExtractionLimits(hugeTxt);
    expect(charCheck.valid).toBe(false);
    expect(charCheck.error).toMatch(/1,000,000-character/);
  });

  it('supports cursor pagination on conversations and documents', async () => {
    const firstPage = await chatService.listConversationsPage({ limit: 2 });
    expect(firstPage.items).toHaveLength(2);
    expect(firstPage.hasMore).toBe(true);
    expect(firstPage.nextCursor).toBeTruthy();

    const secondPage = await chatService.listConversationsPage({
      cursor: firstPage.nextCursor,
      limit: 2,
    });
    expect(secondPage.items).toHaveLength(1);
    expect(secondPage.hasMore).toBe(false);

    const docPage1 = await documentService.listDocumentsPage({ limit: 4 });
    expect(docPage1.items).toHaveLength(4);
    expect(docPage1.hasMore).toBe(true);
    const docPage2 = await documentService.listDocumentsPage({
      cursor: docPage1.nextCursor,
      limit: 4,
    });
    expect(docPage2.items.length).toBeGreaterThan(0);
    expect(docPage2.hasMore).toBe(false);
  });

  it('deduplicates retried messages sharing the same clientMessageId UUID', async () => {
    const uuid = createClientMessageId();
    const res1 = await chatService.sendMessage('conv-attendance-medical', {
      content: 'What is the CGPA for Merit-cum-Means scholarship?',
      clientMessageId: uuid,
    });
    const res2 = await chatService.sendMessage('conv-attendance-medical', {
      content: 'What is the CGPA for Merit-cum-Means scholarship?',
      clientMessageId: uuid,
    });

    expect(res1.userMessage.id).toBe(res2.userMessage.id);
    expect(res1.assistantMessage.id).toBe(res2.assistantMessage.id);
  });

  it('attaches credentials: include, X-CSRF-Token on writes, and normalizes FastAPI error payloads', async () => {
    setCsrfToken('csrf-token-123');
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ detail: 'Invalid CSRF token' }), {
        status: 403,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const client = createApiClient('https://api.example.edu');
    await expect(
      client.post('/api/v1/documents', { title: 'Test' }),
    ).rejects.toThrow(ApiError);

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(init.credentials).toBe('include');
    expect((init.headers as Record<string, string>)['X-CSRF-Token']).toBe(
      'csrf-token-123',
    );
    vi.unstubAllGlobals();
  });
});
