import test from 'node:test';
import assert from 'node:assert/strict';
import { publicSourceUrl, safeHttpsUrl, sameOrigin } from '../lib/urls.js';

test('origin validation normalises default ports and rejects prefix spoofing/opaque origins', () => {
  assert.equal(sameOrigin('https://voordelen.cera.coop:443/offer', 'https://voordelen.cera.coop'), true);
  for (const url of ['https://voordelen.cera.coop.attacker.example', 'http://voordelen.cera.coop', 'null', 'data:text/html,hello']) {
    assert.equal(sameOrigin(url, 'https://voordelen.cera.coop'), false);
  }
});

test('source fetch policies block private routes, escaped routes and store/session parameters', () => {
  for (const url of [
    'https://voordelen.cera.coop/customer/account',
    'https://voordelen.cera.coop/customer%2Faccount',
    'https://voordelen.cera.coop/%2563ustomer/account',
    'https://voordelen.cera.coop/media/customer/secret',
    'https://voordelen.cera.coop/offer?SID=secret',
    'https://voordelen.cera.coop/offer?___store=fr',
    'https://www.cera.coop/nl/particulieren/mijn-cera',
    'https://magazines.cera.coop:444/edition.html',
  ]) assert.equal(publicSourceUrl(url), null, url);
});

test('public pagination, sitemap and edition links remain allowed', () => {
  for (const url of [
    'https://voordelen.cera.coop/alle-voordelen?p=2',
    'https://voordelen.cera.coop/media/sitemap/sitemap_nl.xml',
    'https://magazines.cera.coop/Enjoy/NL/2026/5/assets/images/item_5498.png',
  ]) assert.equal(publicSourceUrl(url), url);
});

test('unsafe protocols and credentials never produce actionable links', () => {
  assert.equal(safeHttpsUrl('javascript:alert(1)'), null);
  assert.equal(safeHttpsUrl('https://user:secret@www.cera.coop'), null);
  assert.equal(safeHttpsUrl('https://www.cera.coop'), 'https://www.cera.coop/');
});
