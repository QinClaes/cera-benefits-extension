import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { MERCHANT_IDENTITIES, MAPPING_VERSION, identityMappings, withOfferIdentityMappings, withIdentityMappings } from '../lib/merchant-identities.js';
import { matchOffers, validHostname, isIntermediary } from '../lib/matcher.js';
import { validateFeed } from '../lib/feed.js';
import { createController } from '../lib/controller.js';
import { acceptFeed, CACHE_KEY, SAVED_KEY } from '../lib/cache.js';
import { buildInventory } from '../ingestion/inventory.js';
import { mappingCoverage } from '../ingestion/mapping-review.js';
import { mappingDisposition } from '../ingestion/mapping-dispositions.js';
import { offerFixture, feedFixture, NOW } from './fixtures.js';
import { productFixture, collectionFixture, CHECKED } from './ingestion-fixtures.js';

const hash = (value) => createHash('sha256').update(value).digest('hex').slice(0, 32);
const entryNamed = (name) => MERCHANT_IDENTITIES.find((entry) => entry.name === name);
function boundOffer(binding, product = true) {
  return offerFixture({
    id: binding.id, detailUrl: binding.url, title: binding.title ?? 'Synthetic source reference', matching: [],
    sources: [{ ...(product ? { type: 'catalogue', url: binding.url, page: null } : binding.source), checkedAt: NOW }],
    redemption: { channels: ['unknown'], countries: [], steps: [], restrictions: binding.requiredRestriction ? [binding.requiredRestriction] : [], expiresOn: null },
    availability: { ordering: 'unknown', stock: 'unknown', verification: 'unconfirmed', checkedAt: null, reason: 'Synthetic mapping fixture, not availability evidence.' },
  });
}

test('every registry binding has a stable hash, public evidence and validated exact-host rules', () => {
  for (const entry of MERCHANT_IDENTITIES) {
    assert.equal(new URL(entry.evidence.url).protocol, 'https:');
    assert.ok(entry.evidence.excerpt.length > 20, entry.name);
    assert.equal(new Set(entry.hosts).size, entry.hosts.length);
    for (const host of entry.hosts) {
      assert.equal(validHostname(host), true, host);
      if (isIntermediary(host)) assert.equal(entry.relationship, 'direct_platform_benefit');
    }
    for (const [product, bindings] of [[true, entry.products], [false, entry.references]]) for (const binding of bindings) {
      assert.equal(binding.id, `cera:${product ? 'sku' : 'url'}:${hash(product ? binding.sku : binding.url)}`);
      const offer = boundOffer(binding, product);
      const rules = identityMappings(offer, product ? { sku: binding.sku } : { sku: null });
      for (const host of entry.hosts) assert.ok(rules.some((r) => r.hostname === host), `${entry.name}: ${host}`);
      assert.ok(rules.every((r) => r.includeSubdomains === false && r.registry === 'merchant_identity' && r.mappingVersion === MAPPING_VERSION));
      validateFeed(feedFixture([{ ...offer, matching: rules }]));
      for (const changes of [{ id: `${offer.id}0` }, { detailUrl: `${offer.detailUrl}-new` }, { sources: [] }]) {
        assert.equal(identityMappings({ ...offer, ...changes }).length, 0, `${entry.name}: wrong binding`);
      }
      if (product) {
        assert.equal(identityMappings({ ...offer, title: `${offer.title} new edition` }).length, 0);
        assert.equal(identityMappings(offer, { sku: 'other_promotion' }).length, 0);
        assert.equal(identityMappings({ ...offer, sources: [{ ...offer.sources[0], type: 'webshop' }] }).length, 0);
      } else {
        const source = offer.sources[0];
        assert.equal(identityMappings({ ...offer, sources: [{ ...source, url: source.url.replace('.html', '-other.html') + (source.type === 'sitemap' ? '?other' : '') }] }).length, 0);
        if (source.page) assert.equal(identityMappings({ ...offer, sources: [{ ...source, page: source.page + 1 }] }).length, 0);
        assert.equal(identityMappings({ ...offer, sources: [...offer.sources, { type: 'catalogue', url: offer.detailUrl }] }).length, 0);
      }
    }
  }
});

test('Foot Locker requires the exact restriction and matching stays local, neutral and spoof-resistant', () => {
  const binding = entryNamed('Foot Locker Belgium').products[0];
  const original = boundOffer(binding);
  const snapshot = JSON.stringify(original);
  const offer = withOfferIdentityMappings(original);
  assert.deepEqual(offer.redemption, original.redemption);
  assert.deepEqual(offer.availability, original.availability);
  assert.equal(withOfferIdentityMappings({ ...original, redemption: { ...original.redemption, restrictions: [] } }).matching.length, 0);
  for (const host of ['footlocker.be', 'www.footlocker.be']) assert.equal(matchOffers([offer], `https://${host}/products`).length, 1);
  for (const url of ['https://footlocker.com/', 'https://shop.footlocker.be/', 'https://footlocker.be.evil.example/', 'https://evil.example/?url=https://footlocker.be', 'https://footlocker.be@evil.example/', 'https://user@footlocker.be/', 'data:text/plain,footlocker.be']) assert.equal(matchOffers([offer], url).length, 0, url);
  assert.equal(JSON.stringify(original), snapshot);
});

