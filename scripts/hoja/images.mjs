#!/usr/bin/env node
// Make small local copies of every stored image Una hoja shows.
//
//   node scripts/hoja/images.mjs
//
// The production board keeps originals of several megabytes in Neon storage.
// This reads the snapshot (src/hoja/content/snapshot), downloads each image
// once, and writes two WebP sizes to public/hoja/img/<hash>-{s,l}.webp with
// the cached Chromium, plus src/hoja/content/snapshot/images.json mapping the
// original URL to them. Existing files are kept, so a rerun only fetches new
// images. Only public URLs are read.
/* global OffscreenCanvas, createImageBitmap */
import { chromium } from 'playwright-core';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';

const root = (path) => fileURLToPath(new URL(`../../${path}`, import.meta.url));
const entries = JSON.parse(readFileSync(root('src/hoja/content/snapshot/entries.json'), 'utf8'));
const settings = JSON.parse(readFileSync(root('src/hoja/content/snapshot/settings.json'), 'utf8'));
const manifestPath = root('src/hoja/content/snapshot/images.json');
const manifest = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')) : {};
const out = root('public/hoja/img');
mkdirSync(out, { recursive: true });

const urls = new Set();
const walk = (value) => {
  if (typeof value === 'string') {
    if (/^https:\/\/.+\.(jpe?g|png|webp|gif|heic)(\?.*)?$/i.test(value) || /portfolio-assets\//.test(value)) urls.add(value);
  } else if (Array.isArray(value)) value.forEach(walk);
  else if (value && typeof value === 'object') Object.values(value).forEach(walk);
};
walk(entries);
walk(settings);

const SIZES = { s: 640, l: 1280 };
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? `${homedir()}/Library/Caches/ms-playwright/chromium-1243/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing` });
const page = await browser.newPage();
let made = 0;
for (const url of urls) {
  const hash = createHash('sha1').update(url).digest('hex').slice(0, 16);
  const files = { small: `hoja/img/${hash}-s.webp`, large: `hoja/img/${hash}-l.webp` };
  if (manifest[url] && existsSync(root(`public/${files.small}`)) && existsSync(root(`public/${files.large}`))) continue;
  const response = await fetch(url);
  if (!response.ok) { console.warn('skip', response.status, url); continue; }
  const type = response.headers.get('content-type') ?? 'image/jpeg';
  const data = Buffer.from(await response.arrayBuffer()).toString('base64');
  const result = await page.evaluate(async ({ data, type, sizes }) => {
    const blob = await (await fetch(`data:${type};base64,${data}`)).blob();
    const bitmap = await createImageBitmap(blob, { imageOrientation: 'from-image' });
    const encoded = {};
    for (const [key, edge] of Object.entries(sizes)) {
      const scale = Math.min(1, edge / Math.max(bitmap.width, bitmap.height));
      const w = Math.round(bitmap.width * scale);
      const h = Math.round(bitmap.height * scale);
      const canvas = new OffscreenCanvas(w, h);
      const ctx = canvas.getContext('2d');
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(bitmap, 0, 0, w, h);
      const out = await canvas.convertToBlob({ type: 'image/webp', quality: key === 's' ? 0.78 : 0.76 });
      const bytes = new Uint8Array(await out.arrayBuffer());
      let s = '';
      for (const b of bytes) s += String.fromCharCode(b);
      encoded[key] = btoa(s);
    }
    return { w: bitmap.width, h: bitmap.height, encoded };
  }, { data, type, sizes: SIZES });
  writeFileSync(root(`public/${files.small}`), Buffer.from(result.encoded.s, 'base64'));
  writeFileSync(root(`public/${files.large}`), Buffer.from(result.encoded.l, 'base64'));
  manifest[url] = { w: result.w, h: result.h, ...files };
  made++;
  process.stdout.write('.');
}
await browser.close();
const sorted = Object.fromEntries(Object.keys(manifest).sort().map((key) => [key, manifest[key]]));
writeFileSync(manifestPath, `${JSON.stringify(sorted, null, 1)}\n`);
console.log(`\n${urls.size} images referenced, ${made} made, manifest ${Object.keys(sorted).length}`);
