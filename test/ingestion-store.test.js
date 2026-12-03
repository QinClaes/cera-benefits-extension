import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile, rm, readdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { buildInventory } from '../ingestion/inventory.js';
import { withStore, readCurrent } from '../ingestion/store.js';
import { ingest } from '../ingestion/run.js';
import { MAGAZINE_INDEX, SITEMAP_URL, CATALOGUE_ENDPOINT } from '../ingestion/http.js';
import { CHECKED, collectionFixture, pageFixture, candidateFixture } from './ingestion-fixtures.js';
import { MAPPING_VERSION } from '../lib/merchant-identities.js';
import { DISCOVERY_VERSION } from '../ingestion/discovery.js';

// Remain inside the approved local artifacts directory; every test removes its exact directory.
async function temporaryStore(t) {
  const directory = await mkdtemp(resolve(import.meta.dirname, '../artifacts/.store-test-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  return directory;
}

function snapshotFixture() {
  return { inventory: buildInventory({ collections: [collectionFixture()], generatedAt: CHECKED }), sources: [] };
}

test('atomic storage commits an entire generation and preserves it on failed runs', async (t) => {
  const directory = await temporaryStore(t);
  assert.equal(await readCurrent(directory), null);
  await withStore(directory, async (store) => store.commit(snapshotFixture()));
  const pointer = await readFile(join(directory, 'current.json'), 'utf8');
  const snapshot = await readCurrent(directory);
  assert.equal(snapshot.inventory.feed.offers.length, 1);
  await assert.rejects(withStore(directory, async () => { throw new Error('Synthetic partial-page failure'); }), /partial-page/);
  assert.equal(await readFile(join(directory, 'current.json'), 'utf8'), pointer);
  assert.equal(JSON.parse(await readFile(join(directory, 'last-attempt.json'), 'utf8')).status, 'failed');
  assert.equal((await readdir(directory)).includes('writer.lock'), false);
  await assert.rejects(withStore(directory, async (store) => store.commit({ inventory: { feed: {} } })));
  assert.equal(await readFile(join(directory, 'current.json'), 'utf8'), pointer);
});

test('overlapping writers are refused without changing the active lock', async (t) => {
  const directory = await temporaryStore(t);
  await withStore(directory, async (store) => {
    const lock = await readFile(join(directory, 'writer.lock'), 'utf8');
    await assert.rejects(withStore(directory, async () => assert.fail('Second writer must not run')), /already locked/);
    assert.equal(await readFile(join(directory, 'writer.lock'), 'utf8'), lock);
    await store.commit(snapshotFixture());
    await assert.rejects(store.commit(snapshotFixture()), /one snapshot/);
  });
});

test('invalid snapshot pointers are rejected rather than interpreted as filesystem paths', async (t) => {
  const directory = await temporaryStore(t);
  await writeFile(join(directory, 'current.json'), JSON.stringify({ file: '../../package.json' }));
  await assert.rejects(readCurrent(directory), /Invalid snapshot pointer/);
});

test('manual pipeline keeps magazine-only records and last-good data after catalogue failure', async (t) => {
  const directory = await temporaryStore(t);
  const edition = 'https://magazines.cera.coop/CeraSelect/NL/2026/9/synthetic.html';
  const request = async (url, { body } = {}) => {
    let text;
    if (url === CATALOGUE_ENDPOINT) text = JSON.stringify(pageFixture(body.variables.cp, 1));
    else if (url === SITEMAP_URL) throw new Error('Synthetic HTTP 403');
    else if (url === MAGAZINE_INDEX) text = `<a href="${edition}">edition</a>`;
    else if (url === edition) text = '<li class="page" data-name="38"><a href="https://voordelen.cera.coop/magazine-only">offer</a></li>';
    else assert.fail(`Unexpected fetch: ${url}`);
    return { url, status: 200, checkedAt: CHECKED, body: text };
  };
  const result = await ingest({ directory, request, pause: async () => {} });
  assert.equal(result.products, 1);
  assert.equal(result.offers, 2);
  assert.equal(result.discoveryOnly, 1);
  assert.equal(result.verified, 0);
  assert.ok(result.sourceHealth.some((s) => s.type === 'sitemap' && s.status === 'unreachable_or_invalid'));
  const current = await readCurrent(directory);
  const offer = current.inventory.feed.offers.find((o) => o.detailUrl.endsWith('/magazine-only'));
  assert.equal(offer.sources[0].page, 38);
  const pointer = await readFile(join(directory, 'current.json'), 'utf8');
  await assert.rejects(ingest({ directory, dueOnly: false, request: async () => { throw new Error('Synthetic timeout'); }, pause: async () => {} }), /timeout/);
  assert.equal(await readFile(join(directory, 'current.json'), 'utf8'), pointer);
  const failed = JSON.parse(await readFile(join(directory, 'last-attempt.json'), 'utf8'));
  assert.equal(failed.status, 'failed');
});

test('large product-count drops require review instead of silently replacing the inventory', async (t) => {
  const directory = await temporaryStore(t);
  const old = snapshotFixture();
  old.inventory.sourceHealth = [{ type: 'category', count: 100 }];
  await withStore(directory, async (store) => store.commit(old));
  const pointer = await readFile(join(directory, 'current.json'), 'utf8');
  await assert.rejects(ingest({ directory, dueOnly: false, pause: async () => {}, request: async (url, { body }) => ({ url, status: 200, checkedAt: CHECKED, body: JSON.stringify(pageFixture(body.variables.cp, 1)) }) }), /count drop/);
  assert.equal(await readFile(join(directory, 'current.json'), 'utf8'), pointer);
});

test('due-only runs reuse observations without fetching or making timestamps fresh', async (t) => {
  const directory = await temporaryStore(t);
  const editions = ['CeraSelect', 'Enjoy'].map((f) => `https://magazines.cera.coop/${f}/NL/2026/9/synthetic.html`);
  const request = async (url, { body } = {}) => {
    if (url === SITEMAP_URL) throw new Error('Synthetic 403');
    return { url, status: 200, checkedAt: CHECKED, body: url === CATALOGUE_ENDPOINT ? JSON.stringify(pageFixture(body.variables.cp, 1)) : url === MAGAZINE_INDEX ? editions.map((e) => `<a href="${e}">edition</a>`).join('') : '<li class="page" data-name="1"><a href="https://voordelen.cera.coop/example">offer</a></li>' };
  };
  await ingest({ directory, request, pause: async () => {}, now: CHECKED });
  const pointer = await readFile(join(directory, 'current.json'), 'utf8');
  const result = await ingest({ directory, now: '2026-12-04T17:00:00Z', dueOnly: true, request: async () => assert.fail('Nothing due; no HTTP allowed') });
  assert.equal(result.skipped, true);
  assert.equal(await readFile(join(directory, 'current.json'), 'utf8'), pointer);
  const next = await ingest({ directory, now: '2026-12-10T17:00:00Z', dueOnly: true, request: async (url, options) => {
    assert.ok([CATALOGUE_ENDPOINT, SITEMAP_URL].includes(url), 'Weekly check must not fetch magazines');
    return request(url, options);
  }, pause: async () => {} });
  assert.equal(next.offers, 2);
  assert.equal((await readCurrent(directory)).refreshState.Enjoy, CHECKED);
  const snapshot = await readCurrent(directory);
  assert.deepEqual(snapshot.sources.filter((s) => s.url === CATALOGUE_ENDPOINT).map((s) => s.catalogueMode), ['category', 'search']);
});

test('a magazine-only refresh reuses webshop timestamps and leaves a failed family due', async (t) => {
  const directory = await temporaryStore(t);
  const collections = [collectionFixture(undefined, 'category'), collectionFixture()];
  const old = {
    inventory: buildInventory({ collections, generatedAt: CHECKED }), collections, sources: [],
    refreshState: { webshop: CHECKED, CeraSelect: CHECKED },
  };
  await withStore(directory, (store) => store.commit(old));
  const edition = 'https://magazines.cera.coop/Enjoy/NL/2026/5/synthetic.html';
  const request = async (url) => {
    if (url === MAGAZINE_INDEX) return { url, status: 200, checkedAt: CHECKED, body: `<a href="${edition}">ENJOY</a>` };
    assert.equal(url, edition);
    throw new Error('Synthetic edition timeout');
  };
  await ingest({ directory, now: CHECKED, request, pause: async () => {} });
  const next = await readCurrent(directory);
  assert.deepEqual(next.refreshState, old.refreshState);
  assert.equal(next.inventory.feed.health.sourceCheckedAt, CHECKED);
  assert.equal(next.inventory.feed.offers[0].availability.checkedAt, CHECKED);
});

test('cached old-policy generations migrate without HTTP and do not revive excluded-only references', async (t) => {
  const directory = await temporaryStore(t);
  const collections = [collectionFixture(undefined, 'category'), collectionFixture()];
  const candidate = candidateFixture();
  const inventory = buildInventory({ collections, candidates: [candidate], generatedAt: CHECKED });
  inventory.sourcePolicyVersion = 1;
  inventory.feed.offers.find((o) => o.detailUrl === candidate.url).sources[0].url = candidate.source.url.replace('/CeraSelect/', '/Engage/');
  inventory.sourceHealth.push({ type: 'magazine_index', status: 'complete', checkedAt: CHECKED, editions: 4 });
  const old = { inventory, collections, sources: [{ url: candidate.source.url.replace('/CeraSelect/', '/Engage/'), body: 'Historical excluded source' }], refreshState: { webshop: CHECKED, CeraSelect: CHECKED, Enjoy: CHECKED } };
  const file = await withStore(directory, (store) => store.commit(old));
  const historical = await readFile(join(directory, file), 'utf8');
  const next = await ingest({ directory, now: CHECKED, request: async () => assert.fail('Migration must not fetch') });
  assert.equal(next.requestCount, 0);
  assert.equal(next.offers, 1);
  assert.equal((await readCurrent(directory)).sources.length, 0);
  const indexHealth = next.sourceHealth.find((s) => s.type === 'magazine_index');
  assert.equal(indexHealth.editions, undefined);
  assert.equal(indexHealth.historicalUnscopedEditions, 4);
  assert.equal(await readFile(join(directory, file), 'utf8'), historical);
  assert.equal((await ingest({ directory, now: CHECKED, request: async () => assert.fail('Nothing due') })).skipped, true);
});

test('re-reading an older issue cannot fulfil a new magazine release slot', async (t) => {
  const directory = await temporaryStore(t);
  const collections = [collectionFixture(undefined, 'category'), collectionFixture()];
  const refreshState = { webshop: '2027-03-31T09:00:00Z', CeraSelect: CHECKED, Enjoy: CHECKED };
  await withStore(directory, (store) => store.commit({ inventory: buildInventory({ collections, generatedAt: CHECKED }), collections, sources: [], refreshState }));
  const edition = 'https://magazines.cera.coop/CeraSelect/NL/2026/9/synthetic.html';
  await ingest({ directory, now: '2027-03-31T10:00:00Z', pause: async () => {}, request: async (url) => {
    assert.ok([MAGAZINE_INDEX, edition].includes(url));
    return { url, status: 200, checkedAt: CHECKED, body: url === MAGAZINE_INDEX ? `<a href="${edition}">Old issue</a>` : '<li class="page" data-name="1"><a href="https://voordelen.cera.coop/old">offer</a></li>' };
  } });
  assert.equal((await readCurrent(directory)).refreshState.CeraSelect, CHECKED);
});

test('mapping-version-only replay has no HTTP and preserves source observations and independent schedules', async (t) => {
  const directory = await temporaryStore(t);
  const collections = [collectionFixture(undefined, 'category'), collectionFixture()];
  const inventory = buildInventory({ collections, generatedAt: CHECKED });
  inventory.mappingVersion = MAPPING_VERSION - 1;
  inventory.discoveryVersion = DISCOVERY_VERSION;
  inventory.healthPolicyVersion = 1;
  const refreshState = { webshop: CHECKED, CeraSelect: CHECKED, Enjoy: CHECKED };
  const old = { inventory, collections, sources: [], refreshState };
  const file = await withStore(directory, (store) => store.commit(old));
  const historical = await readFile(join(directory, file), 'utf8');
  const result = await ingest({ directory, now: CHECKED, request: async () => assert.fail('Mapping replay must be offline') });
  assert.equal(result.requestCount, 0);
  const next = await readCurrent(directory);
  assert.equal(next.inventory.mappingVersion, MAPPING_VERSION);
  assert.deepEqual(next.refreshState, refreshState);
  assert.deepEqual(next.collections, collections);
  assert.deepEqual(next.inventory.feed.offers[0].sources, inventory.feed.offers[0].sources);
  assert.deepEqual(next.inventory.evidence[0].observations, inventory.evidence[0].observations);
  assert.equal(next.inventory.feed.health.sourceCheckedAt, CHECKED);
  assert.equal(await readFile(join(directory, file), 'utf8'), historical);
  assert.equal((await ingest({ directory, now: CHECKED, request: async () => assert.fail('Nothing due') })).skipped, true);
  assert.equal((await ingest({ directory, now: CHECKED, reprocessCached: true, request: async () => assert.fail('Explicit replay must be offline when not due') })).requestCount, 0);
});
