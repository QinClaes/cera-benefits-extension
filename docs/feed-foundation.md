# Offer/feed foundation, draft v1

`lib/feed.js` defines the validation boundary used by the installed extension and live n8n feed. It is not a complete semantic contract: variants, event/booking dates, wider identity reconciliation and field interpretation remain unfinished. See `docs/n8n.md` for activation and actual execution evidence.

## Implemented invariants

- Versioned feed, snapshot ID, generated timestamp, source health and coverage gaps.
- Distinct ordering window, voucher expiry, stock and verification state.
- Optional `practical` plain-text entries retain date, delivery/pickup and location wording. At most six entries use the exact permitted summary/description fields, each limited to 6,000 characters and linked to an existing offer source. Older feeds without this field normalize to an empty array. Conflicting short/full source fields stay distinct; these entries do not set deadlines, expiry or availability.
- Unique stable IDs; source-backed records are retained even without a domain or live detail URL.
- Verified availability requires a matching webshop detail source and verification timestamp.
- Unknown stock stays unknown; open ordering never promises remaining stock.
- Source observations cannot be newer than the snapshot claiming to contain them.
- Safe HTTPS links, approved Cera source origins and exclusion of private/account/search routes.
- Bounded offer/string/array counts and a 4 MiB input-body limit at parsing. Both ingestion and extension sync also enforce streaming size limits before body concatenation.
- Whitelisted output fields: arbitrary remote HTML, token-like extra fields and executable configuration are not propagated.
- Manual local ingestion now enforces streaming bounds and retains an atomic last-good staged generation. Its conservative normalizer does not claim that an Adobe product response is a verified detail-page check; see `docs/ingestion.md`.
- Typed Temporal calendar dates, real `Europe/Brussels` day boundaries, native Temporal where available and a locally installed fallback otherwise.
- End dates are inclusive calendar dates, represented as an exclusive boundary at the start of the next Belgian day.
- Closed ordering does not close a previously purchased voucher's redemption window.
- Positive contextual alerts require verified information younger than 48 hours. Failed/missing/future-dated checks never produce positive availability alerts.
- Optional reviewed exact-host/subdomain mappings require an offer source reference. Generic intermediary domains cannot act as unrelated merchant identities. `lib/matcher.js` returns all matching promotions locally, independently of redemption channels.
- `lib/catalogue.js` implements accent-insensitive search, explicit filters, deterministic sorting, state counts and missing-saved references. No domain is required to browse.
- `lib/cache.js` validates before one-key cache replacement, rejects rollback/future generations and inconsistent snapshot identities, keeps saved IDs separately, and exposes delivery age separately from source age. The extension worker owns writes through browser-managed Web Locks. Installation, saved-ID persistence and explicit worker stop/wakeup were confirmed in Chrome; full lifecycle verification remains incomplete.
- `lib/sync.js` has a bounded credential-free HTTPS download, timeout, strict UTF-8/JSON content-type checks, conditional ETags bound to endpoint/snapshot, and separate failure metadata. A 304 renews delivery time only, never source age. No live endpoint is configured or published; tests inject synthetic responses.
- `lib/controller.js` serializes imports/refreshes/saved mutations with browser-owned Web Locks, not an ephemeral service-worker queue. A strict message router only accepts named operations from this extension's catalogue/popup/options pages; callers cannot supply fetch endpoints, scripts or arbitrary storage keys. `forgetSaved` clears only local saved IDs. Installed-browser search/save/focus and worker wakeup checks passed; see `extension-verification.md` for scope and outstanding checks.

## Still required

- Approved Cera publication is complete. Last-good cache is integrated in the worker; local staging has SHA-256 fingerprints, single-writer locking and atomic generation pointers, while live n8n rotates three fixed complete-generation slots under an atomic lease. Historical rows are untouched; shared quota/free disk remains unmeasured, with fail-closed writes.
- Semantic validation for the final complete contract and wider audited domain mappings. Strict human-date claims/conflicts are now retained in local staging, not a claim of complete interpretation.
- Complete toolbar-popup, cold-start/browser-restart, navigation-race and positive-toast coverage. Concurrent installed saves, an accelerated real alarm dispatch, tab-close marker cleanup, content-storage denial and a bounded worker-network trace passed; these are not equivalent to long-term scheduling or full lifecycle tests.
- Browser-check the implemented compact popup's text-only rendering, focus behavior and source freshness messages. Validation never proves source truth.
- Production feed fixtures derived from permitted retrieval, not hand-written research examples represented as live data.
