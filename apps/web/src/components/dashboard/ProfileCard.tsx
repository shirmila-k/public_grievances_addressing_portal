import { Mail, Pencil, Phone, ShieldCheck, UserCircle2 } from 'lucide-react';
import { Button, Card, CardHeader, CardTitle } from '@/components/common';
import type { AuthUser } from '@/types';
import { formatShortDate } from '@/utils';

export interface ProfileCardProps {
  user: AuthUser;
  onEditProfile: () => void;
}

export function ProfileCard({ user, onEditProfile }: ProfileCardProps) {
  return (
    <Card className="flex h-full flex-col justify-between">
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-civic-50 text-civic-700">
              <UserCircle2 className="h-6 w-6" aria-hidden="true" />
            </div>
            <CardHeader className="mb-0">
              <CardTitle className="text-base">{user.displayName}</CardTitle>
              <p className="text-xs text-ink-muted">Citizen Account</p>
            </CardHeader>
          </div>
          <Button
            variant="outline"
            size="sm"
            leftIcon={<Pencil className="h-3.5 w-3.5" />}
            onClick={onEditProfile}
          >
            Edit profile
          </Button>
        </div>

        <dl className="mt-5 space-y-3 border-t border-border-subtle pt-4 text-sm">
          <div className="flex items-center gap-3">
            <Mail className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
            <div className="min-w-0">
              <dt className="text-xs text-ink-muted">Email address</dt>
              <dd className="truncate font-medium text-ink-primary">{user.email}</dd>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Phone className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
            <div className="min-w-0">
              <dt className="text-xs text-ink-muted">Mobile number</dt>
              <dd className="font-medium text-ink-primary">
                {user.phone || 'Not provided'}
              </dd>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <ShieldCheck className="h-4 w-4 shrink-0 text-civic-700" aria-hidden="true" />
            <div className="min-w-0">
              <dt className="text-xs text-ink-muted">Privacy notice accepted</dt>
              <dd className="text-xs font-medium text-ink-secondary">
                {formatShortDate(user.privacyAcceptedAt)}
              </dd>
            </div>
          </div>
        </dl>
      </div>

      <p className="mt-4 rounded-xl bg-canvas px-3 py-2 text-[11px] leading-relaxed text-ink-muted">
        Your email and mobile number are never displayed on public views.
      </p>
    </Card>
  );
}
