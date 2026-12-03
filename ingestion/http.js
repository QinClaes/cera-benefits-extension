import { publicSourceUrl } from '../lib/urls.js';
import { magazineFamily } from './policy.js';

export const CATALOGUE_ENDPOINT = 'https://catalog-service.adobe.io/graphql';
export const MAGAZINE_INDEX = 'https://www.cera.coop/nl/particulieren/genieten-van-voordelen/magazines';
export const SITEMAP_URL = 'https://voordelen.cera.coop/media/sitemap/sitemap_nl.xml';
export const PUBLIC_HEADERS = Object.freeze({
  'Content-Type': 'application/json',
  // Public application identifier embedded in the signed-out storefront; not an account key.
  'x-api-key': '746f5ea3516b4daabcea44479b9869d3',
  'Magento-Environment-Id': '0baf9799-80e7-49f9-9311-2fb7ab3a0322',
  'Magento-Website-Code': 'cera_nl',
  'Magento-Store-Code': 'cera_nl_store',
  'Magento-Store-View-Code': 'nl',
});

export function transportKind(candidate) {
  if (candidate === CATALOGUE_ENDPOINT) return 'catalogue';
  if (!publicSourceUrl(candidate)) return null;
  if (candidate === MAGAZINE_INDEX) return 'magazine_index';
  const url = new URL(candidate);
  if (url.search || url.hash) return null;
  if (url.origin === 'https://voordelen.cera.coop' && /^\/media\/sitemap\/[a-zA-Z0-9_.-]+\.xml$/.test(url.pathname)) return 'sitemap';
  if (magazineFamily(url.href) && /^\/(?:CeraSelect|Enjoy)\/NL\/\d{4}\/\d{1,2}\/[a-zA-Z0-9_.-]+\.html$/.test(url.pathname)) return 'magazine';
  return null;
}

export async function requestPublic(url, { body, fetchImpl = fetch, maxBytes = 4 * 1024 * 1024, timeoutMs = 25000 } = {}) {
  const kind = transportKind(url);
  if (!kind || (kind === 'catalogue') !== (body !== undefined)) throw new TypeError('Unapproved public request');
  const response = await fetchImpl(url, {
    method: kind === 'catalogue' ? 'POST' : 'GET',
    credentials: 'omit', redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(timeoutMs),
    headers: kind === 'catalogue' ? PUBLIC_HEADERS : { Accept: kind === 'sitemap' ? 'application/xml, text/xml' : 'text/html' },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  try {
    if (response.status !== 200) throw new Error(`Public source returned HTTP ${response.status}`);
    if (response.url && response.url !== url) throw new Error('Unexpected response URL');
    const mime = response.headers.get('content-type') ?? '';
    if (!(kind === 'catalogue' ? /^application\/json\b/i : kind === 'sitemap' ? /^(?:application|text)\/xml\b/i : /^text\/html\b/i).test(mime)) {
      throw new Error('Unexpected public source content type');
    }
    const length = Number(response.headers.get('content-length'));
    if (length > maxBytes) throw new RangeError('Public source exceeds byte limit');
    if (!response.body) throw new Error('Missing public source body');
    const reader = response.body.getReader();
    const chunks = [];
    let bytes = 0;
    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        bytes += value.byteLength;
        if (bytes > maxBytes) throw new RangeError('Public source exceeds byte limit');
        chunks.push(value);
      }
    } catch (error) {
      await reader.cancel().catch(() => {});
      throw error;
    } finally { reader.releaseLock(); }
    const buffer = new Uint8Array(bytes);
    let offset = 0;
    for (const chunk of chunks) { buffer.set(chunk, offset); offset += chunk.byteLength; }
    return { url, status: response.status, checkedAt: new Date().toISOString(), body: new TextDecoder('utf-8', { fatal: true }).decode(buffer) };
  } catch (error) {
    if (response.body && !response.body.locked) await response.body.cancel().catch(() => {});
    throw error;
  }
}
