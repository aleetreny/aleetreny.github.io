#!/usr/bin/env node
/* global Image, OffscreenCanvas */
// Convert PNGs to WebP with the cached Chromium:  node scripts/hoja/to-webp.mjs <quality 0-1> a.png b.png ...
import { chromium } from 'playwright-core';
import { readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
const [quality, ...files] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? `${homedir()}/Library/Caches/ms-playwright/chromium-1243/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing` });
const page = await browser.newPage();
for (const file of files) {
  const data = readFileSync(file).toString('base64');
  const out = await page.evaluate(async ({ data, quality }) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const canvas = new OffscreenCanvas(image.naturalWidth, image.naturalHeight);
    canvas.getContext('2d').drawImage(image, 0, 0);
    const blob = await canvas.convertToBlob({ type: 'image/webp', quality: Number(quality) });
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let s = ''; for (const b of bytes) s += String.fromCharCode(b);
    return btoa(s);
  }, { data, quality });
  const target = file.replace(/\.png$/, '.webp');
  writeFileSync(target, Buffer.from(out, 'base64'));
  console.log(target, Buffer.from(out, 'base64').length);
}
await browser.close();
