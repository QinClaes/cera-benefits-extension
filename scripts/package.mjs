import { mkdir, mkdtemp, cp, rm, readFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';

const root = resolve(import.meta.dirname, '..');
execFileSync(process.execPath, ['scripts/build.mjs'], { cwd: root, stdio: 'inherit' });
const manifest = JSON.parse(await readFile(join(root, 'manifest.json'), 'utf8'));
if (process.env.GITHUB_REF_TYPE === 'tag' && process.env.GITHUB_REF_NAME !== `v${manifest.version}`) throw new Error('Tag and manifest versions must match');
await mkdir(join(root, 'dist/releases'), { recursive: true });
for (const [target, name] of [['chrome', 'cera-benefits-chrome.zip'], ['firefox', 'cera-benefits-firefox.xpi']]) {
  const staging = await mkdtemp(join(tmpdir(), 'cera-package-'));
  try {
    // Never zip a whole repository, research folder, or an old install directory.
    for (const path of ['manifest.json', 'service-worker.js', 'content.js', 'popup', 'assets', 'lib', 'data']) {
      const source = target === 'firefox' && path === 'manifest.json' ? 'manifest.firefox.json' : path;
      await cp(join(root, source), join(staging, path), { recursive: true });
    }
    const archive = join(root, 'dist/releases', name);
    await rm(archive, { force: true });
    execFileSync('zip', ['-qr', archive, '.'], { cwd: staging });
    console.log(`${target}: ${archive}`);
  } finally { await rm(staging, { recursive: true, force: true }); }
}
