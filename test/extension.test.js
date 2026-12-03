import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import { siteState, toastSignature, displayedKey, dismissalKey } from '../lib/site.js';
import { showOfferToast } from '../content.js';
import { practicalDetails } from '../popup/practical.js';
import { offerFixture } from './fixtures.js';
import { FEED_ENDPOINT } from '../lib/config.js';

const source = new URL('../', import.meta.url);

test('saving retains keyboard focus, blocks duplicate activation and releases pending state on success/failure', async () => {
  const popup = (await readFile(new URL('popup/popup.js', source), 'utf8'))
    .replace(/^import .*;\n/gm, '').replace(/try \{ await load\(\); \}\ncatch[^\n]*\n?$/, '');
  for (const failed of [false, true]) {
    let active;
    let calls = 0;
    let complete;
    const request = new Promise((resolve, reject) => { complete = () => failed ? reject(new Error('unavailable')) : resolve({ ok: true, data: ['fixture:foot-locker-autumn-2026'] }); });
    const nodes = {};
    const createElement = (tag) => ({
      tag, children: [], attributes: {}, listeners: {},
      append(...children) { this.children.push(...children); },
      setAttribute(key, value) { this.attributes[key] = value; },
      getAttribute(key) { return this.attributes[key]; },
      removeAttribute(key) { delete this.attributes[key]; },
      addEventListener(event, fn) { this.listeners[event] = fn; },
      focus() { active = this; },
      set disabled(value) { if (value && active === this) active = null; },
    });
    const context = {
      document: { createElement, getElementById: (id) => nodes[id] ??= { ...createElement('div'), value: 'all' } },
      chrome: { runtime: { sendMessage: async () => { calls++; return request; } } },
      clearTimeout() {}, setTimeout() {}, offer: offerFixture(),
      ORDERING_LABELS: { unconfirmed: 'Niet bevestigd' }, orderingState: () => 'unconfirmed', redemptionLabel: () => 'Niet online',
    };
    runInNewContext(`${popup}\nglobalThis.row = offerRow(offer);`, context);
    const button = context.row.children.at(-1).children.at(-1);
    button.focus();
    const first = button.listeners.click();
    assert.equal(active, button, 'Pending state must not blur the control');
    assert.equal(button.getAttribute('aria-disabled'), 'true');
    await button.listeners.click();
    assert.equal(calls, 1, 'Keyboard/pointer repeats must not toggle twice');
    complete(); await first;
    assert.equal(active, button, 'Success/failure must keep the existing focus');
    assert.equal(button.getAttribute('aria-disabled'), undefined);
    assert.equal(button.getAttribute('aria-pressed'), failed ? 'false' : 'true');
    assert.equal(button.textContent, failed ? 'Bewaren' : 'Bewaard');
    // A later operation must not reclaim focus from a user who tabbed away.
    active = nodes.scope;
    await button.listeners.click();
    assert.equal(calls, 2, 'Pending state must be released after success/failure');
    assert.equal(active, nodes.scope);
  }
});

test('popup practical details render source wording as text, with full and summary fields kept distinct', () => {
  const wording = '<img src=x onerror=alert(1)>\n\nNot an ordering deadline';
  const tree = runInNewContext(`(${practicalDetails.toString()})(offer)`, {
    offer: { practical: [{ field: 'dates_summary', text: '24 oktober 2026' }, { field: 'dates_description', text: wording }] },
    LABELS: { dates_summary: 'Datum · korte bronvermelding', dates_description: 'Datum en gebruiksperiode · brontekst' },
    document: { createElement: (tag) => ({ tag, children: [], append(...children) { this.children.push(...children); }, set innerHTML(_) { assert.fail('Source wording must never enter an HTML sink'); } }) },
  });
  assert.equal(tree.tag, 'dl');
  assert.equal(tree.children.length, 4);
  assert.equal(tree.children[1].textContent, '24 oktober 2026');
  assert.equal(tree.children[3].textContent, wording);
  assert.notEqual(tree.children[0].textContent, tree.children[2].textContent);
});

