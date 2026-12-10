import {
  FileText,
  LayoutDashboard,
  LogIn,
  LogOut,
  MessageSquareText,
  type LucideIcon,
} from 'lucide-react';
import { NavLink, useNavigate } from 'react-router-dom';
import { Badge } from '@/components/ui';
import { useSession } from '@/context/useSession';
import { BrandMark } from './BrandMark';
import { PORTAL_NAV_GROUPS } from './navigationConfig';

const NAV_ICONS: Record<string, LucideIcon> = {
  dashboard: LayoutDashboard,
  chat: MessageSquareText,
  'admin-documents': FileText,
};

export interface SidebarContentProps {
  onNavigate?: () => void;
  showBrand?: boolean;
}

export function SidebarContent({
  onNavigate,
  showBrand = true,
}: SidebarContentProps) {
  const { user, logout } = useSession();
  const navigate = useNavigate();

  async function handleSignOut() {
    await logout();
    onNavigate?.();
    navigate('/login');
  }

  return (
    <div className="flex h-full flex-col justify-between bg-surface">
      <div className="flex flex-col">
        {showBrand ? (
          <div className="flex h-[var(--topbar-height)] items-center border-b border-border-hairline px-5">
            <BrandMark />
          </div>
        ) : null}

        <nav aria-label="Primary" className="flex flex-col gap-6 px-3 py-5">
          {PORTAL_NAV_GROUPS.map((group) => {
            const visibleItems = group.items.filter((item) =>
              user ? item.roles.includes(user.role) : item.roles.includes('student'),
            );
            if (visibleItems.length === 0) {
              return null;
            }

            return (
              <div key={group.id} className="flex flex-col gap-1.5">
                <h2 className="px-2.5 font-mono text-[0.6875rem] font-medium uppercase tracking-[0.08em] text-ink-muted">
                  {group.label}
                </h2>
                <ul className="flex flex-col gap-1">
                  {visibleItems.map((item) => {
                    const Icon = NAV_ICONS[item.id] ?? FileText;
                    return (
                      <li key={item.id}>
                        <NavLink
                          to={item.to}
                          onClick={onNavigate}
                          className={({ isActive }) =>
                            [
                              'slcm-nav-link group relative flex items-center justify-between gap-2.5 rounded-[var(--radius-sm)] px-2.5 py-2 text-sm no-underline',
                              'transition-[background-color,color,border-color] duration-[var(--duration-fast)] ease-[var(--ease-silk)]',
                              isActive
                                ? 'bg-accent-soft font-semibold text-accent border border-accent-border/70'
                                : 'border border-transparent font-medium text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary',
                            ].join(' ')
                          }
                        >
                          {({ isActive }) => (
                            <>
                              {isActive ? (
                                <span
                                  className="absolute inset-y-1.5 start-0.5 w-0.5 rounded-full bg-accent"
                                  aria-hidden="true"
                                />
                              ) : null}
                              <span className="flex min-w-0 items-center gap-2.5">
                                <Icon
                                  className="h-4 w-4 shrink-0"
                                  aria-hidden="true"
                                />
                                <span className="truncate">{item.label}</span>
                              </span>
                              {item.badge ? (
                                <Badge variant="neutral" className="text-[0.6875rem]">
                                  {item.badge}
                                </Badge>
                              ) : null}
                            </>
                          )}
                        </NavLink>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-border-hairline p-3.5">
        {user ? (
          <div className="rounded-[var(--radius-sm)] border border-border-hairline bg-surface-subtle/70 p-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-ink-primary">
                  {user.name}
                </p>
                <p className="truncate font-mono text-[0.6875rem] text-ink-muted">
                  {user.registrationNumber}
                </p>
              </div>
              <Badge variant={user.role === 'admin' ? 'brass' : 'accent'}>
                {user.role === 'admin' ? 'Admin' : 'Student'}
              </Badge>
            </div>
            <p className="mt-2 truncate text-xs text-ink-secondary">
              {user.department}
            </p>
            <div className="mt-3 flex items-center justify-between gap-2 border-t border-border-hairline pt-2.5">
              <NavLink
                to="/login"
                onClick={onNavigate}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-secondary hover:text-accent no-underline"
              >
                <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Switch account</span>
              </NavLink>
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex items-center gap-1 text-xs font-medium text-ink-muted hover:text-danger cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sign out</span>
              </button>
            </div>
          </div>
        ) : (
          <NavLink
            to="/login"
            onClick={onNavigate}
            className="flex items-center justify-center gap-2 rounded-[var(--radius-sm)] border border-border-subtle bg-surface px-3 py-2 text-xs font-medium text-ink-primary hover:bg-surface-subtle no-underline"
          >
            <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Sign in to Portal</span>
          </NavLink>
        )}
      </div>
    </div>
  );
}

export function Sidebar() {
  return (
    <aside
      aria-label="Workspace sidebar"
      className="hidden lg:flex lg:w-[var(--sidebar-width)] lg:shrink-0 lg:flex-col lg:border-e lg:border-border-hairline lg:bg-surface"
    >
      <div className="sticky top-0 h-[100dvh]">
        <SidebarContent />
      </div>
    </aside>
  );
}
