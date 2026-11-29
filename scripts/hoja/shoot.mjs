#!/usr/bin/env node
// Screenshot a page of the hoja site with the locally cached Chromium.
//
//   node scripts/hoja/shoot.mjs --url http://localhost:5201/hoja/#/lab/objects \
//     --out /abs/path/shot.png [--w 1440] [--h 900] [--dpr 2] [--wait 1200] \
//     [--eval "window.__sheet.go('C2')"] [--then 1500] [--full]
//
// --eval runs in the page after --wait ms; the shot is taken --then ms later.
// Several --eval/--then pairs may be chained; each pair also writes
// <out>-<n>.png so a transition can be caught mid-flight.
// Console errors and page errors are printed; the exit code is 1 if any.

import { chromium } from 'playwright-core';
import { existsSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { homedir } from 'node:os';

const args = process.argv.slice(2);
const opt = { w: 1440, h: 900, dpr: 2, wait: 1200, full: false, evals: [] };
for (let i = 0; i < args.length; i++) {
  const key = args[i].replace(/^--/, '');
  if (key === 'full') { opt.full = true; continue; }
  const value = args[++i];
  if (key === 'eval') opt.evals.push({ js: value, then: 800 });
  else if (key === 'then') opt.evals[opt.evals.length - 1].then = Number(value);
  else opt[key] = ['w', 'h', 'dpr', 'wait'].includes(key) ? Number(value) : value;
}
if (!opt.url || !opt.out) {
  console.error('usage: shoot.mjs --url <url> --out <abs png path> [options]');
  process.exit(2);
}

const candidates = [
  process.env.CHROME_PATH,
  `${homedir()}/Library/Caches/ms-playwright/chromium-1243/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing`,
].filter(Boolean);
const executablePath = candidates.find((path) => existsSync(path));
if (!executablePath) {
  console.error('No Chromium found; set CHROME_PATH.');
  process.exit(2);
}

mkdirSync(dirname(opt.out), { recursive: true });
const browser = await chromium.launch({ executablePath, args: ['--force-color-profile=srgb'] });
const page = await browser.newPage({ viewport: { width: opt.w, height: opt.h }, deviceScaleFactor: opt.dpr });
let errors = 0;
page.on('console', (msg) => {
  if (msg.type() === 'error') { errors++; console.log('[console.error]', msg.text()); }
});
page.on('pageerror', (err) => { errors++; console.log('[pageerror]', err.message); });

await page.goto(opt.url, { waitUntil: 'networkidle' });
await page.waitForTimeout(opt.wait);
let n = 0;
for (const step of opt.evals) {
  await page.evaluate(step.js);
  await page.waitForTimeout(step.then);
  n++;
  await page.screenshot({ path: opt.out.replace(/\.png$/, `-${n}.png`), fullPage: opt.full });
}
await page.screenshot({ path: opt.out, fullPage: opt.full });
await browser.close();
console.log(`saved ${opt.out}${n ? ` (+${n} steps)` : ''}; errors: ${errors}`);
process.exit(errors ? 1 : 0);
