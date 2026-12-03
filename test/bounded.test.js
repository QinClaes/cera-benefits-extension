import test from 'node:test';
import assert from 'node:assert/strict';
import { planLiveRun, prepareLiveCommit, LIVE_SNAPSHOT_BYTES, LEASE_MS } from '../n8n/bounded.js';

const now = '2026-12-03T21:00:00.000Z';
const snapshot = JSON.stringify({ storageVersion: 2, inventory: { feed: { offers: [] } } });
const rows = () => [
  { id: 1, slot: 'lease', lease_token: 'cera:1467', lease_until: new Date(Date.parse(now) + LEASE_MS).toISOString() },
  { id: 2, slot: 'A', generation_started_at: '2026-12-01T00:00:00.000Z', snapshot_json: snapshot },
  { id: 3, slot: 'B', generation_started_at: '', snapshot_json: '' },
  { id: 4, slot: 'C', generation_started_at: '', snapshot_json: '' },
];
test('live storage rotates only the oldest of three fixed slots and retains previous state', () => {
  const plan = planLiveRun(rows(), '1467', now);
  assert.equal(plan.slotId, 3);
  assert.equal(plan.previous.storageVersion, 2);
  assert.equal(Date.parse(plan.leaseUntil) - Date.parse(now), LEASE_MS);
  const next = prepareLiveCommit({ done: true, generation_started_at: now, snapshot_json: snapshot }, plan, now);
  assert.equal(next.slotGeneration, '');
  const full = rows();
  full[2] = { ...full[2], generation_started_at: '2026-12-02T00:00:00.000Z', snapshot_json: snapshot };
  full[3] = { ...full[3], generation_started_at: '2026-12-03T00:00:00.000Z', snapshot_json: snapshot };
  assert.equal(planLiveRun(full, '1467', now).slotId, 2);
});
test('live storage fails closed for corrupt layouts, oversized candidates, expired leases and rollback', () => {
  assert.throws(() => planLiveRun(rows().slice(1), '1', now));
  const corrupt = rows(); corrupt[1].snapshot_json = '{}';
  assert.throws(() => planLiveRun(corrupt, '1', now));
  assert.throws(() => planLiveRun(rows(), 'other-execution', now), /ownership/);
  const plan = planLiveRun(rows(), '1467', now);
  const result = { done: true, generation_started_at: now, snapshot_json: snapshot };
  assert.throws(() => prepareLiveCommit(result, plan, plan.leaseUntil));
  assert.throws(() => prepareLiveCommit({ ...result, snapshot_json: 'x'.repeat(LIVE_SNAPSHOT_BYTES + 1) }, plan, now));
  assert.throws(() => prepareLiveCommit({ ...result, generation_started_at: '2026-12-01T00:00:00.000Z' }, plan, now));
  assert.throws(() => prepareLiveCommit({ ...result, skipped: true }, plan, now));
});
