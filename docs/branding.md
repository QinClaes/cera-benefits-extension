# Cera visual identity

Evidence references under `artifacts/` identify local-only captures and review
records, intentionally not committed to GitHub. The repository contains source
and conclusions; screenshots of real browsing remain on the owner's machine.

Implemented 3 December 2026 at the user's request, with explicit confirmation to keep the existing compact layout. Source of visual authority: [Cera's current public website](https://www.cera.coop/nl/particulieren) and the user's screenshot, not an invented approximation or an assertion of official affiliation.

- Original circular Cera SVG in the header; the same unchanged mark rasterized into real 16, 32, 48 and 128px PNG files for toolbar/extension management. Both manifest icon maps reference these local files.
- Cera's mint `#61c089`, hover `#7bdca4`, off-white `#f7f5f0` and ink `#1b1b1b`. Dark green `#246b45` is an accessible text/focus adaptation, not a claimed official brand token. Uncertainty retains its written label and ochre treatment.
- Locally bundled regular, medium and bold Mulish WOFF2 files, as used by the current Cera site. The font's OFL licence is bundled. The reminder stays fully self-contained with system typography, matching colors and rounded controls; no remote font/logo loading or page content reads.
- Preserved search, filters, saved offers, source links and explicit store-only/availability wording. The root remains definitively 340px wide, without the viewport-dependent constraint that previously caused the thin toolbar strip.
- “Onafhankelijke hulp · niet van Cera” stays visible next to the logo. Cera retains its trademark rights; this private use does not establish endorsement or public distribution permission. No store or public repository publication was performed.

Asset origins and rights notes are in [`../assets/sources.json`](../assets/sources.json); all four PNG files also embed their source provenance. The build copies the complete local asset directory. No permissions, backend workflows, feed records or Benefits@Work resources changed. Source layout now uses `popup/`, `assets/icons/` and `assets/fonts/`, matching the Benefits@Work structure.

## Verification

The installed extension was rebuilt and reloaded, with no manifest/runtime errors. The real retailer reminder was inspected on Foot Locker. The extension document was checked at 340×600: logo and all three font faces loaded, root and scroll width 340px; at an initial 64px test viewport the root remains 340px. Search returned both distinct Foot Locker references, store filtering and the empty state worked, and a temporary save/unsave preserved keyboard focus and restored the original saved state.

Automated reopening of the actual action-popup surface after this change remains unverified because the native task window was not focused. The popup screenshot is the installed extension document, not a falsely labeled toolbar capture. The new extension-management icon is loaded and enabled; its toolbar pixels were not independently captured. The design reviewer returned **`ship`** for the supplied extension-document, reminder and icon evidence, with no material fixes. The detector's two small-text warnings concern inherited compact 11px metadata/labels; this branding update does not shrink body text.

Checks: **97 tests passed**, JavaScript syntax checked in **60 files**, build succeeded, raster provenance scan reported **0 missing**, production dependency audit found **0 vulnerabilities**. Source/build asset copies were byte-identical; that build's 164-record inventory and original source timestamp were unchanged. The later source layout uses an empty repository seed and preserves existing installed caches; see `firefox.md` for the latest compatibility checks.

Local-only evidence: `artifacts/cera-brand-check-2026-12-03.json`,
`artifacts/cera-brand-popup-2026-12-03.png`,
`artifacts/cera-brand-toast-2026-12-03.png`,
`artifacts/cera-brand-reference-2026-12-03.png` and
`artifacts/cera-brand-review-2026-12-03.md`.
