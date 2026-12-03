import test from 'node:test';
import assert from 'node:assert/strict';
import { collectCatalogue } from '../ingestion/catalogue.js';
import { content, promotionUrl } from '../ingestion/content.js';
import { parseSitemap, discoverEditions, discoverMagazine } from '../ingestion/discovery.js';
import { CATALOGUE_ENDPOINT, MAGAZINE_INDEX, SITEMAP_URL, requestPublic } from '../ingestion/http.js';
import { buildInventory } from '../ingestion/inventory.js';
import { mayAlert } from '../lib/offers.js';
import { CHECKED, productFixture, collectionFixture, candidateFixture, pageFixture } from './ingestion-fixtures.js';

const makeInventory = (options = {}) => buildInventory({ collections: [collectionFixture()], generatedAt: CHECKED, ...options });
const edition = candidateFixture().source.url;

test('source HTML becomes inert decoded text, omitting script/style/SVG/template content', () => {
  const result = content('<style>bad-css</style><script>bad-js</script><svg><text>bad-svg</text></svg><template>bad-template</template><p>A &amp; B</p>tail <strong>25%</strong><br>Only in shops<a href="javascript:bad()">x</a><a href="https://example.com/">site</a>');
  assert.equal(result.text.includes('bad-'), false);
  assert.match(result.text, /A & B\ntail 25%\nOnly in shops/);
  assert.deepEqual(result.links, ['https://example.com/']);
  assert.equal(content('&lt;img src=x onerror=bad()&gt;').text, '<img src=x onerror=bad()>');
  assert.throws(() => content('x'.repeat(4 * 1024 * 1024 + 1)), /limit/);
});

test('promotion identities exclude private/utility routes and strip only tracking parameters', () => {
  assert.equal(promotionUrl('https://voordelen.cera.coop/offer/?utm_source=edition#details'), 'https://voordelen.cera.coop/offer');
  for (const url of ['https://voordelen.cera.coop/alle-voordelen', 'https://voordelen.cera.coop/%61lle-voordelen', 'https://voordelen.cera.coop/alle-voordelen/shopping', 'https://voordelen.cera.coop/private-sales', 'https://voordelen.cera.coop/customer/account', 'https://voordelen.cera.coop/%63ustomer', 'https://voordelen.cera.coop/a?token=secret', 'https://evil.example/offer']) assert.equal(promotionUrl(url), null, url);
});

test('HTTP transport is credential-free, has fixed methods/headers and streams a bounded body', async () => {
  let options;
  const response = await requestPublic(CATALOGUE_ENDPOINT, { body: { query: 'synthetic' }, fetchImpl: async (url, init) => {
    assert.equal(url, CATALOGUE_ENDPOINT); options = init;
    return new Response('{"ok":true}', { headers: { 'content-type': 'application/json' } });
  } });
  assert.equal(response.body, '{"ok":true}');
  assert.equal(options.credentials, 'omit');
  assert.equal(options.redirect, 'error');
  assert.equal(options.method, 'POST');
  assert.equal(options.headers.Cookie, undefined);
  assert.ok(options.signal instanceof AbortSignal);
  await assert.rejects(requestPublic('https://127.0.0.1/private'), /Unapproved/);
  await assert.rejects(requestPublic('https://magazines.cera.coop/customer/account'), /Unapproved/);
  await assert.rejects(requestPublic(MAGAZINE_INDEX, { body: {} }), /Unapproved/);
  await assert.rejects(requestPublic(MAGAZINE_INDEX, { fetchImpl: async () => new Response('x'.repeat(20), { headers: { 'content-type': 'text/html' } }), maxBytes: 10 }), /byte limit/);
  await assert.rejects(requestPublic(MAGAZINE_INDEX, { fetchImpl: async () => new Response('x', { status: 403, headers: { 'content-type': 'text/html' } }) }), /403/);
  await assert.rejects(requestPublic(CATALOGUE_ENDPOINT, { body: {}, fetchImpl: async () => new Response('<html>challenge', { headers: { 'content-type': 'text/html' } }) }), /content type/);
});

