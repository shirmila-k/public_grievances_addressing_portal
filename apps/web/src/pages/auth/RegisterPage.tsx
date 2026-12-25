import { Link } from 'react-router-dom';
import { ArrowLeft, UserPlus } from 'lucide-react';
import { Badge, Button, EmptyState } from '@/components/common';
import { ROUTES } from '@/utils';

export function RegisterPage() {
  return (
    <div className="mx-auto max-w-lg px-4 py-12 sm:px-6 sm:py-16">
      <EmptyState
        icon={<UserPlus className="h-6 w-6" />}
        badge={<Badge variant="amber">Phase 2 Pending</Badge>}
        title="Citizen Registration"
        description="Registration is intentionally not implemented in Phase 1. Zod-validated sign-up and backend persistence will be added in Phase 2."
        action={
          <>
            <Link to={ROUTES.home}>
              <Button variant="outline" leftIcon={<ArrowLeft className="h-4 w-4" />}>
                Back to Home
              </Button>
            </Link>
            <Link to={ROUTES.login}>
              <Button variant="secondary">Go to Sign In Shell</Button>
            </Link>
          </>
        }
      />
    </div>
  );
}
