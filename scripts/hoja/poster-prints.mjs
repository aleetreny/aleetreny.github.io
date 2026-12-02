// Regenerate the desktop poster's map plates and film from the published
// snapshot. Run after changing the poster geography or replacing its photos.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { createServer } from 'vite';

const root = new URL('../../', import.meta.url);
const assets = new URL('src/hoja/poster/assets/', root);
const manifest = JSON.parse(await readFile(new URL('src/hoja/content/snapshot/images.json', root), 'utf8'));
const atlas = JSON.parse(await readFile(new URL(import.meta.resolve('world-atlas/countries-50m.json')), 'utf8'));
const worldAtlas = JSON.parse(await readFile(new URL(import.meta.resolve('world-atlas/countries-110m.json')), 'utf8'));
const vite = await createServer({
  root: fileURLToPath(root),
  configFile: fileURLToPath(new URL('vite.config.ts', root)),
  server: { middlewareMode: true, watch: null, ws: false },
  appType: 'custom',
});
try {
  await mkdir(assets, { recursive: true });
  const { buildPosterSvg } = await vite.ssrLoadModule('/src/hoja/poster/plateArtwork.ts');
  const { stampMarks } = await vite.ssrLoadModule('/src/hoja/poster/landscape.ts');
  const svg = buildPosterSvg(atlas, 4, worldAtlas).replace(/[ \t]+$/gm, '') + '\n';
  // Static view uses the exact vector artwork. The lossless moving print
  // avoids vector rasterization as the camera and sheet matrices change.
  await writeFile(new URL('plate.svg', assets), svg);
  await sharp(Buffer.from(buildPosterSvg(atlas, 2, worldAtlas))).flatten({ background: '#fff' }).webp({ lossless: true, effort: 6 })
    .toFile(fileURLToPath(new URL('plate-motion.webp', assets)));
  const films = new Set();
  for (const { stamp: { assetUrl } } of stampMarks) {
    const small = manifest[assetUrl]?.small;
    if (!small) continue;
    const film = small.replace(/-s\.webp$/, '-film.webp');
    const name = small.split('/').at(-1);
    if (film === small || films.has(name)) continue;
    await sharp(fileURLToPath(new URL(`public/${small}`, root))).resize({ width: 280, withoutEnlargement: true })
      .webp({ quality: 81 }).toFile(fileURLToPath(new URL(`public/${film}`, root)));
    films.add(name);
  }
  await writeFile(new URL('film.json', assets), JSON.stringify([...films].sort(), null, 2) + '\n');
  console.log(`Poster plates and ${films.size} film images generated.`);
} finally {
  await vite.close();
}
