import { instant, isBefore, plainDate, validateWindow } from './dates.js';
import { publicSourceUrl, sameOrigin } from './urls.js';
import { validHostname, isIntermediary } from './matcher.js';

export const FEED_SCHEMA_VERSION = 1;
export const MAX_FEED_BYTES = 4 * 1024 * 1024;
export const MAX_OFFERS = 5000;
const SOURCE_TYPES = ['catalogue', 'sitemap', 'webshop', 'magazine'];
const OFFER_TYPES = ['voucher', 'discount', 'ticket', 'product', 'booking', 'competition', 'service', 'other'];
const PRACTICAL_FIELDS = { dates_summary: 'dates', dates_description: 'dates', delivery_summary: 'delivery', delivery_description: 'delivery', location_summary: 'location', location_description: 'location' };

function fail(path, message) {
  throw new TypeError(`${path}: ${message}`);
}

function record(value, path) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(path, 'expected an object');
  return value;
}

function text(value, path, max = 2000) {
  if (typeof value !== 'string' || !value.trim() || value.length > max) fail(path, 'invalid text length');
  return value.trim();
}

function optionalText(value, path, max) {
  return value === null || value === undefined ? null : text(value, path, max);
}

function choice(value, choices, path) {
  if (!choices.includes(value)) fail(path, `expected one of ${choices.join(', ')}`);
  return value;
}

function list(value, path, transform, max = 100) {
  if (!Array.isArray(value) || value.length > max) fail(path, 'invalid array');
  return value.map((entry, index) => transform(entry, `${path}[${index}]`));
}

function timestamp(value, path) {
  try {
    const parsed = instant(text(value, path, 80));
    return parsed.toString();
  } catch {
    return fail(path, 'expected an ISO timestamp with an offset');
  }
}

function nullableDate(value, path) {
  if (value === null || value === undefined) return null;
  try { return plainDate(value).toString(); } catch { return fail(path, 'invalid calendar date'); }
}

function source(value, path) {
  record(value, path);
  const url = publicSourceUrl(value.url);
  if (!url) fail(`${path}.url`, 'expected an approved public Cera URL');
  if (value.page !== undefined && value.page !== null && (!Number.isInteger(value.page) || value.page < 1 || value.page > 10000)) {
    fail(`${path}.page`, 'invalid magazine page');
  }
  return {
    type: choice(value.type, SOURCE_TYPES, `${path}.type`), url,
    checkedAt: timestamp(value.checkedAt, `${path}.checkedAt`),
    edition: optionalText(value.edition, `${path}.edition`, 200), page: value.page ?? null,
    excerpt: optionalText(value.excerpt, `${path}.excerpt`, 10000),
  };
}

