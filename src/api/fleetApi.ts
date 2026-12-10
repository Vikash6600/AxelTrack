import type { FleetState } from '../types/fleet';
import { isSupabaseConfigured } from './supabaseClient';
import {
  executeSupabaseMutation,
  fetchSupabaseSnapshot,
  type SupabaseOrgContext,
} from './supabaseFleet';

export interface BackendPreferences {
  theme_mode: 'light' | 'dark' | 'system';
  home_sections: {
    heroMileage: boolean;
    quickActions: boolean;
    fleetLorries: boolean;
    needsAction: boolean;
    lastHandover: boolean;
  };
}

export type SyncActionType =
  | 'ADD_VEHICLE'
  | 'UPDATE_VEHICLE'
  | 'ADD_ROUTE'
  | 'UPDATE_ROUTE'
  | 'DELETE_ROUTE'
  | 'ADD_DRIVER'
  | 'UPDATE_DRIVER'
  | 'LOG_HANDOVER_TRIP'
  | 'REPLACE_TIRES'
  | 'UPDATE_TIRE_TARGET'
  | 'LOG_OIL_SERVICE'
  | 'UPDATE_OIL_INTERVAL'
  | 'UPDATE_PREFERENCES';

export interface QueuedMutation {
  client_mutation_id: string;
  action_type: SyncActionType;
  payload: Record<string, unknown>;
  queued_at: string;
}

const API_URL_STORAGE_KEY = 'axlepulse_api_url_v1';
const OUTBOX_STORAGE_KEY = 'axlepulse_web_outbox_v1';

let activeSupabaseCtx: SupabaseOrgContext | null = null;
const backendListeners = new Set<() => void>();

export function setActiveSupabaseContext(ctx: SupabaseOrgContext | null): void {
  activeSupabaseCtx = ctx;
  for (const listener of backendListeners) listener();
}

export function getActiveSupabaseContext(): SupabaseOrgContext | null {
  return activeSupabaseCtx;
}

export function subscribeBackendContext(listener: () => void): () => void {
  backendListeners.add(listener);
  return () => backendListeners.delete(listener);
}

