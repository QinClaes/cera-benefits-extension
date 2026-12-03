import test from 'node:test';
import assert from 'node:assert/strict';
import { elapsedHours, endOfDateExclusive, plainDate, startOfDate, validateWindow } from '../lib/dates.js';

test('Belgian ordering deadline includes the full local calendar day', () => {
  assert.equal(startOfDate('2026-12-31'), '2026-12-30T23:00:00Z');
  assert.equal(endOfDateExclusive('2026-12-31'), '2026-12-31T23:00:00Z');
});

test('summer and winter transitions use real calendar days, not 24-hour offsets', () => {
  assert.equal(elapsedHours(startOfDate('2026-03-29'), endOfDateExclusive('2026-03-29')), 23);
  assert.equal(elapsedHours(startOfDate('2026-10-25'), endOfDateExclusive('2026-10-25')), 25);
});

test('dates stay calendar dates and impossible or ambiguous strings are rejected', () => {
  assert.equal(plainDate('2028-02-29').toString(), '2028-02-29');
  for (const value of ['2026-02-29', '2026-04-31', '31/12/2026', '2026-12-31T00:00:00Z', '', null]) {
    assert.throws(() => plainDate(value), RangeError);
  }
});

test('invalid ordering windows and unsupported timezones are rejected', () => {
  assert.throws(() => validateWindow({ startDate: '2026-12-31', endDate: '2026-12-01' }));
  assert.throws(() => validateWindow({ timeZone: 'UTC' }));
});
