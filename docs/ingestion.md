# Shared ingestion and local research staging

Implemented 3 December 2026. The same parser backs separate **published Cera n8n ingestion/feed workflows** and an installed extension worker/popup. This document covers local research staging; see `docs/n8n.md` for server executions and bounded live storage. Installation, real 200/304 synchronization and failure recovery are confirmed; full lifecycle coverage is not. Benefits@Work is untouched.

## Running it

```sh
npm ci
npm run ingest
npm run inventory:report
```

Optional historical evidence import:

```sh
npm run ingest -- --include-recorded-sitemap
npm run inventory:report -- --save-evidence
```

The import reads `artifacts/public-sitemap-browser-sample.json` and retains its original observation time. It does **not** use a browser, cookies or a live logged-in session. Without that flag, fresh public sources and previously staged observations are still retained; imported evidence does not magically become fresh.

`--save-evidence` saves a compact dated report outside the ignored staging folder. It contains public URLs, counts, source health and page provenance, not raw source HTML or operational product attributes.

To apply a changed merchant registry to retained evidence:

```sh
npm run ingest -- --reprocess-cached
npm run inventory:report -- --save-evidence
```

`mappingVersion` changes trigger this reprocessing automatically. This is not a source refresh: cached observations retain their original dates and independent `refreshState` entries. Normal due scheduling still applies, including when `--reprocess-cached` is given; the flag is **not** an offline-only switch. Tests inject a request function that throws to prove zero HTTP when no source is due.

### Confirmed cadence (supersedes the initial four-magazine experiment)

- Webshop: every seven Belgian calendar days, including sitemap discovery on that run.
- CeraSelect: **31 March and 30 September**.
- ENJOY: **31 May**.
- Timezone: `Europe/Brussels`; no other magazine families.

The default command checks independent `refreshState` timestamps, reuses non-due observations without changing their dates, and skips network and snapshot replacement when nothing is due. Bootstrap/missed slots stay due until a successful check. A failed edition prevents that family's success timestamp from advancing. Explicit manual overrides are `--refresh-webshop` and `--refresh-magazines`; `--due` remains a compatible spelling of the default. No scheduler is installed or activated.

Weekly ingestion does **not** make seven-day-old availability verified. The 48-hour positive-alert limit remains deliberately stricter; older information stays browsable as unconfirmed. The extension's future feed downloads cannot reset source timestamps.

## Stages and guarantees

1. **Retrieve complete category and public search.** Follow source-reported totals dynamically at 24 products per page. Retain the storefront's public search-visibility filter and anonymous `context: null`. Limit each collection to 30 pages. Unexpected empty counts, GraphQL errors, incomplete pages, duplicate SKUs and count drift abort the run.
2. **Discover sitemap candidates.** Follow at most ten unique, allowlisted XML sitemaps. XML entities/DOCTYPEs are rejected. Do not require an image tag. Exclude known category, utility, private and account routes. A blocked or invalid sitemap degrades source health; it does not establish product expiry.
3. **Read the current Dutch magazine index when a permitted family is due.** Read only CeraSelect and ENJOY editions in that family (maximum 24 indexed approved editions). Other families cannot enter discovery, HTTP retrieval or active provenance. Extract direct webshop links **and legacy first-party benefit links**, retaining edition and available printed page numbers. Do not convert arbitrary editorial links into offers or repair malformed URLs silently.
4. **Normalize conservatively.** Identity is a hash of the source SKU, not the retailer name. Equivalent source observations combine; conflicting observations abort for review. Exact unique URL matches attach discovery evidence to products. Distinct promotions for the same retailer remain distinct. Legacy links are not merged into newer promotions by name similarity.
5. **Retain uncertainty and history within scope.** URL-only candidates get stable URL-derived IDs, unknown availability, explicitly URL-derived titles and source provenance. A later exact unique SKU match records an identity alias. A previously known SKU missing from a later run is retained, marked unconfirmed and not duplicated merely because a magazine still links to it. Excluded magazine provenance is stripped before merging prior generations; excluded-only references disappear from the active inventory, not historical files. First/last seen and original observation times remain separate from generation time. A product-count drop greater than 25% in either collection aborts for review.
6. **Commit one complete generation.** A filesystem single-writer lock prevents overlap. Write the validated inventory and raw source evidence to one generation file, then atomically rename `current.json` to point to it. Failure before pointer replacement leaves the last good generation available. `last-attempt.json` separately records run outcome. This protects local process-level updates, not a distributed production publisher.

### Request/data limits

