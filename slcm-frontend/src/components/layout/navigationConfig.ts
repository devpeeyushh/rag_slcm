import type { NavItem } from '@/types';

export interface NavGroup {
  id: string;
  label: string;
  items: NavItem[];
}

export const PORTAL_NAV_GROUPS: NavGroup[] = [
  {
    id: 'student-portal',
    label: 'Student Portal',
    items: [
      {
        id: 'dashboard',
        label: 'Dashboard',
        to: '/dashboard',
        description: 'Academic profile & recent threads',
        roles: ['student', 'admin'],
      },
      {
        id: 'chat',
        label: 'Policy Assistant',
        to: '/chat',
        description: 'Evidence-grounded RAG advisor',
        roles: ['student', 'admin'],
      },
    ],
  },
  {
    id: 'governance',
    label: 'Administration',
    items: [
      {
        id: 'admin-documents',
        label: 'Policy Documents',
        to: '/admin/documents',
        description: 'Corpus ingestion & lifecycle',
        roles: ['admin'],
      },
    ],
  },
];

export const ROUTE_TITLES: Array<{ prefix: string; section: string; title: string }> = [
  {
    prefix: '/dashboard',
    section: 'Student Portal',
    title: 'Academic Dashboard',
  },
  {
    prefix: '/chat',
    section: 'Student Portal',
    title: 'Policy Assistant',
  },
  {
    prefix: '/admin/documents',
    section: 'Administration',
    title: 'Document Governance',
  },
  {
    prefix: '/login',
    section: 'Access',
    title: 'Portal Sign In',
  },
];

