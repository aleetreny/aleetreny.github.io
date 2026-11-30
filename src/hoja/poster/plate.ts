import { POSTER } from './plateGeometry';

// The worker projects the 50m atlas once for the entire landscape poster.
// Keep the vector SVG for crisp reading at rest and pre-rasterise a Retina
// bitmap once for smooth compositing while the sheet turns or glides.
let prepared: Promise<void> | undefined;
const retained: HTMLImageElement[] = [];

function buildPlate() {
  return new Promise<string>((resolve, reject) => {
    const worker = new Worker(new URL('./plate.worker.ts', import.meta.url), { type: 'module' });
    const fail = () => {
      worker.terminate();
      reject(new Error('Poster atlas unavailable'));
    };
    worker.addEventListener('error', fail, { once: true });
    worker.addEventListener('messageerror', fail, { once: true });
    worker.addEventListener('message', ({ data }: MessageEvent<{ svg?: string }>) => {
      if (!data.svg) return fail();
      worker.terminate();
      resolve(data.svg);
    }, { once: true });
  });
}

async function rasterisePlate(svgImage: HTMLImageElement): Promise<string | undefined> {
  if (typeof document === 'undefined') return undefined;
  const width = Math.round(POSTER.w * 2);
  const height = Math.round(POSTER.h * 2);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return undefined;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(svgImage, 0, 0, width, height);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) return undefined;
  const bitmapUrl = URL.createObjectURL(blob);
  const bitmap = new Image();
  bitmap.src = bitmapUrl;
  try {
    await bitmap.decode();
    retained.push(bitmap);
    return bitmapUrl;
  } catch {
    URL.revokeObjectURL(bitmapUrl);
    return undefined;
  }
}

export function preparePosterPlate() {
  prepared ??= buildPlate().then(async (svg) => {
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    const image = new Image();
    image.src = url;
    try {
      await image.decode();
      retained.push(image);
      const motionUrl = await rasterisePlate(image);
      document.documentElement.style.setProperty('--hoja-poster-plate', `url("${url}")`);
      if (motionUrl) {
        document.documentElement.style.setProperty('--hoja-poster-plate-motion', `url("${motionUrl}")`);
      }
    } catch (error) {
      URL.revokeObjectURL(url);
      throw error;
    }
  }).catch((error: unknown) => {
    prepared = undefined;
    throw error;
  });
  return prepared;
}
