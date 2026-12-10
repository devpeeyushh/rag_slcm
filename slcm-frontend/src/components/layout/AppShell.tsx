import { useEffect, useId, useState } from 'react';
import { WifiOff, ShieldAlert } from 'lucide-react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { LiquidGlassDefs } from '@/components/effects';
import { useSession } from '@/context/useSession';
import { MobileNavDrawer } from './MobileNavDrawer';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';

export function AppShell() {
  const drawerId = useId();
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const { pathname } = useLocation();
  const routeSection = pathname.split('/')[1] || 'root';
  const { sessionExpired } = useSession();
  const [isOffline, setIsOffline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine === false : false,
  );

  useEffect(() => {
    function handleOnline() {
      setIsOffline(false);
    }
    function handleOffline() {
      setIsOffline(true);
    }
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return (
    <div className="flex min-h-[100dvh] bg-canvas text-ink-primary">
      <LiquidGlassDefs />

      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <Sidebar />

      <MobileNavDrawer
        id={drawerId}
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar
          drawerId={drawerId}
          isDrawerOpen={isDrawerOpen}
          onOpenDrawer={() => setIsDrawerOpen(true)}
        />

        {isOffline ? (
          <div
            role="status"
            className="mx-auto mt-3 flex w-full max-w-[var(--content-max-width)] items-center gap-2 rounded-[var(--radius-sm)] border border-[var(--color-warning-border)] bg-warning-soft px-4 py-2 text-xs font-medium text-warning sm:px-6"
          >
            <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              You are currently offline. Live policy requests will pause until
              connectivity returns.
            </span>
          </div>
        ) : null}

        {sessionExpired ? (
          <div
            role="alert"
            className="mx-auto mt-3 flex w-full max-w-[var(--content-max-width)] flex-wrap items-center justify-between gap-2 rounded-[var(--radius-sm)] border border-[var(--color-danger-border)] bg-danger-soft px-4 py-2 text-xs font-medium text-danger sm:px-6"
          >
            <span className="inline-flex items-center gap-2">
              <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Your session has expired. Please sign in again to continue.</span>
            </span>
            <Link
              to="/login"
              className="font-semibold text-danger underline underline-offset-4"
            >
              Sign in
            </Link>
          </div>
        ) : null}

        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto w-full max-w-[var(--content-max-width)] flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8"
        >
          <div key={routeSection} className="slcm-route-fade">
            <Outlet />
          </div>
        </main>

        <footer className="border-t border-border-hairline bg-surface/60 px-4 py-3.5 sm:px-6 lg:px-8">
          <div className="mx-auto flex max-w-[var(--content-max-width)] flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
            <span>
              Student Life Cycle Management (SLCM) Portal · Manipal Institute of Technology
            </span>
            <span className="font-mono">MIT Manipal</span>
          </div>
        </footer>
      </div>
    </div>
  );
}
