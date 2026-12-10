import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SessionProvider } from '@/context/SessionContext';
import { AppRouter } from '@/routes/AppRouter';
import {
  ApiError,
  authService,
  documentService,
  mapDocumentServiceError,
} from '@/services';

function renderAdminApp(initialEntry = '/admin/documents') {
  authService.setMockRolePreview('admin');
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <SessionProvider>
        <AppRouter />
      </SessionProvider>
    </MemoryRouter>,
  );
}

describe('Phase 3: Admin Document Management', () => {
  beforeEach(() => {
    documentService.resetMockStore();
    authService.setMockRolePreview('student');
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('shows admin navigation only for admin users and loads document stats & table', async () => {
    renderAdminApp('/admin/documents');

    expect(
      screen.getAllByRole('link', { name: /Policy Documents/i }).length,
    ).toBeGreaterThan(0);

    const main = screen.getByRole('main');
    expect(
      within(main).getByRole('heading', { name: /College Policy Documents/i }),
    ).toBeInTheDocument();
    expect(
      await within(main).findByText(/Undergraduate Academic Regulations 2026–27/i),
    ).toBeInTheDocument();

    expect(within(main).getByText(/Total Documents/i)).toBeInTheDocument();
    expect(within(main).getByText(/Merit-cum-Means Scholarship/i)).toBeInTheDocument();
  });

  it('supports search and status filtering including retired documents', async () => {
    const user = userEvent.setup();
    renderAdminApp('/admin/documents');

    const main = screen.getByRole('main');
    await within(main).findByText(/Undergraduate Academic Regulations 2026–27/i);

    const searchInput = within(main).getByLabelText(/Search policy documents/i);
    await user.type(searchInput, 'Admissions');
    expect(
      within(main).getByText(/Lateral Entry & Transfer Credit/i),
    ).toBeInTheDocument();
    expect(
      within(main).queryByText(/Examination & Grading Handbook/i),
    ).not.toBeInTheDocument();

    await user.clear(searchInput);
    await user.click(within(main).getByRole('button', { name: /^Retired$/i }));
    expect(
      within(main).getByText(/Legacy Credit & Attendance Ordinance/i),
    ).toBeInTheDocument();
  });

  it('validates unsupported file types and uploads a valid PDF with metadata', async () => {
    const user = userEvent.setup();
    renderAdminApp('/admin/documents');

    const main = screen.getByRole('main');
    await within(main).findByText(/Undergraduate Academic Regulations 2026–27/i);

    await user.click(
      within(main).getByRole('button', { name: /Upload Document/i }),
    );

    const uploadDialog = screen.getByRole('dialog', {
      name: /Upload Policy Document/i,
    });
    expect(uploadDialog).toBeInTheDocument();

    const fileInput = uploadDialog.querySelector(
      '#admin-doc-file-input',
    ) as HTMLInputElement;
    expect(fileInput).not.toBeNull();

    // Reject unsupported .exe file (415) using fireEvent so accept filter isn't bypassed silently
    const badFile = new File(['bad'], 'malware.exe', {
      type: 'application/x-msdownload',
    });
    fireEvent.change(fileInput, { target: { files: [badFile] } });
    expect(
      within(uploadDialog).getByText(/Unsupported file format \(415\)/i),
    ).toBeInTheDocument();

    // Accept valid PDF
    const goodFile = new File(['%PDF-1.4 content'], 'hostel-ordinance-2027.pdf', {
      type: 'application/pdf',
    });
    fireEvent.change(fileInput, { target: { files: [goodFile] } });

    const titleInput = within(uploadDialog).getByLabelText(/Document title/i);
    await user.clear(titleInput);
    await user.type(titleInput, 'Hostel & Campus Conduct Charter 2027');

    await user.click(
      within(uploadDialog).getByRole('button', {
        name: /Upload & Queue Ingestion/i,
      }),
    );

    await waitFor(() => {
      expect(
        within(main).getAllByText(/Hostel & Campus Conduct Charter 2027/i)
          .length,
      ).toBeGreaterThan(0);
    });
  });

  it('supports viewing details, retrying failed jobs, and retiring documents with confirmation', async () => {
    const user = userEvent.setup();
    renderAdminApp('/admin/documents');

    const main = screen.getByRole('main');
    await within(main).findByText(/Merit-cum-Means Scholarship/i);

    // Open details modal for first row (Undergraduate Academic Regulations)
    const detailButtons = within(main).getAllByRole('button', {
      name: /^Details$/i,
    });
    await user.click(detailButtons[0]);
    const detailDialog = screen.getByRole('dialog', {
      name: /Undergraduate Academic Regulations 2026–27/i,
    });
    expect(detailDialog).toBeInTheDocument();
    await user.click(within(detailDialog).getByRole('button', { name: /^Close$/i }));

    // Retry failed job
    await user.click(within(main).getByRole('button', { name: /^Retry$/i }));
    await waitFor(() => {
      expect(
        within(main).getByText(/Re-queued "Merit-cum-Means Scholarship/i),
      ).toBeInTheDocument();
    });

    // Retire active document via confirmation dialog
    const retireButtons = within(main).getAllByRole('button', {
      name: /^Retire$/i,
    });
    await user.click(retireButtons[0]);

    const confirmDialog = screen.getByRole('dialog', {
      name: /Retire Policy Document\?/i,
    });
    expect(confirmDialog).toBeInTheDocument();
    await user.click(
      within(confirmDialog).getByRole('button', { name: /Retire Document/i }),
    );

    await waitFor(() => {
      expect(
        within(main).getByText(/has been retired from active policy retrieval/i),
      ).toBeInTheDocument();
    });
  });

  it('polls active jobs every 2 seconds and stops once ingestion finishes', async () => {
    vi.useFakeTimers();
    const pollSpy = vi.spyOn(documentService, 'getJobStatus');

    renderAdminApp('/admin/documents');

    // Flush initial listDocuments microtask
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(screen.getByText(/Polling active · 2s/i)).toBeInTheDocument();

    // Advance 2.2 seconds -> triggers first poll + 80ms mock delay (CIR-EXM-019 transitions processing -> ready)
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2200);
    });

    expect(pollSpy).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(/Polling active · 2s/i)).not.toBeInTheDocument();

    // Advancing another 4 seconds should NOT trigger further polling
    await act(async () => {
      await vi.advanceTimersByTimeAsync(4000);
    });
    expect(pollSpy).toHaveBeenCalledTimes(1);
  });

  it('maps 401, 403, 409, 413, 415, and network errors accurately', () => {
    expect(mapDocumentServiceError(new ApiError('Unauthorized', 401))).toMatch(
      /401/,
    );
    expect(mapDocumentServiceError(new ApiError('Forbidden', 403))).toMatch(
      /403 Forbidden/,
    );
    expect(mapDocumentServiceError(new ApiError('Conflict', 409))).toMatch(
      /409 Conflict/,
    );
    expect(mapDocumentServiceError(new ApiError('Too large', 413))).toMatch(
      /413 Payload Too Large/,
    );
    expect(mapDocumentServiceError(new ApiError('Limit', 422))).toMatch(
      /Limit|100 pages/i,
    );
    expect(mapDocumentServiceError(new ApiError('Unsupported', 415))).toMatch(
      /415/,
    );
    expect(mapDocumentServiceError(new TypeError('Failed to fetch'))).toMatch(
      /Network error/i,
    );
  });
});
