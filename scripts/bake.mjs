/** Bakes the captain into src/captain-data.js (tools/bake.js): `npm run bake`. Needs Playwright with a Chromium. */
import { writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = fileURLToPath(new URL('..', import.meta.url));
const server = await createServer({ root, configFile: false, server: { port: 5188, hmr: false, fs: { strict: false } }, optimizeDeps: { noDiscovery: true, exclude: ['madness-engine'] }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  page.on('console', (m) => console.log(m.text()));
  page.on('pageerror', (e) => console.error(e));
  await page.goto('http://localhost:5188/tools/bake.html');
  await page.waitForFunction('window.baked || window.failed', null, { timeout: 400000 });
  const failed = await page.evaluate('window.failed');
  if (failed) throw new Error(failed);
  const { data, info, suits } = await page.evaluate('window.baked');
  const bytes = Buffer.from(data, 'base64');
  await writeFile(new URL('../src/captain-data.js', import.meta.url), `// Baked by scripts/bake.mjs; do not edit.\nexport default '${data}';\n`);
  await writeFile(new URL('../src/captain-suits.js', import.meta.url), `// Baked by scripts/bake.mjs; do not edit.\nexport default ${JSON.stringify(suits)};\n`);
  console.log(`captain-data.js: ${(bytes.length / 1e6).toFixed(2)} MB (${(info.raw / 1e6).toFixed(1)} MB unpacked), ${info.meshes.length} meshes`);
  console.log(info.meshes.map(([n, h, c]) => `${(h ?? 'soft').padEnd(6)} ${c} ${n}`).join('\n'), info.images.join(' '));
} finally { await browser.close(); await server.close(); }
