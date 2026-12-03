# Cera-voordelen

Independent Chrome / Firefox Manifest V3 extension that recognizes Cera
references on retailer websites and lets you search and save collected
benefits, with source links, conditions and honest availability information.

Chrome/Chromium 120+ and Firefox desktop 140+ share the same JavaScript;
only the manifest differs. The 340px popup follows Cera's current visual
identity and explicitly says **“Onafhankelijke hulp · niet van Cera”**.

## Status

**Automatic synchronization is active.** A separate, credential-free n8n
pipeline collects public Cera catalogue evidence and the approved magazines.
The extension downloads the read-only feed on first install and every 24 hours.
It keeps the last successful cache if a later download fails.

The last reviewed inventory contained **164 records: 93 products and 71
source-only references**. Website recognition covers **130 records: 78 products
and 52 references**, with evidence-backed rules for 148 exact hosts. The other
34 records remain available with individual reasons for withholding a website
mapping. These are not 164 verified distinct offers. All current
records are unconfirmed; detail-page restrictions and incomplete magazine
coverage prevent stronger availability claims. A retailer match is a useful
reference, not proof of stock, current orderability or online redemption.

The repository and release layout mirror
[Benefits@Work](https://github.com/QinClaes/corporate-benefits-scanner-extension).
That project's repository, workflows, feed and storage remain untouched.

## Features

- Local retailer matching with multiple offers per site and a toolbar count.
- Dismissible bottom-right reminder, including explicit uncertainty and
  Belgian physical-store-only restrictions where applicable.
- Search, store filter, saved offers and direct Cera source links.
- Manual **Bijwerken** and automatic 24-hour sync; original source dates survive
  feed delivery, cached recovery and browser restarts.
- Ordering deadlines, voucher expiry, event dates and stock stay distinct.
- Original local Cera logo/icons and bundled Mulish; no runtime font or logo CDN.
- Shared vanilla JavaScript runtime, no build or npm install needed to load a clone.

## Install

Tagged releases, once created, provide `cera-benefits-chrome.zip` and
`cera-benefits-firefox.xpi` on the repository's
[Releases page](https://github.com/QinClaes/cera-benefits-extension/releases).
Until a release exists, use the source instructions below. Ordinary source
pushes also generate downloadable packages in GitHub Actions. No store listing
or Mozilla signing is implied.

### Chrome / Chromium / Brave / Edge / Vivaldi

1. Download and unzip the Chrome package, or clone this repository.
2. Open `chrome://extensions` and enable **Developer mode**.
3. Choose **Load unpacked** and select the unzipped folder or repository root
   (the folder containing `manifest.json`).
4. Pin the extension icon. Keep the loaded folder in place.

### Firefox

**Temporary installation works in ordinary Firefox desktop 140+. Persistent
installation in stable Firefox requires Mozilla signing; the supplied XPI is
unsigned and has not been submitted to AMO.**

The shared code, Firefox package and manifest checks pass, but a live Firefox
smoke test remains unverified because the local browser exited during startup.
See [Firefox verification limits](docs/firefox.md) before relying on it.

1. Unzip the Firefox XPI into a folder (an XPI is a ZIP archive), or stage the
   Firefox source as described below.
2. Open `about:debugging#/runtime/this-firefox`.
3. Choose **Load Temporary Add-on…** and select that folder's `manifest.json`.
4. Grant website access through Firefox's extension menu when prompted, then
   pin the toolbar button. Without host access, reminders cannot be injected.

Temporary add-ons disappear when Firefox restarts. Loading the unsigned XPI
via drag-and-drop does **not** make it permanently installable in stable Firefox.

## Build from source (developers)

For Chrome, load the repository root directly. For a clean Firefox staging
folder or both installable packages:

```sh
npm ci
npm test
npm run check
npm run build
npm run package
```

- Chrome staging: `dist/extension/` (also preserves the existing local install path).
- Firefox staging: `dist/firefox/`; load its `manifest.json` in `about:debugging`.
- Archives: `dist/releases/cera-benefits-chrome.zip` and
  `dist/releases/cera-benefits-firefox.xpi`.

There is no browser transpilation step: staging copies the shared runtime and
selects the manifest. The committed Temporal fallback avoids runtime npm imports.
For a no-Node Firefox source test, copy only the runtime files listed below to
a scratch folder, then rename `manifest.firefox.json` to `manifest.json` there.
Never replace the canonical Chrome manifest in your checkout.

## First-run setup

1. Open the popup. No Cera login, company subdomain or credentials are needed.
2. Allow the initial feed download, or choose **Bijwerken**.
3. Search for a benefit or visit a recognized retailer. Read the status and
   redemption restrictions before following **Bekijk bij Cera**.

The repository seed is intentionally empty, so the first installation needs
network access. After a successful sync, the last-good cache works offline.
An unreachable source is not classified as sold out or expired.

## How it works

### Runtime flow (in the browser)

```mermaid
flowchart LR
    U[Website navigation] --> SW[service-worker.js]
    SW --> C[(local inventory cache)]
    C --> M{reviewed hostname match?}
    M -->|yes| B[count badge + neutral reminder]
    B --> L[Cera source link + restrictions]
    P[popup: search / saved / sync] --> SW
    A[24-hour alarm] --> F[fixed read-only feed]
    F --> C
```

Matching and saving stay on-device. The backend receives no visited URLs,
page content, search queries, saved IDs, cookies or Cera credentials. Feed
requests omit credentials and referrer, refuse redirects and enforce size bounds.
As with any HTTPS request, the serving host can observe the request's IP/network
metadata; there is no extension analytics or telemetry payload.

### Backend pipeline (n8n side)

```mermaid
flowchart LR
    T[Daily 04:00 Brussels due check] --> S[Anonymous public source retrieval]
    S --> N[Conservative normalization + provenance]
    N --> D[(bounded atomic snapshots)]
    D --> W[read-only feed]
    W --> E[extension cache]
```

Source refresh: webshop weekly; **CeraSelect 31 March / 30 September**;
**ENJOY 31 May**. Other magazines are excluded. Not-due checks make no source
requests. Failures preserve the previous good generation and original source ages.

Principal storage keys in `chrome.storage.local`:

| Key | Purpose |
| --- | --- |
| `ceraInventoryV1` | Validated last-good feed and receipt metadata |
| `ceraSavedV1` | Locally saved offer IDs |
| `ceraSyncV1` | Last download outcome, conditional validators and errors |

Per-tab dismissals/displayed signatures live in session storage only. The fixed
feed endpoint is defined in `lib/config.js`; popup messages cannot select a URL.

## File layout

```text
cera-benefits-extension/
├── manifest.json              Chrome MV3 service-worker manifest
├── manifest.firefox.json      Firefox MV3 module-background manifest
├── service-worker.js          tab/badge/reminder/alarm/message orchestration
├── content.js                 self-contained safe reminder renderer
├── popup/                     HTML, CSS, popup logic and practical source text
├── assets/                    original logo, icons/, fonts/, licences, provenance
├── data/offers.json            empty seed; first install downloads public feed
├── lib/                       validation, matching, cache, dates, sync, vendor/
├── n8n/                       separate Cera backend runtime and workflow definitions
├── ingestion/                 anonymous retrieval and conservative normalization
├── scripts/                   offline staging, packaging and maintenance tools
├── test/                      deterministic unit/replay/regression tests
├── docs/                      detailed evidence, limitations and design notes
├── .github/workflows/          CI + tag-driven dual-browser GitHub releases
├── RELEASING.md                maintainer checklist and unsigned-XPI boundary
└── AGENTS.md                   contributor orientation and safety contracts
```

See [AGENTS.md](AGENTS.md), [RELEASING.md](RELEASING.md) and
[n8n/README.md](n8n/README.md) for contribution, release and backend details.

## n8n backend

This repository contains **only Cera** backend definitions. Three fixed runtime
snapshot slots and one atomic lease bound writes and exclude concurrent writers.
Do not blindly rerun storage setup or copy Benefits@Work resource IDs.

Backend architecture, re-import boundaries and verification are in
[n8n/README.md](n8n/README.md), [docs/n8n.md](docs/n8n.md) and
[docs/storage-readiness.md](docs/storage-readiness.md). Raw research responses
and installed-browser screenshots remain local and are not committed.

## Updating benefit data

- Normally do nothing: source due checks and extension sync are automatic.
- Use **Bijwerken** to download the latest existing feed, not to force a scrape.
- Manual source runs and mappings require source evidence; see
  [ingestion](docs/ingestion.md). Never turn a domain match into verified availability.
- Extension code updates are separate from feed updates: pull/download the new
  files, then reload the unpacked extension. **Bijwerken** downloads data only.
  The bundled merchant registry applies to existing caches without rewriting
  the downloaded feed, its snapshot identity or source observations.

## Permissions

| Permission | Why |
| --- | --- |
| `tabs` | Read a tab URL for local hostname matching; never transmit it. |
| `storage` | Keep last-good inventory, saved IDs, sync state and per-tab dismissals. |
| `scripting` | Inject the reminder only into matching pages. |
| `alarms` | Wake the background for daily feed sync. |
| HTTP/HTTPS host access | Match retailers and fetch the fixed feed; no all-page content reader, authenticated Cera access or remote code. |

## Limits and verification

Positive availability wording requires exact source verification younger than
48 hours. Neutral reminders also cover uncertain/store-only references and
always preserve those restrictions. Historical magazine coverage, image-only
conditions, detailed stock and eligibility remain incomplete.

See [extension verification](docs/extension-verification.md),
[Firefox compatibility](docs/firefox.md), [retrieval](docs/retrieval.md) and
[branding](docs/branding.md). Tests do not establish long-term browser scheduling
or authenticate blocked Cera pages. Store publication and Mozilla signing are
separate from pushing this repository.

## License

Public visibility does not grant a general source licence; none has been granted.
Cera's name/logo remain its property; this is not an official or endorsed product.
Bundled Mulish is OFL-licensed; the vendored Temporal fallback is MIT-licensed.
Their licence texts and source attributions are included locally.
