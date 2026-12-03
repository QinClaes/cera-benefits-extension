import test from 'node:test';
import assert from 'node:assert/strict';
import { mayAlert, orderingState, redemptionLabel } from '../lib/offers.js';
import { NOW, offerFixture } from './fixtures.js';

test('store-only offers can be orderable without claiming online redemption or known stock', () => {
  const offer = offerFixture();
  assert.equal(orderingState(offer, NOW), 'orderable');
  assert.equal(mayAlert(offer, NOW), true);
  assert.match(redemptionLabel(offer), /Belgische winkels · niet online/);
  assert.equal(offer.availability.stock, 'unknown');
});

test('explicit sold-out source wins over open dates', () => {
  const offer = offerFixture();
  offer.availability.stock = 'sold_out';
  assert.equal(orderingState(offer, NOW), 'sold_out');
  assert.equal(mayAlert(offer, NOW), false);
});

test('future-dated magazine record with broken link remains unconfirmed', () => {
  const offer = offerFixture();
  offer.availability.verification = 'unconfirmed';
  offer.availability.reason = 'Detail returned 404; printed order deadline is in the future.';
  assert.equal(orderingState(offer, NOW), 'unconfirmed');
  assert.equal(mayAlert(offer, NOW), false);
});

test('closed ordering is independent of future voucher redemption expiry', () => {
  const offer = offerFixture();
  offer.ordering.endDate = '2026-11-30';
  offer.redemption.expiresOn = '2029-07-17';
  assert.equal(orderingState(offer, NOW), 'ordering_closed');
  assert.equal(offer.redemption.expiresOn, '2029-07-17');
});

test('inclusive deadline changes state locally at Belgian midnight', () => {
  const offer = offerFixture();
  offer.availability.checkedAt = '2026-12-31T12:00:00Z';
  assert.equal(orderingState(offer, '2026-12-31T22:59:59.999Z'), 'orderable');
  assert.equal(orderingState(offer, '2026-12-31T23:00:00Z'), 'ordering_closed');
});

test('48-hour stale, future and missing verification never produce positive alerts', () => {
  const offer = offerFixture();
  assert.equal(orderingState(offer, '2026-12-05T16:59:59Z'), 'orderable');
  assert.equal(orderingState(offer, '2026-12-05T17:00:00Z'), 'unconfirmed');
  assert.equal(orderingState(offer, '2026-12-02T17:00:00Z'), 'unconfirmed');
  offer.availability.checkedAt = null;
  assert.equal(orderingState(offer, NOW), 'unconfirmed');
});

test('upcoming ordering is not announced as currently available', () => {
  const offer = offerFixture();
  offer.ordering.startDate = '2026-12-04';
  assert.equal(orderingState(offer, NOW), 'upcoming');
  assert.equal(mayAlert(offer, NOW), false);
});
