import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { ingest } from '../ingestion/run.js';

const args = process.argv.slice(2);
if (args.some((arg) => !['--include-recorded-sitemap', '--due', '--refresh-webshop', '--refresh-magazines', '--reprocess-cached'].includes(arg))) {
  throw new Error('Usage: npm run ingest -- [--include-recorded-sitemap] [--refresh-webshop] [--refresh-magazines] [--reprocess-cached]');
}
const root = resolve(import.meta.dirname, '..');
const sitemapEvidence = args.includes('--include-recorded-sitemap')
  ? JSON.parse(await readFile(resolve(root, 'artifacts/public-sitemap-browser-sample.json'), 'utf8')) : null;
const result = await ingest({ directory: resolve(root, 'artifacts/private/ingestion'), sitemapEvidence, dueOnly: !args.includes('--refresh-webshop'), refreshMagazines: args.includes('--refresh-magazines'), reprocessCached: args.includes('--reprocess-cached') });
console.log(JSON.stringify(result, null, 2));
