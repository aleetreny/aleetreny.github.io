#!/usr/bin/env node
// Add local photographs of map places to Una hoja.
//
//   node scripts/hoja/place-photos.mjs <folder> IMG_0001.jpeg IMG_0002.jpeg …
//
// The originals stay on the owner's machine. Each one gets the same two WebP
// sizes as the stored images (scripts/hoja/images.mjs), honouring the camera
// orientation, and an entry in src/hoja/content/snapshot/images.json under
// `local:places/<file name>`, the key src/hoja/poster/cities.ts refers to.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = (path) => fileURLToPath(new URL(`../../${path}`, import.meta.url));
const manifestPath = root('src/hoja/content/snapshot/images.json');
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
const [folder, ...names] = process.argv.slice(2);
if (!folder || names.length === 0) throw new Error('usage: place-photos.mjs <folder> <file>…');

const SIZES = { small: [640, 78], large: [1280, 76] };
let made = 0;
for (const name of names) {
  const key = `local:places/${basename(name)}`;
  const hash = createHash('sha1').update(key).digest('hex').slice(0, 16);
  const files = { small: `hoja/img/${hash}-s.webp`, large: `hoja/img/${hash}-l.webp` };
  if (manifest[key] && existsSync(root(`public/${files.small}`)) && existsSync(root(`public/${files.large}`))) continue;
  const source = sharp(join(folder, name)).rotate();
  const { width: w, height: h } = await source.clone().toBuffer({ resolveWithObject: true }).then(({ info }) => info);
  for (const [size, [edge, quality]] of Object.entries(SIZES)) {
    await source.clone().resize({ width: edge, height: edge, fit: 'inside', withoutEnlargement: true })
      .webp({ quality }).toFile(root(`public/${files[size]}`));
  }
  manifest[key] = { w, h, ...files };
  made++;
}
const sorted = Object.fromEntries(Object.keys(manifest).sort().map((key) => [key, manifest[key]]));
writeFileSync(manifestPath, `${JSON.stringify(sorted, null, 1)}\n`);
console.log(`${names.length} place photos, ${made} made`);
