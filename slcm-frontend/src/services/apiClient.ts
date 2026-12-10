export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly details?: unknown;
  readonly isNetworkError: boolean;
  readonly isOffline: boolean;

  constructor(
    message: string,
    status: number,
    details?: unknown,
    options?: { code?: string; isNetworkError?: boolean; isOffline?: boolean },
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
    this.code = options?.code;
    this.isNetworkError = Boolean(options?.isNetworkError);
    this.isOffline = Boolean(options?.isOffline);
  }
}

export interface RequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  signal?: AbortSignal;
}

const DEFAULT_API_BASE = import.meta.env.VITE_API_BASE_URL ?? '';
const CSRF_COOKIE_NAME = import.meta.env.VITE_CSRF_COOKIE_NAME ?? 'slcm_csrf';
const CSRF_HEADER_NAME =
  import.meta.env.VITE_CSRF_HEADER_NAME ?? 'X-CSRF-Token';

const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

let inMemoryCsrfToken: string | null = null;

export function setCsrfToken(token: string | null): void {
  inMemoryCsrfToken = token;
}

export function readCsrfTokenFromCookies(): string | null {
  if (typeof document === 'undefined' || !document.cookie) {
    return inMemoryCsrfToken;
  }

  const candidateNames = [CSRF_COOKIE_NAME, 'XSRF-TOKEN', 'csrftoken'];
  const pairs = document.cookie.split(';');
  for (const name of candidateNames) {
    const prefix = `${name}=`;
    for (const pair of pairs) {
      const trimmed = pair.trim();
      if (trimmed.startsWith(prefix)) {
        return decodeURIComponent(trimmed.slice(prefix.length));
      }
    }
  }
  return inMemoryCsrfToken;
}

function normalizeApiErrorPayload(
  status: number,
  errorDetails: unknown,
): { message: string; code?: string } {
  if (typeof errorDetails === 'object' && errorDetails !== null) {
    const record = errorDetails as Record<string, unknown>;

    if (typeof record.error === 'object' && record.error !== null) {
      const nested = record.error as Record<string, unknown>;
      const nestedMessage =
        typeof nested.message === 'string' ? nested.message : undefined;
      const nestedCode =
        typeof nested.code === 'string' ? nested.code : undefined;
      if (nestedMessage) {
        return { message: nestedMessage, code: nestedCode };
      }
    }

    if (typeof record.message === 'string') {
      return {
        message: record.message,
        code: typeof record.code === 'string' ? record.code : undefined,
      };
    }

    if (typeof record.detail === 'string') {
      return {
        message: record.detail,
        code: typeof record.code === 'string' ? record.code : undefined,
      };
    }
  }

  return { message: `Request failed with status ${status}` };
}

function notifyUnauthorized(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('slcm:unauthorized'));
  }
}

export function createApiClient(baseUrl: string = DEFAULT_API_BASE) {
  async function executeFetch(
    path: string,
    options: RequestOptions = {},
  ): Promise<Response> {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      throw new ApiError(
        'You appear to be offline. Reconnect to the network and retry.',
        0,
        undefined,
        { code: 'OFFLINE', isNetworkError: true, isOffline: true },
      );
    }

    const { body, headers, credentials = 'include', method = 'GET', ...rest } =
      options;
    const upperMethod = method.toUpperCase();
    const isFormData =
      typeof FormData !== 'undefined' && body instanceof FormData;
    const csrfToken = STATE_CHANGING_METHODS.has(upperMethod)
      ? readCsrfTokenFromCookies()
      : null;

    let response: Response;
    try {
      response = await fetch(`${baseUrl}${path}`, {
        ...rest,
        method: upperMethod,
        // HttpOnly cookie authentication across all API calls.
        credentials,
        headers: {
          ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
          Accept: 'application/json',
          ...(csrfToken ? { [CSRF_HEADER_NAME]: csrfToken } : {}),
          ...headers,
        },
        body:
          body === undefined
            ? undefined
            : isFormData
              ? (body as FormData)
              : JSON.stringify(body),
      });
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        throw error;
      }
      throw new ApiError(
        'Network request failed. Check your connection and try again.',
        0,
        error,
        { code: 'NETWORK_ERROR', isNetworkError: true },
      );
    }

    const responseCsrf = response.headers.get(CSRF_HEADER_NAME);
    if (responseCsrf) {
      setCsrfToken(responseCsrf);
    }

    if (!response.ok) {
      let errorDetails: unknown;
      try {
        errorDetails = await response.json();
      } catch {
        errorDetails = await response.text().catch(() => undefined);
      }

      if (response.status === 401) {
        notifyUnauthorized();
      }

      const normalized = normalizeApiErrorPayload(
        response.status,
        errorDetails,
      );
      throw new ApiError(normalized.message, response.status, errorDetails, {
        code: normalized.code,
      });
    }

    return response;
  }

  async function request<T>(
    path: string,
    options: RequestOptions = {},
  ): Promise<T> {
    const response = await executeFetch(path, options);
    if (response.status === 204) {
      return undefined as T;
    }
    return (await response.json()) as T;
  }

  return {
    get: <T>(path: string, options?: RequestOptions) =>
      request<T>(path, { ...options, method: 'GET' }),
    post: <T>(path: string, body?: unknown, options?: RequestOptions) =>
      request<T>(path, { ...options, method: 'POST', body }),
    patch: <T>(path: string, body?: unknown, options?: RequestOptions) =>
      request<T>(path, { ...options, method: 'PATCH', body }),
    delete: <T>(path: string, options?: RequestOptions) =>
      request<T>(path, { ...options, method: 'DELETE' }),
    downloadBlob: async (path: string, options?: RequestOptions) => {
      const response = await executeFetch(path, {
        ...options,
        method: 'GET',
        headers: {
          Accept: '*/*',
          ...options?.headers,
        },
      });
      return response.blob();
    },
  };
}

export const apiClient = createApiClient();
