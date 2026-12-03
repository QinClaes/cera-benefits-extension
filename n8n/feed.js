import { parseFeed } from '../lib/feed.js';
import { createHash } from 'node:crypto';

export function prepareFeed(row, headers = {}) {
  if (!row?.snapshot_json) return { status: 503, body: { error: 'Cera inventory not yet available' }, etag: '' };
  let feed;
  try {
    const snapshot = JSON.parse(row.snapshot_json);
    feed = parseFeed(JSON.stringify(snapshot.inventory?.feed));
  } catch { return { status: 503, body: { error: 'Cera inventory unavailable' }, etag: '' }; }
  // Health and provenance can change without changing offer identities. A
  // validator covers the complete response, not just the offer fingerprint.
  const etag = `"${createHash('sha256').update(JSON.stringify(feed)).digest('hex')}"`;
  const conditional = headers['if-none-match'];
  const matches = typeof conditional === 'string' && conditional.length <= 1000 && conditional.split(',').map((v) => v.trim().replace(/^W\//, '')).includes(etag);
  return { status: matches ? 304 : 200, body: matches ? null : feed, etag };
}
