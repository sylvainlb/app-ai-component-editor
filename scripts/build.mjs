// build.mjs — package <ai-component-editor> as a self-contained ESM bundle for the host app
// (app-supervision), same pattern as app-features/scripts/build.mjs:
//   dist/ai-component-editor.js   ← bundle (lit-free, vanilla web components)
//   dist/manifest.json            ← { slug, tag, file, sri (sha384-<b64>), bytes, version }
// Usage: npm run build
import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..');
const DIST = join(ROOT, 'dist');
const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));

mkdirSync(DIST, { recursive: true });
const outfile = join(DIST, 'ai-component-editor.js');
await build({
  entryPoints: [join(ROOT, 'src/ai-component-editor.js')],
  outfile,
  bundle: true,
  format: 'esm',
  target: 'es2022',
  minify: true,
});

const buf = readFileSync(outfile);
const sri = 'sha384-' + createHash('sha384').update(buf).digest('base64');
const manifest = {
  package: pkg.name,
  version: pkg.version,
  slug: 'ai-component-editor',
  tag: 'ai-component-editor',
  file: 'dist/ai-component-editor.js',
  cdn: `https://cdn.jsdelivr.net/npm/${pkg.name}@${pkg.version}/dist/ai-component-editor.js`,
  sri,
  bytes: buf.length,
};
writeFileSync(join(DIST, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log(`built ${manifest.file} (${manifest.bytes} B) sri=${sri}`);
