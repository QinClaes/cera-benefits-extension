import { mkdir, open, rename, unlink } from 'node:fs/promises';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { parseFeed } from '../lib/feed.js';

const MAX_SNAPSHOT_BYTES = 64 * 1024 * 1024;

async function boundedRead(path, maxBytes) {
  const handle = await open(path, 'r');
  try {
    if ((await handle.stat()).size > maxBytes) throw new RangeError('Stored snapshot exceeds limit');
    return await handle.readFile('utf8');
  } finally { await handle.close(); }
}

async function atomicJson(directory, name, value) {
  const body = JSON.stringify(value, null, 2) + '\n';
  if (Buffer.byteLength(body) > MAX_SNAPSHOT_BYTES) throw new RangeError('Snapshot exceeds storage limit');
  const temporary = join(directory, `.pending-${randomUUID()}`);
  const handle = await open(temporary, 'wx', 0o600);
  try {
    await handle.writeFile(body);
    await handle.sync();
    await handle.close();
    await rename(temporary, join(directory, name));
  } catch (error) {
    await handle.close().catch(() => {});
    await unlink(temporary).catch(() => {});
    throw error;
  }
}

export async function readCurrent(directory) {
  let text;
  try { text = await boundedRead(join(directory, 'current.json'), 4096); }
  catch (error) { if (error.code === 'ENOENT') return null; throw error; }
  const pointer = JSON.parse(text);
  if (!/^snapshot-[a-f\d-]{36}\.json$/.test(pointer.file)) throw new Error('Invalid snapshot pointer');
  const snapshot = JSON.parse(await boundedRead(join(directory, pointer.file), MAX_SNAPSHOT_BYTES));
  parseFeed(JSON.stringify(snapshot.inventory?.feed));
  return snapshot;
}

export async function withStore(directory, operation) {
  await mkdir(directory, { recursive: true, mode: 0o700 });
  const lockPath = join(directory, 'writer.lock');
  let lock;
  let committed = false;
  try { lock = await open(lockPath, 'wx', 0o600); }
  catch (error) {
    if (error.code === 'EEXIST') throw new Error('Ingestion already locked. Inspect writer.lock; do not automatically break a possibly live writer.');
    throw error;
  }
  try {
    await lock.writeFile(JSON.stringify({ pid: process.pid, startedAt: new Date().toISOString() }));
    const result = await operation({
      read: () => readCurrent(directory),
      commit: async (snapshot) => {
        if (committed) throw new Error('Only one snapshot may be committed per run');
        parseFeed(JSON.stringify(snapshot.inventory?.feed));
        const file = `snapshot-${randomUUID()}.json`;
        // Write all source evidence first, then atomically point at that complete generation.
        await atomicJson(directory, file, snapshot);
        await atomicJson(directory, 'current.json', { file });
        committed = true;
        return file;
      },
    });
    await atomicJson(directory, 'last-attempt.json', { checkedAt: new Date().toISOString(), status: 'success', committed }).catch(() => {});
    return result;
  } catch (error) {
    await atomicJson(directory, 'last-attempt.json', { checkedAt: new Date().toISOString(), status: 'failed', reason: String(error.message).slice(0, 1000), committed, lastGoodPreserved: !committed }).catch(() => {});
    throw error;
  } finally {
    await lock.close();
    await unlink(lockPath);
  }
}
