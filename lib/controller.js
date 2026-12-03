import { MAX_FEED_BYTES } from './feed.js';
import { acceptFeed, readCache, readSaved, setSaved, forgetSaved } from './cache.js';
import { syncFeed } from './sync.js';
import { withIdentityMappings } from './merchant-identities.js';

export const INVENTORY_LOCK = 'cera-inventory-writer-v1';

// Web Locks live outside a worker's ephemeral globals. A terminated holder is
// released by the browser; another worker/context cannot interleave an update.
export function createController({ storage, locks, endpoint = null, fetchImpl, clock = () => new Date().toISOString() }) {
  if (!locks?.request) throw new Error('Browser Web Locks support is required for single-writer inventory changes');
  const write = (operation) => locks.request(INVENTORY_LOCK, { mode: 'exclusive' }, operation);
  return {
    async read() {
      const cache = await readCache(storage);
      return { cache: cache ? { ...cache, feed: withIdentityMappings(cache.feed) } : null, savedIds: await readSaved(storage) };
    },
    async import(body) {
      if (typeof body !== 'string' || new TextEncoder().encode(body).byteLength > MAX_FEED_BYTES) throw new Error('Invalid or oversized local import');
      return write(() => acceptFeed(body, { storage, receivedAt: clock(), origin: 'local_import' }));
    },
    async refresh() {
      if (!endpoint) throw new Error('Cera feed publication awaits approval');
      return write(() => syncFeed({ endpoint, storage, fetchImpl, now: clock() }));
    },
    save(id, saved) { return write(() => setSaved(storage, id, saved)); },
    forgetSaved() { return write(() => forgetSaved(storage)); },
  };
}

// A privileged UI message can name an operation, never a URL, tab, script or
// arbitrary storage key. No content script/web page is an authorised caller.
export async function handleInventoryMessage(message, sender, { controller, extensionOrigin }) {
  let senderUrl;
  try { senderUrl = new URL(sender.url); } catch { throw new Error('Unauthorised message sender'); }
  // Extension schemes can serialize URL.origin as "null" outside the browser.
  // Compare parsed scheme/authority to the browser-provided runtime URL, never
  // opaque origins or a Chrome-only ID (Firefox uses a random moz-extension UUID).
  let trustedUrl;
  try { trustedUrl = new URL(extensionOrigin); } catch { throw new Error('Unauthorised message sender'); }
  if (!['chrome-extension:', 'moz-extension:'].includes(trustedUrl.protocol)
    || senderUrl.protocol !== trustedUrl.protocol || senderUrl.host !== trustedUrl.host
    || senderUrl.username || senderUrl.password || senderUrl.port
    || senderUrl.pathname !== '/popup/popup.html') throw new Error('Unauthorised message sender');
  if (!message || typeof message !== 'object' || Array.isArray(message)) throw new Error('Invalid inventory message');
  const allowed = {
    read: ['type'], import: ['type', 'body'], refresh: ['type'],
    save: ['type', 'id', 'saved'], forgetSaved: ['type'],
  };
  if (!Object.hasOwn(allowed, message.type) || Object.keys(message).some((key) => !allowed[message.type].includes(key))) throw new Error('Invalid inventory operation or fields');
  switch (message.type) {
    case 'read': return controller.read();
    case 'import': return controller.import(message.body);
    case 'refresh': return controller.refresh();
    case 'save': return controller.save(message.id, message.saved);
    case 'forgetSaved': return controller.forgetSaved();
    default: throw new Error('Unsupported inventory operation');
  }
}
