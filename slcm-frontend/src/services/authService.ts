import { MOCK_ADMIN_USER, MOCK_STUDENT_USER } from '@/mock';
import type {
  AuthMeResponse,
  LoginCredentials,
  UserProfile,
  UserRole,
} from '@/types';
import { ApiError, apiClient, setCsrfToken } from './apiClient';
import { mapApiUser } from './backendAdapter';

const USE_REMOTE_API = import.meta.env.VITE_API_MODE === 'remote' || Boolean(import.meta.env.VITE_API_BASE_URL);

// In-memory mock session state only (never persisted to localStorage/sessionStorage
// so frontend behavior matches HttpOnly cookie session semantics).
let mockAuthenticatedUser: UserProfile | null = MOCK_STUDENT_USER;

function delay(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener(
      'abort',
      () => {
        clearTimeout(timer);
        reject(new DOMException('Aborted', 'AbortError'));
      },
      { once: true },
    );
  });
}

export const authService = {
  async getCurrentUser(signal?: AbortSignal): Promise<UserProfile | null> {
    if (USE_REMOTE_API) {
      try {
        const res = await apiClient.get<AuthMeResponse>('/api/v1/auth/me', {
          signal,
        });
        if (res.csrf_token) setCsrfToken(res.csrf_token);
      return mapApiUser(res.user);
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) {
          return null;
        }
        throw error;
      }
    }

    return mockAuthenticatedUser;
  },

  async login(
    credentials: LoginCredentials,
    signal?: AbortSignal,
  ): Promise<UserProfile> {
    if (USE_REMOTE_API) {
      const res = await apiClient.post<AuthMeResponse>(
        '/api/v1/auth/login',
        credentials,
        { signal },
      );
      if (res.csrf_token) setCsrfToken(res.csrf_token);
      return mapApiUser(res.user);
    }

    await delay(320, signal);

    const normalizedEmail = credentials.email.trim().toLowerCase();
    const password = credentials.password;

    if (
      !normalizedEmail.includes('@') ||
      password.length < 8 ||
      password === 'wrongpass' ||
      password === 'invalid123' ||
      normalizedEmail.includes('error')
    ) {
      throw new ApiError(
        'Invalid institutional email or password. Please verify your credentials and try again.',
        401,
      );
    }

    const baseUser = normalizedEmail.includes('registrar') || normalizedEmail.includes('admin')
      ? MOCK_ADMIN_USER
      : MOCK_STUDENT_USER;

    mockAuthenticatedUser = {
      ...baseUser,
      email: normalizedEmail,
    };

    return mockAuthenticatedUser;
  },

  async logout(signal?: AbortSignal): Promise<void> {
    if (USE_REMOTE_API) {
      await apiClient.post<void>('/api/v1/auth/logout', undefined, { signal });
      return;
    }

    await delay(120, signal);
    mockAuthenticatedUser = null;
  },

  /**
   * Synchronous read of in-memory mock session for initial render parity (only used when remote API is disabled).
   */
  getCachedMockUser(): UserProfile | null {
    return USE_REMOTE_API ? null : mockAuthenticatedUser;
  },

  isRemoteMode(): boolean {
    return USE_REMOTE_API;
  },

  /**
   * Preview-only helper to inspect Student vs Admin shell states in Phase 1/2/3.
   */
  setMockRolePreview(role: UserRole): UserProfile {
    mockAuthenticatedUser =
      role === 'admin' ? MOCK_ADMIN_USER : MOCK_STUDENT_USER;
    return mockAuthenticatedUser;
  },
};



