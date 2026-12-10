import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { FollowText, PolicyBookViewer } from '@/components/effects';
import { Button } from '@/components/ui';
import { SessionProvider } from '@/context/SessionContext';
import { AppRouter } from '@/routes/AppRouter';

describe('Phase 4 Visual Effects & Interactions', () => {
  it('renders FollowText with intact accessible label for screen readers', () => {
    render(
      <h1>
        <FollowText text="Good morning, Aarav" />
      </h1>,
    );
    expect(
      screen.getByRole('heading', { name: 'Good morning, Aarav' }),
    ).toBeInTheDocument();
  });

  it('supports Book Flip pagination in PolicyBookViewer', async () => {
    const user = userEvent.setup();
    render(
      <PolicyBookViewer
        isOpen
        onClose={() => {}}
        documentCode="POL-ACD-104"
        documentTitle="Undergraduate Academic Regulations 2026–27"
        effectiveTerm="Autumn 2026"
        sourceUrl="/policies/POL-ACD-104.html"
        initialPageNumber={14}
      />,
    );

    const dialog = screen.getByRole('dialog', {
      name: /Undergraduate Academic Regulations 2026–27/i,
    });
    expect(within(dialog).getByText(/Page 14/i)).toBeInTheDocument();
    expect(within(dialog).getByText(/Folio 2 of 3/i)).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: /Next/i }));
    expect(await within(dialog).findByText(/Page 22/i)).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: /Previous/i }));
    expect(await within(dialog).findByText(/Page 14/i)).toBeInTheDocument();
  });

  it('opens Book Flip folio directly from citation cards on /chat/:id', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/chat/conv-attendance-medical']}>
        <SessionProvider>
          <AppRouter />
        </SessionProvider>
      </MemoryRouter>,
    );

    const main = screen.getByRole('main');
    const folioButton = await within(main).findByRole('button', {
      name: /Read in Folio/i,
    });
    await user.click(folioButton);

    const folioDialog = screen.getByRole('dialog', {
      name: /Undergraduate Academic Regulations 2026–27/i,
    });
    expect(folioDialog).toBeInTheDocument();
    expect(within(folioDialog).getByText(/Cited Policy Clause/i)).toBeInTheDocument();
  });

  it('renders Pond Ripple overlay cleanly on Button pointerDown without breaking click', async () => {
    const user = userEvent.setup();
    let clicked = false;
    render(
      <Button
        onClick={() => {
          clicked = true;
        }}
      >
        Trigger Action
      </Button>,
    );

    await user.click(screen.getByRole('button', { name: /Trigger Action/i }));
    expect(clicked).toBe(true);
  });
});
