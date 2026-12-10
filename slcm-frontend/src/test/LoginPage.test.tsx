import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { SessionProvider } from '@/context/SessionContext';
import { LoginPage } from '@/pages';

function renderLoginFlow() {
  return render(
    <MemoryRouter initialEntries={['/login']}>
      <SessionProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route
            path="/dashboard"
            element={<h1>Dashboard Destination</h1>}
          />
        </Routes>
      </SessionProvider>
    </MemoryRouter>,
  );
}

describe('LoginPage interactions', () => {
  it('validates fields, toggles password visibility, shows error on wrong password, and redirects on valid login', async () => {
    const user = userEvent.setup();
    renderLoginFlow();

    const emailInput = screen.getByLabelText(/Institutional email/i);
    const passwordInput = screen.getByLabelText(/^Password/i, {
      selector: 'input',
    });

    // Empty password validation
    await user.click(screen.getByRole('button', { name: /^Sign in$/i }));
    expect(
      screen.getByText(/Password must be at least 8 characters long/i),
    ).toBeInTheDocument();

    // Toggle password visibility
    await user.click(screen.getByRole('button', { name: /Show password/i }));
    expect(passwordInput).toHaveAttribute('type', 'text');

    // Invalid credential error state
    await user.clear(emailInput);
    await user.type(emailInput, 'aarav.kulkarni@example.edu');
    await user.type(passwordInput, 'wrongpass');
    await user.click(screen.getByRole('button', { name: /^Sign in$/i }));

    expect(
      await screen.findByText(/Invalid institutional email or password/i),
    ).toBeInTheDocument();

    // Valid credential login redirects to /dashboard
    await user.click(screen.getByRole('button', { name: /Use sample account/i }));
    await user.click(screen.getByRole('button', { name: /^Sign in$/i }));

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /Dashboard Destination/i }),
      ).toBeInTheDocument();
    });
  });
});

