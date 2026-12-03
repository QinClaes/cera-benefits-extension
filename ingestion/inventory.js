import { createHash } from 'node:crypto';
import { validateFeed, parseFeed } from '../lib/feed.js';
import { instant, isBefore } from '../lib/dates.js';
import { content, promotionUrl } from './content.js';
import { readProduct } from './catalogue.js';
import { allowedSource, SOURCE_POLICY_VERSION } from './policy.js';
import { interpretConditions, NORMALIZER_VERSION } from './conditions.js';
import { reviewedMappings } from './mappings.js';
import { withOfferIdentityMappings, MAPPING_VERSION, websiteCoverage } from '../lib/merchant-identities.js';
import { mappingReview } from './mapping-review.js';

const VERSION = 1;
const DATE_FIELDS = ['enabled_from', 'enabled_until', 'salable_from', 'salable_until', 'voucher_expiration_date'];
const CONTENT_FIELDS = ['terms_and_conditions', 'delivery_description', 'location_description', 'dates_description', 'dates_summary', 'delivery_summary', 'location_summary', 'display_price', 'top_display_price'];
export const digest = (value) => createHash('sha256').update(value).digest('hex');
const identity = (kind, value) => `cera:${kind}:${digest(value).slice(0, 32)}`;
const earliest = (a, b) => isBefore(a, b) ? a : b;
const latest = (a, b) => isBefore(a, b) ? b : a;

function combineSources(sources) {
  const combined = new Map();
  for (const source of sources) {
    if (!allowedSource(source)) continue;
    const key = `${source.type}:${source.url}:${source.page ?? ''}`;
    const prior = combined.get(key);
    if (!prior || isBefore(prior.checkedAt, source.checkedAt)) combined.set(key, source);
  }
  // Fail instead of silently losing source provenance at the public contract boundary.
  if (combined.size > 30) throw new Error('Offer source limit requires review');
  return [...combined.values()];
}

function productOffer(observation) {
  const p = readProduct(observation.product);
  const checkedAt = instant(observation.checkedAt).toString();
  const texts = Object.fromEntries(CONTENT_FIELDS.map((name) => [name, content(p.attributes.get(name) ?? '', p.url)]));
  const description = content(p.shortDescription, p.url);
  const title = content(p.name).text;
  if (!title || title.length > 300) throw new Error('Product title requires review');
  const issues = ['catalogue_not_detail_verification', 'merchant_identity_not_reviewed', 'redemption_not_reviewed'];
  if (!texts.terms_and_conditions.text) issues.push('missing_terms');
  const rawDates = Object.fromEntries(DATE_FIELDS.filter((name) => p.attributes.get(name)).map((name) => [name, p.attributes.get(name)]));
  if (Object.keys(rawDates).length) issues.push('raw_dates_require_review');
  const interpreted = interpretConditions(texts, rawDates);
  const matching = reviewedMappings(p.sku, texts, p.url);
  if (matching.length) issues.splice(issues.indexOf('merchant_identity_not_reviewed'), 1);
  issues.push(...interpreted.reviewReasons);
  const offer = {
    id: identity('sku', p.sku), title, merchant: title, language: 'nl', type: interpreted.type,
    summary: description.text.slice(0, 3000) || 'Publiek Cera-product. Raadpleeg de bronvoorwaarden; bestelbaarheid is niet bevestigd.',
    benefit: [texts.top_display_price.text, texts.display_price.text].filter(Boolean).join(' ').slice(0, 1000) || 'Bekijk het voordeel en de voorwaarden bij Cera.',
    categories: [], aliases: [], detailUrl: p.url, matching,
    ordering: interpreted.ordering,
    redemption: interpreted.redemption,
    eligibility: interpreted.eligibility,
    // Preserve date, pickup, delivery and venue wording without deciding that
    // every date describes an event, booking window or voucher expiry. Summary
    // and full fields can conflict, so neither silently replaces the other.
    practical: [
      ['dates', 'dates_summary'], ['dates', 'dates_description'],
      ['delivery', 'delivery_summary'], ['delivery', 'delivery_description'],
      ['location', 'location_summary'], ['location', 'location_description'],
    ].filter(([, field]) => texts[field].text).map(([kind, field]) => ({ kind, field, text: texts[field].text, sourceUrl: p.url })),
    availability: {
      ordering: 'unknown', stock: p.inStock ? 'in_stock' : 'sold_out', verification: 'unconfirmed', checkedAt,
      reason: 'Stockmelding uit publieke productdata; bestelperiode, lidvoorwaarden en verzilvering zijn nog niet volledig gecontroleerd. Geen checkout- of detailpaginaverificatie.',
    },
    sources: [{ type: 'catalogue', url: p.url, checkedAt, excerpt: 'Productgegevens via de publieke storefront-catalogus; detailpagina niet opgehaald.' }],
  };
  return {
    offer,
    evidence: {
      id: offer.id, sku: p.sku, firstSeenAt: checkedAt, lastSeenAt: checkedAt,
      observations: [{ mode: observation.mode, checkedAt, inStock: p.inStock, ceraIsSalable: p.attributes.get('cera_is_salable') ?? null }],
      description, fields: texts, rawDates,
      claims: interpreted.claims.map((claim) => ({ ...claim, sourceUrl: p.url, checkedAt })), conflicts: interpreted.conflicts,
      mappingEvidence: matching.map((rule) => ({ hostname: rule.hostname, sourceUrl: p.url, checkedAt })), reviewReasons: issues,
    },
  };
}

