// Shared platforms are never a substitute for the actual retailer/organiser.
const INTERMEDIARIES = ['ticketmaster.be', 'ticketmaster.com', 'tickoweb.be', 'ticketmatic.com', 'paylogic.com', 'google.com', 'goo.gl', 'facebook.com', 'instagram.com', 'youtube.com', 'youtu.be', 'paypal.com', 'booking.com', 'bol.com'];
const within = (hostname, domain) => hostname === domain || hostname.endsWith(`.${domain}`);

export function validHostname(value) {
  if (typeof value !== 'string' || value.length > 253 || value !== value.toLowerCase() || !value.includes('.') || /^[\d.]+$/.test(value)) return false;
  if (value.endsWith('.local') || value.endsWith('.localhost')) return false;
  return value.split('.').every((part) => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(part));
}

export function isIntermediary(hostname) {
  return INTERMEDIARIES.some((domain) => within(hostname, domain));
}

export function matchOffers(offers, candidate) {
  let url;
  try { url = new URL(candidate); } catch { return []; }
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || !validHostname(url.hostname)) return [];
  return offers.filter((offer) => (offer.matching ?? []).some((rule) => {
    if (!validHostname(rule.hostname)) return false;
    if (isIntermediary(rule.hostname) && rule.relationship !== 'direct_platform_benefit') return false;
    return url.hostname === rule.hostname || (rule.includeSubdomains && within(url.hostname, rule.hostname));
  }));
}
