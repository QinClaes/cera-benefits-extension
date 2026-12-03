import test from 'node:test';
import assert from 'node:assert/strict';
import { advanceIngestion } from '../n8n/runtime.js';
import { ingestionNodes, ingestionEdges, sdkDefinition } from '../n8n/definition.js';
import { prepareFeed } from '../n8n/feed.js';
import { parseFeed } from '../lib/feed.js';
import { feedFixture, NOW } from './fixtures.js';
import { pageFixture } from './ingestion-fixtures.js';
import { MAGAZINE_INDEX } from '../ingestion/http.js';
import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import { createRequire } from 'node:module';

function syntheticResponse(request, checkedAt, { readableMagazine = false } = {}) {
  if (request.body) return { status: 200, body: JSON.stringify(pageFixture(request.body.variables.cp, 1)), contentType: 'application/json', checkedAt };
  if (request.url === MAGAZINE_INDEX) return { status: 200, body: '<a href="https://magazines.cera.coop/CeraSelect/NL/2026/9/test.html">Select</a><a href="https://magazines.cera.coop/Enjoy/NL/2026/5/test.html">Enjoy</a>', contentType: 'text/html', checkedAt };
  if (readableMagazine && request.url.includes('magazines.cera.coop')) return { status: 200, body: '<a href="https://voordelen.cera.coop/only-magazine?utm_source=select&amp;utm_campaign=2026">Synthetic reference</a>', contentType: 'text/html', checkedAt };
  return { status: 403, body: 'synthetic blocked source', contentType: 'text/html', checkedAt };
}

