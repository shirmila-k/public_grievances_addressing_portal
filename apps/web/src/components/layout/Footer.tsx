import { Link } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { APP_NAME, EMERGENCY_NOTICE, NON_GOV_DISCLAIMER, ROUTES } from '@/utils';

export function Footer() {
  return (
    <footer className="border-t border-border-subtle bg-white">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
          <div className="max-w-lg space-y-2">
            <div className="flex items-center gap-2 text-ink-primary">
              <ShieldCheck className="h-4 w-4 text-civic-700" aria-hidden="true" />
              <span className="text-sm font-semibold">{APP_NAME}</span>
            </div>
            <p className="text-xs leading-relaxed text-ink-secondary">
              {NON_GOV_DISCLAIMER} {EMERGENCY_NOTICE}
            </p>
          </div>

          <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink-secondary">
            <Link to={ROUTES.home} className="hover:text-civic-700">
              Home
            </Link>
            <Link to={ROUTES.dashboard} className="hover:text-civic-700">
              Citizen Workspace
            </Link>
            <Link to={ROUTES.privacy} className="hover:text-civic-700">
              Privacy & Safety
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