test('overlay replaces withdrawn registry rules, preserves direct-source rules and respects the 20-rule bound', () => {
  const offer = boundOffer(entryNamed('BergHOFF Belgium').products[0]);
  const direct = { hostname: 'direct.example', includeSubdomains: false, relationship: 'merchant', evidenceUrl: offer.detailUrl, reason: 'Synthetic reviewed direct link.' };
  const withdrawn = { ...direct, hostname: 'withdrawn.example', registry: 'merchant_identity', mappingVersion: 1 };
  const next = withOfferIdentityMappings({ ...offer, matching: [direct, withdrawn] });
  assert.deepEqual(next.matching[0], direct);
  assert.equal(next.matching.some((r) => r.hostname === withdrawn.hostname), false);
  assert.equal(next.matching.length, 3);
  assert.deepEqual(withOfferIdentityMappings(next), next);
  const capped = withOfferIdentityMappings({ ...offer, matching: Array.from({ length: 20 }, (_, i) => ({ ...direct, hostname: `host-${i}.example` })) });
  assert.equal(capped.matching.length, 20);
  const removed = withOfferIdentityMappings({ ...next, id: 'fixture:withdrawn-binding' });
  assert.deepEqual(removed.matching, [direct]);
  const override = { ...direct, hostname: 'berghoff-belgium.be' };
  assert.deepEqual(withOfferIdentityMappings({ ...offer, matching: [override] }).matching[0], override);
});

test('pre-registry Foot Locker rules migrate by exact fingerprint and cannot bypass current restriction guards', () => {
  const offer = boundOffer(entryNamed('Foot Locker Belgium').products[0]);
  const legacy = ['footlocker.be', 'www.footlocker.be'].map((hostname) => ({
    hostname, includeSubdomains: false, relationship: 'merchant', evidenceUrl: offer.detailUrl,
    reason: 'Handmatig beoordeelde Belgische Foot Locker-identiteit (3 december 2026), gekoppeld aan de expliciete winkelvoorwaarde van deze Cera-promotie. Geen online verzilvering of bevestigde beschikbaarheid; alleen deze exacte Belgische host.',
  }));
  const migrated = withOfferIdentityMappings({ ...offer, matching: legacy });
  assert.equal(migrated.matching.length, 2);
  assert.ok(migrated.matching.every((rule) => rule.registry === 'merchant_identity'));
  const changed = { ...offer, matching: legacy, redemption: { ...offer.redemption, restrictions: [] } };
  assert.deepEqual(withOfferIdentityMappings(changed).matching, []);
  assert.deepEqual(withOfferIdentityMappings({ ...offer, matching: legacy, id: 'fixture:other' }).matching, []);
  const direct = { ...legacy[0], reason: 'Independent reviewed direct-source rule.' };
  assert.deepEqual(withOfferIdentityMappings({ ...changed, matching: [direct] }).matching, [direct]);
});

test('shared platforms require explicit direct-platform benefits; unrelated lookalikes and venues never match', () => {
  const bol = withOfferIdentityMappings(boundOffer(entryNamed('bol').products[0]));
  assert.equal(bol.matching[0].relationship, 'direct_platform_benefit');
  assert.equal(matchOffers([bol], 'https://www.bol.com/be/nl/').length, 1);
  assert.equal(matchOffers([bol], 'https://seller.bol.com/').length, 0);
  for (const [name, badHost] of [['WONDR care', 'wondr.be'], ['Crumbel', 'crumblcookies.com'], ['RIEDEL glassware', 'riedel.net'], ['Het Witte Paard', 'wittepaard.be'], ['Bal Special Genk', 'balspecial.org']]) {
    const entry = entryNamed(name);
    const offer = withOfferIdentityMappings(boundOffer(entry.products[0] ?? entry.references[0], !!entry.products.length));
    assert.ok(offer.matching.length);
    assert.equal(matchOffers([offer], `https://${badHost}/`).length, 0);
  }
  const botanique = withOfferIdentityMappings(boundOffer(entryNamed('Wintertijd Leuven / Botanique Magique').products[0]));
  for (const host of ['ticketshop.ticketmatic.com', 'www.leuven.be', 'ing.arena.brussels']) assert.equal(matchOffers([botanique], `https://${host}/`).length, 0);
});

