export interface AcademicActivityItem {
  id: string;
  title: string;
  detail: string;
  category: 'policy' | 'academic' | 'calendar';
  timestamp: string;
  documentCode?: string;
  actionTo?: string;
  actionLabel?: string;
}

export interface SuggestedPolicyPrompt {
  id: string;
  label: string;
  topic: string;
  prompt: string;
  expectedMode: 'answered' | 'conflicting_evidence' | 'insufficient_evidence';
}

