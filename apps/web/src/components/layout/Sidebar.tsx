import { useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import {
  Bell,
  FilePlus2,
  FolderKanban,
  LayoutDashboard,
  Lock,
  SearchCheck,
  X,
} from 'lucide-react';
import { ROUTES, cn } from '@/utils';

export interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

const citizenNavGroups = [
  {
    heading: 'Citizen Workspace',
    items: [
      { label: 'Dashboard', to: ROUTES.dashboard, icon: LayoutDashboard, end: true },
      { label: 'Report an Issue', to: ROUTES.reportIssue, icon: FilePlus2, end: false },
      { label: 'My Complaints', to: ROUTES.complaints, icon: FolderKanban, end: true },
      { label: 'Track Complaint', to: ROUTES.trackComplaint, icon: SearchCheck, end: false },
      { label: 'Notifications', to: ROUTES.notifications, icon: Bell, end: false },
    ],
  },
  {
    heading: 'Privacy & Trust',
    items: [
      { label: 'Privacy Notice', to: ROUTES.privacy, icon: Lock, end: false },
    ],
  },
];

export function Sidebar({ isOpen, onClose }: SidebarProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white">
      {/* Mobile drawer header */}
      <div className="flex h-14 items-center justify-between border-b border-border-subtle px-4 lg:hidden">
        <span className="text-sm font-semibold text-ink-primary">Navigation</span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close sidebar"
          className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-ink-muted hover:bg-surface-muted hover:text-ink-primary"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Navigation groups */}
      <nav aria-label="Citizen workspace navigation" className="flex-1 space-y-6 overflow-y-auto p-4">
        {citizenNavGroups.map((group) => (
          <div key={group.heading}>
            <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
              {group.heading}
            </p>
            <ul className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.to}>
                    <NavLink
                      to={item.to}
                      end={item.end}
                      onClick={onClose}
                      className={({ isActive }) =>
                        cn(
                          'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors',
                          isActive
                            ? 'bg-civic-50 text-civic-800 shadow-[inset_0_0_0_1px_var(--color-civic-200)]'
                            : 'text-ink-secondary hover:bg-surface-muted hover:text-ink-primary',
                        )
                      }
                    >
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{item.label}</span>
                    </NavLink>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Bottom privacy reminder */}
      <div className="border-t border-border-subtle p-4">
        <div className="rounded-xl bg-civic-50 p-3.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-civic-900">
            <Lock className="h-3.5 w-3.5 shrink-0 text-civic-700" aria-hidden="true" />
            <span>Privacy by Default</span>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-civic-800/90">
            Citizen contact details and uploaded evidence are kept private and are never
            published on public pages.
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-border-subtle bg-white lg:block">
        <div className="sticky top-16 h-[calc(100vh-4rem)]">{sidebarContent}</div>
      </aside>

      {/* Mobile / tablet slide-over drawer */}
      {isOpen && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Workspace menu">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            aria-hidden="true"
            onClick={onClose}
          />
          <aside className="fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] border-r border-border-subtle shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}
