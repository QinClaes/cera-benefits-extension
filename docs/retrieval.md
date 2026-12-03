# Phase 0 — retrieval proof

**Latest result:** public Adobe storefront product-data requests work from n8n without login or a browser. Webshop HTML/sitemap requests remain blocked from the server. All-benefit coverage is still unproven; see the final section for the successful route and remaining gaps.

**Implementation follow-up:** `docs/ingestion.md` documents the local manual staging pipeline, now restricted to **CeraSelect and ENJOY** including older first-party benefit links. Webshop refresh is weekly; magazines refresh on 31 March/30 September and 31 May respectively, in Europe/Brussels. Earlier four-edition observations below are historical diagnostics, not the current source policy. This does not recreate the archived n8n diagnostic or deploy new infrastructure.

Checked 3 December 2026, using real HTTP requests from the existing n8n execution environment, without login, cookies, proxy services or browser impersonation.

## Diagnostic workflow

- Name: **Cera — Public source retrieval check**
- URL: https://n8n.qinclaes.dev/workflow/n9XbdJx6eiIXNyIq
- Project: owner's personal project root, no folder.
- ID: `n9XbdJx6eiIXNyIq`
- Manual execution: `1439`, completed successfully as a diagnostic.
- Not published; no schedule, no webhook and no production activation.
- No credentials are required. The generic creation-tool note about manually configuring HTTP credentials is not applicable: these requests deliberately use authentication `none`.
- Source: `n8n/retrieval-check.sdk.js`.
- Compact observed results: `artifacts/retrieval-check-2026-12-03.json`.

Each request uses an identifiable indexer user agent, a fixed public URL list, one-request batches with an 800 ms interval, a 20-second timeout and redirects disabled. Network/HTTP failure is recorded instead of being mistaken for an absent offer. Image fetching here only proves reachability: the diagnostic reads the response as text; production OCR needs binary-safe image retrieval.

## Observations

| Target | HTTP result |
| --- | --- |
| Webshop robots.txt | 200 |
| Catalogue pages 1 and 2 | 403, “Just a moment...” challenge |
| Public webshop sitemap | 403, “Just a moment...” challenge |
| Foot Locker, Airbnb, J. Bally rum and bol detail paths | 403, “Just a moment...” challenge |
| Main Cera magazine index | 200, expected HTML |
| CeraSelect autumn 2026 | 200, expected In5 HTML |
| ENJOY summer 2026 | 200, expected In5 HTML |
| ENJOY condition image | 200, image/png |

**Outcome:** Phase 0's complete-webshop-retrieval gate is not passed. A successful diagnostic execution does not mean the webshop is accessible or the inventory complete. The rum response cannot now be classified as a true 404 from this server; Cloudflare rejected the request first.

## Source policy observations

The webshop robots file permits general search indexing and crawlable `?p=` pagination, advertises the NL sitemap, and prohibits many account/checkout/internal/search routes. Its managed content signals state `search=yes, ai-train=no, use=reference`. These signals are not a blanket licence for redistribution or AI summaries. The foundation uses deterministic extraction/status logic; no LLM ingestion, model training or public republication of full source text has been configured.

The URL policy rejects account/checkout/session/search routes and restricts backend source candidates to explicitly allowed HTTPS Cera origins. Production parsing must also validate each redirect; changing a URL's hostname or spoofing a browser is not a supported fix.

## Retrieval direction after user feedback

The user ruled out contacting Cera. Do not propose contacting Cera or deploy more browser infrastructure. The browser experiment was diagnostic, not a dependency. The next investigation inspected the public product-data operation that the signed-out storefront itself uses; that operation now has a successful n8n retrieval proof below.

A dated local preview remains possible, but must not claim complete live coverage. No stealth/challenge-solving modifications are appropriate.

No paid scraping service, access-control workaround or allowlist change has been introduced. No production feed is published, and no Benefits@Work resources have been changed.

## Follow-up: signed-out local browser

On 3 December, browser requests with `credentials: 'omit'`, cache disabled and service workers bypassed returned 200 for the catalogue, page 2, sitemap (127 URLs) and Foot Locker detail. No login redirect or Cloudflare challenge was returned. This proves those tested public resources do not require a Cera login; it does not prove that n8n's host can retrieve them unattended. The browser wrapper did not permit a fresh isolated context, so credential-omitting requests were used instead of assuming the existing browser profile was anonymous. No cookies were read or cleared.

