import test from 'node:test';
import assert from 'node:assert/strict';
import { browseOffers } from '../lib/catalogue.js';
import { acceptFeed, readCache, CACHE_KEY, cacheHealth, setSaved, readSaved, forgetSaved } from '../lib/cache.js';
import { feedFixture, offerFixture, NOW } from './fixtures.js';

function memoryStorage() {
  const data = {};
  return { get: async (key) => ({ [key]: structuredClone(data[key]) }), set: async (value) => Object.assign(data, structuredClone(value)) };
}

test('catalogue searches accents, restrictions and aliases without requiring a merchant domain', () => {
  const offers = [offerFixture({ title: 'Brésor', aliases: ['Koffie'], id: 'a' }), offerFixture({ title: 'Andere', id: 'b', categories: ['Reizen'], redemption: { ...offerFixture().redemption, channels: ['unknown'] } })];
  assert.equal(browseOffers(offers, { query: 'bresor koffie', now: NOW }).results[0].offer.id, 'a');
  assert.equal(browseOffers(offers, { query: 'Belgische winkels', now: NOW }).results.length, 2);
  assert.equal(browseOffers(offers, { channel: 'in_store', now: NOW }).results.length, 1);
  assert.equal(browseOffers(offers, { category: 'Reizen', now: NOW }).results.length, 1);
  assert.equal(browseOffers(offers, { savedOnly: true, savedIds: ['b'], now: NOW }).results[0].offer.id, 'b');
});

test('browse defaults retain unconfirmed, closed, upcoming and no-domain offers; deadlines change locally', () => {
  const offers = [offerFixture(), offerFixture({ id: 'unknown', availability: { ...offerFixture().availability, verification: 'unconfirmed' } })];
  assert.equal(browseOffers(offers, { now: NOW }).total, 2);
  assert.equal(browseOffers(offers, { now: NOW }).results.length, 2);
  assert.equal(browseOffers(offers, { status: 'orderable', now: NOW }).results.length, 1);
  assert.equal(browseOffers(offers, { now: '2027-01-01T00:00:00Z' }).counts.ordering_closed, 2);
  assert.deepEqual(browseOffers(offers, { savedIds: ['missing'], now: NOW }).missingSavedIds, ['missing']);
});

test('practical location and pickup wording is searchable without changing availability or needing a domain', () => {
  const offer = offerFixture({ matching: [], practical: [{ kind: 'location', field: 'location_description', text: 'Afhalen in Brugge', sourceUrl: offerFixture().detailUrl }] });
  assert.equal(browseOffers([offer], { query: 'afhalen brugge', now: NOW }).results.length, 1);
  assert.equal(browseOffers([offer], { query: 'Brussel', now: NOW }).results.length, 0);
  assert.equal(browseOffers([offer], { now: NOW }).results[0].state, 'orderable', 'Searchable source wording cannot rewrite availability');
});

test('pre-practical caches remain readable and keep their existing generation and saved IDs', async () => {
  const storage = memoryStorage();
  const feed = feedFixture();
  await storage.set({ [CACHE_KEY]: { version: 1, feed, receivedAt: NOW } });
  await setSaved(storage, feed.offers[0].id, true);
  const cache = await readCache(storage);
  assert.deepEqual(cache.feed.offers[0].practical, []);
  assert.equal(cache.feed.generatedAt, NOW);
  assert.equal(cache.feed.snapshotId, feed.snapshotId);
  await acceptFeed(JSON.stringify(feed), { storage, receivedAt: NOW });
  assert.deepEqual(await readSaved(storage), [feed.offers[0].id]);
});

test('invalid/future/older feeds and storage failure preserve the last-good cache', async () => {
  const storage = memoryStorage();
  assert.equal(await readCache(storage), null);
  const body = JSON.stringify(feedFixture());
  await acceptFeed(body, { storage, receivedAt: NOW });
  const before = JSON.stringify(await storage.get(CACHE_KEY));
  for (const candidate of ['{}', '<script>bad</script>', JSON.stringify({ ...feedFixture(), generatedAt: '2026-12-02T17:00:00Z', offers: [] }), JSON.stringify({ ...feedFixture(), generatedAt: '2027-01-01T00:00:00Z' })]) {
    await assert.rejects(acceptFeed(candidate, { storage, receivedAt: NOW }));
    assert.equal(JSON.stringify(await storage.get(CACHE_KEY)), before);
  }
  await assert.rejects(acceptFeed(body, { storage: { ...storage, set: async () => { throw new Error('Synthetic quota exceeded'); } }, receivedAt: NOW }), /quota/);
  assert.equal(JSON.stringify(await storage.get(CACHE_KEY)), before);
});

test('a new import time cannot renew source verification; saved references survive feed changes', async () => {
  const storage = memoryStorage();
  const cache = await acceptFeed(JSON.stringify(feedFixture()), { storage, receivedAt: '2026-12-06T17:00:00Z' });
  assert.equal(cacheHealth(cache, '2026-12-06T18:00:00Z').sourceAgeHours, 73);
  assert.equal(browseOffers(cache.feed.offers, { now: '2026-12-06T18:00:00Z' }).counts.unconfirmed, 1);
  await setSaved(storage, 'fixture:foot-locker-autumn-2026', true);
  await setSaved(storage, 'fixture:foot-locker-autumn-2026', true);
  await acceptFeed(JSON.stringify({ ...feedFixture([]), snapshotId: 'fixture-empty-next' }), { storage, receivedAt: '2026-12-06T17:00:00Z' });
  assert.equal((await readSaved(storage)).length, 1);
  await setSaved(storage, 'fixture:foot-locker-autumn-2026', false);
  assert.deepEqual(await readSaved(storage), []);
  await assert.rejects(setSaved(storage, '<unsafe>', true));
  await setSaved(storage, 'another', true);
  const before = (await readCache(storage)).feed.snapshotId;
  await forgetSaved(storage);
  assert.deepEqual(await readSaved(storage), []);
  assert.equal((await readCache(storage)).feed.snapshotId, before);
});
