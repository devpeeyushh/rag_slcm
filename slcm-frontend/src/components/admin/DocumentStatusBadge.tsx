import { CheckCircle2, Clock, Hourglass, XCircle } from 'lucide-react';
import { Badge, type BadgeVariant } from '@/components/ui';
import type { IngestionStatus } from '@/types';

const STATUS_META: Record<
  IngestionStatus,
  { label: string; variant: BadgeVariant; icon: typeof CheckCircle2 }
> = {
  queued: {
    label: 'Queued',
    variant: 'neutral',
    icon: Hourglass,
  },
  processing: {
    label: 'Processing',
    variant: 'warning',
    icon: Clock,
  },
  ready: {
    label: 'Ready',
    variant: 'success',
    icon: CheckCircle2,
  },
  failed: {
    label: 'Failed',
    variant: 'danger',
    icon: XCircle,
  },
};

export function DocumentStatusBadge({ status }: { status: IngestionStatus }) {
  const meta = STATUS_META[status];
  const Icon = meta.icon;

  return (
    <Badge variant={meta.variant} icon={<Icon className="h-3 w-3" />}>
      {meta.label}
    </Badge>
  );
}

