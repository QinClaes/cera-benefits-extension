import test from 'node:test';
import assert from 'node:assert/strict';
import { createController, handleInventoryMessage, INVENTORY_LOCK } from '../lib/controller.js';
import { feedFixture, NOW } from './fixtures.js';

function fixture() {
  const state = {};
  const storage = { get: async (key) => ({ [key]: structuredClone(state[key]) }), set: async (value) => { await Promise.resolve(); Object.assign(state, structuredClone(value)); } };
  return { storage };
}

test('browser-owned locks serialize concurrent saved changes without an ephemeral worker queue', async (t) => {
  const { storage } = fixture();
  const { locks } = await import('node:worker_threads');
  if (!locks) return t.skip('This Node version lacks Web Locks; browser verification is still required.');
  const controller = createController({ storage, locks, clock: () => NOW });
  await Promise.all(Array.from({ length: 20 }, (_, i) => controller.save(`synthetic-${i}`, true)));
  assert.equal((await controller.read()).savedIds.length, 20);
  await controller.import(JSON.stringify(feedFixture()));
  await controller.forgetSaved();
  assert.equal((await controller.read()).savedIds.length, 0);
  assert.equal((await controller.read()).cache.feed.snapshotId, feedFixture().snapshotId);
  await assert.rejects(controller.refresh(), /publication awaits approval/);
  assert.equal(INVENTORY_LOCK, 'cera-inventory-writer-v1');
});

test('message routing rejects web pages, content scripts, unknown operations and arbitrary URLs/keys', async () => {
  let calls = 0;
  const controller = { read: async () => { calls++; return 'synthetic'; } };
  const options = { controller, extensionOrigin: 'chrome-extension://synthetic' };
  const sender = { url: 'chrome-extension://synthetic/popup/popup.html' };
  assert.equal(await handleInventoryMessage({ type: 'read' }, sender, options), 'synthetic');
  assert.equal(calls, 1);
  assert.equal(await handleInventoryMessage({ type: 'read' }, { ...sender, tab: { id: 1 } }, options), 'synthetic', 'The same extension popup document opened in a tab is a legitimate UI sender');
  for (const badSender of [{ url: 'https://merchant.example', tab: { id: 1 } }, { url: 'chrome-extension://other/catalogue.html' }, { url: 'chrome-extension://synthetic/untrusted.html' }, {}]) await assert.rejects(handleInventoryMessage({ type: 'read' }, badSender, options), /sender/);
  for (const message of [null, [], { type: 'read', endpoint: 'https://attacker.example' }, { type: 'fetch', url: 'https://attacker.example' }, { type: '__proto__' }]) await assert.rejects(handleInventoryMessage(message, sender, options), /Invalid/);
  assert.equal(calls, 2);
});

test('Firefox UI authorization uses its runtime UUID and rejects other schemes, authorities and paths', async () => {
  const controller = { read: async () => 'firefox' };
  const options = { controller, extensionOrigin: 'moz-extension://runtime-uuid' };
  assert.equal(await handleInventoryMessage({ type: 'read' }, { url: 'moz-extension://runtime-uuid/popup/popup.html' }, options), 'firefox');
  for (const url of ['chrome-extension://runtime-uuid/popup/popup.html', 'moz-extension://other/popup/popup.html', 'moz-extension://runtime-uuid.attacker/popup/popup.html', 'moz-extension://runtime-uuid/content.js', 'https://runtime-uuid/popup/popup.html', 'data:text/html,untrusted', 'moz-extension://user@runtime-uuid/popup/popup.html', 'moz-extension://runtime-uuid:123/popup/popup.html']) {
    await assert.rejects(handleInventoryMessage({ type: 'read' }, { url }, options), /sender/);
  }
});
