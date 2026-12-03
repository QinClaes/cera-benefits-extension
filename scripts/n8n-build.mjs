import { build } from 'esbuild';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { ingestionNodes, ingestionEdges, feedNodes, feedEdges, sdkDefinition } from '../n8n/definition.js';

const root = resolve(import.meta.dirname, '..');
const out = join(root, 'artifacts/private/n8n');
await mkdir(out, { recursive: true });
const options = {
  stdin: { contents: "import { advanceIngestion } from './n8n/runtime.js'; globalThis.ceraAdvance = advanceIngestion;", resolveDir: root },
  plugins: [{ name: 'sandbox-url', setup(build) {
    build.onLoad({ filter: /\.js$/ }, async ({ path }) => {
      if (path === join(root, 'node_modules/whatwg-url/lib/url-state-machine.js')) {
        const source = await readFile(path, 'utf8');
        const dependency = 'const { percentEncodeAfterEncoding } = require("@exodus/bytes/whatwg.js");';
        if (!source.includes(dependency)) throw new Error('Review changed WHATWG parser dependency imports');
        // The Code sandbox does not preserve esbuild's CommonJS getter bridge
        // for ESM namespaces. Keep this maintained dependency as a direct ESM
        // binding instead; do not replace its percent-encoding implementation.
        return { contents: source.replace(dependency, 'import { percentEncodeAfterEncoding } from "@exodus/bytes/whatwg.js";'), loader: 'js' };
      }
      if (!['lib', 'ingestion'].some((dir) => path.startsWith(join(root, dir) + '/'))) return;
      return { contents: `import { URL } from ${JSON.stringify(join(root, 'n8n/sandbox-globals.js'))};\nimport {cloneJson as structuredClone} from ${JSON.stringify(join(root, 'n8n/sandbox-clone.js'))};\n` + await readFile(path, 'utf8'), loader: 'js' };
    });
  } }],
  alias: { 'node:timers/promises': join(root, 'n8n/sandbox-timers.js'), 'node:crypto': 'crypto', 'node:buffer': join(root, 'n8n/sandbox-buffer.js') },
  bundle: true, format: 'iife', platform: 'node', target: 'es2022', minify: true,
  external: ['crypto'], write: false, legalComments: 'none',
};
const bundle = await build(options);
const runtime = bundle.outputFiles[0].text + '\nreturn [{json:await globalThis.ceraAdvance($input.first().json)}];';
await writeFile(join(out, 'advance.js'), runtime);
const adapter = await build({ ...options, stdin: { contents: "import {URL} from './n8n/sandbox-globals.js'; globalThis.ceraURL=URL;", resolveDir: root } });
await writeFile(join(out, 'url-adapter.js'), adapter.outputFiles[0].text);
console.log(`n8n parser runtime: ${Buffer.byteLength(runtime)} bytes`);
const nodes = ingestionNodes('throw new Error("Shared Cera parser not yet attached; do not execute this draft");');
await writeFile(join(out, 'ingestion-nodes.json'), JSON.stringify(ingestionNodes(runtime)));
await writeFile(join(out, 'ingestion.sdk.js'), sdkDefinition(nodes, ingestionEdges, { id: 'cera-ingestion', name: 'Cera — Retrieve deals and magazines', groups: [
  { name: 'Read and plan', nodes: ['Prepare Cera lease', 'Acquire exclusive Cera lease', 'Check Cera lease ownership', 'Cera lease acquired?', 'Read latest complete Cera snapshot', 'Initialize independent refresh state', 'Cera retrieval already running'], description: 'Acquire an atomic 20-minute lease before reading fresh state. Runs time out after 10 minutes; no changes to Benefits@Work.' },
  { name: 'Bounded public retrieval', nodes: ['Advance shared Cera ingestion', 'Complete generation?', 'Prepare allowlisted source request', 'Catalogue request?', 'Fetch public Cera catalogue', 'Fetch public magazine or sitemap', 'Retain dated source evidence'], description: 'Anonymous allowlisted HTTP only. Replay shared parsers until a whole validated generation is ready.' },
  { name: 'Commit complete generation', nodes: ['No refresh due?', 'Validate bounded Cera commit', 'Rotate complete Cera generation', 'Confirm atomic Cera commit', 'Release Cera lease', 'Cera retrieval summary'], description: 'Rotate the oldest of three preallocated 4-MiB slots, confirm the atomic write and release ownership. Historical snapshots remain untouched.' },
] }));
const feedBundle = await build({ ...options, stdin: { contents: "import {prepareFeed} from './n8n/feed.js'; globalThis.ceraFeed=prepareFeed;", resolveDir: root } });
const feedRuntime = feedBundle.outputFiles[0].text + '\nreturn [{json:globalThis.ceraFeed($input.first().json,$("Cera feed request").first().json.headers ?? {})}];';
await writeFile(join(out, 'feed-nodes.json'), JSON.stringify(feedNodes(feedRuntime)));
await writeFile(join(out, 'feed.sdk.js'), sdkDefinition(feedNodes('throw new Error("Shared Cera feed validator not yet attached");'), feedEdges, { id: 'cera-feed', name: 'Cera — Public benefits feed' }));