- Fixed HTTPS Adobe catalogue endpoint and fixed public application headers, observed in signed-out storefront source. No personal credentials or cookies. All redirects are refused, not followed to arbitrary hosts.
- Supplemental GETs restricted to the fixed magazine index, recognised Dutch edition paths and sitemap paths. Extracted merchant links are **never fetched** by this stage.
- One-second spacing, one request at a time, 25-second request timeout; at most 90 requests and 32 MiB successful source text per run.
- Streaming per-response limit of 4 MiB, expected content types and strict UTF-8 decoding. Oversized/malformed XML or HTML is rejected; HTML has additional node/text/link limits.
- HTML is parsed inertly with `parse5`. Script/style/template/SVG and similar non-content trees are omitted. Extracted strings are **plain data**, not safe HTML: consumers must render them as text, never `innerHTML`.
- Normalized evidence whitelists human conditions, delivery/location/date descriptions, display price, public salability and raw date attributes. It does not propagate operational fields such as warehouse IDs or cost centres. Raw responses remain in the ignored local staging evidence, not the draft feed.
- Existing feed validation and the serialized 4 MiB feed limit apply before commit. Maximum local snapshot size is 64 MiB. Review is required rather than silently dropping sources when a record exceeds the feed provenance limit.

## Local storage

`artifacts/private/ingestion/` is ignored by Git:

- `writer.lock`: current writer PID/start time; removed on ordinary success or failure.
- `snapshot-<uuid>.json`: complete inventory, normalized field evidence and original successful public responses with SHA-256 fingerprints.
- `current.json`: pointer to the current complete generation.
- `last-attempt.json`: last attempt's result, distinct from source verification age.

Generation files intentionally remain as local last-good/evidence history; automatic retention/pruning is not implemented. They are not deployed test containers or hosted resources. A process killed without cleanup can leave a lock: inspect its PID/start time before removing that **exact** stale lock. Never auto-break a possibly active writer. Atomic rename is a local filesystem guarantee; full power-loss durability, multi-host coordination and production backup/retention remain future work.

## Observed result

**Policy-2 migration:** 93 products + 71 source-only references, 164 records in total, zero new HTTP requests. Allowed evidence retains its original check times. This does not resolve availability uncertainty.

The subsequent normalizer-v5 cached migration retains that 164-record local inventory, adding 338 practical text entries across 89 products without HTTP or changed source observations. Short/full dates, delivery and location wording reach the validated feed, popup and search as source text, not interpreted event schedules or confirmed availability. Contradictory source fields remain distinct: Expo Verweven Landschappen's short field starts on 24 October while its full field says 27 October; neither is silently preferred.

### Merchant-recognition review (4 December 2026)

Mapping version 2 was replayed and persisted locally with **zero HTTP requests**:

| Records | Website mapped | No reviewed website |
| --- | ---: | ---: |
| SKU-backed products | 78 | 15 |
| Source-only references | 52 | 19 |
| Total | **130 / 164** | **34** |

The 130 mapped records cover **148 distinct exact hosts**, up from 13 mapped records before this review. All 34 remaining records have an individual classification and explanation; none has been dropped. Reasons include Cera-owned events/products, competitions rather than discounts, multi-producer bundles/participant networks, pickup-only locations, unidentified suppliers/order destinations, unread historical terms and brands without a sufficiently specific site. Classification does not assert that no website exists: unresolved providers remain research candidates.

The complete private per-record report is `artifacts/private/website-recognition-review-2026-12-04.json`. It includes exact IDs, source edition/page/check times, mapped hosts, outbound-link review candidates and non-mapping explanations. The replay asserted unchanged source observations, product availability fields, schedules and historical generation bytes. It did not update the production workflows, table or feed.

Recognition is separate from availability: all 164 records remain unconfirmed. An official festival site's newer edition does not renew a historical Cera promotion; a brand site does not establish online voucher redemption. In particular, Foot Locker's Belgian-stores-only restriction is preserved.

### Historical result before the magazine restriction

The checked manual local run at **17:47 UTC on 3 December 2026** made 14 bounded requests:

- Category: 91 distinct products over four pages.
- Public search: 93 distinct products over four pages. All category SKUs included; bol and the welcome gift are search-only.
- Sitemap: HTTP 403. Earlier browser evidence was imported explicitly and remains dated 17:30 UTC.
- Magazine index: four Dutch editions. Extracted 64 page/link candidates from CeraSelect, four from CeraScoop, 49 from ENJOY and five from Engage; repeated references across editions are not counted as distinct benefits automatically.
- Union: **93 SKU-backed product records + 72 unresolved URL references**, including 50 legacy Cera benefit URLs. These are not 165 confirmed or necessarily distinct promotions.
- Product stock: 74 source-reported true, 19 false. Five products have empty terms fields. Stock is not a purchase/eligibility guarantee.

Historical compact evidence is in `artifacts/ingestion-check-2026-12-03.json`, preserved rather than overwritten by the policy-2 report. It is explicitly a local Node run, separate from the earlier real n8n retrieval proof. Tests use synthetic fixtures and temporary exact-path directories, removed after each test; no live-source requests occur during `npm test`.