test('Manifest V3 popup supports automatic local matching and only a pinned feed connection', async () => {
  assert.equal(FEED_ENDPOINT, 'https://n8n.qinclaes.dev/webhook/cera-benefits-v1', 'Only the approved Cera feed may be pinned, never Benefits@Work');
  const manifest = JSON.parse(await readFile(new URL('manifest.json', source), 'utf8'));
  assert.equal(manifest.manifest_version, 3);
  assert.deepEqual(manifest.permissions, ['storage', 'tabs', 'scripting', 'alarms']);
  assert.deepEqual(manifest.host_permissions, ['https://*/*', 'http://*/*']);
  for (const field of ['content_scripts', 'externally_connectable', 'web_accessible_resources']) assert.equal(manifest[field], undefined);
  assert.equal(manifest.action.default_popup, 'popup/popup.html');
  assert.equal(manifest.background.type, 'module');
  assert.match(manifest.content_security_policy.extension_pages, /connect-src 'self' https:\/\/n8n.qinclaes.dev;/);
  assert.match(manifest.content_security_policy.extension_pages, /object-src 'none'/);
  for (const file of [manifest.action.default_popup, manifest.background.service_worker, 'popup/popup.css', 'popup/popup.js']) assert.ok((await readFile(new URL(file, source))).length);
});

test('toolbar popup has definite document dimensions independent of its initial viewport', async () => {
  const css = await readFile(new URL('popup/popup.css', source), 'utf8');
  const html = css.match(/\bhtml\s*\{([^}]+)\}/)[1];
  const body = css.match(/\bbody\s*\{([^}]+)\}/)[1];
  assert.match(html, /(?:^|;)\s*inline-size:\s*340px\s*;/);
  assert.match(html, /min-inline-size:\s*340px\s*;/);
  assert.match(body, /min-inline-size:\s*340px\s*;/);
  assert.match(body, /min-block-size:\s*360px\s*;/);
  assert.doesNotMatch(html + body, /\d(?:d|s|l)?v[whib]|(?:max-)?(?:width|inline-size):\s*\d+%/i, 'Popup measurement must not depend on the viewport Chrome is still sizing');
  assert.doesNotMatch(html + body, /overflow[^;]*:\s*(?:hidden|clip)/, 'Do not hide the overflow instead of fixing the root size');
});