test('generated n8n bundle completes HTTP replay, cached discovery repair and due-only no-op without browser globals', async () => {
  execFileSync(process.execPath, ['scripts/n8n-build.mjs'], { cwd: new URL('..', import.meta.url) });
  const adapter = await readFile(new URL('../artifacts/private/n8n/url-adapter.js', import.meta.url), 'utf8');
  const sandbox = { URL: undefined, SharedArrayBuffer: undefined, Buffer, TextEncoder, TextDecoder };
  runInNewContext(adapter, sandbox);
  for (const [input, base] of [
    ['../café?utm_source=select&clé=a+b#voorwaarden', 'https://voordelen.cera.coop/base/x'],
    ['https://USER:pass@EXAMPLE.com:443/a/../b?q=\'"<>é#fragment'],
    ['https://éxample.org/%2e%2e/path'], ['https://127.1/path'], ['javascript:alert(1)'],
    ['https://voordelen.cera.coop.attacker.example/test'], ['https://[::1]/'],
  ]) {
    const actual = new sandbox.ceraURL(input, base);
    const expected = new URL(input, base);
    for (const key of ['href', 'origin', 'protocol', 'username', 'password', 'hostname', 'port', 'pathname', 'search', 'hash']) assert.equal(actual[key], expected[key], `${input}: ${key}`);
    assert.deepEqual(Array.from(actual.searchParams.keys()), [...expected.searchParams.keys()]);
    actual.search = ''; expected.search = '';
    actual.hash = ''; expected.hash = '';
    actual.pathname = '/new path/é'; expected.pathname = '/new path/é';
    assert.equal(actual.href, expected.href);
  }
  assert.throws(() => new sandbox.ceraURL('https://[invalid'));
  const runtime = await readFile(new URL('../artifacts/private/n8n/advance.js', import.meta.url), 'utf8');
  const require = createRequire(import.meta.url);
  const advance = async (state) => JSON.parse(JSON.stringify((await runInNewContext(`(async()=>{${runtime}})()`, {
    URL: undefined, structuredClone: undefined, SharedArrayBuffer: undefined, Buffer, TextEncoder, TextDecoder, Intl,
    require: (name) => { assert.equal(name, 'crypto'); return require(name); },
    $input: { first: () => ({ json: state }) },
  }, { timeout: 5000 }))[0].json));
  async function complete(previous = null, options = {}) {
  let state = { startedAt: NOW, previous, responses: [] };
  for (let count = 0; count < 12; count++) {
    const result = await advance(state);
    if (result.done) {
      return result;
    }
    state = { ...state, responses: [...state.responses, { request: result.pending, response: syntheticResponse(result.pending, NOW, options) }] };
  }
  assert.fail('Replay did not terminate within fixture request budget');
  }
  const blocked = JSON.parse((await complete()).snapshot_json);
  assert.equal(blocked.inventory.feed.offers.length, 1);
  assert.equal(blocked.refreshState.CeraSelect, undefined, 'Blocked edition must stay due');
  assert.equal(blocked.refreshState.webshop, NOW);
  assert.equal(blocked.inventory.feed.offers[0].availability.verification, 'unconfirmed');
  assert.ok(blocked.inventory.feed.health.coverageGaps.length);
  assert.ok(blocked.sources.every((s) => !s.url.includes('catalog-service.adobe.io')));
  assert.ok(blocked.collections.every((c) => c.pages.length === 1), 'Original catalogue pages remain durably available once');
  assert.equal(blocked.storageVersion, 2);
  assert.ok(blocked.collections.every((c) => c.products === undefined), 'Product copies are reconstructed from dated pages, not stored twice');
  const readable = JSON.parse((await complete(null, { readableMagazine: true })).snapshot_json);
  assert.equal(readable.inventory.feed.offers.length, 2, 'Tracking URL must be retained and normalized');
  assert.ok(readable.inventory.feed.offers.some((o) => o.detailUrl === 'https://voordelen.cera.coop/only-magazine'));
  assert.equal((await advance({ startedAt: NOW, previous: readable, responses: [] })).skipped, true);
  const beforeRepair = structuredClone(readable);
  delete beforeRepair.inventory.discoveryVersion;
  beforeRepair.inventory.feed.offers = beforeRepair.inventory.feed.offers.filter((o) => !o.detailUrl.endsWith('/only-magazine'));
  const repaired = await advance({ startedAt: NOW, previous: beforeRepair, responses: [] });
  assert.equal(repaired.summary.requestCount, 0);
  const afterRepair = JSON.parse(repaired.snapshot_json);
  assert.equal(afterRepair.inventory.feed.offers.length, 2);
  assert.deepEqual(afterRepair.refreshState, readable.refreshState, 'Parser migration must not renew due-state');
  assert.deepEqual(afterRepair.inventory.feed.offers.map((o) => o.sources.map((s) => s.checkedAt)), readable.inventory.feed.offers.map((o) => o.sources.map((s) => s.checkedAt)));
  const newNormalizer = structuredClone(readable);
  newNormalizer.inventory.normalizerVersion--;
  for (const collection of newNormalizer.collections) {
    const page = JSON.parse(collection.pages[0].body);
    page.data.productSearch.items[0].productView.attributes.push({ name: 'dates_description', value: '<p>19 februari 2027</p><p>Afhalen op afspraak.</p>' });
    collection.pages[0].body = JSON.stringify(page);
  }
  const practicalMigration = await advance({ startedAt: NOW, previous: newNormalizer, responses: [] });
  const practicalSnapshot = JSON.parse(practicalMigration.snapshot_json);
  assert.equal(practicalMigration.summary.requestCount, 0);
  const practicalOffer = practicalSnapshot.inventory.feed.offers.find((o) => o.practical.length);
  assert.match(practicalOffer.practical[0].text, /19 februari 2027\n\nAfhalen/);
  assert.equal(practicalOffer.ordering.endDate, null);
  assert.equal(practicalOffer.availability.checkedAt, NOW);
  assert.deepEqual(practicalSnapshot.refreshState, readable.refreshState);
  const oldStorage = structuredClone(readable);
  delete oldStorage.storageVersion;
  const migrated = await advance({ startedAt: NOW, previous: oldStorage, responses: [] });
  assert.equal(migrated.summary.requestCount, 0);
  const migratedSnapshot = JSON.parse(migrated.snapshot_json);
  assert.equal(migratedSnapshot.storageVersion, 2);
  assert.deepEqual(migratedSnapshot.refreshState, readable.refreshState);
  assert.equal((await advance({ startedAt: NOW, previous: migratedSnapshot, responses: [] })).skipped, true);
  const oldPolicy = structuredClone(readable);
  delete oldPolicy.storagePolicyVersion;
  const policyMigration = await advance({ startedAt: NOW, previous: oldPolicy, responses: [] });
  const policySnapshot = JSON.parse(policyMigration.snapshot_json);
  assert.equal(policySnapshot.storagePolicyVersion, 2);
  assert.equal(policyMigration.summary.requestCount, 0);
  assert.deepEqual(policySnapshot.refreshState, readable.refreshState);
  assert.deepEqual(policySnapshot.inventory.feed.offers.map(o=>o.availability), readable.inventory.feed.offers.map(o=>o.availability));
  const withHistory = structuredClone(oldPolicy);
  withHistory.sources.push({ type: 'historical_browser_sitemap', status: 200, sourceUrl: 'https://voordelen.cera.coop/media/sitemap/sitemap_nl.xml', checkedAt: NOW, urls: [{url:'https://voordelen.cera.coop/historical-unresolved'}] });
  const historicalResult = await advance({ startedAt: NOW, previous: withHistory, responses: [] });
  const historicalSnapshot = JSON.parse(historicalResult.snapshot_json);
  const historicalOffer = historicalSnapshot.inventory.feed.offers.find(o=>o.detailUrl.endsWith('/historical-unresolved'));
  assert.equal(historicalResult.summary.requestCount, 0);
  assert.equal(historicalOffer.availability.verification, 'unconfirmed');
  assert.equal(historicalOffer.sources[0].checkedAt, NOW);
  assert.deepEqual(historicalSnapshot.refreshState, readable.refreshState);
  assert.equal((await advance({startedAt:NOW,previous:historicalSnapshot,responses:[]})).skipped,true);
  for (const damage of [
    (s) => { s.collections[0].pages = []; },
    (s) => { s.collections[0].count++; },
    (s) => { s.collections[0].pages.push(s.collections[0].pages[0]); },
    (s) => { s.collections.reverse(); },
    (s) => { s.collections[0].pages[0].body = '{}'; },
    (s) => { s.collections[0].pages[0].url = 'https://attacker.example/'; },
    (s) => { s.collections[0].pages[0].status = 403; },
  ]) {
    const corrupt = structuredClone(beforeRepair);
    damage(corrupt);
    await assert.rejects(advance({ startedAt: NOW, previous: corrupt, responses: [] }));
  }
});

