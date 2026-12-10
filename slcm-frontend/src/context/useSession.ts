import { createContext, useContext } from 'react';
import type {
  AuthSession,
  LoginCredentials,
  UserProfile,
  UserRole,
} from '@/types';

export interface SessionContextValue extends AuthSession {
  sessionExpired: boolean;
  login: (credentials: LoginCredentials) => Promise<UserProfile>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<void>;
  switchRole: (role: UserRole) => void;
}

export const SessionContext = createContext<SessionContextValue | null>(null);

export function useSession(): SessionContextValue {
  const context = useContext(SessionContext);
  if (!context) {
    throw new Error('useSession must be used within a SessionProvider');
  }
  return context;
}
