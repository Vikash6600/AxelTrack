import { createQueue, sendInTripOrder } from '../../mobile/src/utils/fleetSync';
import type { FleetState } from '../types/fleet';
import { isSupabaseConfigured, supabaseUrl } from './supabaseClient';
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
  | 'UPDATE_TRIP'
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
  for (const listener of backendListeners) listener();
}

export function isApiConfigured(overrideBaseUrl?: string): boolean {
  if (overrideBaseUrl?.trim()) return true;
  if (isSupabaseConfigured && activeSupabaseCtx) return true;
  return Boolean(getApiBaseUrl().trim());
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

const memory = new Map<string, string>();
const storage = () => typeof window === 'undefined' ? {
  getItem: (key: string) => memory.get(key) ?? null,
  setItem: (key: string, value: string) => memory.set(key, value),
} : window.localStorage;

export function getPendingOutboxCount(override?: string): number {
  return JSON.parse(storage().getItem(queueKey(target(override).scope)) ?? '[]').length;
}
function target(override?: string) {
  const ctx = !override && isSupabaseConfigured ? activeSupabaseCtx : null;
  const url = (override ?? getApiBaseUrl()).trim().replace(/\/+$/, '');
  const scope = ctx ? JSON.stringify([supabaseUrl, ctx.orgId, ctx.userId]) : url ? 'api:' + url : 'demo';
  return { ctx, url, scope };
}

export const fleetScope = () => target().scope;
const queueKey = (scope: string) => OUTBOX_STORAGE_KEY + ':' + scope;

export const sync = createQueue<QueuedMutation>({
  current: fleetScope,
  read: async scope => storage().getItem(queueKey(scope)),
  write: async (scope, data) => { storage().setItem(queueKey(scope), data); },
  async send({ctx, url, scope}, items) {
    if (!ctx) {
      const result = await requestJson<{ receipts: {ok: boolean; client_mutation_id: string}[] }>(
        url, '/api/sync/batch', {method: 'POST', body: JSON.stringify({ mutations: items })}
      );
      return result.receipts.filter(r => r.ok).map(r => r.client_mutation_id);
    }
    return sendInTripOrder(items, () => fleetScope() === scope, item =>
      executeSupabaseMutation(ctx, item.action_type, item.payload, item.client_mutation_id)
    );
  },
});

export async function dispatchMutationRemote(
  action_type: SyncActionType, payload: Record<string, unknown>,
  client_mutation_id = createMutationId(), override?: string
) {
  const destination = target(override);
  if (!destination.ctx && !destination.url) return false;
  return sync.enqueue(destination, {
    action_type, payload, client_mutation_id, queued_at: new Date().toISOString(),
  });
}

export async function flushOutboxRemote(override?: string) {
  return sync.flush(target(override));
}

export async function resetDemoRemote(override?: string) {
  const {ctx, url, scope} = target(override);
  if (ctx || !url) return false;
  try {
    await requestJson(url, '/api/reset-demo', { method: 'POST' });
    storage().setItem(queueKey(scope), '[]');
    return true;
  } catch {
    return false;
  }
}
