import AsyncStorage from '@react-native-async-storage/async-storage';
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
}

export function isApiConfigured(): boolean {
  if (isSupabaseConfigured && activeSupabaseCtx) return true;
  return Boolean(getApiBaseUrl());
}

async function loadOutbox(): Promise<QueuedMutation[]> {
  try {
    const raw = await AsyncStorage.getItem(OUTBOX_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function saveOutbox(items: QueuedMutation[]): Promise<void> {
  try {
    await AsyncStorage.setItem(OUTBOX_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage error
  }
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

export async function flushOutboxRemote(): Promise<void> {
  const useSupabase = isSupabaseConfigured && activeSupabaseCtx;
  const baseUrl = await hydrateApiBaseUrl();
  const queue = await loadOutbox();
  if ((!useSupabase && !baseUrl) || queue.length === 0) return;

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
    await saveOutbox(queue.filter((q) => !succeeded.has(q.client_mutation_id)));
    return;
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
    await saveOutbox(queue.filter((q) => !succeededIds.has(q.client_mutation_id)));
  } catch {
    // Keep queued offline
  }
}

export async function dispatchMutationRemote(
  action_type: SyncActionType,
  payload: Record<string, unknown>,
  client_mutation_id = createMutationId()
): Promise<boolean> {
  const useSupabase = isSupabaseConfigured && activeSupabaseCtx;
  const baseUrl = await hydrateApiBaseUrl();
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
    await flushOutboxRemote();
    return true;
  } catch {
    const outbox = await loadOutbox();
    await saveOutbox([...outbox, entry]);
    return false;
  }
}

export async function resetDemoRemote(): Promise<boolean> {
  const baseUrl = await hydrateApiBaseUrl();
  if (!baseUrl) return false;
  try {
    await requestJson(baseUrl, '/api/reset-demo', { method: 'POST' });
    await saveOutbox([]);
    return true;
  } catch {
    return false;
  }
}
