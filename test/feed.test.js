import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_FEED_BYTES, parseFeed, validateFeed } from '../lib/feed.js';
import { feedFixture, offerFixture } from './fixtures.js';

test('valid source-backed fixture is accepted and unapproved extra fields are not retained', () => {
  const input = feedFixture();
  input.privateToken = 'must not propagate';
  input.offers[0].remoteHtml = '<script>bad()</script>';
  const result = validateFeed(input);
  assert.equal(result.offers.length, 1);
  assert.equal(result.privateToken, undefined);
  assert.equal(result.offers[0].remoteHtml, undefined);
  assert.notEqual(result.offers[0], input.offers[0]);
});

test('domain-unresolved and magazine-only unconfirmed offers are retained', () => {
  const offer = offerFixture({ detailUrl: null });
  offer.availability = { ordering: 'unknown', stock: 'unknown', verification: 'unconfirmed', checkedAt: null, reason: 'Printed offer; broken detail link.' };
  offer.sources = [{ type: 'magazine', url: 'https://magazines.cera.coop/CeraSelect/NL/2026/9/CeraSelect_2026_2_NL_CJBY54V8R.html', checkedAt: '2026-12-03T16:00:00Z', edition: '2026 autumn', page: 38 }];
  assert.equal(validateFeed(feedFixture([offer])).offers.length, 1);
});

test('duplicate identifiers, unsupported versions and inconsistent dates are rejected', () => {
  assert.throws(() => validateFeed(feedFixture([offerFixture(), offerFixture()])), /duplicate/);
  assert.throws(() => validateFeed({ ...feedFixture(), schemaVersion: 999 }), /unsupported/);
  const feed = feedFixture();
  feed.offers[0].ordering.startDate = '2027-01-01';
  assert.throws(() => validateFeed(feed), /after/);
});

test('unsafe or credential-bearing detail/source URLs are rejected', () => {
  for (const url of ['javascript:alert(1)', 'https://voordelen.cera.coop.attacker.example/offer', 'https://localhost/private', 'https://user:secret@voordelen.cera.coop/offer', 'https://voordelen.cera.coop/customer/account']) {
    assert.throws(() => validateFeed(feedFixture([offerFixture({ detailUrl: url })])), /URL|source/);
  }
});

test('verified availability requires the exact checked webshop evidence', () => {
  const feed = feedFixture();
  feed.offers[0].sources[0].url = 'https://voordelen.cera.coop/airbnb';
  assert.throws(() => validateFeed(feed), /checked webshop/);
});

test('a freshly generated snapshot cannot precede observations', () => {
  const feed = feedFixture();
  feed.generatedAt = '2026-12-02T17:00:00Z';
  assert.throws(() => validateFeed(feed), /predate/);
});

test('invalid timestamps, unsafe source links and excessive input are rejected', () => {
  const feed = feedFixture();
  feed.generatedAt = '2026-12-03T17:00:00';
  assert.throws(() => validateFeed(feed), /offset/);
  feed.generatedAt = '2026-12-03T17:00:00Z';
  feed.offers[0].sources[0].url = 'https://voordelen.cera.coop/checkout/cart';
  assert.throws(() => validateFeed(feed), /public Cera/);
  assert.throws(() => parseFeed('x'.repeat(MAX_FEED_BYTES + 1)), /byte limit/);
  assert.throws(() => parseFeed('not json'));
});

test('empty initial inventory is representable without being a fake verified feed', () => {
  const feed = feedFixture([]);
  feed.health.sourceCheckedAt = null;
  assert.equal(validateFeed(feed).offers.length, 0);
  assert.equal(parseFeed(JSON.stringify(feed)).health.status, 'degraded');
});

test('practical source wording is optional, bounded, field-scoped and linked to existing evidence', () => {
  const feed = feedFixture();
  const entry = { kind: 'dates', field: 'dates_description', text: 'Vrijdag 19 februari 2027\n\n19 uur', sourceUrl: feed.offers[0].detailUrl, privateField: 'discard' };
  assert.deepEqual(validateFeed(feed).offers[0].practical, [], 'Older feeds remain readable');
  feed.offers[0].practical = [entry];
  const valid = validateFeed(feed).offers[0];
  assert.equal(valid.practical[0].text, entry.text);
  assert.equal(valid.practical[0].privateField, undefined);
  for (const change of [
    { kind: 'ordering' }, { field: 'warehouse_id' }, { kind: 'delivery' },
    { sourceUrl: 'https://voordelen.cera.coop/another-offer' },
    { sourceUrl: 'https://attacker.example/' }, { text: 'x'.repeat(6001) },
  ]) {
    const broken = structuredClone(feed);
    broken.offers[0].practical = [{ ...entry, ...change }];
    assert.throws(() => validateFeed(broken));
  }
  feed.offers[0].practical = Array(7).fill(entry);
  assert.throws(() => validateFeed(feed), /invalid array/);
});
