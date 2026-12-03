import { parseFeed } from './feed.js';
import { elapsedHours, isBefore, instant } from './dates.js';

export const CACHE_KEY = 'ceraInventoryV1';
export const SAVED_KEY = 'ceraSavedV1';

export async function readCache(storage) {
  const value = (await storage.get(CACHE_KEY))[CACHE_KEY];
  if (!value) return null;
  if (value.version !== 1) throw new Error('Unsupported local cache version');
  const feed = parseFeed(JSON.stringify(value.feed));
  instant(value.receivedAt);
  return { version: 1, feed, receivedAt: value.receivedAt, origin: value.origin === 'download' ? 'download' : 'local_import' };
}

export function cacheHealth(cache, now = new Date().toISOString()) {
  if (!cache) return { state: 'empty', sourceAgeHours: null, deliveryAgeHours: null };
  const sourceAgeHours = cache.feed.health.sourceCheckedAt ? elapsedHours(cache.feed.health.sourceCheckedAt, now) : null;
  const deliveryAgeHours = elapsedHours(cache.receivedAt, now);
  return { state: deliveryAgeHours < 0 || deliveryAgeHours >= 24 ? 'stale_delivery' : 'cached', sourceAgeHours, deliveryAgeHours, degraded: cache.feed.health.status === 'degraded' };
}

// All cache writes must be owned by one extension worker. Validation completes
// before this one-key replacement; failed reads/parses/downloads cannot clear it.
export async function acceptFeed(body, { storage, receivedAt = new Date().toISOString(), origin = 'local_import' }) {
  const feed = parseFeed(body);
  instant(receivedAt);
  if (isBefore(receivedAt, feed.generatedAt)) throw new Error('Feed generation is in the future');
  const previous = await readCache(storage);
  if (previous && isBefore(feed.generatedAt, previous.feed.generatedAt)) throw new Error('Refusing an older inventory generation');
  if (previous?.feed.snapshotId === feed.snapshotId && JSON.stringify(previous.feed.offers) !== JSON.stringify(feed.offers)) throw new Error('Snapshot identity reused for different offers');
  const cache = { version: 1, feed, receivedAt, origin: origin === 'download' ? 'download' : 'local_import' };
  await storage.set({ [CACHE_KEY]: cache });
  return cache;
}

export async function readSaved(storage) {
  const value = (await storage.get(SAVED_KEY))[SAVED_KEY] ?? [];
  if (!Array.isArray(value) || value.length > 5000 || value.some((id) => typeof id !== 'string' || id.length > 160 || !/^[a-zA-Z0-9][a-zA-Z0-9._:-]*$/.test(id))) throw new Error('Invalid saved-offer references');
  return [...new Set(value)];
}

export async function setSaved(storage, id, saved) {
  if (typeof id !== 'string' || id.length > 160 || !/^[a-zA-Z0-9][a-zA-Z0-9._:-]*$/.test(id) || typeof saved !== 'boolean') throw new Error('Invalid saved-offer change');
  const ids = new Set(await readSaved(storage));
  if (saved) ids.add(id); else ids.delete(id);
  if (ids.size > 5000) throw new Error('Saved-offer limit reached');
  await storage.set({ [SAVED_KEY]: [...ids] });
  return [...ids];
}

export async function forgetSaved(storage) {
  // Only this project's saved references, never browser-wide browsing data.
  await storage.set({ [SAVED_KEY]: [] });
}
