import type { NexoraDatabase } from '../types';
import { validateApiBaseUrl, validateRelativeApiPath } from './domainLogic';

export interface HttpAdapterConfig {
  getAccessToken?: () => string | null;
  getTenantId?: () => string | null;
  timeoutMs?: number;
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

const TENANT_ID_PATTERN = /^[A-Za-z0-9._-]{1,64}$/;

let adapterConfig: HttpAdapterConfig = {
  timeoutMs: 15_000,
};

export function configureHttpAdapter(config: HttpAdapterConfig): void {
  adapterConfig = { ...adapterConfig, ...config };
}

/**
 * Validated REST HTTP Adapter ready to connect to a real Nexora backend.
 * Enforces HTTPS (except localhost), strict relative paths, timeout cancellation
 * even when callers supply an AbortSignal, safe Bearer/tenant headers, and JSON checks.
 *
 * NOTE: The backend MUST independently verify the JWT signature/claims and derive
 * tenant scope from the verified token — never trust `X-Tenant-Id` alone.
 */
export function getApiBaseUrl(): string | null {
  return validateApiBaseUrl(import.meta.env.VITE_API_BASE_URL);
}

export async function httpRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) {
    throw new ApiError(0, 'VITE_API_BASE_URL is missing or insecure (HTTPS required outside localhost).');
  }

  const safePath = validateRelativeApiPath(path);
  const controller = new AbortController();
  const timeoutMs = Math.max(1_000, Math.min(120_000, adapterConfig.timeoutMs ?? 15_000));
  const timer = globalThis.setTimeout(() => controller.abort(new Error('Request timed out.')), timeoutMs);

  const callerSignal = options.signal;
  const onCallerAbort = () => controller.abort(callerSignal?.reason);
  if (callerSignal) {
    if (callerSignal.aborted) {
      controller.abort(callerSignal.reason);
    } else {
      callerSignal.addEventListener('abort', onCallerAbort, { once: true });
    }
  }

  const rawToken = adapterConfig.getAccessToken?.() ?? null;
  const rawTenantId = adapterConfig.getTenantId?.() ?? null;

  try {
    const headers = new Headers(options.headers);
    if (!headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    if (!headers.has('Accept')) {
      headers.set('Accept', 'application/json');
    }

    if (rawToken) {
      const token = rawToken.trim();
      if (/[\r\n\s]/.test(token)) {
        throw new ApiError(0, 'Invalid access token format.');
      }
      headers.set('Authorization', `Bearer ${token}`);
    }

    if (rawTenantId) {
      const tenantId = rawTenantId.trim();
      if (!TENANT_ID_PATTERN.test(tenantId)) {
        throw new ApiError(0, 'Invalid tenant identifier format.');
      }
      headers.set('X-Tenant-Id', tenantId);
    }

    const res = await fetch(`${baseUrl}${safePath}`, {
      ...options,
      credentials: options.credentials ?? 'same-origin',
      signal: controller.signal,
      headers,
    });

    if (!res.ok) {
      const bodyText = await res.text().catch(() => '');
      throw new ApiError(res.status, bodyText || res.statusText || 'Request failed');
    }

    if (res.status === 204) {
      return undefined as T;
    }

    const contentType = res.headers.get('content-type') ?? '';
    if (!contentType.includes('application/json')) {
      throw new ApiError(res.status, 'Expected JSON response from API.');
    }

    return (await res.json()) as T;
  } finally {
    globalThis.clearTimeout(timer);
    if (callerSignal) {
      callerSignal.removeEventListener('abort', onCallerAbort);
    }
  }
}

export async function fetchRemoteSnapshot(): Promise<NexoraDatabase> {
  return httpRequest<NexoraDatabase>('/workspace/snapshot');
}
