import { useState, type CSSProperties, type PointerEvent } from 'react';
import { GraduationCap, Menu, ShieldCheck } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { useSession } from '@/context/useSession';
import { authService } from '@/services';
import { ROUTE_TITLES } from './navigationConfig';

export interface TopBarProps {
  drawerId: string;
  isDrawerOpen: boolean;
  onOpenDrawer: () => void;
}

export function TopBar({
  drawerId,
  isDrawerOpen,
  onOpenDrawer,
}: TopBarProps) {
  const { pathname } = useLocation();
  const { user, switchRole } = useSession();
  const [glassPos, setGlassPos] = useState({ x: '50%', y: '50%', active: false });

  const routeMeta =
    ROUTE_TITLES.find((entry) => pathname.startsWith(entry.prefix)) ?? {
      section: 'MIT Manipal SLCM',
      title: 'Portal',
    };

  function handlePointerMove(event: PointerEvent<HTMLElement>) {
    if (event.pointerType === 'touch') return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = `${Math.round(((event.clientX - rect.left) / rect.width) * 100)}%`;
    const y = `${Math.round(((event.clientY - rect.top) / rect.height) * 100)}%`;
    setGlassPos({ x, y, active: true });
  }

  function handlePointerLeave() {
    setGlassPos((prev) => ({ ...prev, active: false }));
  }

  return (
    <div className="sticky top-0 z-20 px-2 pt-2 sm:px-4 sm:pt-3">
      <header
        data-surface="topbar"
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        style={
          {
            '--glass-x': glassPos.x,
            '--glass-y': glassPos.y,
          } as CSSProperties
        }
        className="slcm-liquid-glass relative mx-auto flex h-[var(--topbar-height)] max-w-[var(--content-max-width)] items-center justify-between gap-4 overflow-hidden rounded-[var(--radius-lg)] border px-4 sm:px-6"
      >
        {/* Top optical caustic edge & cursor-tracked refractive droplet */}
        <div
          aria-hidden="true"
          className="slcm-liquid-caustic pointer-events-none absolute inset-x-0 top-0 h-px"
        />
        <div
          aria-hidden="true"
          className={[
            'slcm-liquid-lens pointer-events-none absolute h-44 w-44 rounded-full transition-opacity duration-300',
            glassPos.active ? 'opacity-100' : 'opacity-55',
          ].join(' ')}
        />

        <div className="relative z-10 flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onOpenDrawer}
            aria-label="Open navigation menu"
            aria-expanded={isDrawerOpen}
            aria-controls={drawerId}
            className="inline-flex h-9 w-9 items-center justify-center rounded-[var(--radius-sm)] border border-white/70 bg-white/75 text-ink-primary shadow-[var(--shadow-xs)] hover:bg-white lg:hidden cursor-pointer"
          >
            <Menu className="h-4 w-4" aria-hidden="true" />
          </button>

          <div className="flex min-w-0 items-center gap-2 text-sm">
            <span className="hidden font-mono text-xs uppercase tracking-[0.06em] text-ink-muted sm:inline">
              {routeMeta.section}
            </span>
            <span className="hidden text-border-subtle sm:inline" aria-hidden="true">
              /
            </span>
            <span className="truncate font-medium text-ink-primary">
              {routeMeta.title}
            </span>
          </div>
        </div>

        <div className="relative z-10 flex shrink-0 items-center gap-2.5">
          {!authService.isRemoteMode() ? (
            <div
              role="group"
              aria-label="Preview portal role"
              className="inline-flex items-center rounded-[var(--radius-sm)] border border-white/70 bg-surface-subtle/65 p-0.5 shadow-[inset_0_1px_1px_rgba(20,24,31,0.04)] backdrop-blur-md"
            >
              <button
                type="button"
                onClick={() => switchRole('student')}
                aria-pressed={user?.role === 'student'}
                className={[
                  'inline-flex items-center gap-1.5 rounded-[calc(var(--radius-sm)-2px)] px-2.5 py-1 text-xs font-medium cursor-pointer',
                  'transition-colors duration-[var(--duration-fast)]',
                  user?.role === 'student'
                    ? 'bg-white text-ink-primary shadow-[var(--shadow-xs)]'
                    : 'text-ink-muted hover:text-ink-primary',
                ].join(' ')}
              >
                <GraduationCap className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Student</span>
              </button>
              <button
                type="button"
                onClick={() => switchRole('admin')}
                aria-pressed={user?.role === 'admin'}
                className={[
                  'inline-flex items-center gap-1.5 rounded-[calc(var(--radius-sm)-2px)] px-2.5 py-1 text-xs font-medium cursor-pointer',
                  'transition-colors duration-[var(--duration-fast)]',
                  user?.role === 'admin'
                    ? 'bg-white text-ink-primary shadow-[var(--shadow-xs)]'
                    : 'text-ink-muted hover:text-ink-primary',
                ].join(' ')}
              >
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Admin</span>
              </button>
            </div>
          ) : null}

          <Link
            to="/login"
            className="hidden sm:inline-flex h-8 items-center rounded-[var(--radius-sm)] border border-white/70 bg-white/80 px-3 text-xs font-medium text-ink-secondary shadow-[var(--shadow-xs)] hover:bg-white hover:text-ink-primary no-underline"
          >
            {user ? 'Sign in' : 'Log in'}
          </Link>
        </div>
      </header>
    </div>
  );
}