test('feed delivery validates the whole public contract and validators include health and source timestamps', () => {
  const feed = feedFixture();
  const row = { snapshot_json: JSON.stringify({ inventory: { feed }, privateField: 'must not be delivered' }) };
  const first = prepareFeed(row);
  assert.equal(first.status, 200);
  assert.equal(first.body.privateField, undefined);
  assert.deepEqual(first.body, parseFeed(JSON.stringify(feed)));
  assert.equal(prepareFeed(row, { 'if-none-match': first.etag }).status, 304);
  assert.equal(prepareFeed(row, { 'if-none-match': `"other", W/${first.etag}` }).body, null);
  const changed = structuredClone(feed);
  changed.health.coverageGaps.push('A new source failure');
  assert.notEqual(prepareFeed({ snapshot_json: JSON.stringify({ inventory: { feed: changed } }) }).etag, first.etag);
  assert.equal(prepareFeed({}).status, 503);
  assert.equal(prepareFeed({ snapshot_json: '{' }).status, 503);
  assert.equal(prepareFeed({ snapshot_json: '{"inventory":{"feed":{}}}' }).status, 503);
  assert.equal(first.body.generatedAt, NOW, 'Delivery must not renew source or generation timestamps');
});

test('n8n replay delegates network to HTTP nodes, rejects mismatched evidence and never commits partial catalogue data', async () => {
  const initial = { startedAt: '2026-12-03T12:00:00Z', previous: null, responses: [] };
  const next = await advanceIngestion(initial);
  assert.equal(next.done, false);
  assert.equal(next.pending.url, 'https://catalog-service.adobe.io/graphql');
  assert.equal(next.pending.body.variables.cp, 1);
  await assert.rejects(advanceIngestion({ ...initial, responses: [{ request: { url: 'https://attacker.example' }, response: {} }] }), /replay order/);
  await assert.rejects(advanceIngestion({ ...initial, responses: [{ request: next.pending, response: { status: 403, body: 'blocked', contentType: 'text/html', checkedAt: initial.startedAt } }] }), /unavailable/);
  await assert.rejects(advanceIngestion({ ...initial, responses: [{ request: next.pending, response: { status: 200, body: '{}', contentType: 'text/html', checkedAt: initial.startedAt } }] }), /content type/);
  assert.equal(next.snapshot_json, undefined);
});