function candidateOffer(candidate) {
  const url = promotionUrl(candidate.url);
  if (!url) throw new Error('Invalid candidate URL');
  const title = decodeURIComponent(new URL(url).pathname.split('/').at(-1)).replace(/_[a-f\d]{32}$/i, '').replace(/[-_]+/g, ' ').slice(0, 300);
  const offer = {
    id: identity('url', url), title, merchant: title, language: 'nl', type: 'other',
    summary: 'Bronverwijzing gevonden. Titel uit het webadres; inhoud, voorwaarden en beschikbaarheid zijn nog niet bevestigd.',
    benefit: 'Voorwaarden nog te controleren.', categories: [], aliases: [], detailUrl: url,
    ordering: { startDate: null, endDate: null, timeZone: 'Europe/Brussels' },
    redemption: { channels: ['unknown'], countries: [], steps: [], restrictions: [], expiresOn: null },
    eligibility: [],
    availability: { ordering: 'unknown', stock: 'unknown', verification: 'unconfirmed', checkedAt: null, reason: 'Alleen een sitemap- of magazineverwijzing; ontbrekende zoekresultaten bewijzen geen uitverkoop of verlopen aanbod.' },
    sources: [candidate.source],
  };
  return { offer, evidence: { id: offer.id, sku: null, firstSeenAt: candidate.source.checkedAt, lastSeenAt: candidate.source.checkedAt, reviewReasons: ['discovery_only', 'title_from_url', 'conditions_unread', ...(new URL(url).origin === 'https://www.cera.coop' ? ['legacy_url_not_reconciled'] : [])] } };
}