test('HTTP transport cancels oversized streams and rejects declared oversize and malformed UTF-8', async () => {
  let cancelled = false;
  const stream = new ReadableStream({
    start(controller) { controller.enqueue(new Uint8Array(11)); },
    cancel() { cancelled = true; },
  });
  await assert.rejects(requestPublic(MAGAZINE_INDEX, { maxBytes: 10, fetchImpl: async () => new Response(stream, { headers: { 'content-type': 'text/html' } }) }), /byte limit/);
  assert.equal(cancelled, true);
  await assert.rejects(requestPublic(MAGAZINE_INDEX, { maxBytes: 10, fetchImpl: async () => new Response('small', { headers: { 'content-type': 'text/html', 'content-length': '100000' } }) }), /byte limit/);
  await assert.rejects(requestPublic(MAGAZINE_INDEX, { fetchImpl: async () => new Response(new Uint8Array([0xff]), { headers: { 'content-type': 'text/html' } }) }), /encoded data|encoding/i);
});

test('catalogue pagination follows source page totals, checks counts and keeps public visibility filter', async () => {
  const calls = [];
  const pauses = [];
  const result = await collectCatalogue('search', { request: async (url, { body }) => {
    calls.push(body);
    return { checkedAt: CHECKED, body: JSON.stringify(pageFixture(body.variables.cp)) };
  }, pause: async (ms) => pauses.push(ms) });
  assert.equal(result.count, 25);
  assert.equal(result.products.length, 25);
  assert.deepEqual(calls.map((c) => c.variables.cp), [1, 2]);
  assert.match(calls[0].query, /visibility.*Search.*Catalog, Search/);
  assert.match(calls[0].query, /context: null/);
  assert.deepEqual(pauses, [1000]);
});

test('partial/empty/drifting/duplicate catalogues and GraphQL errors fail rather than replace inventory', async () => {
  const cases = [
    (p) => { p.data.productSearch.items.pop(); },
    (p, cp) => { if (cp === 2) p.data.productSearch.total_count++; },
    (p, cp) => { if (cp === 2) p.data.productSearch.items[0].productView = productFixture(0); },
    (p) => { p.errors = [{ message: 'Failure' }]; },
    (p) => { p.data.productSearch.total_count = 0; },
    (p) => { p.data.productSearch.page_info.total_pages = 200; },
    (p) => { p.data.productSearch.items[0].productView.url = 'https://127.0.0.1/private'; },
    (p) => { p.data.productSearch.items[0].productView.attributes.push({ name: 'display_price', value: 'duplicate' }); },
  ];
  for (const mutate of cases) await assert.rejects(collectCatalogue('category', { pause: async () => {}, request: async (url, { body }) => {
    const page = pageFixture(body.variables.cp); mutate(page, body.variables.cp);
    return { checkedAt: CHECKED, body: JSON.stringify(page) };
  } }));
});

test('sitemap discovers candidates without image tags, supports bounded indexes and rejects entities', () => {
  const result = parseSitemap('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>https://voordelen.cera.coop/no-image-offer</loc></url><url><loc>https://voordelen.cera.coop/customer/account</loc></url><url><loc>https://voordelen.cera.coop/alle-voordelen</loc></url></urlset>', SITEMAP_URL, CHECKED);
  assert.equal(result.candidates.length, 1);
  assert.equal(result.excluded, 2);
  const index = parseSitemap(`<sitemapindex><sitemap><loc>${SITEMAP_URL}</loc></sitemap></sitemapindex>`, SITEMAP_URL, CHECKED);
  assert.deepEqual(index.children, [SITEMAP_URL]);
  assert.throws(() => parseSitemap('<!DOCTYPE x [<!ENTITY leak SYSTEM "file:///etc/passwd">]><urlset/>', SITEMAP_URL, CHECKED), /Unsafe/);
  assert.throws(() => parseSitemap('<html>challenge</html>', SITEMAP_URL, CHECKED));
  assert.throws(() => parseSitemap('<sitemapindex><sitemap><loc>https://127.0.0.1/a.xml</loc></sitemap></sitemapindex>', SITEMAP_URL, CHECKED), /Unapproved/);
});

