import { MAX_FEED_BYTES } from './feed.js';
import { acceptFeed, readCache } from './cache.js';

export const SYNC_KEY = 'ceraSyncV1';

export function feedEndpoint(value) {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password || url.port || url.hash || url.search) return null;
    // No user-input endpoint setting: the eventual build pins an approved public
    // feed. Even trusted configuration cannot point to a private/local host.
    if (!url.hostname.includes('.') || /^(?:[\d.]+|\[.*\])$/.test(url.hostname) || /\.(?:localhost|local|internal)$/.test(url.hostname)) return null;
    return url.href;
  } catch { return null; }
}

async function feedBody(response) {
  const declared = response.headers.get('content-length');
  if (declared !== null && (!/^\d+$/.test(declared) || Number(declared) > MAX_FEED_BYTES)) throw new Error('Feed exceeds byte limit');
  if (!/^application\/(?:json|[^;]+\+json)(?:;|$)/i.test(response.headers.get('content-type') ?? '')) throw new Error('Unexpected feed content type');
  if (!response.body) throw new Error('Missing feed response body');
  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let bytes = 0;
  let body = '';
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > MAX_FEED_BYTES) throw new Error('Feed exceeds byte limit');
      body += decoder.decode(value, { stream: true });
    }
    return body + decoder.decode();
  } catch (error) {
    await reader.cancel().catch(() => {});
    throw error;
  } finally { reader.releaseLock(); }
}

function etag(value) {
  return typeof value === 'string' && value.length <= 300 && /^(?:W\/)?"[\x21\x23-\x7e]*"$/.test(value) ? value : null;
}

// The worker must serialize calls together with local imports/saved changes.
// The endpoint is compile-time configuration, never a message payload or tab URL.
export async function syncFeed({ endpoint, storage, fetchImpl = fetch, now = new Date().toISOString(), signal = AbortSignal.timeout(20000) }) {
  const url = feedEndpoint(endpoint);
  if (!url) throw new Error('No approved HTTPS feed endpoint configured');
  const previous = await readCache(storage);
  const state = (await storage.get(SYNC_KEY))[SYNC_KEY];
  const conditional = previous && state?.endpoint === url && state.snapshotId === previous.feed.snapshotId ? etag(state.etag) : null;
  let response;
  try {
    response = await fetchImpl(url, {
      method: 'GET', credentials: 'omit', redirect: 'error', cache: 'no-store', referrerPolicy: 'no-referrer', signal,
      headers: { Accept: 'application/json', ...(conditional ? { 'If-None-Match': conditional } : {}) },
    });
    if (response.status === 304) {
      if (!conditional || !previous) throw new Error('Unexpected not-modified response without matching cached feed');
      // Delivery success can renew; source/generated timestamps must not.
      const cache = await acceptFeed(JSON.stringify(previous.feed), { storage, receivedAt: now, origin: 'download' });
      await storage.set({ [SYNC_KEY]: { endpoint: url, snapshotId: cache.feed.snapshotId, etag: conditional, lastAttemptAt: now, status: 'success' } });
      return { cache, notModified: true };
    }
    if (response.status !== 200 || response.redirected || (response.url && response.url !== url)) throw new Error('Feed request failed or redirected');
    const body = await feedBody(response);
    const cache = await acceptFeed(body, { storage, receivedAt: now, origin: 'download' });
    await storage.set({ [SYNC_KEY]: { endpoint: url, snapshotId: cache.feed.snapshotId, etag: etag(response.headers.get('etag')), lastAttemptAt: now, status: 'success' } });
    return { cache, notModified: false };
  } catch (error) {
    if (response?.body && !response.body.locked) await response.body.cancel().catch(() => {});
    // Never persist raw request errors which might include a URL or server text.
    await storage.set({ [SYNC_KEY]: { endpoint: url, snapshotId: previous?.feed.snapshotId ?? null, etag: conditional, lastAttemptAt: now, status: 'failed', reason: 'Feed kon niet veilig worden bijgewerkt; de laatste geldige inventaris blijft bewaard.' } }).catch(() => {});
    throw new Error('Feed update failed; last-good cache preserved', { cause: error });
  }
}
