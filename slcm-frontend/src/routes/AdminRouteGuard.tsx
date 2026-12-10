import type { ReactNode } from 'react';
import { ShieldAlert } from 'lucide-react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { Button, Card } from '@/components/ui';
import { useSession } from '@/context/useSession';

export function AdminRouteGuard({ children }: { children: ReactNode }) {
  const { user, isAuthenticated, isLoading, switchRole } = useSession();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="py-12 text-center text-sm text-ink-muted">
        Verifying administrator permissions…
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return (
      <Navigate to="/login" replace state={{ from: location.pathname }} />
    );
  }

  if (user.role !== 'admin') {
    return (
      <div className="mx-auto max-w-xl py-10">
        <Card padding="lg">
          <div className="flex items-start gap-4">
            <span
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--color-danger-border)] bg-danger-soft text-danger"
              aria-hidden="true"
            >
              <ShieldAlert className="h-5 w-5" />
            </span>
            <div>
              <p className="font-mono text-xs font-medium uppercase tracking-[0.08em] text-danger">
                403 · Forbidden
              </p>
              <h1 className="mt-1 font-serif text-2xl font-medium text-ink-primary">
                Administrator access required
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                Policy corpus upload, retry, and retirement controls are restricted
                to authorized administrators. Frontend route guards enforce UI
                boundaries while backend authorization remains authoritative.
              </p>
              <div className="mt-5 flex flex-wrap items-center gap-2.5">
                <Link to="/dashboard" className="no-underline">
                  <Button variant="primary" size="sm">
                    Return to Dashboard
                  </Button>
                </Link>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => switchRole('admin')}
                >
                  Switch to Admin Preview
                </Button>
              </div>
            </div>
          </div>
        </Card>
      </div>
    );
  }

  return <>{children}</>;
}

