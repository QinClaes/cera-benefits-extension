import { isIntermediary } from '../lib/matcher.js';
import { safeHttpsUrl } from '../lib/urls.js';
import { mappingDisposition } from './mapping-dispositions.js';

const PORTALS = ['cera.coop', 'beatvenues.be', 'ticketlive.be', 'flandersclassics.be'];
const within = (host, domain) => host === domain || host.endsWith(`.${domain}`);

// A complete, actionable queue, not just the successful matches. Include field
// provenance but never turn an arbitrary venue/support/outbound link into a rule.
export function mappingReview(offer, evidence) {
  const disposition = offer.matching.length ? null : mappingDisposition(offer, evidence);
  const links = Object.entries(evidence.fields ?? {}).flatMap(([field, value]) => (value.links ?? []).map((url) => {
    const safe = safeHttpsUrl(url);
    const hostname = safe ? new URL(safe).hostname : null;
    const excluded = !hostname || isIntermediary(hostname) || PORTALS.some((domain) => within(hostname, domain));
    return { field, url, hostname, disposition: excluded ? 'excluded_platform_or_first_party' : 'needs_relationship_review' };
  }));
  return {
    status: offer.matching.length ? (evidence.sku ? 'mapped_product' : 'mapped_reference') : 'needs_review',
    reason: offer.matching.length ? 'identity_only_not_availability' : disposition ? disposition.category
      : !evidence.sku ? 'source_reference_only_identity_unresolved'
        : links.some((link) => link.disposition === 'needs_relationship_review') ? 'outbound_relationship_unresolved' : 'no_reviewed_external_identity',
    hosts: offer.matching.map((rule) => rule.hostname), links, disposition,
  };
}

export function mappingCoverage(inventory) {
  const evidence = new Map(inventory.evidence.map((e) => [e.id, e]));
  const records = inventory.feed.offers.map((offer) => {
    const entry = evidence.get(offer.id);
    return {
      id: offer.id, sku: entry.sku, title: offer.title, url: offer.detailUrl,
      ...mappingReview(offer, entry), reviewReasons: entry.reviewReasons,
      sources: offer.sources.map(({ type, url, checkedAt, edition, page }) => ({ type, url, checkedAt, edition, page })),
    };
  });
  const count = (predicate) => records.filter(predicate).length;
  return {
    counts: {
      total: records.length, mappedProducts: count((r) => r.status === 'mapped_product'), mappedReferences: count((r) => r.status === 'mapped_reference'),
      unresolvedProducts: count((r) => r.sku && r.status === 'needs_review'), unresolvedReferences: count((r) => !r.sku && r.status === 'needs_review'),
      distinctMappedHosts: new Set(records.flatMap((r) => r.hosts)).size,
      classifiedUnmapped: count((r) => r.disposition),
      unclassified: count((r) => r.status === 'needs_review' && !r.disposition),
    }, records,
  };
}
