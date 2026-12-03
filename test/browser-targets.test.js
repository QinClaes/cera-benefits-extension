import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import { resolve, dirname } from 'node:path';
import { createController, handleInventoryMessage } from '../lib/controller.js';
import { CACHE_KEY } from '../lib/cache.js';
import { SYNC_KEY } from '../lib/sync.js';
import { FEED_ENDPOINT, SYNC_ALARM } from '../lib/config.js';

const root = resolve(import.meta.dirname, '..');
const json = async path => JSON.parse(await readFile(resolve(root, path), 'utf8'));

test('Chrome and Firefox differ only in background, minimum version and Gecko declarations', async () => {
  const chrome = await json('manifest.json');
  const firefox = await json('manifest.firefox.json');
  const pkg = await json('package.json');
  assert.equal(chrome.version, pkg.version);
  assert.equal(firefox.version, chrome.version);
  assert.deepEqual(chrome.background, { service_worker: 'service-worker.js', type: 'module' });
  assert.deepEqual(firefox.background, { scripts: ['service-worker.js'], type: 'module' });
  assert.equal(firefox.browser_specific_settings.gecko.id, 'cera-benefits@qinclaes.dev');
  assert.equal(firefox.browser_specific_settings.gecko.strict_min_version, '140.0');
  assert.deepEqual(firefox.browser_specific_settings.gecko.data_collection_permissions, { required: ['none'] });
  for (const key of ['background', 'minimum_chrome_version', 'browser_specific_settings']) { delete chrome[key]; delete firefox[key]; }
  assert.deepEqual(chrome, firefox);
});

test('all source runtime imports and popup assets resolve locally without npm or a build', async () => {
  const files = ['service-worker.js', 'content.js'];
  async function walk(folder) {
    for (const e of await readdir(resolve(root, folder), { withFileTypes: true })) {
      const file = `${folder}/${e.name}`;
      if (e.isDirectory()) await walk(file);
      else if (e.name.endsWith('.js')) files.push(file);
    }
  }
  await walk('lib'); await walk('popup');
  for (const file of files) {
    const text = await readFile(resolve(root, file), 'utf8');
    for (const [, specifier] of text.matchAll(/(?:\bfrom\s*|\bimport\s*\()\s*['"]([^'"]+)['"]/g)) {
      assert.ok(specifier.startsWith('.'), `${file}: ${specifier}`);
      await readFile(resolve(root, dirname(file), specifier));
    }
    assert.doesNotMatch(text, /\beval\s*\(|new Function\s*\(/);
  }
  for (const file of ['popup/popup.html', 'popup/popup.css']) {
    const text = await readFile(resolve(root, file), 'utf8');
    const matches = file.endsWith('html') ? text.matchAll(/(?:src|href)="([^"]+)"/g) : text.matchAll(/url\('([^']+)'\)/g);
    for (const [, asset] of matches) await readFile(resolve(root, dirname(file), asset));
  }
  assert.equal(await json('data/offers.json'), null, 'No private inventory is silently published');
});

test('Firefox worker handles real controller UI messages, install and sync without Chrome-only access APIs', async () => {
  const listeners = {};
  const event = key => ({ addListener: fn => { listeners[key] = fn; } });
  const state = {};
  const storage = { get: async key => ({ [key]: state[key] }), set: async value => Object.assign(state, value) };
  const locks = { request: async (_, options, fn) => (fn ?? options)() };
  const chrome = {
    runtime: { id: 'cera-benefits@qinclaes.dev', getURL: path => `moz-extension://random-firefox-uuid/${path}`, onMessage: event('message'), onInstalled: event('install'), onStartup: event('startup') },
    storage: { local: storage, session: { ...storage }, onChanged: event('storage') },
    alarms: { get: async () => null, create: async name => { assert.equal(name, SYNC_ALARM); }, onAlarm: event('alarm') },
    tabs: { query: async () => [], onUpdated: event('updated'), onActivated: event('activated'), onRemoved: event('removed') },
  };
  let downloads = 0;
  const worker = (await readFile(resolve(root, 'service-worker.js'), 'utf8')).replace(/^import .*;\n/gm, '');
  const context = {
    chrome, navigator: { locks }, URL, console, CACHE_KEY, SYNC_KEY, SYNC_ALARM,
    FEED_ENDPOINT, createController: options => createController({ ...options, fetchImpl: async url => { assert.equal(url, FEED_ENDPOINT); downloads++; throw new Error('offline'); } }),
    handleInventoryMessage, fetch: async url => { assert.equal(url, 'moz-extension://random-firefox-uuid/data/offers.json'); return { json: async () => null }; },
  };
  runInNewContext(worker + '\nglobalThis.initializeForTest = initialize;', context);
  const send = (message, url = 'moz-extension://random-firefox-uuid/popup/popup.html') => new Promise(resolve => listeners.message(message, { id: chrome.runtime.id, url }, resolve));
  assert.equal((await send({ type: 'read' })).ok, true);
  assert.equal((await send({ type: 'read' }, 'https://retailer.example/')).ok, false);
  // Access optionality is exercised through the actual install entry point.
  await assert.rejects(context.initializeForTest(), /Feed update failed/);
  assert.equal(downloads, 1);
  assert.ok(state[SYNC_KEY], 'Offline initialization records a sync result instead of failing on an unavailable Chrome API');
});

test('packaging uses explicit runtime allowlist and never includes private research', async () => {
  const script = await readFile(resolve(root, 'scripts/package.mjs'), 'utf8');
  assert.match(script, /\['manifest.json', 'service-worker.js', 'content.js', 'popup', 'assets', 'lib', 'data'\]/);
  assert.match(script, /finally/);
  assert.doesNotMatch(script, /zip[^\n]*root\b|artifacts\/private/);
  const ignore = await readFile(resolve(root, '.gitignore'), 'utf8');
  assert.match(ignore, /^artifacts\/$/m);
  for (const file of ['.github/workflows/ci.yml', '.github/workflows/release.yml', 'RELEASING.md', 'n8n/README.md']) await readFile(resolve(root, file));
});