function offer(value, path) {
  record(value, path);
  const id = text(value.id, `${path}.id`, 160);
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._:-]*$/.test(id)) fail(`${path}.id`, 'invalid identifier');
  record(value.ordering, `${path}.ordering`);
  const ordering = validateWindow({
    startDate: nullableDate(value.ordering.startDate, `${path}.ordering.startDate`),
    endDate: nullableDate(value.ordering.endDate, `${path}.ordering.endDate`),
    timeZone: value.ordering.timeZone,
  });
  record(value.availability, `${path}.availability`);
  record(value.redemption, `${path}.redemption`);
  const sources = list(value.sources, `${path}.sources`, source, 30);
  if (!sources.length) fail(`${path}.sources`, 'at least one source is required');
  const verification = choice(value.availability.verification, ['verified', 'unconfirmed'], `${path}.availability.verification`);
  const checkedAt = value.availability.checkedAt == null ? null : timestamp(value.availability.checkedAt, `${path}.availability.checkedAt`);
  if (verification === 'verified' && (!checkedAt || !sources.some((entry) => entry.type === 'webshop'))) {
    fail(`${path}.availability`, 'verified availability requires a webshop source and check time');
  }
  const detailUrl = value.detailUrl == null ? null : publicSourceUrl(value.detailUrl);
  if (value.detailUrl != null && !detailUrl) fail(`${path}.detailUrl`, 'invalid detail URL');
  if (verification === 'verified' && !sources.some((entry) => entry.type === 'webshop' && sameOrigin(entry.url, 'https://voordelen.cera.coop') && entry.url === detailUrl && entry.checkedAt === checkedAt)) {
    fail(`${path}.availability`, 'verification must reference the checked webshop detail source');
  }
  const result = {
    id, title: text(value.title, `${path}.title`, 300),
    merchant: text(value.merchant, `${path}.merchant`, 300),
    summary: text(value.summary, `${path}.summary`, 3000),
    language: choice(value.language, ['nl', 'fr', 'de', 'en'], `${path}.language`),
    type: choice(value.type, OFFER_TYPES, `${path}.type`),
    categories: list(value.categories, `${path}.categories`, (entry, key) => text(entry, key, 100), 20),
    aliases: list(value.aliases ?? [], `${path}.aliases`, (entry, key) => text(entry, key, 300), 30),
    matching: list(value.matching ?? [], `${path}.matching`, (rule, key) => {
      record(rule, key);
      if (!validHostname(rule.hostname) || typeof rule.includeSubdomains !== 'boolean') fail(key, 'invalid reviewed hostname rule');
      const relationship = choice(rule.relationship, ['merchant', 'direct_platform_benefit'], `${key}.relationship`);
      if (isIntermediary(rule.hostname) && relationship !== 'direct_platform_benefit') fail(key, 'intermediary is not a merchant identity');
      const evidenceUrl = publicSourceUrl(rule.evidenceUrl);
      if (!evidenceUrl || !sources.some((s) => s.url === evidenceUrl)) fail(key, 'mapping must refer to an offer source');
      const registry = rule.registry == null ? {} : { registry: choice(rule.registry, ['merchant_identity'], `${key}.registry`), mappingVersion: rule.mappingVersion };
      if (rule.registry != null && (!Number.isInteger(rule.mappingVersion) || rule.mappingVersion < 1)) fail(key, 'invalid mapping version');
      return { hostname: rule.hostname, includeSubdomains: rule.includeSubdomains, relationship, evidenceUrl, reason: text(rule.reason, `${key}.reason`, 1000), ...registry };
    }, 20),
    benefit: text(value.benefit, `${path}.benefit`, 1000),
    detailUrl, ordering,
    redemption: {
      channels: list(value.redemption.channels, `${path}.redemption.channels`, (entry, key) => choice(entry, ['online', 'in_store', 'other', 'unknown'], key), 4),
      countries: list(value.redemption.countries, `${path}.redemption.countries`, (entry, key) => {
        if (typeof entry !== 'string' || !/^[A-Z]{2}$/.test(entry)) fail(key, 'expected a two-letter country code');
        return entry;
      }, 50),
      steps: list(value.redemption.steps, `${path}.redemption.steps`, (entry, key) => text(entry, key, 2000), 20),
      restrictions: list(value.redemption.restrictions, `${path}.redemption.restrictions`, (entry, key) => text(entry, key, 2000), 50),
      expiresOn: nullableDate(value.redemption.expiresOn, `${path}.redemption.expiresOn`),
    },
    eligibility: list(value.eligibility, `${path}.eligibility`, (entry, key) => text(entry, key, 1000), 30),
    practical: list(value.practical ?? [], `${path}.practical`, (entry, key) => {
      record(entry, key);
      const kind = choice(entry.kind, ['dates', 'delivery', 'location'], `${key}.kind`);
      if (!Object.hasOwn(PRACTICAL_FIELDS, entry.field) || PRACTICAL_FIELDS[entry.field] !== kind) fail(`${key}.field`, 'unexpected practical source field');
      const sourceUrl = publicSourceUrl(entry.sourceUrl);
      if (!sourceUrl || !sources.some((s) => s.url === sourceUrl)) fail(`${key}.sourceUrl`, 'practical wording must refer to an offer source');
      return { kind, field: entry.field, text: text(entry.text, `${key}.text`, 6000), sourceUrl };
    }, 6),
    availability: {
      ordering: choice(value.availability.ordering, ['open', 'closed', 'unknown'], `${path}.availability.ordering`),
      stock: choice(value.availability.stock, ['in_stock', 'sold_out', 'unknown'], `${path}.availability.stock`),
      verification, checkedAt,
      reason: text(value.availability.reason, `${path}.availability.reason`, 2000),
    },
    sources,
  };
  if (result.availability.ordering === 'open' && verification === 'verified' && !detailUrl) fail(`${path}.detailUrl`, 'verified open offers require a direct source link');
  return result;
}

export function validateFeed(input) {
  record(input, 'feed');
  if (input.schemaVersion !== FEED_SCHEMA_VERSION) fail('feed.schemaVersion', 'unsupported version');
  record(input.health, 'feed.health');
  const offers = list(input.offers, 'feed.offers', offer, MAX_OFFERS);
  const ids = new Set();
  for (const entry of offers) {
    if (ids.has(entry.id)) fail('feed.offers', `duplicate identifier ${entry.id}`);
    ids.add(entry.id);
  }
  const generatedAt = timestamp(input.generatedAt, 'feed.generatedAt');
  const sourceCheckedAt = input.health.sourceCheckedAt == null ? null : timestamp(input.health.sourceCheckedAt, 'feed.health.sourceCheckedAt');
  if (sourceCheckedAt && isBefore(generatedAt, sourceCheckedAt)) fail('feed.generatedAt', 'cannot predate source health observations');
  for (const entry of offers) {
    for (const checked of [...entry.sources.map((item) => item.checkedAt), entry.availability.checkedAt].filter(Boolean)) {
      if (isBefore(generatedAt, checked)) fail('feed.generatedAt', 'cannot predate source observations');
    }
  }
  return {
    schemaVersion: FEED_SCHEMA_VERSION,
    snapshotId: text(input.snapshotId, 'feed.snapshotId', 160), generatedAt,
    health: {
      status: choice(input.health.status, ['healthy', 'degraded'], 'feed.health.status'),
      sourceCheckedAt,
      coverageGaps: list(input.health.coverageGaps, 'feed.health.coverageGaps', (entry, key) => text(entry, key, 1000), 100),
    },
    offers,
  };
}

export function parseFeed(body) {
  if (typeof body !== 'string' || new TextEncoder().encode(body).byteLength > MAX_FEED_BYTES) fail('feed', 'response exceeds the byte limit or is not text');
  return validateFeed(JSON.parse(body));
}