test('magazine links keep edition/page evidence and unresolved offers; malformed links are not repaired', () => {
  const result = discoverMagazine('<ul><li class="page" data-name="38"><div><a href="https://voordelen.cera.coop/j-bally-rum?utm_source=magazine">rum</a><a href="https:/voordelen.cera.coop/the-gardener-gin">malformed</a><a href="https://voordelen.cera.coop/customer/account">private</a></div></li></ul>', edition, CHECKED);
  assert.equal(result.candidates.length, 1);
  assert.equal(result.candidates[0].source.page, 38);
  assert.equal(result.candidates[0].url, 'https://voordelen.cera.coop/j-bally-rum');
  assert.equal(result.malformedLinks, 1);
  assert.deepEqual(discoverEditions(`<a href="${edition}">NL</a><a href="https://magazines.cera.coop/Enjoy/FR/2026/5/no.html">FR</a>`, MAGAZINE_INDEX), [edition]);
});

test('legacy magazine benefit URLs are retained without guessed redirects or brand-name merges', () => {
  const legacy = 'https://www.cera.coop/nl/particulieren/genieten-van-voordelen/voordelen-zoeken/synthetic-0_7253D8C1BA6E437CBDF7FB78B3E3442F';
  const result = discoverMagazine(`<li class="page" data-name="10"><a href="${legacy}?utm_source=magazine">offer</a><a href="https://www.cera.coop/nl/particulieren/nieuws/2026/editorial">not an offer</a></li>`, edition, CHECKED);
  assert.equal(result.candidates.length, 1);
  const inventory = makeInventory({ candidates: result.candidates });
  assert.equal(inventory.feed.offers.length, 2);
  const offer = inventory.feed.offers.find((o) => o.detailUrl === legacy);
  assert.equal(offer.title, 'synthetic 0');
  assert.equal(offer.availability.verification, 'unconfirmed');
  assert.ok(inventory.evidence.find((e) => e.id === offer.id).reviewReasons.includes('legacy_url_not_reconciled'));
});

test('normalization preserves stock, human conditions and raw dates without inventing verified availability', () => {
  const inventory = makeInventory({ collections: [collectionFixture([productFixture(0, { inStock: false })])] });
  const offer = inventory.feed.offers[0];
  assert.equal(offer.availability.stock, 'sold_out');
  assert.equal(offer.availability.ordering, 'unknown');
  assert.equal(offer.availability.verification, 'unconfirmed');
  assert.equal(mayAlert(offer, CHECKED), false);
  assert.equal(offer.ordering.endDate, null);
  assert.equal(offer.redemption.expiresOn, null);
  assert.equal(inventory.evidence[0].rawDates.salable_until, '2026-12-31 22:59:00');
  assert.match(inventory.evidence[0].fields.terms_and_conditions.text, /niet online/);
  assert.equal(JSON.stringify(inventory.evidence).includes('Operational field'), false);
  assert.equal(JSON.stringify(inventory.feed).includes('<p>'), false);
});

test('deduplication uses promotion SKU, not merchant name; conflicts require review', () => {
  const products = [productFixture(0, { name: 'Same retailer' }), productFixture(1, { name: 'Same retailer' })];
  const inventory = makeInventory({ collections: [collectionFixture(products, 'category'), collectionFixture(products)] });
  assert.equal(inventory.feed.offers.length, 2);
  assert.equal(inventory.evidence[0].observations.length, 2);
  assert.throws(() => makeInventory({ collections: [collectionFixture(), collectionFixture([productFixture(0, { inStock: false })])] }), /Conflicting/);
});

