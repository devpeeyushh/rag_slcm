import type { UserRole } from './auth';

export interface NavItem {
  id: string;
  label: string;
  to: string;
  description?: string;
  roles: UserRole[];
  badge?: string;
}

