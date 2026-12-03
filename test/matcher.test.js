import test from 'node:test';
import assert from 'node:assert/strict';
import { matchOffers, validHostname } from '../lib/matcher.js';
import { reviewedMappings } from '../ingestion/mappings.js';
import { validateFeed } from '../lib/feed.js';
import { feedFixture } from './fixtures.js';
import { buildInventory } from '../ingestion/inventory.js';
import { CHECKED, collectionFixture, productFixture } from './ingestion-fixtures.js';

const rule = { hostname: 'merchant.example', includeSubdomains: true, relationship: 'merchant' };
const offers = [{ id: 'a', matching: [rule] }, { id: 'b', matching: [rule], redemption: { channels: ['in_store'] } }, { id: 'unresolved', matching: [] }];

test('local matching returns multiple promotions including store-only, with hostname boundaries', () => {
  assert.deepEqual(matchOffers(offers, 'https://shop.merchant.example/checkout').map((o) => o.id), ['a', 'b']);
  for (const url of ['https://notmerchant.example', 'https://merchant.example.attacker.test', 'chrome://settings', 'https://user:pass@merchant.example', 'invalid']) assert.deepEqual(matchOffers(offers, url), []);
  assert.equal(matchOffers([{ matching: [{ ...rule, includeSubdomains: false }] }], 'https://shop.merchant.example').length, 0);
});

test('generic ticketing/platform domains are excluded unless the benefit is for that platform itself', () => {
  const unrelated = { matching: [{ ...rule, hostname: 'www.ticketmaster.be' }] };
  assert.deepEqual(matchOffers([unrelated], 'https://www.ticketmaster.be/'), []);
  const direct = { matching: [{ ...rule, hostname: 'bol.com', relationship: 'direct_platform_benefit' }] };
  assert.equal(matchOffers([direct], 'https://www.bol.com').length, 1);
});

test('reviewed source link disappears => mapping disappears; never carry domains to a similarly named promotion', () => {
  const fields = { terms_and_conditions: { links: ['https://www.neuhauschocolates.com/'] } };
  assert.equal(reviewedMappings('2026_09_Neuhaus', fields, 'https://voordelen.cera.coop/neuhaus').length, 1);
  assert.equal(reviewedMappings('2026_09_Neuhaus', {}, 'https://voordelen.cera.coop/neuhaus').length, 0);
  assert.equal(reviewedMappings('2027_09_Neuhaus', fields, 'https://voordelen.cera.coop/neuhaus').length, 0);
});

test('new direct organiser links match only their reviewed exact host and original promotion', () => {
  for (const [sku, field, hostname] of [
    ['2026_03_DiningExpress', 'terms_and_conditions', 'www.dinerexpress.be'],
    ['2026_09_WinterValley', 'location_description', 'winter.adventure-valley.be'],
    ['2026_09_WKVeldrijdenOostende', 'dates_description', 'www.ostend2027.com'],
  ]) {
    const fields = { [field]: { links: [`https://${hostname}/practical`] } };
    const matching = reviewedMappings(sku, fields, 'https://voordelen.cera.coop/example');
    assert.equal(matching.length, 1);
    assert.equal(matchOffers([{ matching }], `https://${hostname}/`).length, 1);
    assert.equal(matchOffers([{ matching }], `https://other.${hostname}/`).length, 0);
    assert.equal(reviewedMappings(sku, {}, 'https://voordelen.cera.coop/example').length, 0);
    assert.equal(reviewedMappings(`other_${sku}`, fields, 'https://voordelen.cera.coop/example').length, 0);
  }
});

test('mapping contract requires a safe DNS hostname and provenance on the same offer', () => {
  for (const host of ['localhost', '127.0.0.1', 'merchant.example:443', 'merchant..example', '*.example.com', 'UPPER.example']) assert.equal(validHostname(host), false);
  const feed = feedFixture();
  feed.offers[0].matching = [{ ...rule, evidenceUrl: feed.offers[0].sources[0].url, reason: 'Synthetic reviewed merchant link.' }];
  assert.equal(validateFeed(feed).offers[0].matching.length, 1);
  feed.offers[0].matching[0].evidenceUrl = 'https://voordelen.cera.coop/unrelated';
  assert.throws(() => validateFeed(feed), /offer source/);
});

test('reviewed Belgian Foot Locker identity stays exact, promotion-specific and store-only', () => {
  const fields = { terms_and_conditions: { text: '*De vouchers zijn enkel inwisselbaar in Belgische Foot Locker-winkels (niet via de online store).', links: [] } };
  const url = 'https://voordelen.cera.coop/foot-locker-1';
  const map = (sku, sourceUrl, terms, name = 'Foot Locker') => buildInventory({ collections: [collectionFixture([productFixture(0, { sku, url: sourceUrl, name, attributes: [{ name: 'terms_and_conditions', value: terms ?? '' }] })])], generatedAt: CHECKED }).feed.offers[0].matching;
  const matching = map('2026_10_FootLocker', url, fields.terms_and_conditions.text);
  assert.equal(matching.length, 2);
  for (const host of ['footlocker.be', 'www.footlocker.be']) assert.equal(matchOffers([{ matching }], `https://${host}/nl?private=query`).length, 1);
  for (const host of ['footlocker.nl', 'footlocker.com', 'other.footlocker.be', 'www.footlocker.be.attacker.test']) assert.equal(matchOffers([{ matching }], `https://${host}/`).length, 0);
  assert.equal(map('2027_10_FootLocker', url, fields.terms_and_conditions.text).length, 0);
  assert.equal(map('2026_10_FootLocker', `${url}-other`, fields.terms_and_conditions.text).length, 0);
  assert.equal(map('2026_10_FootLocker', url, '').length, 0);
  assert.equal(map('2026_10_FootLocker', url, 'Online only').length, 0);
  assert.equal(map('2026_10_FootLocker', url, fields.terms_and_conditions.text, 'Different title').length, 0);
  assert.ok(matching.every(m => m.evidenceUrl === url && /geen bevestigde beschikbaarheid, online verzilvering/.test(m.reason)));
});