export function buildInventory({ collections, candidates = [], sourceHealth = [], gaps = [], previous = null, generatedAt = new Date().toISOString() }) {
  instant(generatedAt);
  const records = new Map();
  const byUrl = new Map();
  const coverageGaps = new Set(gaps);
  for (const collection of collections) {
    for (const observation of collection.products) {
      const record = productOffer(observation);
      const prior = records.get(record.offer.id);
      if (prior) {
        const left = { ...prior.offer, sources: [], availability: { ...prior.offer.availability, checkedAt: null } };
        const right = { ...record.offer, sources: [], availability: { ...record.offer.availability, checkedAt: null } };
        if (JSON.stringify(left) !== JSON.stringify(right) || JSON.stringify(prior.evidence.fields) !== JSON.stringify(record.evidence.fields) || JSON.stringify(prior.evidence.rawDates) !== JSON.stringify(record.evidence.rawDates)) {
          throw new Error('Conflicting product observations; keep the last good inventory');
        }
        prior.offer.sources = combineSources([...prior.offer.sources, ...record.offer.sources]);
        prior.evidence.observations.push(...record.evidence.observations);
        prior.evidence.firstSeenAt = earliest(prior.evidence.firstSeenAt, record.evidence.firstSeenAt);
        prior.evidence.lastSeenAt = latest(prior.evidence.lastSeenAt, record.evidence.lastSeenAt);
        if (isBefore(prior.offer.availability.checkedAt, record.offer.availability.checkedAt)) prior.offer.availability.checkedAt = record.offer.availability.checkedAt;
      } else records.set(record.offer.id, record);
      if (!byUrl.has(record.offer.detailUrl)) byUrl.set(record.offer.detailUrl, new Set());
      byUrl.get(record.offer.detailUrl).add(record.offer.id);
    }
  }
  if (!records.size) throw new Error('No complete product collection; refusing inventory replacement');
  for (const candidate of candidates) {
    if (!allowedSource(candidate.source)) continue;
    const candidateUrl = promotionUrl(candidate.url);
    if (!candidateUrl) throw new Error('Invalid candidate URL');
    const matches = byUrl.get(candidateUrl);
    if (matches?.size === 1) {
      const record = records.get([...matches][0]);
      record.offer.sources = combineSources([...record.offer.sources, candidate.source]);
    } else {
      const record = candidateOffer(candidate);
      const prior = records.get(record.offer.id);
      if (prior) {
        prior.offer.sources = combineSources([...prior.offer.sources, ...record.offer.sources]);
        prior.evidence.firstSeenAt = earliest(prior.evidence.firstSeenAt, record.evidence.firstSeenAt);
        prior.evidence.lastSeenAt = latest(prior.evidence.lastSeenAt, record.evidence.lastSeenAt);
      }
      else records.set(record.offer.id, record);
      if (matches?.size > 1) coverageGaps.add('Meerdere promoties delen een webadres; bronverwijzingen zijn niet automatisch samengevoegd.');
    }
  }
  const reconciledIds = structuredClone(previous?.reconciledIds ?? []);
  if (previous) {
    if (previous.version !== VERSION || !Array.isArray(previous.evidence)) throw new Error('Unsupported prior inventory');
    const priorFeed = parseFeed(JSON.stringify(previous.feed));
    const priorEvidence = new Map(previous.evidence.map((entry) => [entry.id, entry]));
    for (const oldOffer of priorFeed.offers) {
      // The user explicitly excluded other magazines. Keep historical snapshots,
      // but never retain an active record solely on an excluded publication.
      oldOffer.sources = oldOffer.sources.filter(allowedSource);
      if (!oldOffer.sources.length) continue;
      const current = records.get(oldOffer.id);
      const evidence = priorEvidence.get(oldOffer.id);
      if (!evidence) throw new Error('Missing prior evidence');
      if (current) {
        current.evidence.firstSeenAt = earliest(evidence.firstSeenAt, current.evidence.firstSeenAt);
        current.offer.sources = combineSources([...oldOffer.sources, ...current.offer.sources]);
        continue;
      }
      // Only promote a URL-only candidate to a known SKU on an exact unique URL match.
      const matches = oldOffer.detailUrl && byUrl.get(oldOffer.detailUrl);
      if (!evidence.sku && matches?.size === 1) {
        const target = records.get([...matches][0]);
        target.offer.sources = combineSources([...oldOffer.sources, ...target.offer.sources]);
        target.evidence.firstSeenAt = earliest(evidence.firstSeenAt, target.evidence.firstSeenAt);
        reconciledIds.push({ from: oldOffer.id, to: target.offer.id });
        continue;
      }
      const record = structuredClone({ offer: oldOffer, evidence });
      record.offer.availability.verification = 'unconfirmed';
      record.offer.availability.ordering = 'unknown';
      record.offer.availability.reason = 'Niet opnieuw aangetroffen in deze volledige zoekronde. Laatste brongegevens bewaard; geen bewijs dat het voordeel verlopen of uitverkocht is.';
      record.evidence.reviewReasons = [...new Set([...record.evidence.reviewReasons, 'not_seen_this_run'])];
      records.set(oldOffer.id, record);
      coverageGaps.add('Eerder gevonden producten ontbreken nu; laatste brongegevens blijven bewaard als onbevestigd.');
    }
  }
  // A known SKU that disappeared from search must not also reappear as a new
  // URL-only record merely because a magazine still links to its exact URL.
  const skuRecordsByUrl = new Map();
  for (const record of records.values()) {
    if (!record.evidence.sku) continue;
    const url = record.offer.detailUrl;
    if (!skuRecordsByUrl.has(url)) skuRecordsByUrl.set(url, []);
    skuRecordsByUrl.get(url).push(record);
  }
  for (const record of records.values()) {
    if (record.evidence.sku) continue;
    const matches = skuRecordsByUrl.get(record.offer.detailUrl);
    if (matches?.length !== 1) continue;
    const target = matches[0];
    target.offer.sources = combineSources([...target.offer.sources, ...record.offer.sources]);
    target.evidence.firstSeenAt = earliest(target.evidence.firstSeenAt, record.evidence.firstSeenAt);
    reconciledIds.push({ from: record.offer.id, to: target.offer.id });
    records.delete(record.offer.id);
  }
  // Apply identity reviews to products, discovery-only references AND retained
  // records. A new review never refreshes source dates or reconciles seasonal IDs.
  for (const { offer, evidence } of records.values()) {
    // Recheck direct-link evidence too, including retained products. No stale
    // mapping survives solely because a previous normalized feed contained it.
    offer.matching = evidence.sku ? reviewedMappings(evidence.sku, evidence.fields ?? {}, offer.detailUrl) : [];
    offer.matching = withOfferIdentityMappings(offer, { sku: evidence.sku }).matching;
    evidence.mappingReview = mappingReview(offer, evidence);
    evidence.reviewReasons = evidence.reviewReasons.filter((reason) => reason !== 'merchant_identity_not_reviewed');
    if (!offer.matching.length) evidence.reviewReasons.push('merchant_identity_not_reviewed');
    evidence.mappingEvidence = offer.matching.map((rule) => ({ hostname: rule.hostname, sourceUrl: rule.evidenceUrl, sourceCheckedAt: offer.sources.find((s) => s.url === rule.evidenceUrl)?.checkedAt ?? null, mappingVersion: MAPPING_VERSION }));
  }
  const evidence = [...records.values()].map((r) => r.evidence).sort((a, b) => a.id.localeCompare(b.id));
  const discoveryOnly = evidence.filter((e) => !e.sku).length;
  const missingTerms = evidence.filter((e) => e.reviewReasons.includes('missing_terms')).length;
  coverageGaps.add('Bestelbaarheid en verzilvering zijn niet volledig gecontroleerd; websiteherkenning geeft alleen een neutrale herinnering, geen beschikbaarheidsgarantie.');
  const coverage = websiteCoverage([...records.values()].map((r) => r.offer));
  coverageGaps.add(`Websiteherkenning: ${coverage.mapped} van ${coverage.total} records gekoppeld; ${coverage.unresolved} zonder gecontroleerde websitekoppeling. Varianten en categorieën zijn nog niet beoordeeld.`);
  if (discoveryOnly) coverageGaps.add(`${discoveryOnly} bronverwijzingen zonder overeenkomstige publieke productgegevens; beschikbaarheid onbekend.`);
  if (missingTerms) coverageGaps.add(`${missingTerms} producten zonder tekst in het voorwaardenveld.`);
  const offers = [...records.values()].map((r) => r.offer).sort((a, b) => a.id.localeCompare(b.id));
  const feed = validateFeed({
    schemaVersion: 1, snapshotId: `draft:${digest(JSON.stringify(offers)).slice(0, 32)}`, generatedAt,
    health: { status: 'degraded', sourceCheckedAt: [...collections.flatMap((c) => c.products.map((o) => o.checkedAt))].sort().at(-1) ?? null, coverageGaps: [...coverageGaps] },
    offers,
  });
  // Enforce the serialized feed bound as well as per-record validation.
  parseFeed(JSON.stringify(feed));
  const aliases = [...new Map(reconciledIds.map((entry) => [entry.from, entry])).values()];
  return { version: VERSION, sourcePolicyVersion: SOURCE_POLICY_VERSION, normalizerVersion: NORMALIZER_VERSION, mappingVersion: MAPPING_VERSION, purpose: 'Local staging only; not published and not an availability guarantee.', feed, evidence, sourceHealth, reconciledIds: aliases };
}
