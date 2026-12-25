import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Building2,
  ClipboardList,
  GitBranch,
  LayoutDashboard,
  LogOut,
  Menu,
  ScrollText,
  Shield,
  ShieldAlert,
  X,
} from 'lucide-react';
import { useStaffAuth } from '@/contexts/StaffAuthContext';
import { STAFF_ROUTES } from '@/types/staff';

interface StaffNavItem {
  label: string;
  to: string;
  icon: typeof LayoutDashboard;
  visible: boolean;
}

export function StaffLayout() {
  const { identity, canAccessCases, canModerate, isGlobalAdmin, signOutStaff } =
    useStaffAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const navItems: StaffNavItem[] = [
    {
      label: 'Dashboard',
      to: STAFF_ROUTES.dashboard,
      icon: LayoutDashboard,
      visible: true,
    },
    {
      label: 'Case Queue',
      to: STAFF_ROUTES.cases,
      icon: ClipboardList,
      visible: canAccessCases,
    },
    {
      label: 'Moderation',
      to: STAFF_ROUTES.moderation,
      icon: ShieldAlert,
      visible: canModerate,
    },
    {
      label: 'Departments',
      to: STAFF_ROUTES.departments,
      icon: Building2,
      visible: isGlobalAdmin,
    },
    {
      label: 'Routing Rules',
      to: STAFF_ROUTES.routingRules,
      icon: GitBranch,
      visible: isGlobalAdmin,
    },
    {
      label: 'Audit Logs',
      to: STAFF_ROUTES.audit,
      icon: ScrollText,
      visible: isGlobalAdmin,
    },
    {
      label: 'Analytics',
      to: STAFF_ROUTES.analytics,
      icon: BarChart3,
      visible: isGlobalAdmin,
    },
  ].filter((item) => item.visible);

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await signOutStaff();
      navigate(STAFF_ROUTES.login, { replace: true });
    } finally {
      setLoggingOut(false);
    }
  };

  const roleSummary = identity?.staff.roles.join(', ') ?? '';

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#333333] text-[#FFFFFF]">
      <div className="flex h-16 items-center justify-between border-b border-[#555555] px-5">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#777777] bg-[#111111] text-[#FFFFFF]">
            <Shield className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="leading-tight">
            <span className="block text-sm font-semibold tracking-tight text-[#FFFFFF]">
              CivicSignal
            </span>
            <span className="block text-[11px] text-[#E0E0E0]">Staff Operations</span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close staff navigation"
          className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[#E0E0E0] hover:bg-[#555555] lg:hidden focus-visible:outline-2 focus-visible:outline-[#FFFFFF]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <nav aria-label="Staff navigation" className="flex-1 space-y-1 overflow-y-auto p-3">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                [
                  'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFFFFF]',
                  isActive
                    ? 'bg-[#FFFFFF] text-[#111111]'
                    : 'text-[#FFFFFF] hover:bg-[#555555]',
                ].join(' ')
              }
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="border-t border-[#555555] p-4">
        <p className="truncate text-xs font-semibold text-[#FFFFFF]">
          {identity?.user.displayName}
        </p>
        <p className="mt-0.5 truncate text-[11px] text-[#E0E0E0]">Role: {roleSummary}</p>
        <button
          type="button"
          onClick={handleLogout}
          disabled={loggingOut}
          className="mt-3 flex h-9 w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-[#777777] bg-transparent text-xs font-medium text-[#FFFFFF] hover:bg-[#555555] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-[#FFFFFF]"
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{loggingOut ? 'Signing out…' : 'Sign Out'}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F5F5F5] text-[#111111]">
      {/* Desktop persistent sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile slide-over navigation */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Staff menu"
        >
          <div
            className="fixed inset-0 bg-[#111111]/60"
            aria-hidden="true"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="fixed inset-y-0 left-0 z-50 w-64 max-w-[85vw]">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-[#E0E0E0] bg-[#FFFFFF] px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open staff navigation"
              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-[#E0E0E0] bg-[#FFFFFF] text-[#333333] hover:bg-[#F5F5F5] lg:hidden focus-visible:outline-2 focus-visible:outline-[#111111]"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            <span className="text-sm font-semibold text-[#111111]">
              Staff Case Operations Workspace
            </span>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden rounded-lg border border-[#E0E0E0] bg-[#F5F5F5] px-2.5 py-1 text-xs font-medium text-[#333333] sm:inline-block">
              {identity?.staff.hasGlobalCaseAccess
                ? 'Global Scope'
                : `${identity?.staff.scopedDepartmentIds.length ?? 0} Department Scope`}
            </span>
          </div>
        </header>

        <main className="flex-1 overflow-x-hidden px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          <div className="mx-auto max-w-6xl">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
