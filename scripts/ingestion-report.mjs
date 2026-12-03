import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { readCurrent } from '../ingestion/store.js';
import { orderingState } from '../lib/offers.js';
import { mappingCoverage } from '../ingestion/mapping-review.js';

const root = resolve(import.meta.dirname, '..');
const args = process.argv.slice(2);
if (args.some((arg) => arg !== '--save-evidence')) throw new Error('Usage: npm run inventory:report -- [--save-evidence]');
const current = await readCurrent(resolve(root, 'artifacts/private/ingestion'));
if (!current) throw new Error('No staged inventory. Run npm run ingest first.');
const { inventory } = current;
const byId = new Map(inventory.feed.offers.map((offer) => [offer.id, offer]));
const discoveryOnly = inventory.evidence.filter((e) => !e.sku);
const lastAttempt = JSON.parse(await readFile(resolve(root, 'artifacts/private/ingestion/last-attempt.json'), 'utf8'));
const report = {
  generatedAt: inventory.feed.generatedAt,
  runtime: current.runtime, published: false, sourcePolicyVersion: inventory.sourcePolicyVersion, normalizerVersion: inventory.normalizerVersion, mappingVersion: inventory.mappingVersion,
  refreshState: current.refreshState ?? {},
  counts: {
    stagedRecords: inventory.feed.offers.length,
    productRecords: inventory.evidence.filter((e) => e.sku).length,
    discoveryOnlyReferences: discoveryOnly.length,
    legacyReferences: discoveryOnly.filter((e) => e.reviewReasons.includes('legacy_url_not_reconciled')).length,
    sourceReportedInStock: inventory.feed.offers.filter((o) => o.availability.stock === 'in_stock').length,
    sourceReportedSoldOut: inventory.feed.offers.filter((o) => o.availability.stock === 'sold_out').length,
    verifiedOrderable: inventory.feed.offers.filter((o) => o.availability.verification === 'verified' && o.availability.ordering === 'open').length,
    humanOrderingWindows: inventory.feed.offers.filter((o) => o.ordering.endDate).length,
    explicitHumanVoucherExpiries: inventory.feed.offers.filter((o) => o.redemption.expiresOn).length,
    explicitStoreOnly: inventory.feed.offers.filter((o) => o.redemption.channels.length === 1 && o.redemption.channels[0] === 'in_store').length,
    reviewedDomainOffers: inventory.feed.offers.filter((o) => o.matching.length).length,
    recordsWithDateConflictsOrUnknownRawExpiry: inventory.evidence.filter((e) => e.conflicts?.length).length,
  },
  orderingStatesAtGeneration: Object.fromEntries(['orderable', 'unconfirmed', 'upcoming', 'sold_out', 'ordering_closed'].map((state) => [state, inventory.feed.offers.filter((o) => orderingState(o, inventory.feed.generatedAt) === state).length])),
  sourceHealth: inventory.sourceHealth,
  coverageGaps: inventory.feed.health.coverageGaps,
  websiteRecognition: mappingCoverage(inventory),
  unresolvedReferences: discoveryOnly.map((e) => {
    const offer = byId.get(e.id);
    return { id: e.id, url: offer.detailUrl, reviewReasons: e.reviewReasons, sources: offer.sources.map(({ type, url, checkedAt, edition, page }) => ({ type, url, checkedAt, edition, page })) };
  }),
  lastAttempt,
  limitations: [
    'Staged records are not a count of distinct currently valid deals. Legacy links, aliases and historical promotions remain unreconciled.',
    'Source-reported stock is distinct from ordering status, member eligibility and checkout verification.',
    'Only strict, explicit human date templates and narrowly reviewed source-backed mappings are normalized. Relative/yearless dates, variants, most redemption channels and identity aliases remain unresolved.',
    'Source-byte hashes detect changed responses, not source authenticity or correctness.',
  ],
};
if (args.includes('--save-evidence')) {
  const date = inventory.feed.generatedAt.slice(0, 10);
  const path = resolve(root, `artifacts/ingestion-policy-${inventory.sourcePolicyVersion}-${date}.json`);
  await writeFile(path, JSON.stringify(report, null, 2) + '\n');
  console.log(`Saved ${path}`);
}
console.log(JSON.stringify({ generatedAt: report.generatedAt, counts: report.counts, websiteRecognition: report.websiteRecognition, sourceHealth: report.sourceHealth, lastAttempt: report.lastAttempt }, null, 2));
