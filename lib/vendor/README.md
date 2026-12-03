# Temporal fallback

`temporal.js` is the locally bundled browser ESM output of `temporal-polyfill`
(MIT, Adam Shaw), pinned by the root package lock. No CDN, runtime npm resolver
or dynamic evaluation is used. Original licences: `LICENSE-Temporal.txt` and
`LICENSE-Temporal-Utils.txt` (the bundled helper dependency).

Regenerate from the repository root after an intentional dependency update:

```sh
npm ci
npm run vendor
npm test
```

Commit the generated module and licence together. This is maintenance tooling,
not a required build step for users loading a source clone in a browser.
