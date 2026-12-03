import { build } from 'esbuild';
import { copyFile } from 'node:fs/promises';

// Maintenance only: committed output makes the browser runtime dependency-free
// and loadable from a clone, just like the reference Benefits@Work extension.
await build({ entryPoints: ['temporal-polyfill'], outfile: 'lib/vendor/temporal.js', bundle: true, format: 'esm', platform: 'browser', target: ['chrome120', 'firefox140'], legalComments: 'eof' });
await copyFile('node_modules/temporal-polyfill/LICENSE', 'lib/vendor/LICENSE-Temporal.txt');
await copyFile('node_modules/temporal-utils/LICENSE', 'lib/vendor/LICENSE-Temporal-Utils.txt');
