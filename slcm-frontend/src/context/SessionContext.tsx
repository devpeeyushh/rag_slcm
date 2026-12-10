import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { authService } from '@/services';
import type { LoginCredentials, UserProfile, UserRole } from '@/types';
import { SessionContext, type SessionContextValue } from './useSession';

export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(() =>
    authService.getCachedMockUser(),
  );
  const [isLoading, setIsLoading] = useState<boolean>(() =>
    authService.isRemoteMode(),
  );
  const [sessionExpired, setSessionExpired] = useState<boolean>(false);

  const refreshSession = useCallback(async () => {
    setIsLoading(true);
    try {
      const currentUser = await authService.getCurrentUser();
      setUser(currentUser);
      if (currentUser) {
        setSessionExpired(false);
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    function handleUnauthorized() {
      setUser(null);
      setSessionExpired(true);
    }
    window.addEventListener('slcm:unauthorized', handleUnauthorized);
    return () =>
      window.removeEventListener('slcm:unauthorized', handleUnauthorized);
  }, []);

  useEffect(() => {
    if (!authService.isRemoteMode()) {
      return;
    }

    const controller = new AbortController();
    authService
      .getCurrentUser(controller.signal)
      .then((currentUser) => {
        if (!controller.signal.aborted) {
          setUser(currentUser);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      });

    return () => controller.abort();
  }, []);

  const login = useCallback(async (credentials: LoginCredentials) => {
    setIsLoading(true);
    try {
      const authenticatedUser = await authService.login(credentials);
      setUser(authenticatedUser);
      setSessionExpired(false);
      return authenticatedUser;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    setIsLoading(true);
    try {
      await authService.logout();
      setUser(null);
      setSessionExpired(false);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const switchRole = useCallback((nextRole: UserRole) => {
    const nextUser = authService.setMockRolePreview(nextRole);
    setUser(nextUser);
    setSessionExpired(false);
  }, []);

  const value = useMemo<SessionContextValue>(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isLoading,
      sessionExpired,
      login,
      logout,
      refreshSession,
      switchRole,
    }),
    [
      user,
      isLoading,
      sessionExpired,
      login,
      logout,
      refreshSession,
      switchRole,
    ],
  );

  return (
    <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
  );
}
