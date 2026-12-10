import { Link } from 'react-router-dom';
import { Button, EmptyState } from '@/components/ui';

export function NotFoundPage() {
  return (
    <div className="py-12">
      <EmptyState
        title="Page not found"
        description="The requested portal route does not exist or has moved."
        action={
          <Link to="/dashboard" className="no-underline">
            <Button variant="secondary">Return to Dashboard</Button>
          </Link>
        }
      />
    </div>
  );
}

