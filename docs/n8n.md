# Cera n8n integration — live

Checked 3 December 2026. Fixed workflows, not a first-class Agent or AI Agent node. Following explicit activation approval, ingestion and feed are **published** with all triggers **activated**. Setup remains unpublished and must not be rerun. All three are in the personal project root, no folder; links are in `README.md`.

## Shared implementation

`ingestion/pipeline.js` serves local research and n8n. `n8n/runtime.js` replays dated responses until that parser requests another source or produces a complete validated generation. Only HTTP Request nodes do networking. Replay checks request order, observation times, request/body budgets and the public contract. No browser session, member credential or arbitrary merchant fetch is used.

The sandbox lacks URL/structuredClone. `npm run n8n:build` locally bundles the maintained WHATWG URL parser behind `n8n/sandbox-globals.js`, JSON-only cloning and an ASCII buffer fast-path. Only `require('crypto')` remains external. A direct percent-encoding ESM import avoids sandbox CommonJS getter-interop failure; changed upstream import syntax fails the build for review. No runtime dependency downloads or global URL replacement.

SDK graphs have fail-closed placeholders. Validate and save them as drafts, then attach oversized bundled runtimes with `updateNodeParameters`. Never publish a placeholder graph. Generated assets live in ignored `artifacts/private/n8n/`.

## Durable storage and concurrency

Setup created table `XjPWDAt446Kz9VAu` with strings `generation_started_at` and `snapshot_json`. It is non-idempotent; do not rerun blindly.

The historical table is now read-only history. Live table `cera_runtime_v1` / `x0MASEJ6JQMvC7WT` has exactly three snapshot slots plus one lease row. The graph has no insert/delete operation. Atomic conditional lease acquisition precedes reading fresh previous state; 20-minute lease / 10-minute timeout, ownership checks, a 4-MiB candidate cap and generation compare-and-swap protect rotation of the oldest slot. Failures leave the latest two generations intact. Feed reads sort **generation_started_at DESC**, not insertion ID. See [`storage-readiness.md`](storage-readiness.md).

Storage version **2** stores raw catalogue pages once in `collections[].pages`, without duplicate catalogue `sources` or decoded `collections[].products`. Cached reads reconstruct products through the same pagination validator, rejecting missing/extra pages, wrong source URLs/status, ordering/count mismatches and malformed bodies. Legacy decoded collections remain readable. A cached storage/normalizer migration may append a generation without HTTP; it must preserve refresh state and source dates.

Execution `1459` measured 4,457,575 bytes before storage-v2. Execution `1462` reduced this to **3,051,380 bytes**; `1463` added practical source wording for a latest size of **3,127,401 bytes**, below the 8 MiB per-snapshot budget. Feed parsing separately caps 4 MiB. Five retained rows total **22,543,251 JSON payload bytes** (about 21.5 MiB), not measured on-disk database use. Old larger historical rows remain untouched.

**Current bounds:** three live snapshots at at most 4 MiB each, plus the untouched five-row historical table. At `20:48:06Z`, public API metadata measured 9,437,184 runtime-table bytes and 32,305,152 bytes across all Data Tables; this is not total host disk use/free capacity. Effective shared quota remains unmeasured; actual writes passed, server capacity validation fails closed, and no shared limit changed. Cera settings retain no success/error/manual node payloads or execution progress; status metadata and earlier test history remain under existing instance retention. No historical generation was deleted.

## Observed executions

