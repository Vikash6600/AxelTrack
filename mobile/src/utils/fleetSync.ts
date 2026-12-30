// Shared by Vite and Expo. Keep the persistence and transport adapters platform-specific.
type Entry = { client_mutation_id: string; action_type: string; payload: Record<string, unknown> };
type Target = { scope: string; url: string; ctx: { orgId: string; userId: string } | null };

export function createQueue<T extends Entry>(options: {
  read: (key: string) => Promise<string | null>;
  write: (key: string, data: string) => Promise<void>;
  send: (target: Target, entries: T[]) => Promise<string[]>;
  current: () => string;
}) {
  const listeners = new Set<() => void>();
  const retries = new Set<() => void>();
  const messages = new Map<string, string>();
  let revision = 0;
  let writes = Promise.resolve();
  let requests = Promise.resolve();

  // Serialize read-modify-write operations without holding up new writes during network I/O.
  function serialize<R>(fn: () => Promise<R>, network = false) {
    const task = (network ? requests : writes).then(fn);
    const next = task.then(() => {}, () => {});
    if (network) requests = next;
    else writes = next;
    return task;
  }

  function report(scope: string, message: string) {
    messages.set(scope, message);
    listeners.forEach(listener => listener());
  }

  async function read(scope: string): Promise<T[]> {
    const raw = await options.read(scope);
    if (raw === null) return [];
    const queue = JSON.parse(raw);
    if (!Array.isArray(queue)) throw new Error('Invalid pending changes');
    return queue;
  }

  function flush(target: Target) {
    const { scope } = target;
    return serialize(async () => {
      let pending = 0;
      try {
        const items = await serialize(() => read(scope));
        pending = items.length;
        if (!pending) return { flushed: 0, remaining: 0 };
        if (target.ctx && options.current() !== scope) return { flushed: 0, remaining: pending };
        const applied = new Set(await options.send(target, items));
        const remaining = await serialize(async () => {
          const latest = await read(scope);
          const rest = latest.filter(item => !applied.has(item.client_mutation_id));
          await options.write(scope, JSON.stringify(rest));
          return rest.length;
        });
        report(scope, remaining ? remaining + ' pending · Sync incomplete' : 'Synced');
        return { flushed: applied.size, remaining };
      } catch {
        report(scope, pending ? 'Offline · ' + pending + ' pending' : 'Cannot read pending changes');
        return { flushed: 0, remaining: pending || 1 };
      }
    }, true);
  }

  async function enqueue(target: Target, item: T) {
    revision++;
    const { scope } = target;
    report(scope, 'Saving…');
    try {
      await serialize(async () => {
        const items = await read(scope);
        if (!items.some(q => q.client_mutation_id === item.client_mutation_id)) {
          await options.write(scope, JSON.stringify([...items, item]));
        }
      });
    } catch {
      report(scope, 'Storage error · Change not queued');
      return false;
    }
    return (await flush(target)).remaining === 0;
  }

  return {
    enqueue, flush, report,
    retry: () => retries.forEach(fn => fn()),
    onRetry(fn: () => void) {
      retries.add(fn);
      return () => { retries.delete(fn); };
    },
    version: () => revision,
    status: () => messages.get(options.current()) ?? '',
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
  };
}

export function validDate(value: string) {
  const date = new Date(value + 'T00:00:00Z');
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !value.startsWith('0000') &&
    Number.isFinite(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}

export function latestTrip<T extends { completed_at: string }>(trips: T[]): T | undefined {
  return trips.reduce<T | undefined>((latest, trip) =>
    !latest || trip.completed_at > latest.completed_at ? trip : latest, undefined);
}

// A failed write must be retried before any newer correction to that same trip.
export async function sendInTripOrder<T extends Entry>(
  items: T[], active: () => boolean, send: (item: T) => Promise<void>
): Promise<string[]> {
  const applied: string[] = [];
  const blocked = new Set<string>();
  for (const item of items) {
    if (!active()) break;
    const id = item.payload.trip_id;
    if (typeof id === 'string' && blocked.has(id)) continue;
    try {
      await send(item);
      applied.push(item.client_mutation_id);
    } catch {
      if (typeof id === 'string') blocked.add(id);
    }
  }
  return applied;
}
