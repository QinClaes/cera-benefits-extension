import { Temporal as TemporalFallback } from './vendor/temporal.js';

const T = globalThis.Temporal ?? TemporalFallback;
export const OFFER_TIME_ZONE = 'Europe/Brussels';

export function plainDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new RangeError('Expected a calendar date in YYYY-MM-DD format');
  }
  return T.PlainDate.from(value, { overflow: 'reject' });
}

export function instant(value) {
  return T.Instant.from(value);
}

export function startOfDate(value, timeZone = OFFER_TIME_ZONE) {
  return plainDate(value).toZonedDateTime(timeZone).toInstant().toString();
}

export function endOfDateExclusive(value, timeZone = OFFER_TIME_ZONE) {
  return plainDate(value).add({ days: 1 }).toZonedDateTime(timeZone).toInstant().toString();
}

export function isBefore(left, right) {
  return T.Instant.compare(instant(left), instant(right)) < 0;
}

export function elapsedHours(earlier, later) {
  return (instant(later).epochMilliseconds - instant(earlier).epochMilliseconds) / 3_600_000;
}

export function validateWindow(window) {
  const { startDate = null, endDate = null, timeZone = OFFER_TIME_ZONE } = window;
  if (timeZone !== OFFER_TIME_ZONE) throw new RangeError('Unsupported offer timezone');
  if (startDate) plainDate(startDate);
  if (endDate) plainDate(endDate);
  if (startDate && endDate && T.PlainDate.compare(plainDate(startDate), plainDate(endDate)) > 0) {
    throw new RangeError('Ordering start date is after its deadline');
  }
  return { startDate, endDate, timeZone };
}
