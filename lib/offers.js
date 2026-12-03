import { elapsedHours, endOfDateExclusive, isBefore, startOfDate } from './dates.js';

export const MAX_VERIFICATION_AGE_HOURS = 48;

export function orderingState(offer, now = new Date().toISOString()) {
  const { ordering, availability } = offer;
  if (ordering.endDate && !isBefore(now, endOfDateExclusive(ordering.endDate, ordering.timeZone))) {
    return 'ordering_closed';
  }
  if (availability.ordering === 'closed') return 'ordering_closed';
  if (ordering.startDate && isBefore(now, startOfDate(ordering.startDate, ordering.timeZone))) {
    return 'upcoming';
  }
  const age = availability.checkedAt ? elapsedHours(availability.checkedAt, now) : Infinity;
  if (availability.verification !== 'verified' || age < 0 || age >= MAX_VERIFICATION_AGE_HOURS) {
    return 'unconfirmed';
  }
  if (availability.stock === 'sold_out') return 'sold_out';
  return availability.ordering === 'open' ? 'orderable' : 'unconfirmed';
}

export function mayAlert(offer, now) {
  return orderingState(offer, now) === 'orderable';
}

export function redemptionLabel(offer) {
  const { channels, countries } = offer.redemption;
  if (channels.length === 1 && channels[0] === 'in_store') {
    return countries.length === 1 && countries[0] === 'BE'
      ? 'Alleen in Belgische winkels · niet online'
      : 'Alleen in de winkel · niet online';
  }
  if (channels.includes('in_store') && channels.includes('online')) return 'Online en in de winkel';
  if (channels.length === 1 && channels[0] === 'online') return 'Online';
  return 'Bekijk de inwisselvoorwaarden';
}
