import motion from './assets/plate-motion.webp';
import still from './assets/plate.svg';

let prepared: Promise<readonly HTMLImageElement[]> | undefined;
let fontsWarmed = false;

const SELF_HOSTED_FONTS = [
  '400 12px Barlow',
  'italic 400 12px Barlow',
  '500 12px Barlow',
  '600 12px Barlow',
  '700 12px Barlow',
  '500 12px "Barlow Condensed"',
  'italic 500 12px "Barlow Condensed"',
  '600 12px "Barlow Condensed"',
  '700 12px "Barlow Condensed"',
  '400 12px "JetBrains Mono"',
  '500 12px "JetBrains Mono"',
] as const;

/** Load all self-hosted WOFF2 weights (both latin and latin-ext subsets) on idle
 *  so revealing the poster or table instruments mid-turnover never triggers a
 *  document-wide "Fonts changed" relayout. */
export function warmSiteFonts() {
  if (fontsWarmed || !document.fonts?.load) return;
  fontsWarmed = true;
  for (const spec of SELF_HOSTED_FONTS) {
    void document.fonts.load(spec, 'A\u0100');
  }
}

async function decodePlate(src: string, priority: 'low' | 'high') {
  const response = await fetch(src, { priority });
  if (!response.ok) throw new Error('Poster plate unavailable');
  const url = URL.createObjectURL(await response.blob());
  const image = new Image();
  image.src = url;
  try {
    await image.decode();
    return image;
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
}

/** Give both paint modes the same decoded resources throughout the turn.
 *  A detached preload of the HTTP URL alone can be revalidated when CSS
 *  makes a hidden side visible. Direct loads still use the static assets. */
export function warmPosterPlates(app?: HTMLElement | null, priority: 'low' | 'high' = 'low'): Promise<boolean> {
  warmSiteFonts();
  const overlay = app?.querySelector<HTMLElement>('.hoja-poster-overlay')
    ?? document.querySelector<HTMLElement>('.hoja-poster-overlay');
  if (!overlay) return Promise.resolve(false);
  if (overlay.style.getPropertyValue('--hoja-poster-plate-motion')) return Promise.resolve(true);
  prepared ??= Promise.allSettled([decodePlate(motion, priority), decodePlate(still, priority)]).then(results => {
    const images = results.flatMap(result => result.status === 'fulfilled' ? [result.value] : []);
    if (images.length === 2) return images;
    for (const image of images) URL.revokeObjectURL(image.src);
    prepared = undefined;
    return [];
  });
  return prepared.then(([moving, settled]) => {
    if (!moving || !settled || !overlay.isConnected) return false;
    overlay.style.setProperty('--hoja-poster-plate-motion', `url("${moving.src}")`);
    overlay.style.setProperty('--hoja-poster-plate', `url("${settled.src}")`);
    overlay.toggleAttribute('data-plate-warm', true);
    return true;
  });
}
