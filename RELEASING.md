# Releasing

The repository follows Benefits@Work's tag-driven release structure: one
shared browser codebase, two manifests, Chrome ZIP and unsigned Firefox XPI.
No extension-store submission or Mozilla signing is performed by CI.

## Prerequisites

- Push access to this repository and permission to create a version tag.
- Node.js 22+ locally; CI uses Node.js 24.
- A successful Chrome and Firefox check, including explicit uncertainty and
  store-only restrictions. See [browser verification](docs/extension-verification.md).

## Steps

1. Update `version` in **both** root manifests and `package.json`; refresh
   `package-lock.json` with `npm install --package-lock-only`.
   `manifest.json` is the version of record. UI/docs must not hardcode a version.
2. Run:

   ```sh
   npm ci
   npm test
   npm run check
   npm run package
   ```

   Inspect `dist/releases/cera-benefits-chrome.zip` and
   `dist/releases/cera-benefits-firefox.xpi`. Each has `manifest.json` at its root.
3. Commit and push `main` after inspecting the staged paths and secret scan.
4. When a release is approved, tag the matching version and push that tag:

   ```sh
   git tag v<major>.<minor>.<patch>
   git push origin v<major>.<minor>.<patch>
   ```

   The tag must match both manifests and the package version. The workflow
   fails closed on mismatch. Do not move or replace an existing published tag;
   use a new patch version to correct a bad release.
5. Inspect the Actions result and attached ZIP/XPI. These are GitHub downloads,
   **not** Chrome Web Store or AMO publications. Pushing source to `main` alone
   produces a CI artifact, not a tagged GitHub release.

## What packaging does

`npm run package` copies an explicit runtime allowlist into fresh temporary
directories and archives those directories. It never zips the whole checkout.
Research, raw source responses, screenshots, private staging, n8n workflows,
credentials, tests and development documentation cannot enter the archives.
Temporary packaging directories are removed in `finally`.

Browser files are copied, not transpiled. The committed Temporal ESM fallback
is regenerated only for intentional dependency maintenance with `npm run vendor`.
Neither packaging nor tests fetch source pages or run ingestion.

`data/offers.json` is deliberately `null` in the repository. New installations
retrieve the fixed public feed automatically; offline first installs report
the missing data honestly. A previously successful download remains usable
when a subsequent sync fails. A maintainer can stage an explicitly validated,
dated local feed using `npm run build -- --feed-file=/path/to/feed.json`; that
private seed is not silently included by the release script.

## Firefox signing

The XPI is **unsigned**. Ordinary Firefox accepts it only as a temporary
development add-on via `about:debugging`; it disappears on restart. Persistent
installation in stable Firefox needs Mozilla signing (listed or unlisted),
which is a separate approval and credentialed submission. No signing keys or
AMO credentials belong in this repository. Do not recommend disabling signature
verification in the user's normal browser profile.

## Failure diagnosis

- **Version mismatch:** align the manifests/package/tag before pushing a new tag.
- **Permission required:** grant website access through Firefox's extension menu;
  MV3 host access can be withheld even when installation succeeds.
- **No offers on first offline run:** expected without a bundled seed; connect
  and use **Bijwerken**. Do not fabricate or relabel stale inventory as verified.
