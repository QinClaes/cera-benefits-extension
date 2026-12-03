import test from 'node:test';
import assert from 'node:assert/strict';
import { syncFeed, feedEndpoint, SYNC_KEY } from '../lib/sync.js';
import { readCache, CACHE_KEY } from '../lib/cache.js';
import { feedFixture, NOW } from './fixtures.js';
import { MAX_FEED_BYTES } from '../lib/feed.js';

const endpoint = 'https://feed.example/cera.json';
function storageFixture() {
  const data = {};
  return { get: async (key) => ({ [key]: structuredClone(data[key]) }), set: async (value) => Object.assign(data, structuredClone(value)) };
}
const jsonResponse = (body = JSON.stringify(feedFixture()), headers = {}) => new Response(body, { headers: { 'content-type': 'application/json; charset=utf-8', etag: '"synthetic-v1"', ...headers } });

test('feed download is credential-free and carries no visited-page input; 304 cannot renew source age', async () => {
  const storage = storageFixture();
  await syncFeed({ endpoint, storage, now: NOW, fetchImpl: async (url, options) => {
    assert.equal(url, endpoint);
    assert.equal(options.credentials, 'omit');
    assert.equal(options.redirect, 'error');
    assert.equal(options.referrerPolicy, 'no-referrer');
    assert.deepEqual(options.headers, { Accept: 'application/json' });
    return jsonResponse();
  } });
  const result = await syncFeed({ endpoint, storage, now: '2026-12-06T17:00:00Z', fetchImpl: async (url, options) => {
    assert.equal(options.headers['If-None-Match'], '"synthetic-v1"');
    return new Response(null, { status: 304 });
  } });
  assert.equal(result.notModified, true);
  assert.equal(result.cache.feed.health.sourceCheckedAt, NOW);
  assert.equal(result.cache.feed.generatedAt, NOW);
  assert.equal(result.cache.receivedAt, '2026-12-06T17:00:00Z');
});

test('HTTP, malformed, oversized and redirect failures preserve the last-good cache and report failure separately', async () => {
  const storage = storageFixture();
  await syncFeed({ endpoint, storage, now: NOW, fetchImpl: async () => jsonResponse() });
  const before = JSON.stringify(await storage.get(CACHE_KEY));
  for (const fetchImpl of [async () => new Response('blocked', { status: 403 }), async () => jsonResponse('{}'), async () => jsonResponse('{}', { 'content-length': '99999999' }), async () => jsonResponse('{}', { 'content-type': 'text/html' }), async () => { throw new Error('Synthetic timeout'); }, async () => new Response(null, { status: 302 })]) {
    await assert.rejects(syncFeed({ endpoint, storage, now: NOW, fetchImpl }), /last-good/);
    assert.equal(JSON.stringify(await storage.get(CACHE_KEY)), before);
    assert.equal((await storage.get(SYNC_KEY))[SYNC_KEY].status, 'failed');
  }
});

test('304 requires an existing validator for this endpoint and this snapshot', async () => {
  const storage = storageFixture();
  await assert.rejects(syncFeed({ endpoint, storage, now: NOW, fetchImpl: async () => new Response(null, { status: 304 }) }));
  assert.equal(await readCache(storage), null);
  for (const value of ['http://feed.example/cera', 'https://127.0.0.1/a', 'https://host.local/a', 'https://user:pass@feed.example/a', 'https://feed.example/a?url=visited', 'https://feed.example/a#fragment']) assert.equal(feedEndpoint(value), null);
});

test('streaming enforces the byte bound, cancels early, and refuses malformed UTF-8', async () => {
  for (const tooLarge of [false, true]) {
    const storage = storageFixture();
    let cancelled = false;
    const stream = new ReadableStream({
      start(controller) { controller.enqueue(tooLarge ? new Uint8Array(MAX_FEED_BYTES + 1) : new Uint8Array([0xc3, 0x28])); },
      cancel() { cancelled = true; },
    });
    await assert.rejects(syncFeed({ endpoint, storage, now: NOW, fetchImpl: async () => new Response(stream, { headers: { 'content-type': 'application/json' } }) }));
    assert.equal(cancelled, true);
    assert.equal(await readCache(storage), null);
  }
});
