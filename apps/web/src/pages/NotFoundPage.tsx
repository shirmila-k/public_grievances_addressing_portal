import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { Button, EmptyState } from '@/components/common';
import { ROUTES } from '@/utils';

export function NotFoundPage() {
  return (
    <div className="mx-auto max-w-xl px-4 py-16 sm:px-6">
      <EmptyState
        icon={<Compass className="h-6 w-6" />}
        title="Page not found"
        description="The page you requested does not exist or may have moved."
        action={
          <Link to={ROUTES.home}>
            <Button>Back to Home</Button>
          </Link>
        }
      />
    </div>
  );
}