test('Cera branding ships original local logo, licensed fonts and correctly sized PNG icons without new permissions', async () => {
  const manifest = JSON.parse(await readFile(new URL('manifest.json', source), 'utf8'));
  for (const size of [16, 32, 48, 128]) {
    const path = `assets/icons/icon-${size}.png`;
    assert.equal(manifest.icons[size], path);
    assert.equal(manifest.action.default_icon[size], path);
    const png = await readFile(new URL(path, source));
    assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
    assert.equal(png.readUInt32BE(16), size);
    assert.equal(png.readUInt32BE(20), size);
  }
  const logo = await readFile(new URL('assets/cera-logo.svg', source), 'utf8');
  assert.match(logo, /viewBox="0 0 1000 1000"/);
  assert.doesNotMatch(logo, /<script|<foreignObject|(?:href|src)\s*=/i);
  for (const name of ['regular', 'medium', 'bold']) {
    const font = await readFile(new URL(`assets/fonts/mulish-${name}.woff2`, source));
    assert.equal(font.subarray(0, 4).toString(), 'wOF2');
  }
  assert.match(await readFile(new URL('assets/OFL-Mulish.txt', source), 'utf8'), /SIL OPEN FONT LICENSE/);
  const html = await readFile(new URL('popup/popup.html', source), 'utf8');
  assert.match(html, /Onafhankelijke hulp · niet van Cera/);
  assert.match(html, /src="\.\.\/assets\/cera-logo.svg"/);
  const css = await readFile(new URL('popup/popup.css', source), 'utf8');
  assert.doesNotMatch(css, /@import|url\(['"]?https?:/);
  assert.doesNotMatch(showOfferToast.toString(), /url\(|createElement\(['"](?:img|script|link)['"]\)/);
  assert.match(css, /forced-colors:\s*active/);
});

test('Cera palette retains readable text, focus and control boundaries', async () => {
  const css = await readFile(new URL('popup/popup.css', source), 'utf8');
  const token = name => css.match(new RegExp(`--${name}:\\s*(#[0-9a-f]{6})`, 'i'))[1];
  const luminance = color => {
    const rgb = color.slice(1).match(/../g).map(h => parseInt(h, 16) / 255).map(c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
  };
  const contrast = (a, b) => (Math.max(luminance(a), luminance(b)) + 0.05) / (Math.min(luminance(a), luminance(b)) + 0.05);
  for (const [foreground, backgrounds, minimum] of [
    ['ink', ['#ffffff', token('wash'), token('brand'), token('brand-hover')], 4.5],
    ['muted', ['#ffffff', token('wash')], 4.5],
    ['accent', ['#ffffff', token('wash')], 4.5],
    ['warning', ['#ffffff', token('wash')], 4.5],
    ['control', ['#ffffff', token('wash')], 3],
  ]) for (const background of backgrounds) assert.ok(contrast(token(foreground), background) >= minimum, `${foreground} on ${background}`);
  for (const color of ['ink', 'brand', 'wash', 'accent', 'control']) assert.ok(showOfferToast.toString().includes(token(color)), `Reminder shares ${color} token`);
});

test('worker registers synchronously, reconstructs state, rejects web callers and sanitizes errors', async () => {
  const listeners = {};
  let readCalls = 0;
  let context;
  const event = (key) => ({ addListener: (fn) => { listeners[key] = fn; } });
  const worker = (await readFile(new URL('service-worker.js', source), 'utf8')).replace(/^import .*;\n/gm, '');
  const chrome = {
    runtime: { id: 'synthetic', getURL: (path) => `chrome-extension://synthetic/${path}`, onMessage: event('message'), onInstalled: event('install'), onStartup: event('startup') },
    storage: { local: { setAccessLevel: async () => {}, get: async () => ({}) }, onChanged: event('storage') },
    alarms: { onAlarm: event('alarm') },
    tabs: { onUpdated: event('updated'), onActivated: event('activated'), onRemoved: event('removed') },
  };
  runInNewContext(worker, {
    chrome, navigator: { locks: {} }, console, FEED_ENDPOINT: null, SYNC_KEY: 'sync', CACHE_KEY: 'cache',
    createController: () => ({ read: async () => { readCalls++; return { savedIds: [] }; } }),
    handleInventoryMessage: async (message, sender, options) => { context = options; if (message.type === 'bad' || !sender.url.startsWith('chrome-extension:')) throw new Error('remote private string'); return options.controller.read(); },
  });
  assert.deepEqual(Object.keys(listeners).sort(), ['activated', 'alarm', 'install', 'message', 'removed', 'startup', 'storage', 'updated']);
  const send = (message, sender = { id: 'synthetic', frameId: 0, url: 'chrome-extension://synthetic/popup.html' }) => new Promise((resolve) => {
    assert.equal(listeners.message(message, sender, resolve), true);
  });
  assert.equal((await send({ type: 'read' })).data.feedConfigured, false);
  assert.equal((await send({ type: 'read' })).ok, true);
  assert.equal(readCalls, 2);
  assert.equal(context.extensionOrigin, 'chrome-extension://synthetic');
  assert.doesNotMatch((await send({ type: 'bad' })).error, /remote private/);
  assert.equal((await send({ type: 'read' }, { id: 'different' })).ok, false);
  assert.equal((await send({ type: 'read' }, { id: 'synthetic', frameId: 4 })).ok, false);
  assert.equal((await send({ type: 'read' }, { id: 'synthetic', url: 'https://store.example/' })).ok, false);
});

function offer(id, changes = {}) {
  return { id, title: id, detailUrl: 'https://voordelen.cera.coop/example',
    ordering: { startDate: null, endDate: null, timeZone: 'Europe/Brussels' },
    redemption: { channels: ['in_store'], countries: ['BE'] },
    availability: { verification: 'unconfirmed', ordering: 'unknown', stock: 'in_stock', checkedAt: '2026-12-03T12:00:00Z' },
    matching: [{ hostname: 'retailer.example', relationship: 'merchant', includeSubdomains: true }], ...changes };
}

test('site recognition shows neutral reminders for uncertain offers without weakening positive verification', () => {
  const now = '2026-12-03T13:00:00Z';
  const verified = { verification: 'verified', ordering: 'open', stock: 'in_stock', checkedAt: '2026-12-03T12:00:00Z' };
  const offers = [offer('unknown'), offer('confirmed', { availability: verified }), offer('stale', { availability: { ...verified, checkedAt: '2026-11-30T12:00:00Z' } }), offer('closed', { ordering: { endDate: '2026-12-01', timeZone: 'Europe/Brussels' }, availability: verified })];
  const state = siteState(offers, 'https://www.retailer.example/checkout?private=never-transmitted', now);
  assert.equal(state.badge, '4');
  assert.deepEqual(state.alerts.map((o) => o.id), ['confirmed']);
  assert.deepEqual(state.toast.map((o) => o.id), ['unknown', 'confirmed', 'stale', 'closed']);
  assert.match(state.toast[0].redemption, /niet online/);
  assert.match(state.toast[0].status, /niet bevestigd/);
  assert.match(state.toast[1].status, /Recent bestelbaar bevestigd/);
  assert.match(state.toast[2].status, /niet bevestigd/);
  assert.match(state.toast[3].status, /afgelopen/);
  assert.match(siteState([offers[0]], 'https://retailer.example/', now).title, /niet bevestigd/);
  assert.equal(siteState(offers, 'https://retailer.example.attacker.test/', now).badge, '');
  assert.equal(toastSignature([state.toast[1], state.toast[0]]), toastSignature([state.toast[0], state.toast[1]]));
  const later = siteState(offers, 'https://retailer.example/', '2026-12-06T13:00:00Z');
  assert.notEqual(toastSignature(state.toast), toastSignature(later.toast), 'Verification expiry must replace earlier positive wording');
  assert.notEqual(toastSignature(state.toast), toastSignature(state.toast.map(o => ({ ...o, benefit: 'changed' }))));
  assert.equal(siteState([offer('no-detail', { detailUrl: null })], 'https://retailer.example/', now).toast.length, 0);
});

test('neutral toast renders uncertainty and store-only restrictions safely without positive availability claims', async () => {
  const elements = [];
  const element = (tag) => {
    const node = { tag, dataset: {}, children: [], attributes: {}, textContent: '', append(...children) { this.children.push(...children); }, setAttribute(k, v) { this.attributes[k] = v; }, addEventListener(k, fn) { this[k] = fn; }, attachShadow() { return element('shadow'); }, remove() { this.removed = true; } };
    elements.push(node);
    return node;
  };
  const payload = siteState([offer('Foot Locker', { benefit: 'Korting 25%' })], 'https://retailer.example/', '2026-12-03T13:00:00Z').toast;
  const messages = [];
  runInNewContext(`(${showOfferToast.toString()})({offers:payload,signature:'neutral'})`, {
    URL, payload,
    document: { getElementById: () => null, createElement: element, documentElement: element('html') },
    chrome: { runtime: { sendMessage: async (m) => { messages.push(m); } } },
  });
  const text = elements.map(e => e.textContent).join('\n');
  assert.match(text, /Cera-verwijzing gevonden/);
  assert.match(text, /Volgens Cera: Korting 25%/);
  assert.match(text, /Alleen in Belgische winkels · niet online/);
  assert.match(text, /Beschikbaarheid niet bevestigd/);
  assert.doesNotMatch(text, /recent bestelbaar bevestigde/i);
  const link = elements.find(e => e.tag === 'a');
  assert.equal(link.rel, 'noopener noreferrer');
  await elements.find(e => e.tag === 'button').click();
  assert.equal(messages[0].type, 'dismissToast');
  assert.equal(elements.find(e => e.id === 'cera-benefits-toast-v1').removed, true);
});

test('toast invalidation removes an earlier positive message without needing new offers', () => {
  let removed = false;
  const existing = { dataset: { signature: '' }, remove: () => { removed = true; } };
  runInNewContext(`(${showOfferToast.toString()})({offers:[],signature:''})`, { document: { getElementById: () => existing } });
  assert.equal(removed, true);
});

test('worker clears a displayed positive toast when cached evidence no longer qualifies and clears per-tab state on close', async () => {
  const listeners = {};
  const event = (key) => ({ addListener: (fn) => { listeners[key] = fn; } });
  const removed = [];
  const scripts = [];
  const tab = { id: 7, url: 'https://retailer.example/', status: 'complete' };
  const chrome = {
    runtime: { id: 'synthetic', onMessage: event('message'), onInstalled: event('install'), onStartup: event('startup') },
    storage: {
      local: { setAccessLevel: async () => {} },
      session: { get: async (key) => ({ [key]: 'previous-positive-signature' }), remove: async (key) => removed.push(key) },
      onChanged: event('storage'),
    },
    alarms: { onAlarm: event('alarm') },
    tabs: { get: async () => tab, onUpdated: event('updated'), onActivated: event('activated'), onRemoved: event('removed') },
    action: { setBadgeText: async () => {}, setBadgeBackgroundColor: async () => {}, setTitle: async () => {} },
    scripting: { executeScript: async (value) => scripts.push(value) },
  };
  const worker = (await readFile(new URL('service-worker.js', source), 'utf8')).replace(/^import .*;\n/gm, '').replace(/safely\(\(\) => updateTab\(tabId, true\)\)/, 'updateTab(tabId, true)').replace(/safely\(\(\) => chrome.storage.session.remove\(\[dismissalKey\(tabId\), displayedKey\(tabId\)\]\)\)/, 'chrome.storage.session.remove([dismissalKey(tabId), displayedKey(tabId)])');
  runInNewContext(worker, {
    chrome, navigator: { locks: { request: async (_, operation) => operation() } }, console, URL, FEED_ENDPOINT: null,
    createController: () => ({ read: async () => ({ cache: null }) }),
    siteState: () => ({ badge: '', color: '', title: '', toast: [], alerts: [] }), displayedKey, dismissalKey, toastSignature, showOfferToast,
  });
  await listeners.activated({ tabId: tab.id });
  assert.equal(scripts.length, 1);
  assert.equal(scripts[0].args[0].offers.length, 0);
  assert.equal(removed[0], displayedKey(tab.id));
  await listeners.removed(tab.id);
  assert.deepEqual(Array.from(removed[1]), [dismissalKey(tab.id), displayedKey(tab.id)]);
});

test('a newly synchronized match notifies the active loaded page and respects dismissal without interrupting background tabs', async () => {
  const listeners = {};
  const event = key => ({ addListener: fn => { listeners[key] = fn; } });
  const active = { id: 7, url: 'https://retailer.example/', status: 'complete', active: true };
  const background = { ...active, id: 8, active: false };
  const session = {};
  const scripts = [];
  const state = siteState([offer('Foot Locker', { benefit: 'Korting 25%' })], active.url, '2026-12-03T13:00:00Z');
  const chrome = {
    runtime: { id: 'synthetic', onMessage: event('message'), onInstalled: event('install'), onStartup: event('startup') },
    storage: {
      local: { setAccessLevel: async () => {} },
      session: { get: async key => ({ [key]: session[key] }), set: async values => Object.assign(session, values), remove: async key => { delete session[key]; } },
      onChanged: event('storage'),
    },
    alarms: { onAlarm: event('alarm') },
    tabs: { query: async () => [active, background], get: async id => id === 7 ? active : background, onUpdated: event('updated'), onActivated: event('activated'), onRemoved: event('removed') },
    action: { setBadgeText: async () => {}, setBadgeBackgroundColor: async () => {}, setTitle: async () => {} },
    scripting: { executeScript: async value => scripts.push(value) },
  };
  const worker = (await readFile(new URL('service-worker.js', source), 'utf8')).replace(/^import .*;\n/gm, '').replace("if (area === 'local' && changes[CACHE_KEY]) safely(async () => {", "if (area === 'local' && changes[CACHE_KEY]) return (async () => {").replace(/\n  \}\);\n\}\);\s*$/, '\n  })();\n});');
  runInNewContext(worker, {
    chrome, navigator: { locks: { request: async (_, fn) => fn() } }, console, URL, FEED_ENDPOINT: null, CACHE_KEY: 'cache',
    createController: () => ({ read: async () => ({ cache: null }) }),
    siteState: () => state, displayedKey, dismissalKey, toastSignature, showOfferToast,
  });
  await listeners.storage({ cache: {} }, 'local');
  assert.equal(scripts.length, 1);
  assert.equal(scripts[0].target.tabId, active.id);
  assert.match(scripts[0].args[0].offers[0].status, /niet bevestigd/);
  session[dismissalKey(active.id)] = { hostname: 'retailer.example', signature: toastSignature(state.toast) };
  delete session[displayedKey(active.id)];
  await listeners.storage({ cache: {} }, 'local');
  assert.equal(scripts.length, 1, 'A daily sync must not re-open an unchanged dismissed reminder');
});