## Deliberately not inferred yet

The normalizer now recognizes narrowly defined full-year human ordering windows, explicit voucher-expiry sentences, explicit stores-only wording and eligibility paragraphs. It keeps complete terms paragraphs, field paths/excerpts and conflicts alongside raw offset-free timestamps. Relative/yearless dates, malformed years and conflicting human windows remain unresolved. Delivery as an e-voucher never implies online redemption. Every record still remains `verification: unconfirmed` and cannot trigger a positive availability alert. Stock observations stay separate.

This gives Foot Locker an explicit Belgian-stores-only label; bol's human voucher expiry remains distinct from ordering; Disney's human ordering deadline is retained with its raw-date conflict; Airbnb's unlimited-validity wording does not become a guessed fixed expiry. Operational midnight boundaries are not silently interpreted. No Adobe response is elevated to a fetched detail-page verification.

Two complementary mechanisms supply recognition:

- `ingestion/mappings.js` recalculates reviewed direct product links from retained field evidence, including retained products missing from a later search. Arbitrary outbound links are not automatic merchant rules.
- `lib/merchant-identities.js` holds the shared, public-evidence-backed registry. Products require the pinned SKU-derived ID, exact title, exact Cera URL and catalogue provenance; sensitive bindings also require retained restriction wording. Source-only references require the pinned URL-derived ID, exact promotion URL and reviewed sitemap or magazine edition/page. Distinct seasonal IDs stay separate. Hosts are exact and evidence-backed; no guessed national variants or wildcard subdomains. A shared platform is allowed only for an explicitly reviewed benefit on that platform itself, not an unrelated ticket, payment, support, map or venue link.

Registry rules carry replaceable `registry`/`mappingVersion` metadata. The extension applies a pure read-time overlay to an already downloaded cache, withdrawing obsolete registry rules and retaining direct-source rules. The two older untagged Foot Locker identity rules migrate only by their exact historical rule fingerprint; they cannot bypass the current promotion/restriction guards. The overlay does not write the derived feed to storage or change the downloaded snapshot ID/body, received/source dates, ETag or saved IDs. This preserves same-snapshot integrity checks and works before the next backend refresh. At most 20 rules per record are retained. Backend reprocessing independently recalculates both types from retained evidence. `ingestion/mapping-dispositions.js` records deliberate non-mappings for the review report only and creates no runtime host rules.

### Verification of the recognition change

- All registry SKU/URL hashes were checked, and all 47 magazine-reference bindings were checked against reparsed retained edition bodies and printed page numbers.
- 112 tests pass, including exact bindings, wrong/missing provenance, lookalike/spoofed hosts, rule withdrawal, legacy-rule migration, direct-source preservation, platform exceptions, the 20-rule cap, retained products, offline version replay and read-only cache behavior. Syntax checks cover 68 JavaScript files.
- The installed Chrome extension retains ID `bodhhpijaaiepecgmpoaaniofmnmpclg` and its existing 164-record downloaded feed. Runtime reads recognize 130 records while the raw downloaded feed still contains its original 13 mapped records. Feed content/snapshot, ETag and source age were unchanged; save/reload/unsave restored the original saved list. Branding and the 340px popup were preserved.
- Reloading the extension invokes its existing normal synchronization, which renewed the **delivery** timestamp only. The overlay itself performs no storage write. Do not confuse this automatic download with a new source observation.
- Real visits to Cafe Recup and Foot Locker showed neutral source reminders. Foot Locker explicitly says Belgian stores only, not online; Cafe Recup links the retained May reference without claiming a verified discount or renewed availability.
- Offline Chrome ZIP and Firefox XPI builds contain runtime-only files and a null seed; the local n8n parser bundle builds without deployment. Mozilla lint reports zero errors/notices and one Android-only manifest warning; desktop Firefox 140+ remains the target. Firefox runtime smoke verification remains blocked by the previously observed browser process exit, and the XPI is unsigned.

The verification above preceded the separately requested GitHub source push/public-visibility change. No production workflow/feed update, store submission, Mozilla signing or Benefits@Work change was performed for this recognition review.

Remaining Phase 1 work:

1. Resolve old URLs, changed slugs and genuinely different seasonal promotions with evidence-backed identity mappings.
2. Extract source-backed ordering/redemption/event dates, restrictions, eligibility, variants and categories; retain field-level provenance and explicit conflicts.
3. Handle image-only magazine conditions and review the historical-edition backfill boundary. Reading HTML links is not OCR or complete magazine coverage.
4. Resolve the 34 classified non-mappings when stronger provider/order evidence becomes available, without enabling generic ticketing/intermediary-domain alerts.
5. Extend real extension lifecycle verification (full cold start, long-term schedule, toolbar surface). Approved Cera schedule/feed activation and bounded runtime storage are complete; new hosting, public repository/store publication or paid services still require separate approval.