test('ingestion maps first-pass sitemap references, retains exact provenance and withdraws stale direct mappings', () => {
  const binding = entryNamed('Countryside / Holiday Expo Gent').references[0];
  const candidate = { url: binding.url, source: { ...binding.source, checkedAt: CHECKED } };
  delete candidate.source.page; // Discovery does not serialize absent sitemap pages.
  const product = productFixture(0, { sku: 'Continuo_BergHOFF', name: 'BergHOFF', url: 'https://voordelen.cera.coop/berghoff' });
  const collections = [collectionFixture([product])];
  const previous = buildInventory({ collections, candidates: [candidate], generatedAt: CHECKED });
  assert.equal(previous.feed.offers.find((o) => o.detailUrl === binding.url).matching.length, 3);
  const productOffer = previous.feed.offers.find((o) => o.title === 'BergHOFF');
  productOffer.matching.push({ hostname: 'stale.example', includeSubdomains: false, relationship: 'merchant', evidenceUrl: productOffer.detailUrl, reason: 'Old direct mapping without remaining field evidence.' });
  const original = JSON.stringify(previous);
  const next = buildInventory({ collections: [collectionFixture([productFixture(1)])], previous, generatedAt: CHECKED });
  const retained = next.feed.offers.find((o) => o.id === productOffer.id);
  assert.equal(retained.matching.some((r) => r.hostname === 'stale.example'), false);
  assert.equal(retained.matching.length, 2);
  assert.deepEqual(retained.sources, productOffer.sources);
  assert.equal(retained.availability.checkedAt, productOffer.availability.checkedAt);
  assert.equal(JSON.stringify(previous), original);
  const report = mappingCoverage(next);
  assert.equal(report.counts.mappedProducts, 1);
  assert.equal(report.counts.mappedReferences, 1);
});

test('classified non-mappings never turn bundles, competitions, carrier or pickup links into rules', () => {
  const offer = offerFixture({ id: 'cera:sku:ca8d7a4fefb8868c34bcb190f8c61d8e', detailUrl: 'https://voordelen.cera.coop/kerst-take-away', matching: [] });
  const evidence = { sku: '2026_11_KerstTakeAway' };
  assert.equal(mappingDisposition(offer, evidence).category, 'pickup_only');
  assert.equal(mappingDisposition({ ...offer, id: 'fixture:other' }, evidence), null);
  assert.equal(mappingDisposition(offer, { sku: 'another_season' }), null);
  assert.equal(withOfferIdentityMappings(offer).matching.length, 0);
});

test('controller read overlays an existing downloaded cache without writes or changed snapshot/saved/sync state', async () => {
  const offer = boundOffer(entryNamed('BergHOFF Belgium').products[0]);
  const feed = feedFixture([offer]);
  const state = { [SAVED_KEY]: [offer.id], ceraSyncV1: { etag: '"original"', checkedAt: NOW } };
  let writes = 0;
  const storage = { get: async (key) => ({ [key]: structuredClone(state[key]) }), set: async (values) => { writes++; Object.assign(state, structuredClone(values)); } };
  await acceptFeed(JSON.stringify(feed), { storage, origin: 'download', receivedAt: NOW });
  const before = JSON.stringify(state);
  const controller = createController({ storage, locks: { request: async (_name, _options, operation) => operation() } });
  const result = await controller.read();
  assert.equal(result.cache.feed.offers[0].matching.length, 2);
  assert.equal(result.cache.feed.snapshotId, state[CACHE_KEY].feed.snapshotId);
  assert.equal(result.cache.receivedAt, NOW);
  assert.deepEqual(result.cache.feed.health, state[CACHE_KEY].feed.health);
  assert.deepEqual(result.savedIds, [offer.id]);
  assert.equal(JSON.stringify(state), before);
  assert.equal(writes, 1);
  assert.deepEqual(withIdentityMappings(result.cache.feed), result.cache.feed);
  await acceptFeed(JSON.stringify(feed), { storage, origin: 'download', receivedAt: NOW });
  assert.deepEqual(state[CACHE_KEY].feed.offers[0].matching, []);
});

test('feed validation preserves replaceable provenance and rejects malformed registry metadata', () => {
  const offer = withOfferIdentityMappings(boundOffer(entryNamed('BergHOFF Belgium').products[0]));
  assert.deepEqual(validateFeed(feedFixture([offer])).offers[0].matching, offer.matching);
  for (const changes of [{ registry: 'unreviewed' }, { mappingVersion: 0 }, { mappingVersion: 1.5 }, { mappingVersion: undefined }, { evidenceUrl: 'https://voordelen.cera.coop/unrelated' }]) {
    assert.throws(() => validateFeed(feedFixture([{ ...offer, matching: [{ ...offer.matching[0], ...changes }] }])));
  }
});