## Follow-up: isolated server browser diagnostic

The user approved testing a browser on the actual server. Direct SSH authentication was unavailable, so the diagnostic uses Coolify rather than changing n8n or installing nodes in it.

- Project: `Cera benefits - diagnostics` (`tnzedxiqoznbfzhlut1xsdiw`).
- Environment: `diagnostic` (`zk3qdhjudlmx2qw12xdiwldf`), not production.
- Server: `contabo-worker` (`q9vw71zx64ti9ino6kzb45wr`), the same host as n8n.
- One-shot service: `cera-browser-check-once` (`kmitzrrxtggne8ns9dt5v1yu`).
- Component: `a2tbd4uzh6rbrwpbluifwrgr`.
- Upstream image pinned by digest: `ghcr.io/puppeteer/puppeteer:26.0.0@sha256:72b163286a6d2fd8d2a0443e260673a0f9f5a0f0a55fb6250c060a6250828f30`.
- Equivalent readable check: `scripts/server-browser-check.mjs`; the service uses an inline version plus a bounded 180-second log-collection grace period after Chrome closes.

The container is non-root, read-only, capability-dropped, resource-limited to 1 CPU/1 GiB and uses temporary filesystem writes only. No host mounts, persistent volumes, public port/domain, external browser account, supplied Cera cookies, schedule or shared application network. Coolify default environment injection is disabled. Browser HTTP requests are restricted to GET on the exact webshop HTTPS origin, excluding account/checkout/auth routes. No stealth modifications or automatic challenge solver are installed. Chrome's inner sandbox is disabled to avoid granting the container `SYS_ADMIN`; this bounded diagnostic is not a production browser-hosting security design.

The test tries catalogue, sitemap and a representative detail in sequence and stops immediately on a challenge, login/forbidden response, unexpected result or navigation error. It exits without restart after logging the compact result.

### Observed result

At **17:21:42 UTC on 3 December 2026**, fresh Chrome `158.0.8127.91` returned **403** for the catalogue with title **Attention Required! | Cloudflare**, not a Cera login redirect. The 4,905-byte block response arrived in 232 ms. Unlike the plain n8n HTTP response, this response did not carry `cf-mitigated: challenge`. The diagnostic's narrow challenge marker was therefore false, but its independent HTTP 403 guard correctly stopped the run. The readable script now identifies that block title separately; this is not a second test or a claim of successful retrieval.

Chromium closed after the result. The process has a 180-second log-collection grace period, then exits with restart disabled. No additional pages were requested after the block. **Sitemap and detail were not attempted in this browser run.** The compact observed output is preserved verbatim under `observedReport` in `artifacts/server-browser-check-2026-12-03.json`.

**Conclusion of the browser experiment:** local browser requests without credentials work, but both plain HTTP webshop requests and ordinary headless Chromium from the n8n server are blocked. A browser container alone is not an ingestion solution. The precise Cloudflare rule cannot be determined from these responses. Do not add credentials or assume that logging in resolves it. This failure does not cover the separate public Adobe endpoint tested successfully below.

## Successful route: the storefront's public product data

At 17:27–17:29 UTC on 3 December 2026, three **real manual n8n executions** (`1440`, `1441`, `1442`) made 11 bounded POST requests to `https://catalog-service.adobe.io/graphql`. Every request returned **200**, expected product data and no GraphQL errors. No simulated/pinned HTTP responses were used.

The endpoint, GraphQL category operation and application headers were observed in Cera's public catalogue JavaScript. Its search UI also uses the public `productSearch` operation with visibility restricted to `Search` and `Catalog, Search`; the diagnostic retained that public visibility filter. Requests used `context: null` and no cookies, Cera login, user account key, browser, proxy, origin spoofing, privileged product visibility or introspection. The public `x-api-key` is shipped in page source and identifies the storefront application. n8n flags the header name generically as a hardcoded-credential warning; this is not a private account credential and must not be confused with permission to query other stores or private data.

| Source | Pages | Distinct products | Source `inStock: true` | Source `inStock: false` |
| --- | --- | --- | --- | --- |
| `alle-voordelen` category | 4 | 91 | 72 | 19 |
| Public-visibility search, empty phrase | 4 | 93 | 74 | 19 |

