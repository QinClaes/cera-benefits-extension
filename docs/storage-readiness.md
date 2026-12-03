# Storage readiness — bounded live Cera storage

Checked 3 December 2026, including read-only table-size measurements at `20:48:06Z`. Cera ingestion/feed are published after approval. No historical rows were deleted and no shared n8n limit was changed.

## Implemented live policy

`cera_runtime_v1` / `x0MASEJ6JQMvC7WT` contains exactly four preallocated rows: `lease`, `A`, `B`, `C`. It was seeded from validated historical row 5. The live graph has **no insert/delete nodes**. Complete generations rotate the oldest of A/B/C with a conditional generation match, preserving the two newer versions. Historical table `XjPWDAt446Kz9VAu` is never written by either published workflow.

- Each snapshot must fit **4 MiB UTF-8**, giving at most **12 MiB** snapshot payload in the live table. Database pages, indexes, journals and in-flight transaction overhead are not included in that bound. There is no append-before-prune growth or destructive cleanup.
- Acquisition uses a database conditional update on the single lease row, only when `lease_until < startedAt`; ownership is checked before reading all slots. Each execution reads fresh state **after** acquisition. The 20-minute lease outlives the workflow's 10-minute timeout; commit refuses an expired/nearly expired lease and uses a slot-generation compare-and-swap. Normal success/no-op releases only its own token. Failure leaves a bounded lease that expires, never a deleted last-good generation.
- `1467` atomically committed a 3,127,429-byte cached policy migration and confirmed the exact written row. Concurrent runs `1468`/`1469` started 11ms apart: exactly one acquired the lease; the other exited without source/slot work. The winner was due-only and stored nothing. `1478` reconciled approved dated sitemap evidence into a 3,171,353-byte / 164-record generation, with zero HTTP and unchanged source dates/due-state.
- Final slots: A = historical seed, B = policy migration, C = reconciled current generation. All four row IDs remain 1–4; lease is released. The next replacement targets A, not current C.
- Cera workflow settings retain no success, failure or manual **node payloads**, and no per-node execution progress. Execution metadata/status may remain under the instance's existing retention policy; this is not a total database/disk bound. Earlier saved diagnostic runs have not been deleted.

## Measured capacity evidence and limits

The authorized read-only public Data Tables API reports actual `sizeBytes` and complete pagination. At `20:48:06Z`: runtime **9,437,184 bytes**, historical Cera **22,577,152**, other existing tables combined **290,816**, total **32,305,152**. Other tables were not read or modified. No `N8N_DATA_TABLES_MAX_SIZE_BYTES` override was present in the service environment. Absence of an override is **not** proof of the effective quota or host free disk.

All three populated live slots and both atomic writes succeeded. The Data Table node's server-side capacity validation runs before updates; quota/disk failures stop the workflow and leave the previous slot/current feed intact. Fixed slots plus the 4-MiB guard prevent unlimited Cera history growth. Future shared capacity cannot be guaranteed; no quota increase, other-project cleanup or paid storage was performed. The authenticated global limits UI is unavailable in the task browser, and no login was attempted.

The sections below retain the earlier historical measurements and explain why the append/prune proposal was **superseded**, not silently applied.

## Measured Cera data

Table `XjPWDAt446Kz9VAu` contains five complete generations. Only the UTF-8 `snapshot_json` payload is measured here; row indexes, database overhead, execution history and other projects are not included.

| Row | Generation started (UTC) | JSON bytes | Storage version |
| --- | --- | ---: | --- |
| 1 | 2026-12-03 19:01:40.936 | 5,897,712 | legacy |
| 2 | 2026-12-03 19:07:12.935 | 6,009,183 | legacy |
| 3 | 2026-12-03 19:15:19.926 | 4,457,575 | legacy |
| 4 | 2026-12-03 19:40:04.660 | 3,051,380 | 2 |
| 5 | 2026-12-03 19:47:06.074 | 3,127,401 | 2 |

Total: **22,543,251 bytes**, about **21.5 MiB**. The latest payload is about **2.98 MiB**. Version 2 removes duplicate decoded catalogue products; reconstruction still validates every saved catalogue page. Added practical source wording explains the small increase from row 4 to row 5.

The old 8-MiB staging guard alone did not bound append-only history; it would have added about 155 MiB per 52 weekly generations at row-5 size. Published ingestion no longer appends to this table and additionally enforces the smaller live slot budget.

## Earlier capacity assessment (historical)

MCP row reads alone did not report size/quota. Subsequent authorized public-API metadata supplied table byte sizes, as recorded above; effective quota and host free disk remain unmeasured. Do not treat a documented default as observed capacity, or inspect Benefits@Work row content to estimate it.

## Superseded append/prune proposal — not implemented

1. Retain the newest **three validated complete Cera generations**, including current, ordered by `generation_started_at`, not row ID. This is rollback history, not an archival guarantee.
2. Reserve room for one worst-case 8 MiB candidate before starting a write. Three retained rows permit at most 24 MiB payload at steady state and up to 32 MiB during append-before-prune, excluding database overhead. These are sizing bounds, not authorized quota changes or measured free capacity.
3. Serialize refresh/append/prune with a real cross-execution lock or enforced single concurrency. Current ordering protects readers from a later-finishing old run, but is **not** a distributed lock and does not make concurrent pruning safe.
4. Append, re-read and validate the complete replacement before considering deletion. Never prune first to make a candidate fit; if there is insufficient confirmed capacity, fail closed and keep last-good data.
5. Produce an exact Cera-only dry-run deletion list and byte estimate. Delete only approved older rows in this table, never the current row, in-flight generations, another table or shared execution data. Ambiguous ordering, corrupt rows, missing capacity evidence or a changed candidate set must stop cleanup for review.
6. Re-read after pruning to prove the newest three remain, and record an audit summary without source bodies or credentials. A cleanup failure must not mask an ingestion failure or trigger unbounded retries.

Initial historical pruning needs explicit approval. Agree whether the three-generation rollback window is sufficient and whether a separate local archival copy is wanted before implementing deletion. Do not silently add paid storage or export source bodies to another service.

## Activation outcome

The approved task activated the bounded fixed-slot alternative, not historical deletion. Both published trigger sets report `activated`; real HTTP and installed-extension integration passed. Failures are visible via execution metadata and extension sync status; no separate notification workflow/channel was silently created. Full restart, long-term scheduling and host free-space monitoring remain outside the evidence gathered here.
