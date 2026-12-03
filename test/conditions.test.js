import test from 'node:test';
import assert from 'node:assert/strict';
import { dutchDate, interpretConditions } from '../ingestion/conditions.js';

const fields = (terms, delivery = '') => ({ terms_and_conditions: { text: terms }, delivery_description: { text: delivery } });

test('Dutch human dates are strict and never repaired from malformed source text', () => {
  assert.equal(dutchDate('04/11/2026'), '2026-11-04');
  assert.equal(dutchDate('3 februari 2027'), '2027-02-03');
  for (const value of ['17.06.206', '31/02/2026', '28 september', '2026-12-31', '12/31/2026']) assert.equal(dutchDate(value), null);
});

test('ordering and voucher expiry are independent, with field excerpts and unresolved raw semantics', () => {
  const result = interpretConditions(fields('Aanbod geldig van 28 september 2026 tot en met 31 december 2026 of zolang de voorraad strekt.', 'Levering\n\nE-voucher\n\nDe voucher is geldig tot 17 juli 2029.'), { voucher_expiration_date: '2029-07-18 00:00:00' });
  assert.equal(result.ordering.endDate, '2026-12-31');
  assert.equal(result.redemption.expiresOn, '2029-07-17');
  assert.deepEqual(result.redemption.channels, ['unknown']);
  assert.ok(result.claims.some((c) => c.path === 'redemption.expiresOn' && c.field === 'delivery_description'));
  assert.equal(result.conflicts[0].raw, '2029-07-18 00:00:00');
});

test('Foot Locker stores-only restriction and quantity limit survive normalization', () => {
  const result = interpretConditions(fields('Voorwaarden\n\nAanbod geldig vanaf 5 oktober 2026 tot en met 31 december 2026, of zolang de voorraad strekt.\n\nPer vennotennummer mag je 1 voucher bestellen.\n\nDe vouchers zijn enkel inwisselbaar in Belgische Foot Locker-winkels (niet via de online store).', 'Levering\n\nE-voucher'));
  assert.deepEqual(result.redemption.channels, ['in_store']);
  assert.deepEqual(result.redemption.countries, ['BE']);
  assert.match(result.redemption.restrictions.join(' '), /niet via de online store/);
  assert.match(result.redemption.restrictions.join(' '), /1 voucher/);
  assert.match(result.redemption.restrictions.join(' '), /zolang de voorraad/);
});

test('event dates cannot replace ordering deadlines; raw dates do not override human dates', () => {
  const result = interpretConditions(fields('Aanbod geldig van 1 december 2026 tot en met 20 februari 2027, of zolang de voorraad strekt.'), { salable_until: '2027-02-27 17:30:00' });
  assert.equal(result.ordering.endDate, '2027-02-20');
  assert.equal(result.conflicts[0].field, 'salable_until');
  assert.equal(result.conflicts[0].human, '2027-02-20');
});

test('relative, yearless, conflicting and invalid dates remain unresolved', () => {
  for (const text of ['Aanbod geldig van 28 september tot en met 31 december 2026.', 'Je kan tickets bestellen tot twee weken voor elke run.', 'Aanbod geldig van 17.06.206 tot en met 03.01.2027.']) {
    assert.equal(interpretConditions(fields(text)).ordering.endDate, null);
  }
  const result = interpretConditions(fields('Aanbod geldig van 1 mei 2026 tot en met 31 mei 2026.\n\nAanbod geldig van 1 mei 2026 tot en met 30 juni 2026.'));
  assert.equal(result.ordering.endDate, null);
  assert.ok(result.reviewReasons.includes('conflicting_human_ordering_dates'));
  assert.equal(interpretConditions(fields('', 'De vouchers zijn onbeperkt geldig.'), { voucher_expiration_date: '2036-05-12 00:00:00' }).redemption.expiresOn, null);
  assert.equal(interpretConditions(fields('Per vennotennummer mag je 1 voucher bestellen.', 'Levering\n\nE-tickets')).type, 'other');
});
