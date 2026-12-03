# Cera backend

The backend is separate from the browser runtime and from all Benefits@Work
resources. It uses only anonymous public sources: no account credentials,
personal cookies, browser service, AI domain enrichment or challenge bypass.

## Repository map

- `definition.js`: ingestion/feed node graphs and SDK generation.
- `runtime.js`: source-independent due state and conservative advancement.
- `bounded.js`: atomic lease and three fixed snapshot-slot protocol.
- `feed.js`: public read-only feed validation and response metadata.
- `setup.sdk.js`: one-off storage setup, **not safe to rerun blindly**.
- `sandbox-*.js`: dependency-free n8n sandbox adapters.
- `../ingestion/`: parser, policy, provenance, normalization and local research.

## Data flow

1. Daily 04:00 Europe/Brussels trigger checks source-specific schedules.
2. Webshop weekly; CeraSelect 31 March / 30 September; ENJOY 31 May.
3. Credential-free HTTP nodes retrieve bounded public responses only when due.
4. A fully validated candidate replaces only the oldest fixed slot under lease.
5. Feed delivery exposes the last-good validated generation. Delivery never
   renews source observation dates or invents verified availability.

## Reproduce and re-import

```sh
npm ci
npm run n8n:build
npm test
```

Generated bundles/SDK code are placed under ignored `artifacts/`; no workflow
is created, updated or activated by that command. Inspect `../docs/n8n.md` before
importing. On a new instance, create the Cera-only table, configure its schema
and resource references, then import/validate ingestion and feed definitions.
Existing production IDs and historical diagnostic SDK files are reference
material, not portable setup. Explicit approval is required before activation.

The source-generated bundle has deterministic replay tests. Raw responses,
historical snapshots, screenshots and credentials are never release inputs.
No environment file or credential is needed by the browser extension.

Operational detail: [workflow design](../docs/n8n.md),
[storage capacity/limits](../docs/storage-readiness.md),
[refresh policy](../docs/ingestion.md), [retrieval evidence](../docs/retrieval.md).
