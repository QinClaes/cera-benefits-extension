# Firefox compatibility

Target: Firefox **desktop 140+**, Manifest V3. The canonical Chrome manifest is
`manifest.json`; `manifest.firefox.json` replaces only that manifest in staging.
Both use identical runtime source files and versions.

## Changes from the original Chrome-only runtime

- Module background scripts (`background.scripts`) instead of a service worker.
- Stable Cera-only Gecko ID, minimum version, explicit no-data-collection declaration.
- Optional calls to Chrome-only storage `setAccessLevel`; Firefox has no such API.
  Firefox session storage stays inaccessible to content scripts by default.
- Privileged UI checks use the scheme and authority from `runtime.getURL('')`,
  not a hardcoded Chrome origin or Gecko add-on ID. Firefox's UUID differs from
  its manifest ID. Only the exact popup path is authorized; arbitrary web/content
  callers, other extensions and scheme/hostname-prefix lookalikes are rejected.
- No permissions added, no web-accessible assets and no remote runtime code.
- Local committed Temporal fallback, so imports resolve from a source clone.

Firefox may withhold MV3 host access until the user grants it through its
extension menu. Detecting a matching URL does not grant permission to inject a
reminder. Restricted browser pages are deliberately skipped without bypass.

## Installation and distribution

Use `npm run build -- --target=firefox`, then `about:debugging` → **This Firefox**
→ **Load Temporary Add-on…** → `dist/firefox/manifest.json`.
The add-on is removed on Firefox restart. An unsigned XPI is not a permanent
stable-Firefox install. Mozilla signing (including unlisted signing) is a separate
credentialed submission, not performed by these scripts or by pushing to GitHub.

Automated tests cover both manifests, exact extension origin authorization,
missing Chrome-only APIs, shared runtime imports and artifact allowlists.
Local browser smoke results and remaining limits are recorded below.

## Evidence and limits

3 December 2026: **102 tests passed**, JavaScript syntax checked in **64 files**;
both packages built. Mozilla `web-ext lint` reported **0 errors, 0 notices** and
one Android-only minimum-version warning for the data-consent declaration. This
is a desktop target; Android is not claimed. Chrome's installed extension was
reloaded from the preserved staging path: enabled, no manifest/runtime errors,
164 cached records with unchanged original source time, all three local font
faces loaded, logo decoded, document and scroll width both 340px.
After the move, installed Chrome search found both Foot Locker references;
a save/unsave restored its original state, and the real retailer page again
received the reminder. Extension errors remained empty.

A temporary local geckodriver smoke test could not start either installed
Firefox stable or Developer Edition: both exited before a WebDriver session
was established. No normal profile or signature setting was changed. Therefore
**real Firefox popup, feed, badge and reminder behavior remain unverified**;
the Firefox package is prepared and statically validated, not declared fully
browser-tested. The automated worker fixture separately exercises real message
routing and install initialization without `setAccessLevel`.

Compatibility tests and Mozilla's extension linter are not a substitute for
real browser behavior. Long-term scheduling, full cold starts, all permission
grant combinations, Firefox Android and signed-update paths are not established.
No AMO publication/signing or browser-wide signature override was performed.

References: [MDN module backgrounds](https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/manifest.json/background),
[storage access level compatibility](https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/API/storage/StorageArea/setAccessLevel),
[Firefox-specific manifest settings](https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/manifest.json/browser_specific_settings).
