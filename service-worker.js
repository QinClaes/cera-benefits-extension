import { createController, handleInventoryMessage } from './lib/controller.js';
import { acceptFeed, CACHE_KEY } from './lib/cache.js';
import { SYNC_KEY } from './lib/sync.js';
import { FEED_ENDPOINT, SYNC_ALARM } from './lib/config.js';
import { siteState, dismissalKey, displayedKey, toastSignature } from './lib/site.js';
import { showOfferToast } from './content.js';

// Every event re-creates its dependencies. Durable state and writer locks are
// browser-owned; no promise queue or inventory is held across worker restarts.
async function controller() {
  // Firefox has no setAccessLevel; injected code never reads extension storage.
  await chrome.storage.local.setAccessLevel?.({ accessLevel: 'TRUSTED_CONTEXTS' });
  return createController({ storage: chrome.storage.local, locks: navigator.locks, endpoint: FEED_ENDPOINT });
}

async function updateTab(tabId, notify = false) {
  return navigator.locks.request(`cera-tab:${tabId}`, async () => {
    const tab = await chrome.tabs.get(tabId);
    const { cache } = await (await controller()).read();
    const state = siteState(cache?.feed.offers ?? [], tab.url);
    await chrome.action.setBadgeText({ tabId, text: state.badge });
    await chrome.action.setBadgeBackgroundColor({ tabId, color: state.color });
    await chrome.action.setTitle({ tabId, title: state.title });
    if (tab.status !== 'complete') return;
    const displayKey = displayedKey(tabId);
    const displayed = (await chrome.storage.session.get(displayKey))[displayKey];
    if (!state.toast.length) {
      if (displayed) {
        await chrome.scripting.executeScript({ target: { tabId }, func: showOfferToast, args: [{ offers: [], signature: '' }] });
        await chrome.storage.session.remove(displayKey);
      }
      return;
    }
    if (!notify && !displayed) return;
    const key = dismissalKey(tabId);
    const signature = toastSignature(state.toast);
    const dismissed = (await chrome.storage.session.get(key))[key];
    const hostname = new URL(tab.url).hostname;
    if (dismissed?.hostname === hostname && dismissed.signature === signature) return;
    // A navigation racing a cache read must not inject an old retailer's offers.
    if ((await chrome.tabs.get(tabId)).url !== tab.url) return;
    await chrome.scripting.executeScript({ target: { tabId }, func: showOfferToast, args: [{ offers: state.toast, signature }] });
    await chrome.storage.session.set({ [displayKey]: signature });
  });
}

function safely(operation) {
  (async () => { try { await operation(); } catch { console.warn('Cera action unavailable; cached offers remain unchanged.'); } })();
}

async function refresh() {
  if (FEED_ENDPOINT) await (await controller()).refresh();
  for (const tab of await chrome.tabs.query({})) {
    try { await updateTab(tab.id, tab.active); } catch { /* Closed/restricted tab. */ }
  }
}

async function initialize() {
  await chrome.storage.local.setAccessLevel?.({ accessLevel: 'TRUSTED_CONTEXTS' });
  await chrome.storage.session.setAccessLevel?.({ accessLevel: 'TRUSTED_CONTEXTS' });
  if (!(await chrome.alarms.get(SYNC_ALARM))) await chrome.alarms.create(SYNC_ALARM, { periodInMinutes: 24 * 60 });
  await navigator.locks.request('cera-inventory-writer-v1', async () => {
    if ((await chrome.storage.local.get(CACHE_KEY))[CACHE_KEY]) return;
    const bundled = await (await fetch(chrome.runtime.getURL('data/offers.json'))).json();
    if (bundled) await acceptFeed(JSON.stringify(bundled), { storage: chrome.storage.local });
  });
  await refresh();
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  (async () => {
    try {
      if (sender.id !== chrome.runtime.id || (sender.frameId ?? 0) !== 0) throw new Error('Unauthorised sender');
      if (message?.type === 'dismissToast' && Object.keys(message).length === 1 && sender.tab?.id !== undefined) {
        const tab = await chrome.tabs.get(sender.tab.id);
        if (sender.url !== tab.url || !/^https?:\/\//.test(tab.url)) throw new Error('Unauthorised dismissal');
        const { cache } = await (await controller()).read();
        const state = siteState(cache?.feed.offers ?? [], tab.url);
        await chrome.storage.session.set({ [dismissalKey(tab.id)]: { hostname: new URL(tab.url).hostname, signature: toastSignature(state.toast) } });
        await chrome.storage.session.remove(displayedKey(tab.id));
        sendResponse({ ok: true });
        return;
      }
      const data = await handleInventoryMessage(message, sender, {
        controller: await controller(), extensionOrigin: chrome.runtime.getURL('').replace(/\/$/, ''),
      });
      if (message.type === 'read') {
        data.sync = (await chrome.storage.local.get(SYNC_KEY))[SYNC_KEY] ?? null;
        data.feedConfigured = !!FEED_ENDPOINT;
      }
      sendResponse({ ok: true, data });
    } catch {
      // Feed strings, URLs and exception messages must not leak into UI errors.
      sendResponse({ ok: false, error: 'Bijwerken is niet gelukt. Probeer later opnieuw; eerder opgeslagen voordelen blijven bewaard.' });
    }
  })();
  return true;
});

chrome.runtime.onInstalled.addListener(() => safely(initialize));
chrome.runtime.onStartup.addListener(() => safely(initialize));
chrome.alarms.onAlarm.addListener((alarm) => { if (alarm.name === SYNC_ALARM) safely(initialize); });
chrome.tabs.onUpdated.addListener((tabId, change) => {
  if (change.url || change.status === 'complete') safely(() => updateTab(tabId, change.status === 'complete'));
});
chrome.tabs.onActivated.addListener(({ tabId }) => safely(() => updateTab(tabId, true)));
chrome.tabs.onRemoved.addListener((tabId) => safely(() => chrome.storage.session.remove([dismissalKey(tabId), displayedKey(tabId)])));
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes[CACHE_KEY]) safely(async () => {
    for (const tab of await chrome.tabs.query({})) {
      try { await updateTab(tab.id, tab.active); } catch { /* Closed/restricted tab. */ }
    }
  });
});
