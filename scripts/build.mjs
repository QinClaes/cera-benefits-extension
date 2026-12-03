import { mkdir, copyFile, writeFile, readFile, cp } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { readCurrent } from '../ingestion/store.js';
import { parseFeed } from '../lib/feed.js';

const root = resolve(import.meta.dirname, '..');
const flags = process.argv.slice(2);
if (flags.some(flag => flag !== '--with-inventory' && !flag.startsWith('--feed-file=') && !['--target=chrome', '--target=firefox', '--target=all'].includes(flag))
  || flags.filter(f => f.startsWith('--feed-file=')).length > 1 || flags.filter(f => f.startsWith('--target=')).length > 1) throw new Error('Use --target=chrome|firefox|all and optionally --with-inventory or --feed-file=path');
const withInventory = flags.includes('--with-inventory');
const feedFile = flags.find(f => f.startsWith('--feed-file='))?.slice('--feed-file='.length);
if (feedFile !== undefined && (!feedFile || withInventory)) throw new Error('Choose exactly one inventory input');
const target = flags.find(f => f.startsWith('--target='))?.slice('--target='.length) ?? 'all';
// Packaging is offline and never invokes ingestion or a remote source. The
// source tree itself is loadable; staging only copies an explicit allowlist.
const seed = JSON.parse(await readFile(join(root, 'data/offers.json'), 'utf8'));
const feed = feedFile ? parseFeed(await readFile(resolve(root, feedFile), 'utf8')) : withInventory ? parseFeed(JSON.stringify((await readCurrent(join(root, 'artifacts/private/ingestion')))?.inventory?.feed)) : seed ? parseFeed(JSON.stringify(seed)) : null;
const chromeManifest = JSON.parse(await readFile(join(root, 'manifest.json'), 'utf8'));
const firefoxManifest = JSON.parse(await readFile(join(root, 'manifest.firefox.json'), 'utf8'));
const pkg = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));
if (chromeManifest.manifest_version !== 3 || firefoxManifest.manifest_version !== 3 || chromeManifest.version !== firefoxManifest.version || pkg.version !== chromeManifest.version) throw new Error('Manifest/package versions must match');
for (const browser of target === 'all' ? ['chrome', 'firefox'] : [target]) {
  // Retain the existing Chrome install path/extension ID and saved browser state.
  const output = join(root, browser === 'chrome' ? 'dist/extension' : 'dist/firefox');
  await mkdir(output, { recursive: true });
  for (const file of ['service-worker.js', 'content.js']) await copyFile(join(root, file), join(output, file));
  for (const folder of ['popup', 'assets', 'lib']) await cp(join(root, folder), join(output, folder), { recursive: true });
  await mkdir(join(output, 'data'), { recursive: true });
  await writeFile(join(output, 'manifest.json'), JSON.stringify(browser === 'chrome' ? chromeManifest : firefoxManifest, null, 2) + '\n');
  await writeFile(join(output, 'data/offers.json'), JSON.stringify(feed) + '\n');
  console.log(`${browser}: ${output}`);
}
console.log(feed ? `Dated seed: ${feed.offers.length} records, generated ${feed.generatedAt}; original observation dates preserved.` : 'No seed bundled; first install downloads the pinned Cera feed.');
