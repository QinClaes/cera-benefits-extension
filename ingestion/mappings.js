// Promotion-specific direct-link reviews complement the shared identity registry
// in lib/merchant-identities.js. Arbitrary outbound links are review candidates,
// never automatic merchant mappings (venues/support/ticketing are not sellers).
const REVIEWED = [
  { sku: 'Continuo_60Jarigen', field: 'terms_and_conditions', hostname: 'www.neuhauschocolates.com' },
  { sku: '2026_09_Neuhaus', field: 'terms_and_conditions', hostname: 'www.neuhauschocolates.com' },
  { sku: '2026_05_Airbnb', field: 'delivery_description', hostname: 'www.airbnb.be' },
  { sku: '2026_10_Mediamarkt', field: 'terms_and_conditions', hostname: 'www.mediamarkt.be' },
  { sku: '2026_09_AveveCadeaubon', field: 'terms_and_conditions', hostname: 'www.aveve.be' },
  { sku: '2026_09_PairiDaiza', field: 'location_description', hostname: 'www.pairidaiza.eu' },
  { sku: 'Continuo_MLeuven', field: 'location_description', hostname: 'www.mleuven.be' },
  { sku: '2026_11_Agriflanders', field: 'location_description', hostname: 'www.agriflanders.be' },
  { sku: '2026_11_PlageEnTurboCrossHofstade', field: 'dates_description', hostname: 'plagecross.be' },
  { sku: '2026_03_DiningExpress', field: 'terms_and_conditions', hostname: 'www.dinerexpress.be' },
  { sku: '2026_09_WinterValley', field: 'location_description', hostname: 'winter.adventure-valley.be' },
  { sku: '2026_09_WKVeldrijdenOostende', field: 'dates_description', hostname: 'www.ostend2027.com' },
];

export function reviewedMappings(sku, fields, sourceUrl) {
  const mappings = REVIEWED.filter((rule) => rule.sku === sku && fields[rule.field]?.links.some((link) => new URL(link).hostname === rule.hostname)).map((rule) => ({
    hostname: rule.hostname, includeSubdomains: false, relationship: 'merchant', evidenceUrl: sourceUrl,
    reason: `Handmatig beoordeelde directe handelaarslink in ${rule.field}; alleen deze exacte host, geen andere landendomeinen of algemene ticketplatformen.`,
  }));
  // Foot Locker has no direct merchant link. Its exact promotion + store-only
  // wording now live in the replaceable shared identity registry instead.
  return mappings;
}
