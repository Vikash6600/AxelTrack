import { expect, it } from 'vitest';
import { createQueue, latestTrip, sendInTripOrder, validDate } from '../../mobile/src/utils/fleetSync';

it('selects the last handover by calendar date and handles empty fleets', () => {
  expect(latestTrip([])).toBeUndefined();
  const recent = {completed_at:'2026-12-14'};
  expect(latestTrip([{completed_at:'2026-01-01'}, recent])).toBe(recent);
  expect(validDate('')).toBe(false);
  expect(validDate('2026-02-31')).toBe(false);
  expect(validDate('2024-02-29')).toBe(true);
});

it('retains rejected edits and safely drains independent records in the same account', async () => {
  const storage = new Map<string,string>();
  let current = 'a';
  const target = {scope:'a', ctx:{userId:'test',orgId:'fleet'},url:''};
  const queue = createQueue({
    current: () => current,
    read: async key => storage.get(key) ?? null,
    write: async (key,value) => { storage.set(key,value); },
    send: async (_,items) => items.map(i=>i.client_mutation_id).filter(id=>id !== 'failed'),
  });
  await Promise.all(['failed','second','third'].map(id => queue.enqueue(target,
    {action_type:'ADD_DRIVER', payload:{}, client_mutation_id:id})));
  expect(JSON.parse(storage.get('a')!)).toEqual([expect.objectContaining({client_mutation_id:'failed'})]);
  expect(queue.status()).toContain('1 pending');
  current = 'b';
  expect(queue.status()).toBe('');
  expect(await queue.flush(target)).toEqual({flushed:0,remaining:1});
  expect(storage.has('b')).toBe(false);
});

it('keeps unsent work if storage becomes unreadable', async () => {
  const queue = createQueue({
    current: () => 'fleet',
    read: async () => '{',
    write: async () => { throw Error('must not overwrite'); },
    send: async () => [],
  });
  expect((await queue.flush({scope:'fleet',ctx:null,url:'local'})).remaining).toBeGreaterThan(0);
  expect(queue.status()).toContain('Cannot read');
});

it('keeps newer trip changes queued behind a failure while syncing other trips', async () => {
  const items = ['A', 'A', 'B'].map((trip_id, i) => ({
    action_type: 'UPDATE_TRIP', client_mutation_id: String(i), payload: { trip_id },
  }));
  const calls: string[] = [];
  const applied = await sendInTripOrder(items, () => true, async item => {
    calls.push(item.client_mutation_id);
    if (item === items[0]) throw new Error('temporary failure');
  });
  expect(calls).toEqual(['0', '2']);
  expect(applied).toEqual(['2']);
  expect(await sendInTripOrder(items.slice(0, 2), () => true, async () => {})).toEqual(['0', '1']);
});
