import { ingestWithStore } from '../ingestion/pipeline.js';
import { transportKind } from '../ingestion/http.js';
import { parseFeed } from '../lib/feed.js';
import { instant, isBefore } from '../lib/dates.js';

// An HTTP Request node owns all network I/O. Replaying deterministic parsing of
// earlier responses avoids private server modules, workflow static-data races,
// a new hosted service or divergent copies of the Cera normalizer.
export async function advanceIngestion(state) {
  if (!state || !Array.isArray(state.responses) || state.responses.length > 90) throw new Error('Invalid Cera run state');
  instant(state.startedAt);
  if (isBefore(new Date().toISOString(), state.startedAt)) throw new Error('Cera run starts in the future');
  let index = 0;
  let pending = null;
  let snapshot = null;
  let integrityError = null;
  let sourceBytes = 0;
  let lastCheckedAt = state.startedAt;
  const request = async (url, options = {}) => {
    const kind = transportKind(url);
    if (!kind || (kind === 'catalogue') !== (options.body !== undefined)) throw new Error('Unapproved request');
    const expected = { url, ...(options.body === undefined ? {} : { body: options.body }) };
    const entry = state.responses[index++];
    if (!entry) {
      pending ??= expected;
      throw new Error('Cera HTTP response pending');
    }
    if (JSON.stringify(entry.request) !== JSON.stringify(expected)) {
      integrityError = new Error('HTTP replay order mismatch');
      throw integrityError;
    }
    const response = entry.response;
    if (!response || typeof response.body !== 'string' || !Number.isInteger(response.status) || response.status < 100 || response.status > 599 || typeof response.contentType !== 'string') {
      integrityError = new Error('Invalid Cera response envelope');
      throw integrityError;
    }
    const bytes = new TextEncoder().encode(response.body).byteLength;
    if (bytes > 4 * 1024 * 1024) {
      integrityError = new Error('Excessive source response');
      throw integrityError;
    }
    sourceBytes += bytes;
    if (sourceBytes > 32 * 1024 * 1024) {
      integrityError = new Error('Cera replay exceeds source-byte budget');
      throw integrityError;
    }
    try { instant(response.checkedAt); } catch {
      integrityError = new Error('Invalid Cera response observation time');
      throw integrityError;
    }
    if (isBefore(response.checkedAt, lastCheckedAt) || isBefore(new Date().toISOString(), response.checkedAt)) {
      integrityError = new Error('Invalid Cera response observation time');
      throw integrityError;
    }
    lastCheckedAt = response.checkedAt;
    if (response.status !== 200) throw new Error('Public Cera source unavailable');
    const mime = response.contentType;
    if (!(kind === 'catalogue' ? /^application\/json\b/i : kind === 'sitemap' ? /^(?:application|text)\/xml\b/i : /^text\/html\b/i).test(mime)) throw new Error('Invalid source content type');
    return { url, status: 200, body: response.body, checkedAt: response.checkedAt };
  };
  let summary;
  try {
    summary = await ingestWithStore({
      read: async () => state.previous,
      commit: async (value) => { snapshot = value; return `n8n:${state.startedAt}`; },
    }, { request, pause: async () => {}, sitemapEvidence: state.previous?.storagePolicyVersion !== 2 ? state.previous?.sources?.find(s=>s.type==='historical_browser_sitemap') ?? null : null, reprocessCached: !!state.previous && (state.previous.storageVersion !== 2 || state.previous.storagePolicyVersion !== 2), now: state.startedAt, runtime: 'n8n HTTP Request nodes; shared Cera ingestion; bounded live storage.' });
  } catch (error) {
    if (!pending) throw error;
  }
  // Optional source failures may be retained as gaps; replay corruption must
  // not be swallowed by those same source-level recovery branches.
  if (integrityError) throw integrityError;
  if (pending) return { ...state, pending, done: false };
  if (index !== state.responses.length) throw new Error('Unused Cera source responses');
  if (summary.skipped) return { done: true, skipped: true, summary };
  parseFeed(JSON.stringify(snapshot.inventory.feed));
  // Catalogue raw pages already live in collections[].pages. Shared ingestion
  // reconstructs sources from those pages on every run, so do not persist a
  // second multi-megabyte copy in every append-only n8n generation.
  const durable = {
    ...snapshot, storageVersion: 2, storagePolicyVersion: 2,
    collections: snapshot.collections.map(({ mode, count, pages }) => ({ mode, count, pages })),
    sources: snapshot.sources.filter((source) => transportKind(source.url) !== 'catalogue'),
  };
  const snapshotJson = JSON.stringify(durable);
  if (new TextEncoder().encode(snapshotJson).byteLength > 8 * 1024 * 1024) throw new Error('Cera staging snapshot exceeds storage budget');
  return { done: true, skipped: false, generation_started_at: state.startedAt, snapshot_json: snapshotJson, summary };
}