All 91 category SKUs appeared in public search. Search adds **bol** (`2026_09_bol`) and **Welkom bij onze Cera-familie** (`Continuo_Dopper`). These counts are products, not a guarantee of 74 orderable deals or 93 distinct retailer benefits: eligibility, variants, dates and conflicting evidence still need interpretation.

The returned `productView` fields include names, URLs, stock flags, images, short descriptions and attributes containing display prices, conditions, delivery, locations, ordering fields and voucher-expiry fields. Examples verified from the actual server responses:

- **Foot Locker:** 25%; terms explicitly restrict voucher redemption to Belgian physical shops, **not the online store**. This restriction survives HTTP data retrieval.
- **bol:** found despite category omission; conditions show ordering through 31 December 2026 and delivery text says voucher validity through 17 July 2029. Do not substitute one deadline for the other.
- **Airbnb:** `inStock: false` while `cera_is_salable: yes`; the latter must not override sold-out stock. Delivery says vouchers have unlimited validity, but a raw expiry field says `2036-05-12 00:00:00`: preserve that conflict rather than inventing a fixed redemption deadline.
- **Disney on Ice:** human terms end on 20 February 2027 while `salable_until` says `2027-02-27 17:30:00`. Raw timestamps lack offsets; do not silently prefer them over the human conditions or assume a timezone.

### Remaining completeness work

- The locally observed public sitemap has 127 URLs, 104 image-marked product URLs. **14 product URLs are not in the 93-product search result**; three search products are not in that sitemap. The sitemap is not a definitive current inventory, nor is it server-refreshable yet. Preserve both differences (`artifacts/sitemap-search-reconciliation.json`).
- J. Bally rum and Glen Moray whisky remain unresolved: fuzzy search for J. Bally returns unrelated products, Glen Moray returns none, and neither exact product is in the complete public-search sample. Missing does not mean expired or sold out.
- Five search products have no nonempty `terms_and_conditions`; do not label those fully verified. Product descriptions, variants and magazine sources still need reconciliation.
- Source stock flags are not member eligibility, per-variant availability or a completed purchase check. No checkout was attempted.
- This proves unattended server HTTP retrieval **in this session**, not long-term reliability. Production ingestion still needs bounded pagination, stable deduplication, schema checks, safe text extraction, last-good snapshots and explicit coverage/status reporting.

Evidence and reproduction:

- `artifacts/public-catalogue-request.json`: observed public category request.
- `artifacts/public-catalogue-server-check-2026-12-03.json`: compact server execution evidence and selected conditions.
- `artifacts/public-search-local-snapshot.json`: separate four-page **local** research snapshot, not falsely labelled as a server response or production feed.
- `artifacts/public-sitemap-browser-sample.json`: credential-omitting browser sitemap observation.
- `n8n/public-catalogue-check.sdk.js`: consolidated, fixed-budget reproduction of the operations tested over three executions; not a production workflow.

### Cleanup

The user explicitly asked to remove temporary diagnostics at the end of this investigation. The exited one-shot service `kmitzrrxtggne8ns9dt5v1yu` was deleted with configuration/network cleanup requested; its absence from the project was confirmed, then the empty diagnostic project `tnzedxiqoznbfzhlut1xsdiw` (including its environments) was deleted. Coolify's overview confirms the project is gone. Direct Docker inspection was unavailable, so remote filesystem/network removal is not independently verified. The n8n diagnostic `n9XbdJx6eiIXNyIq` was **archived**, not permanently deleted: archive is the available MCP operation. It remains unpublished with no schedules. Local evidence and reproduction scripts are intentionally kept. Production n8n still reports `running:healthy`.

**Image-cache limitation:** the downloaded Puppeteer image may remain in Docker's cache. The available cleanup API prunes unused images server-wide, rather than removing one exact image. No server-wide prune was run, because unrelated deployment/rollback images must remain untouched. Exact cache-image removal needs an authorised host shell; direct SSH authentication was unavailable. Do not claim that the cache image was removed merely because the service/project disappeared.

The consolidated SDK reproduction was validated successfully as a five-node graph. Its only validation warning is the documented public `x-api-key` header identifier. The diagnostic was not recreated or published after cleanup.
