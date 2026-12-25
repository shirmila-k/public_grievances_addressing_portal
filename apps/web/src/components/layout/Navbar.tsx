import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { LogOut, Menu, ShieldCheck, UserCircle2, X } from 'lucide-react';
import { useAuth, useDisclosure } from '@/hooks';
import { APP_NAME, ROUTES, cn } from '@/utils';
import { Button } from '@/components/common';
import { NotificationBell } from './NotificationBell';

export interface NavbarProps {
  /** Shows a mobile drawer toggle button for the dashboard sidebar. */
  showSidebarToggle?: boolean;
  isSidebarOpen?: boolean;
  onToggleSidebar?: () => void;
}

const publicNavItems = [
  { label: 'Home', to: ROUTES.home },
  { label: 'Dashboard', to: ROUTES.dashboard },
  { label: 'Track', to: ROUTES.publicTrack },
  { label: 'Privacy', to: ROUTES.privacy },
];

export function Navbar({
  showSidebarToggle = false,
  isSidebarOpen = false,
  onToggleSidebar,
}: NavbarProps) {
  const mobileMenu = useDisclosure(false);
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const handleLogout = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    try {
      await logout();
      mobileMenu.close();
      navigate(ROUTES.login, { replace: true });
    } finally {
      setIsLoggingOut(false);
    }
  };

  return (
    <header className="sticky top-0 z-30 border-b border-border-subtle bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* Left: optional sidebar toggle + Brand */}
        <div className="flex items-center gap-3">
          {showSidebarToggle && (
            <button
              type="button"
              onClick={onToggleSidebar}
              aria-label={isSidebarOpen ? 'Close navigation sidebar' : 'Open navigation sidebar'}
              aria-expanded={isSidebarOpen}
              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-ink-secondary transition-colors hover:bg-surface-muted hover:text-ink-primary lg:hidden"
            >
              {isSidebarOpen ? (
                <X className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Menu className="h-5 w-5" aria-hidden="true" />
              )}
            </button>
          )}

          <Link
            to={ROUTES.home}
            className="flex items-center gap-2.5 rounded-lg text-ink-primary transition-opacity hover:opacity-90"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-civic-700 text-white shadow-sm">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="flex flex-col leading-tight">
              <span className="text-base font-bold tracking-tight text-ink-primary">
                {APP_NAME}
              </span>
              <span className="hidden text-[11px] font-medium text-ink-muted sm:inline">
                Citizen Portal
              </span>
            </div>
          </Link>
        </div>

        {/* Center: desktop navigation */}
        <nav aria-label="Main navigation" className="hidden items-center gap-1 md:flex">
          {publicNavItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === ROUTES.home}
              className={({ isActive }) =>
                cn(
                  'rounded-lg px-3.5 py-2 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-civic-50 text-civic-800'
                    : 'text-ink-secondary hover:bg-surface-muted hover:text-ink-primary',
                )
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        {/* Right: notification bell + auth entry links or signed-in user controls */}
        <div className="flex items-center gap-2">
          {isAuthenticated && <NotificationBell />}

          <div className="hidden items-center gap-2 sm:flex">
            {isAuthenticated && user ? (
              <>
                <span className="hidden items-center gap-1.5 rounded-lg bg-canvas px-2.5 py-1.5 text-sm font-medium text-ink-primary lg:inline-flex">
                  <UserCircle2 className="h-4 w-4 text-civic-700" aria-hidden="true" />
                  <span className="max-w-[140px] truncate">{user.displayName}</span>
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={<LogOut className="h-4 w-4" />}
                  isLoading={isLoggingOut}
                  disabled={isLoggingOut}
                  onClick={handleLogout}
                >
                  Log out
                </Button>
              </>
            ) : (
              <>
                <Link to={ROUTES.login}>
                  <Button variant="ghost" size="sm">
                    Sign in
                  </Button>
                </Link>
                <Link to={ROUTES.register}>
                  <Button variant="primary" size="sm">
                    Register
                  </Button>
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={mobileMenu.toggle}
            aria-label={mobileMenu.isOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileMenu.isOpen}
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-ink-secondary transition-colors hover:bg-surface-muted hover:text-ink-primary md:hidden"
          >
            {mobileMenu.isOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile navigation dropdown */}
      {mobileMenu.isOpen && (
        <div className="border-t border-border-subtle bg-white px-4 py-3 md:hidden">
          <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
            {publicNavItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === ROUTES.home}
                onClick={mobileMenu.close}
                className={({ isActive }) =>
                  cn(
                    'rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-civic-50 text-civic-800'
                      : 'text-ink-secondary hover:bg-surface-muted hover:text-ink-primary',
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="mt-3 flex flex-col gap-2 border-t border-border-subtle pt-3 sm:hidden">
            {isAuthenticated && user ? (
              <>
                <div className="flex items-center gap-2 px-1 text-sm font-medium text-ink-primary">
                  <UserCircle2 className="h-4 w-4 text-civic-700" aria-hidden="true" />
                  <span className="truncate">{user.displayName}</span>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  fullWidth
                  leftIcon={<LogOut className="h-4 w-4" />}
                  isLoading={isLoggingOut}
                  disabled={isLoggingOut}
                  onClick={handleLogout}
                >
                  Log out
                </Button>
              </>
            ) : (
              <>
                <Link to={ROUTES.login} onClick={mobileMenu.close}>
                  <Button variant="outline" size="sm" fullWidth>
                    Sign in
                  </Button>
                </Link>
                <Link to={ROUTES.register} onClick={mobileMenu.close}>
                  <Button variant="primary" size="sm" fullWidth>
                    Register
                  </Button>
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
