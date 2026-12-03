import { plainDate } from '../lib/dates.js';

export const NORMALIZER_VERSION = 6;
const MONTHS = ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december'];
const DATE = String.raw`(?:\d{1,2}[/.]\d{1,2}[/.]\d{4}|\d{1,2}\s+(?:${MONTHS.join('|')})\s+\d{4})`;

export function dutchDate(value) {
  const text = value.trim().toLowerCase();
  const numeric = /^(\d{1,2})[/.](\d{1,2})[/.](\d{4})$/.exec(text);
  const named = /^(\d{1,2})\s+([a-z]+)\s+(\d{4})$/.exec(text);
  const parts = numeric ? [numeric[3], numeric[2], numeric[1]] : named && MONTHS.includes(named[2]) ? [named[3], MONTHS.indexOf(named[2]) + 1, named[1]] : null;
  if (!parts || Number(parts[0]) < 2000 || Number(parts[0]) > 2100) return null;
  try { return plainDate(parts.map((v) => String(v).padStart(2, '0')).join('-')).toString(); } catch { return null; }
}

// Intentionally narrow templates. Missing years, relative/personal dates and
// malformed source dates stay as text; offset-free operational dates never win.
export function interpretConditions(fields, rawDates = {}) {
  const claims = [];
  const conflicts = [];
  const reviewReasons = [];
  const terms = fields.terms_and_conditions.text;
  const delivery = fields.delivery_description.text;
  const paragraphs = terms.split(/\n\s*\n/).map((s) => s.trim()).filter((s) => s && s !== 'Voorwaarden');
  const windows = [];
  for (const paragraph of paragraphs) {
    const match = new RegExp(`^(?:Aanbod geldig (?:vanaf|van)|Bestellen kan vanaf)\\s+(${DATE})\\s+(?:tot en met|t\\.e\\.m\\.)\\s+(${DATE})(?=[,.\\s]|$)`, 'i').exec(paragraph);
    if (!match) continue;
    const startDate = dutchDate(match[1]);
    const endDate = dutchDate(match[2]);
    if (startDate && endDate && startDate <= endDate) windows.push({ startDate, endDate, field: 'terms_and_conditions', excerpt: paragraph });
    else reviewReasons.push('invalid_human_ordering_dates');
  }
  const uniqueWindows = [...new Map(windows.map((w) => [`${w.startDate}:${w.endDate}`, w])).values()];
  const ordering = { startDate: null, endDate: null, timeZone: 'Europe/Brussels' };
  if (uniqueWindows.length === 1) {
    const window = uniqueWindows[0];
    Object.assign(ordering, { startDate: window.startDate, endDate: window.endDate });
    claims.push({ path: 'ordering', value: { ...ordering }, ...window });
    for (const [field, value] of [['salable_from', ordering.startDate], ['salable_until', ordering.endDate]]) {
      if (rawDates[field] && rawDates[field].slice(0, 10) !== value) conflicts.push({ path: 'ordering', human: value, field, raw: rawDates[field], reason: 'Human calendar date differs from offset-free operational field; the latter is not interpreted as an instant.' });
    }
  } else reviewReasons.push(uniqueWindows.length ? 'conflicting_human_ordering_dates' : 'ordering_dates_require_review');

  const channels = ['unknown'];
  const countries = [];
  const storeOnly = paragraphs.find((p) => /(?:enkel|alleen)\s+(?:inwisselbaar|geldig)\s+in\s+(?:(?:de\s+)?fysieke|Belgische)\b/i.test(p));
  if (storeOnly) {
    channels.splice(0, 1, 'in_store');
    if (/Belgische/.test(storeOnly)) countries.push('BE');
    claims.push({ path: 'redemption.channels', value: [...channels], field: 'terms_and_conditions', excerpt: storeOnly });
  }
  const expiryClaims = [];
  for (const [field, value] of [['terms_and_conditions', terms], ['delivery_description', delivery]]) {
    const expression = new RegExp(`(?:De|Je|Jouw)\\s+(?:Aveve-)?(?:voucher|waardebon|cadeaubon)\\s+is\\s+geldig\\s+tot(?:\\s+en\\s+met)?\\s+(${DATE})(?=[,.\\s]|$)`, 'gi');
    for (const match of value.matchAll(expression)) {
      const date = dutchDate(match[1]);
      if (date) expiryClaims.push({ value: date, field, excerpt: match[0] });
    }
  }
  const expiries = [...new Set(expiryClaims.map((c) => c.value))];
  const expiresOn = expiries.length === 1 ? expiries[0] : null;
  if (expiresOn) claims.push(...expiryClaims.map((c) => ({ path: 'redemption.expiresOn', ...c })));
  if (expiries.length > 1) { conflicts.push({ path: 'redemption.expiresOn', claims: expiryClaims }); reviewReasons.push('conflicting_human_redemption_dates'); }
  if (rawDates.voucher_expiration_date) {
    // Midnight on a following date often differs from inclusive printed expiry,
    // but no undocumented boundary/timezone conversion is assumed here.
    reviewReasons.push('raw_voucher_expiry_requires_review');
    conflicts.push({ path: 'redemption.expiresOn', human: expiresOn, field: 'voucher_expiration_date', raw: rawDates.voucher_expiration_date, wording: /onbeperkt geldig/i.test(delivery) ? 'onbeperkt geldig' : null, reason: 'Operational expiry semantics/timezone unknown; retained separately from human wording.' });
  }
  const eligibility = paragraphs.filter((p) => /(?:voorbehouden voor|geschikt vanaf|vanaf je \d+e verjaardag|(?:tussen|van) \d+ en \d+ jaar)/i.test(p));
  for (const excerpt of eligibility) claims.push({ path: 'eligibility', value: excerpt, field: 'terms_and_conditions', excerpt });
  // Keep the entire terms paragraphs, including stock ceilings and exceptions
  // in the same paragraph as a date. Extraction never replaces the original.
  const restrictions = paragraphs;
  // Delivery is not redemption: an e-voucher never implies online use.
  let type = /^Levering\s+E-tickets?\b/i.test(delivery) ? 'ticket' : /^Levering\s+E-voucher\b/i.test(delivery) ? 'voucher' : 'other';
  if (type === 'ticket' && /\b(?:voucher|cadeaubon|waardebon)/i.test(terms) && !/\btickets?\b/i.test(terms)) {
    conflicts.push({ path: 'type', field: 'delivery_description', reason: 'E-ticket delivery label conflicts with voucher wording in the terms.' });
    reviewReasons.push('delivery_type_conflict');
    type = 'other';
  }
  if (type !== 'other') claims.push({ path: 'type', value: type, field: 'delivery_description', excerpt: delivery.split('\n\n').slice(0, 2).join(' · ') });
  if (restrictions.some((p) => p.length > 2000) || restrictions.length > 50 || eligibility.some((p) => p.length > 1000)) throw new Error('Condition paragraph exceeds draft contract; review without truncating restrictions');
  return { ordering, redemption: { channels, countries, steps: [], restrictions, expiresOn }, eligibility, type, claims, conflicts, reviewReasons };
}
