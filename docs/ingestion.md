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

**Current policy-2 migration:** 93 products + 71 unresolved references, 164 records in total, zero new HTTP requests. Allowed evidence retains its original check times. See `artifacts/ingestion-policy-2-2026-12-03.json`. This does not resolve identity/availability uncertainty.

The subsequent normalizer-v5 cached migration retains that 164-record local inventory, adding 338 practical text entries across 89 products without HTTP or changed source observations. The separate server inventory remains 156 records. Short/full dates, delivery and location wording reach the validated feed, popup and search as source text, not interpreted event schedules or confirmed availability. Contradictory source fields remain distinct: Expo Verweven Landschappen's short field starts on 24 October while its full field says 27 October; neither is silently preferred.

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

`ingestion/mappings.js` holds a small per-SKU reviewed set for Neuhaus, Airbnb, MediaMarkt, Aveve gift cards, Pairi Daiza, M Leuven, Agriflanders, Plage Cross, Diner Express, Winter Valley and the Ostend cyclocross event, supported by explicit saved product links (12 mapped offers in total). Rules activate only while the exact host remains in that SKU's evidence. The three newly reviewed organiser domains match only their exact evidenced hosts, not arbitrary subdomains. No inferred national variants, ticket-platform identities or brand-name alias merges. Most offers remain domain-unresolved.

Remaining Phase 1 work:

1. Resolve old URLs, changed slugs and genuinely different seasonal promotions with evidence-backed identity mappings.
2. Extract source-backed ordering/redemption/event dates, restrictions, eligibility, variants and categories; retain field-level provenance and explicit conflicts.
3. Handle image-only magazine conditions and review the historical-edition backfill boundary. Reading HTML links is not OCR or complete magazine coverage.
4. Add reviewed merchant/domain mappings without enabling generic ticketing/intermediary-domain alerts.
5. Extend real extension lifecycle verification (full cold start, long-term schedule, toolbar surface). Approved Cera schedule/feed activation and bounded runtime storage are complete; new hosting, public repository/store publication or paid services still require separate approval.
