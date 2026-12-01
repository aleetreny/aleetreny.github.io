import motion from './assets/plate-motion.webp';
import still from './assets/plate.svg';

let prepared: Promise<readonly HTMLImageElement[]> | undefined;

async function decodePlate(src: string) {
  const response = await fetch(src, { priority: 'low' });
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
export function warmPosterPlates(app?: HTMLElement | null) {
  const overlay = app?.querySelector<HTMLElement>('.hoja-poster-overlay');
  if (!overlay || overlay.style.getPropertyValue('--hoja-poster-plate-motion')) return;
  prepared ??= Promise.allSettled([decodePlate(motion), decodePlate(still)]).then(results => {
    const images = results.flatMap(result => result.status === 'fulfilled' ? [result.value] : []);
    if (images.length === 2) return images;
    for (const image of images) URL.revokeObjectURL(image.src);
    prepared = undefined;
    return [];
  });
  void prepared.then(([moving, settled]) => {
    if (!moving || !settled || !overlay.isConnected) return;
    overlay.style.setProperty('--hoja-poster-plate-motion', `url("${moving.src}")`);
    overlay.style.setProperty('--hoja-poster-plate', `url("${settled.src}")`);
  });
}
