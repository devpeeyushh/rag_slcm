import { AlertTriangle, CheckCircle2, HelpCircle } from 'lucide-react';

export const EVIDENCE_STATUS_CONFIG = {
  answered: {
    label: 'Answered from Policy',
    variant: 'success' as const,
    icon: CheckCircle2,
  },
  conflicting_evidence: {
    label: 'Conflicting Evidence',
    variant: 'warning' as const,
    icon: AlertTriangle,
  },
  insufficient_evidence: {
    label: 'Insufficient Evidence',
    variant: 'danger' as const,
    icon: HelpCircle,
  },
};