export function createMutationId(prefix = 'mut'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function getApiBaseUrl(): string {
  const envUrl =
    (typeof import.meta !== 'undefined' &&
      (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_API_URL) ||
    '';
  if (envUrl.trim()) return envUrl.trim().replace(/\/+$/, '');

  if (typeof window !== 'undefined') {
    try {
      const stored = window.localStorage.getItem(API_URL_STORAGE_KEY);
      if (stored && stored.trim()) return stored.trim().replace(/\/+$/, '');
    } catch {
      // Ignore storage access errors
    }
  }
  return '';
}

export function setApiBaseUrl(url: string): void {
  if (typeof window === 'undefined') return;
  try {
    const clean = url.trim().replace(/\/+$/, '');
    if (clean) {
      window.localStorage.setItem(API_URL_STORAGE_KEY, clean);
    } else {
      window.localStorage.removeItem(API_URL_STORAGE_KEY);
    }
  } catch {
    // Ignore storage error
  }
}

export function isApiConfigured(overrideBaseUrl?: string): boolean {
  if (overrideBaseUrl?.trim()) return true;
  if (isSupabaseConfigured && activeSupabaseCtx) return true;
  return Boolean(getApiBaseUrl().trim());
}

function loadOutbox(): QueuedMutation[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(OUTBOX_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveOutbox(items: QueuedMutation[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(OUTBOX_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota error
  }
}

export function getPendingOutboxCount(): number {
  return loadOutbox().length;
}

async function requestJson<T>(
  baseUrl: string,
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      'X-Client-Platform': 'web',
      ...(options.headers ?? {}),
    },
  });
  const json = await response.json().catch(() => ({}));
  if (!response.ok || json?.ok === false) {
    throw new Error(json?.error?.message || `HTTP ${response.status}`);
  }
  return json as T;
}

export async function fetchSnapshotRemote(overrideBaseUrl?: string): Promise<{
  data: FleetState;
  preferences?: BackendPreferences;
} | null> {
  if (!overrideBaseUrl && isSupabaseConfigured && activeSupabaseCtx) {
    return fetchSupabaseSnapshot(activeSupabaseCtx);
  }
  const baseUrl = (overrideBaseUrl ?? getApiBaseUrl()).trim();
  if (!baseUrl) return null;
  return requestJson<{ data: FleetState; preferences?: BackendPreferences }>(
    baseUrl,
    '/api/fleet/snapshot'
  );
}

export async function dispatchMutationRemote(
  action_type: SyncActionType,
  payload: Record<string, unknown>,
  client_mutation_id = createMutationId(),
  overrideBaseUrl?: string
): Promise<boolean> {
  const useSupabase = !overrideBaseUrl && isSupabaseConfigured && activeSupabaseCtx;
  const baseUrl = (overrideBaseUrl ?? getApiBaseUrl()).trim();
  if (!useSupabase && !baseUrl) return false;

  const entry: QueuedMutation = {
    client_mutation_id,
    action_type,
    payload,
    queued_at: new Date().toISOString(),
  };

  try {
    if (useSupabase && activeSupabaseCtx) {
      await executeSupabaseMutation(
        activeSupabaseCtx,
        entry.action_type,
        entry.payload,
        entry.client_mutation_id
      );
    } else {
      await executeSingleRemote(baseUrl, entry);
    }
    await flushOutboxRemote(overrideBaseUrl);
    return true;
  } catch {
    const outbox = loadOutbox();
    saveOutbox([...outbox, entry]);
    return false;
  }
}

async function executeSingleRemote(baseUrl: string, item: QueuedMutation): Promise<void> {
  const headers = { 'Idempotency-Key': item.client_mutation_id };
  const p = item.payload;
  switch (item.action_type) {
    case 'ADD_VEHICLE':
      await requestJson(baseUrl, '/api/vehicles', { method: 'POST', headers, body: JSON.stringify(p) });
      return;
    case 'UPDATE_VEHICLE':
      await requestJson(
        baseUrl,
        `/api/vehicles/${encodeURIComponent(String(p.vehicleId))}`,
        { method: 'PATCH', headers, body: JSON.stringify(p.patch ?? p) }
      );
      return;
    case 'ADD_ROUTE':
      await requestJson(baseUrl, '/api/routes', { method: 'POST', headers, body: JSON.stringify(p) });
      return;
    case 'UPDATE_ROUTE':
      await requestJson(
        baseUrl,
        `/api/routes/${encodeURIComponent(String(p.routeId))}`,
        { method: 'PATCH', headers, body: JSON.stringify(p) }
      );
      return;
    case 'DELETE_ROUTE':
      await requestJson(
        baseUrl,
        `/api/routes/${encodeURIComponent(String(p.routeId))}`,
        { method: 'DELETE', headers }
      );
      return;
    case 'ADD_DRIVER':
      await requestJson(baseUrl, '/api/drivers', { method: 'POST', headers, body: JSON.stringify(p) });
      return;
    case 'UPDATE_DRIVER':
      await requestJson(
        baseUrl,
        `/api/drivers/${encodeURIComponent(String(p.driverId))}`,
        { method: 'PATCH', headers, body: JSON.stringify(p) }
      );
      return;
    case 'LOG_HANDOVER_TRIP':
      await requestJson(baseUrl, '/api/trips/handover', {
        method: 'POST',
        headers,
        body: JSON.stringify(p),
      });
      return;
    case 'REPLACE_TIRES':
      await requestJson(baseUrl, '/api/tires/replace', {
        method: 'POST',
        headers,
        body: JSON.stringify(p),
      });
      return;
    case 'UPDATE_TIRE_TARGET':
      await requestJson(baseUrl, '/api/tires/target', {
        method: 'PATCH',
        headers,
        body: JSON.stringify(p),
      });
      return;
    case 'LOG_OIL_SERVICE':
      await requestJson(baseUrl, '/api/oils/service', {
        method: 'POST',
        headers,
        body: JSON.stringify(p),
      });
      return;
    case 'UPDATE_OIL_INTERVAL':
      await requestJson(
        baseUrl,
        `/api/oils/${encodeURIComponent(String(p.serviceId))}/interval`,
        { method: 'PATCH', headers, body: JSON.stringify({ interval_km: p.interval_km }) }
      );
      return;
    case 'UPDATE_PREFERENCES':
      await requestJson(baseUrl, '/api/preferences', {
        method: 'PATCH',
        headers,
        body: JSON.stringify(p),
      });
      return;
  }
}

export async function flushOutboxRemote(overrideBaseUrl?: string): Promise<{
  flushed: number;
  remaining: number;
}> {
  const useSupabase = !overrideBaseUrl && isSupabaseConfigured && activeSupabaseCtx;
  const baseUrl = (overrideBaseUrl ?? getApiBaseUrl()).trim();
  const queue = loadOutbox();
  if ((!useSupabase && !baseUrl) || queue.length === 0) {
    return { flushed: 0, remaining: queue.length };
  }

  if (useSupabase && activeSupabaseCtx) {
    const succeeded = new Set<string>();
    for (const item of queue) {
      try {
        await executeSupabaseMutation(
          activeSupabaseCtx,
          item.action_type,
          item.payload,
          item.client_mutation_id
        );
        succeeded.add(item.client_mutation_id);
      } catch {
        break;
      }
    }
    const remaining = queue.filter((q) => !succeeded.has(q.client_mutation_id));
    saveOutbox(remaining);
    return { flushed: succeeded.size, remaining: remaining.length };
  }

  try {
    const res = await requestJson<{
      receipts: Array<{ client_mutation_id: string; ok: boolean }>;
    }>(baseUrl, '/api/sync/batch', {
      method: 'POST',
      body: JSON.stringify({ mutations: queue }),
    });
    const succeededIds = new Set(
      (res.receipts ?? []).filter((r) => r.ok).map((r) => r.client_mutation_id)
    );
    const remaining = queue.filter((q) => !succeededIds.has(q.client_mutation_id));
    saveOutbox(remaining);
    return { flushed: succeededIds.size, remaining: remaining.length };
  } catch {
    return { flushed: 0, remaining: queue.length };
  }
}

export async function resetDemoRemote(overrideBaseUrl?: string): Promise<boolean> {
  const baseUrl = (overrideBaseUrl ?? getApiBaseUrl()).trim();
  if (!baseUrl) return false;
  try {
    await requestJson(baseUrl, '/api/reset-demo', { method: 'POST' });
    saveOutbox([]);
    return true;
  } catch {
    return false;
  }
}
