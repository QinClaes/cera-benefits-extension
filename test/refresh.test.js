import test from 'node:test';
import assert from 'node:assert/strict';
import { refreshPlan, magazineFamily, allowedSource } from '../ingestion/policy.js';
import { transportKind, MAGAZINE_INDEX } from '../ingestion/http.js';
import { discoverEditions } from '../ingestion/discovery.js';
import { buildInventory } from '../ingestion/inventory.js';
import { CHECKED, collectionFixture, candidateFixture } from './ingestion-fixtures.js';

test('only CeraSelect and ENJOY can enter discovery or the HTTP transport', () => {
  const links = ['CeraSelect', 'Enjoy', 'CeraScoop', 'Engage'].map((family) => `https://magazines.cera.coop/${family}/NL/2026/9/test.html`);
  assert.deepEqual(links.map(transportKind), ['magazine', 'magazine', null, null]);
  assert.deepEqual(discoverEditions(links.map((url) => `<a href="${url}">edition</a>`).join(''), MAGAZINE_INDEX), links.slice(0, 2));
  assert.equal(magazineFamily('https://magazines.cera.coop.attacker.example/CeraSelect/NL/2026/9/test.html'), null);
  assert.equal(allowedSource({ type: 'sitemap', url: links[3] }), false, 'An excluded magazine cannot be laundered as a different source type');
});

test('weekly webshop refresh follows Belgian calendar days across daylight saving', () => {
  const lastSuccess = { webshop: '2027-03-24T09:00:00Z' }; // 10:00 Brussels
  assert.equal(refreshPlan({ now: '2027-03-31T07:59:59Z', lastSuccess }).webshop.due, false);
  assert.equal(refreshPlan({ now: '2027-03-31T08:00:00Z', lastSuccess }).webshop.due, true);
  assert.equal(refreshPlan({ now: CHECKED }).webshop.due, true);
  const autumn = { webshop: '2027-10-24T08:00:00Z' };
  assert.equal(refreshPlan({ now: '2027-10-31T08:59:59Z', lastSuccess: autumn }).webshop.due, false);
  assert.equal(refreshPlan({ now: '2027-10-31T09:00:00Z', lastSuccess: autumn }).webshop.due, true);
});

test('CeraSelect refreshes on the last day of March and September in Brussels', () => {
  const lastSuccess = { CeraSelect: '2026-10-01T09:00:00Z' };
  assert.equal(refreshPlan({ now: '2027-03-30T21:59:59Z', lastSuccess }).magazines.CeraSelect.due, false);
  assert.equal(refreshPlan({ now: '2027-03-30T22:00:00Z', lastSuccess }).magazines.CeraSelect.due, true);
  const spring = { CeraSelect: '2027-03-31T07:00:00Z' };
  assert.equal(refreshPlan({ now: '2027-09-29T21:59:59Z', lastSuccess: spring }).magazines.CeraSelect.due, false);
  assert.equal(refreshPlan({ now: '2027-09-29T22:00:00Z', lastSuccess: spring }).magazines.CeraSelect.due, true);
});

test('ENJOY refreshes on May 31, with bootstrap and missed-slot catch-up', () => {
  const lastSuccess = { Enjoy: '2026-06-01T08:00:00Z' };
  assert.equal(refreshPlan({ now: '2027-05-30T21:59:59Z', lastSuccess }).magazines.Enjoy.due, false);
  assert.equal(refreshPlan({ now: '2027-05-30T22:00:00Z', lastSuccess }).magazines.Enjoy.due, true);
  assert.equal(refreshPlan({ now: '2027-06-04T08:00:00Z', lastSuccess }).magazines.Enjoy.due, true);
  assert.equal(refreshPlan({ now: '2027-12-04T08:00:00Z', lastSuccess: { Enjoy: '2027-06-04T08:00:00Z' } }).magazines.Enjoy.due, false);
  assert.equal(refreshPlan({ now: CHECKED }).magazines.Enjoy.due, true);
});

test('excluded magazine-only records disappear from the active inventory, not from historical evidence', () => {
  const candidate = candidateFixture();
  const previous = buildInventory({ collections: [collectionFixture()], candidates: [candidate], generatedAt: CHECKED });
  const oldCandidate = previous.feed.offers.find((o) => o.detailUrl === candidate.url);
  oldCandidate.sources[0].url = oldCandidate.sources[0].url.replace('/CeraSelect/', '/CeraScoop/');
  const unchanged = JSON.stringify(previous);
  const next = buildInventory({ collections: [collectionFixture()], previous, generatedAt: CHECKED });
  assert.equal(next.feed.offers.length, 1);
  assert.equal(previous.feed.offers.length, 2);
  assert.equal(next.feed.offers.some((o) => o.sources.some((s) => s.url.includes('/CeraScoop/'))), false);
  assert.equal(JSON.stringify(previous), unchanged);
});

test('mixed provenance keeps the offer but removes excluded magazine support', () => {
  const candidate = candidateFixture();
  const previous = buildInventory({ collections: [collectionFixture()], candidates: [candidate], generatedAt: CHECKED });
  const old = previous.feed.offers.find((o) => o.detailUrl === candidate.url);
  old.sources.push({ ...old.sources[0], url: old.sources[0].url.replace('/CeraSelect/', '/Engage/') });
  const next = buildInventory({ collections: [collectionFixture()], previous, generatedAt: CHECKED });
  assert.equal(next.feed.offers.length, 2);
  assert.equal(next.feed.offers.find((o) => o.id === old.id).sources.length, 1);
  const excluded = { ...candidate, source: { ...candidate.source, url: candidate.source.url.replace('/CeraSelect/', '/Engage/') } };
  assert.equal(buildInventory({ collections: [collectionFixture()], candidates: [excluded], generatedAt: CHECKED }).feed.offers.length, 1);
});

test('magazine slots survive year rollover and successes are source-independent', () => {
  const lastSuccess = { webshop: '2027-01-01T09:00:00Z', CeraSelect: '2026-09-30T09:00:00Z', Enjoy: '2026-05-31T09:00:00Z' };
  const plan = refreshPlan({ now: '2027-01-02T09:00:00Z', lastSuccess });
  assert.equal(plan.magazines.CeraSelect.latestScheduledDate, '2026-09-30');
  assert.equal(plan.magazines.CeraSelect.nextScheduledDate, '2027-03-31');
  assert.equal(plan.magazines.Enjoy.nextScheduledDate, '2027-05-31');
  assert.equal(plan.magazines.CeraSelect.due, false);
  assert.equal(plan.magazines.Enjoy.due, false);
  assert.equal(refreshPlan({ now: '2027-01-02T09:00:00Z', lastSuccess: { webshop: lastSuccess.webshop } }).magazines.Enjoy.due, true);
});
