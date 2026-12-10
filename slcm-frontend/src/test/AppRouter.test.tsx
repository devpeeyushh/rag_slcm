import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { SessionProvider } from '@/context/SessionContext';
import { AppRouter } from '@/routes/AppRouter';
import { chatService } from '@/services';

function renderAtRoute(initialEntry: string) {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <SessionProvider>
        <AppRouter />
      </SessionProvider>
    </MemoryRouter>,
  );
}

describe('MIT Manipal SLCM Student Experience', () => {
  beforeEach(() => {
    chatService.resetMockStore();
  });

  it('renders the student dashboard with profile details and recent conversations', async () => {
    renderAtRoute('/dashboard');

    const main = screen.getByRole('main');
    expect(within(main).getByText(/Aarav Kulkarni/i)).toBeInTheDocument();
    expect(
      within(main).getByText(/aarav\.kulkarni@example\.edu/i),
    ).toBeInTheDocument();
    expect(
      within(main).getByText(/Computer Science & Engineering/i),
    ).toBeInTheDocument();
    expect(
      within(main).getByText('Semester 5', { exact: true }),
    ).toBeInTheDocument();
    expect(within(main).queryByText(/Seeded Demo Data/i)).not.toBeInTheDocument();

    expect(
      await within(main).findByText(
        /Medical condonation threshold for lab courses/i,
      ),
    ).toBeInTheDocument();
  });

  it('displays answered, conflicting_evidence, and insufficient_evidence states with clickable citations', async () => {
    renderAtRoute('/chat/conv-makeup-exam');

    const main = screen.getByRole('main');
    expect(
      await within(main).findByText(
        /Conflicting rules detected across active policy documents/i,
      ),
    ).toBeInTheDocument();
    expect(within(main).getAllByText(/POL-EXM-201/i).length).toBeGreaterThan(0);
    expect(within(main).getAllByText(/CIR-EXM-019/i).length).toBeGreaterThan(0);

    const openLinks = within(main).getAllByRole('link', {
      name: /Open source/i,
    });
    expect(openLinks).toHaveLength(2);
    expect(openLinks[0]).toHaveAttribute('href', '/policies/POL-EXM-201.html');
    expect(openLinks[1]).toHaveAttribute('href', '/policies/CIR-EXM-019.html');
  });

  it('renders insufficient evidence state with explanation', async () => {
    renderAtRoute('/chat/conv-hostel-research-leave');

    const main = screen.getByRole('main');
    expect(
      await within(main).findByText(
        /Insufficient evidence in approved college documents/i,
      ),
    ).toBeInTheDocument();
  });

  it('supports sending messages via Enter and recovering from failed requests with Retry', async () => {
    const user = userEvent.setup();
    renderAtRoute('/chat/conv-attendance-medical');

    const main = screen.getByRole('main');
    await within(main).findByText(/POL-ACD-104/i);

    const input = within(main).getByLabelText(/Ask a college policy question/i);
    await user.type(input, 'simulate error{Enter}');

    expect(
      await within(main).findByText(/Failed to send inquiry/i),
    ).toBeInTheDocument();
    expect(
      within(main).getByRole('button', { name: /Retry/i }),
    ).toBeInTheDocument();

    await user.clear(input);
    await user.type(input, 'What is the CGPA for Merit-cum-Means scholarship?{Enter}');

    await waitFor(
      () => {
        expect(within(main).getAllByText(/POL-FIN-088/i).length).toBeGreaterThan(0);
      },
      { timeout: 2500 },
    );
  });

  it('starts a new conversation from /chat suggested prompts', async () => {
    const user = userEvent.setup();
    renderAtRoute('/chat');

    const main = screen.getByRole('main');
    expect(
      within(main).getByRole('heading', { name: /College Policy Assistant/i }),
    ).toBeInTheDocument();

    const scholarshipStarter = within(main).getByRole('button', {
      name: /Merit-cum-Means scholarship CGPA rule/i,
    });
    await user.click(scholarshipStarter);

    await waitFor(
      () => {
        expect(within(main).getAllByText(/POL-FIN-088/i).length).toBeGreaterThan(0);
      },
      { timeout: 2500 },
    );
  });

  it('enforces the frontend admin role guard on /admin/documents for non-admin users', async () => {
    renderAtRoute('/admin/documents');

    const main = screen.getByRole('main');
    expect(
      within(main).getByRole('heading', {
        name: /Administrator access required/i,
      }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: /Policy Documents/i }),
    ).not.toBeInTheDocument();
  });
});