test('practical dates, pickup and delivery survive without becoming guessed deadlines, expiry or online redemption', () => {
  const product = productFixture(0);
  product.attributes.push(
    { name: 'dates_summary', value: '<p>Vanaf 24 oktober 2026</p>' },
    { name: 'dates_description', value: '<p>Vanaf 27 oktober 2026</p><p>Behalve op feestdagen.</p>' },
    { name: 'delivery_description', value: '<p>Je ontvangt een digitale voucher. Afhaling op afspraak.</p>' },
    { name: 'location_description', value: '<p>Brugge</p><script>must not run</script>' },
  );
  const inventory = makeInventory({ collections: [collectionFixture([product])] });
  const offer = inventory.feed.offers[0];
  assert.equal(offer.practical.length, 4);
  assert.equal(offer.practical.find((e) => e.field === 'dates_summary').text, 'Vanaf 24 oktober 2026');
  assert.match(offer.practical.find((e) => e.field === 'dates_description').text, /27 oktober 2026\n\nBehalve/);
  assert.ok(offer.practical.every((e) => e.sourceUrl === offer.detailUrl));
  assert.equal(offer.practical.find((e) => e.field === 'location_description').text, 'Brugge');
  assert.equal(offer.ordering.endDate, null);
  assert.equal(offer.redemption.expiresOn, null);
  assert.deepEqual(offer.redemption.channels, ['unknown']);
  assert.equal(mayAlert(offer, CHECKED), false);
});

test('sitemap/magazine candidates merge on exact URLs but missing sources stay unconfirmed', () => {
  const inventory = makeInventory({ candidates: [candidateFixture('https://voordelen.cera.coop/synthetic-0'), candidateFixture(), candidateFixture(undefined, 39)] });
  assert.equal(inventory.feed.offers.length, 2);
  const missing = inventory.feed.offers.find((o) => o.title === 'synthetic missing');
  assert.equal(missing.sources.length, 2);
  assert.equal(missing.availability.stock, 'unknown');
  assert.equal(missing.availability.checkedAt, null);
  assert.equal(missing.redemption.channels[0], 'unknown');
  assert.equal(missing.ordering.endDate, null);
});

test('missing products are retained with original observations, and exact URL candidates can become SKU records', () => {
  const previous = makeInventory({ candidates: [candidateFixture()] });
  const next = makeInventory({ previous, collections: [collectionFixture([productFixture(1), productFixture(2, { url: 'https://voordelen.cera.coop/synthetic-missing' })])] });
  assert.equal(next.feed.offers.length, 3);
  const stale = next.feed.offers.find((o) => o.detailUrl.endsWith('/synthetic-0'));
  assert.equal(stale.availability.checkedAt, '2026-12-03T17:00:00Z');
  assert.equal(stale.availability.verification, 'unconfirmed');
  assert.equal(stale.availability.stock, 'in_stock');
  assert.equal(next.reconciledIds.length, 1);
  assert.equal(next.evidence.filter((e) => !e.sku).length, 0);
  assert.ok(next.feed.offers.find((o) => o.detailUrl.endsWith('/synthetic-missing')).sources.some((s) => s.type === 'magazine'));
  assert.deepEqual(makeInventory({ previous: next }).reconciledIds, next.reconciledIds);
});

test('a missing known SKU is not duplicated by a surviving magazine URL', () => {
  const previous = makeInventory();
  const next = makeInventory({ previous, collections: [collectionFixture([productFixture(1)])], candidates: [candidateFixture('https://voordelen.cera.coop/synthetic-0')] });
  assert.equal(next.feed.offers.length, 2);
  const retained = next.feed.offers.find((o) => o.detailUrl.endsWith('/synthetic-0'));
  assert.equal(retained.id, previous.feed.offers[0].id);
  assert.equal(retained.availability.verification, 'unconfirmed');
  assert.ok(retained.sources.some((s) => s.type === 'magazine'));
  assert.equal(next.evidence.filter((e) => !e.sku).length, 0);
});
