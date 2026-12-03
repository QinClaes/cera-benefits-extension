export const PUBLIC_SOURCE_ORIGINS = Object.freeze([
  'https://voordelen.cera.coop',
  'https://www.cera.coop',
  'https://magazines.cera.coop',
]);

export function sameOrigin(candidate, trusted) {
  try {
    const parsed = new URL(candidate);
    const reference = new URL(trusted);
    if (parsed.origin === 'null' || reference.origin === 'null') return false;
    if (typeof globalThis.Origin?.from === 'function') {
      return globalThis.Origin.from(parsed).isSameOrigin(globalThis.Origin.from(reference));
    }
    return parsed.origin === reference.origin;
  } catch {
    return false;
  }
}

export function safeHttpsUrl(candidate, { origins } = {}) {
  if (typeof candidate !== 'string' || candidate.length > 4096) return null;
  try {
    const url = new URL(candidate);
    if (url.protocol !== 'https:' || url.username || url.password || url.port) return null;
    if (origins && !origins.some((origin) => sameOrigin(url.href, origin))) return null;
    return url.href;
  } catch {
    return null;
  }
}

export function publicSourceUrl(candidate) {
  const safe = safeHttpsUrl(candidate, { origins: PUBLIC_SOURCE_ORIGINS });
  if (!safe) return null;
  const url = new URL(safe);
  let pathname;
  try {
    pathname = decodeURIComponent(url.pathname);
    if (/%[0-9a-f]{2}/i.test(pathname) || pathname.includes('\\')) return null;
  } catch { return null; }
  if (url.origin === 'https://voordelen.cera.coop') {
    if (/^\/(?:app|lib|pkginfo|report|var|vendor|setup|update|index\.php|checkout|hyva_checkout|multishipping|mollie|customer|auth|sso|sales|wishlist|wishlists|productalert|newsletter|review|sendfriend|downloadable|rss|stores|voucheremail|productoptin|cera_productpickup|styleguide|magewire|catalog|catalogsearch|search|livesearch-product-listing)(?:\/|$)/i.test(pathname)) return null;
    if (/^\/media\/(?:downloadable|customer|import|tmp|captcha)(?:\/|$)/i.test(pathname)) return null;
    if (['SID', '___store', '___from_store', 'q', 'product_list_limit', 'product_list_order', 'product_list_dir', 'product_list_mode'].some((key) => url.searchParams.has(key))) return null;
  }
  if (/\/(?:mijn-cera|mon-cera)(?:\/|$)/i.test(pathname)) return null;
  return safe;
}
