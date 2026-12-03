// Deliberately small, reviewed seed set grounded in links in the saved public
// product fields, plus explicitly reviewed merchant identities below.
// No brand-name domain guessing or propagation to other SKUs.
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
  // Reviewed 2026-12-03 against the Belgian merchant page and this exact Cera
  // promotion's store-only wording. Cera provides no outbound merchant link.
  // Keep both identities explicit; do not derive domains from retailer names.
  // Evidence: artifacts/footlocker-notification-check-2026-12-03.json.
  if (sku === '2026_10_FootLocker' && sourceUrl === 'https://voordelen.cera.coop/foot-locker-1' &&
      fields.terms_and_conditions?.text.includes('enkel inwisselbaar in Belgische Foot Locker-winkels (niet via de online store)')) {
    mappings.push(...['footlocker.be', 'www.footlocker.be'].map((hostname) => ({
      hostname, includeSubdomains: false, relationship: 'merchant', evidenceUrl: sourceUrl,
      reason: 'Handmatig beoordeelde Belgische Foot Locker-identiteit (3 december 2026), gekoppeld aan de expliciete winkelvoorwaarde van deze Cera-promotie. Geen online verzilvering of bevestigde beschikbaarheid; alleen deze exacte Belgische host.',
    })));
  }
  return mappings;
}