test('optional-source recovery cannot swallow replay corruption, false observation dates or excessive bodies', async () => {
  const state = { startedAt: NOW, previous: null, responses: [] };
  for (let i = 0; i < 2; i++) {
    const next = await advanceIngestion(state);
    state.responses.push({ request: next.pending, response: syntheticResponse(next.pending, NOW) });
  }
  const sitemap = (await advanceIngestion(state)).pending;
  assert.ok(sitemap.url.includes('sitemap'));
  const response = { status: 200, body: '<urlset></urlset>', contentType: 'application/xml', checkedAt: NOW };
  const replay = (entry) => advanceIngestion({ ...state, responses: [...state.responses, entry] });
  await assert.rejects(replay({ request: { url: 'https://attacker.example/' }, response }), /replay order/);
  await assert.rejects(replay({ request: sitemap, response: { ...response, checkedAt: 'invalid' } }), /observation time/);
  for (const status of [403, 200]) {
    await assert.rejects(replay({ request: sitemap, response: { ...response, status, checkedAt: 'invalid' } }), /observation time/);
    await assert.rejects(replay({ request: sitemap, response: { ...response, status, checkedAt: '2999-01-01T00:00:00Z' } }), /observation time/);
  }
  for (const broken of [{ ...response, body: null }, { ...response, status: '200' }, { ...response, contentType: null }]) await assert.rejects(replay({ request: sitemap, response: broken }), /envelope/);
  await assert.rejects(replay({ request: sitemap, response: { ...response, checkedAt: '2026-12-03T16:59:00Z' } }), /observation time/);
  await assert.rejects(replay({ request: sitemap, response: { ...response, body: 'x'.repeat(4 * 1024 * 1024 + 1) } }), /Excessive source/);
  await assert.rejects(advanceIngestion({ ...state, startedAt: '2999-01-01T00:00:00Z' }), /future/);
  await assert.rejects(advanceIngestion({ ...state, responses: Array(91).fill({}) }), /run state/);
});

test('Cera graph has true/false paths, credential-free bounded HTTP and only fixed-slot conditional updates', () => {
  const nodes = ingestionNodes('return [];');
  assert.equal(nodes.filter((n) => n.parameters.operation === 'insert').length, 0);
  assert.equal(nodes.filter((n) => n.parameters.operation === 'update').length, 3);
  assert.ok(nodes.filter((n) => n.parameters.operation === 'update').every(n => n.parameters.matchType === 'allConditions'));
  for (const node of nodes.filter((n) => n.type.endsWith('.if'))) assert.deepEqual(ingestionEdges.filter(([from]) => from === node.name).map(([, , i]) => i).sort(), [0, 1]);
  for (const node of nodes.filter((n) => n.type.endsWith('.httpRequest'))) {
    assert.equal(node.parameters.authentication, 'none');
    assert.equal(node.parameters.options.redirect.redirect.followRedirects, false);
    assert.equal(node.parameters.options.timeout, 25000);
    assert.equal(node.credentials, undefined);
  }
  const sdk = sdkDefinition(nodes, ingestionEdges, { id: 'test', name: 'Cera test' });
  assert.match(sdk, /\.output\(1\)\.to\(/);
  assert.doesNotMatch(sdk, /\.output\(1\)\)\.to\(/);
  const read = nodes.find((n) => n.name === 'Read latest complete Cera snapshot');
  assert.equal(read.parameters.limit, 5, 'Read one extra row to detect accidental storage growth');
  assert.ok(ingestionEdges.some(([from,to]) => from === 'Cera lease acquired?' && to === read.name), 'Read previous state only after exclusive acquisition');
});