| Execution | Result |
| --- | --- |
| `1443` | Isolated table setup successful. |
| `1444`–`1452` | Failed sandbox compatibility experiments; no successful snapshot claimed. |
| `1453` | Real complete retrieval/insert: 12 requests, 2,382,767 successful body bytes, 93 products. Query-parser failure suppressed magazine links; not complete discovery. |
| `1454`, `1455` | Durable read and due-only skip, no HTTP. Synthetic URL probe isolated and verified tracking-query repair. |
| `1456` | Cached discovery repair, zero HTTP: 93 products + 63 unresolved references. Source dates/due-state preserved. |
| `1457` | Manual feed 200, 156 records. |
| `1458` | Manual conditional feed 304, same ETag, no feed body. |
| `1459` | Cached normalization/mapping migration, zero HTTP; compact complete row committed. |
| `1460` | Final compact-generation read succeeds; no due sources, no HTTP and no extra row. |
| `1461` | Updated validator returns 200 / 156 records, generation `19:15:20.844Z`, preserved feed source time `19:01:47.481Z`. |
| `1462` | Storage-v2 cached migration: 3,051,380 bytes, zero HTTP; source times and independent due-state unchanged. |
| `1463` | Normalizer-v5 cached migration: 3,127,401 bytes, zero HTTP; 338 practical entries across 89 products and 12 mapped offers. |
| `1464` | Feed 200 / 156 records, generation `19:47:07.279Z`, unchanged source time `19:01:47.481Z`. |
| `1465` | Durable storage-v2 read and due-only no-op: no HTTP, no new row. |
| `1466` | Conditional feed 304; same full-response ETag as `1464`. |
| `1467` | Fixed-slot policy migration, zero source HTTP, 3,127,429 bytes; exact atomic write confirmed and lease released. |
| `1468` / `1469` | Real concurrent executions: one acquired the lease and skipped because nothing was due; the other was denied before reading/processing sources. |
| `1473` | Published schedule trigger deliberately dispatched; successful-production node payload storage was disabled, so its payload is not retained. Trigger registration is separately confirmed by publication status. |
| `1478` | Cached reconciliation of approved historical sitemap: 164 records, 3,171,353 bytes, zero HTTP, exact write confirmed; observations/due-state preserved. |

Oldest webshop observation: `2026-12-03T19:01:41.882Z`; next weekly due: `2026-12-10T19:01:41.882Z`. Magazine index: `19:01:51.273Z`; CeraSelect: `19:01:53.407Z`; ENJOY: `19:01:55.809Z`. Cached migration and delivery must not advance these times.

CeraSelect contributes 64 page/link candidates, one malformed; ENJOY 49. The server initially contained 156 records; `1478` preserved the eight additional unresolved references from the approved historical browser sitemap, with original `17:30:52.186Z` provenance. Final server/installed/bundled inventory contains **93 products + 71 unresolved references = 164 records**. Zero are verified available. Local research staging remains separate and older.

## Live feed and installed extension

The read-only feed reads one complete live row, validates/whitelists public fields, returns safe 503 for missing/invalid inventory and hashes the whole response for ETag. A 304 does not renew source age. Raw responses and operational product attributes are never delivered.

Public URL: `https://n8n.qinclaes.dev/webhook/cera-benefits-v1`. Actual anonymous HTTP tests returned **200 / 304**, with 325,406 response bytes / 164 records, generated `2026-12-03T20:46:32.096Z`, source time `19:01:47.481Z` and ETag `"62ca22fd80c3347f866746b70adc6ba845ebb9a069ef3a4bf4262ba4b953ca1b"`. Publication responses explicitly report activated triggers, not just a production-looking URL.

`lib/config.js` pins that approved URL. The installed extension was rebuilt/reloaded and synced successfully. Worker Network tracing observed real 200/304 responses, no request bodies/cookies/wire referrer and no runtime exceptions. For one 200 test DevTools removed only `If-None-Match`; no cache was cleared. DevTools blocked one feed request to test real failure: sync reported failure, last-good data stayed intact and the next request recovered. Original source age did not advance. Debugger/interception were removed after testing.

The installed build's seed is the validated local copy `artifacts/private/live-feed.json`, not older research staging: `npm run build -- --feed-file=artifacts/private/live-feed.json`. Foot Locker follow-up execution `1485` migrated the same 164 records to normalizer v6 with two exact Belgian hosts for its reviewed identity, retaining source time `19:01:47.481Z`, availability and conditions unchanged. Published ingestion version: `d5b6aabd-b334-4919-a348-ec041046a513`. This aligns bundled/server generations without disabling rollback checks, deleting saved IDs or relabelling source observations. Full browser restart, cold alarm capture and long-term reliability remain untested.

## Tests and cleanup

`node --test test/n8n.test.js` builds and exercises the generated sandbox bundle without URL, structuredClone or SharedArrayBuffer. Tests cover default-deny modules, query/relative/unsafe URLs, replay envelope/time/body validation even on failed HTTP responses, blocked editions remaining due, cached recovery/historical reconciliation without renewed dates, corrupted pages, 200/304/503, fixed-slot layout/rotation, ownership, byte/expiry/rollback guards and graph invariants. The full suite currently passes **97 tests**, including the later toolbar sizing and Cera-brand asset/contrast checks; branding did not change n8n. No live requests occur during tests.

Temporary parser probes were removed. The loopback runtime-transfer server was stopped after the draft updates. Remote diagnostic service/project were deleted and the old diagnostic workflow archived. Exact Puppeteer cache removal remains unverified; no broad prune or replacement browser was used.
