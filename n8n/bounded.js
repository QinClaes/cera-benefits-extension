// Live Cera storage uses three preallocated slots. Historical snapshots are
// preserved separately; no scheduled insert or delete can grow that history.
export const LIVE_TABLE_ID = 'x0MASEJ6JQMvC7WT';
export const LIVE_SNAPSHOT_BYTES = 4 * 1024 * 1024;
export const LEASE_MS = 20 * 60 * 1000;

export function planLiveRun(rows, executionId, now = new Date().toISOString()) {
  if (!/^[\w-]+$/.test(String(executionId))) throw new Error('Invalid execution identity');
  const lease = rows.filter(r => r.slot === 'lease');
  const slots = rows.filter(r => ['A', 'B', 'C'].includes(r.slot));
  if (rows.length !== 4 || lease.length !== 1 || slots.length !== 3 || new Set(slots.map(r => r.slot)).size !== 3) throw new Error('Invalid Cera slot layout');
  if (!Number.isFinite(Date.parse(now)) || !Number.isFinite(Date.parse(lease[0].lease_until))) throw new Error('Invalid lease clock');
  if (lease[0].lease_token !== `cera:${executionId}` || lease[0].lease_until !== new Date(Date.parse(now) + LEASE_MS).toISOString()) throw new Error('Cera lease ownership lost');
  for (const row of slots) {
    if (!row.snapshot_json && !row.generation_started_at) continue;
    const snapshot = JSON.parse(row.snapshot_json);
    if (!snapshot.inventory?.feed || !Number.isFinite(Date.parse(row.generation_started_at))) throw new Error('Invalid Cera slot');
  }
  const ordered = [...slots].sort((a, b) => a.generation_started_at.localeCompare(b.generation_started_at));
  const latest = ordered.at(-1);
  if (!latest.snapshot_json) throw new Error('Cera live storage needs a validated seed');
  return {
    startedAt: now, previous: JSON.parse(latest.snapshot_json), responses: [],
    leaseToken: `cera:${executionId}`, leaseUntil: new Date(Date.parse(now) + LEASE_MS).toISOString(),
    leaseId: lease[0].id, slotId: ordered[0].id, slotGeneration: ordered[0].generation_started_at,
  };
}

export function prepareLiveCommit(result, plan, now = new Date().toISOString()) {
  if (!result.done || result.skipped || typeof result.snapshot_json !== 'string') throw new Error('No complete generation');
  if (!Number.isFinite(Date.parse(now)) || Date.parse(now) >= Date.parse(plan.leaseUntil) - 60_000) throw new Error('Cera lease expired before commit');
  if (new TextEncoder().encode(result.snapshot_json).byteLength > LIVE_SNAPSHOT_BYTES) throw new Error('Cera live snapshot exceeds 4 MiB slot budget');
  if (result.generation_started_at !== plan.startedAt || (plan.slotGeneration && result.generation_started_at <= plan.slotGeneration)) throw new Error('Cera generation ordering violation');
  const snapshot = JSON.parse(result.snapshot_json);
  if (snapshot.storageVersion !== 2 || !snapshot.inventory?.feed) throw new Error('Invalid complete snapshot');
  return { ...result, slotId: plan.slotId, slotGeneration: plan.slotGeneration };
}
