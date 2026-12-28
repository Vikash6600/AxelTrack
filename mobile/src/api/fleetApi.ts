import { createQueue, sendInTripOrder } from '../utils/fleetSync';
import AsyncStorage from '@react-native-async-storage/async-storage';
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

const API_URL_STORAGE_KEY = 'axlepulse_mobile_api_url_v1';
const OUTBOX_STORAGE_KEY = 'axlepulse_mobile_outbox_v1';

let cachedRuntimeUrl = '';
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

export function createMutationId(prefix = 'mob'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}

export function getApiBaseUrl(): string {
  const envUrl =
    (typeof process !== 'undefined' && process.env?.EXPO_PUBLIC_API_URL) || '';
  if (envUrl.trim()) return envUrl.trim().replace(/\/+$/, '');
  return cachedRuntimeUrl;
}

export async function hydrateApiBaseUrl(): Promise<string> {
  if (getApiBaseUrl()) return getApiBaseUrl();
  try {
    const saved = await AsyncStorage.getItem(API_URL_STORAGE_KEY);
    if (saved && saved.trim()) {
      cachedRuntimeUrl = saved.trim().replace(/\/+$/, '');
    }
  } catch {
    // Ignore storage read error
  }
  return cachedRuntimeUrl;
}

export async function setApiBaseUrl(url: string): Promise<void> {
  const clean = url.trim().replace(/\/+$/, '');
  cachedRuntimeUrl = clean;
  try {
    if (clean) {
      await AsyncStorage.setItem(API_URL_STORAGE_KEY, clean);
    } else {
      await AsyncStorage.removeItem(API_URL_STORAGE_KEY);
    }
  } catch {
    // Ignore storage error
  }
  for (const listener of backendListeners) listener();
}

export function isApiConfigured(): boolean {
  if (isSupabaseConfigured && activeSupabaseCtx) return true;
  return Boolean(getApiBaseUrl());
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
      'X-Client-Platform': 'mobile',
      ...(options.headers ?? {}),
    },
  });
  const json = await response.json().catch(() => ({}));
  if (!response.ok || json?.ok === false) {
    throw new Error(json?.error?.message || `HTTP ${response.status}`);
  }
  return json as T;
}

export async function fetchSnapshotRemote(): Promise<{
  data: FleetState;
  preferences?: BackendPreferences;
} | null> {
  if (isSupabaseConfigured && activeSupabaseCtx) {
    return fetchSupabaseSnapshot(activeSupabaseCtx);
  }
  const baseUrl = await hydrateApiBaseUrl();
  if (!baseUrl) return null;
  return requestJson<{ data: FleetState; preferences?: BackendPreferences }>(
    baseUrl,
    '/api/fleet/snapshot'
  );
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
  read: async scope => AsyncStorage.getItem(queueKey(scope)),
  write: async (scope, data) => { await AsyncStorage.setItem(queueKey(scope), data); },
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
    await AsyncStorage.setItem(queueKey(scope), '[]');
    return true;
  } catch {
    return false;
  }
}
