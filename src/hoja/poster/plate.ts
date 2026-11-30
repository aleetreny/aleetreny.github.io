// The worker projects the 50m atlas once for the entire landscape poster.
// Each verso face then crops the same decoded vector image.
let prepared: Promise<void> | undefined;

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

export function preparePosterPlate() {
  prepared ??= buildPlate().then(async (svg) => {
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    const image = new Image();
    image.src = url;
    try {
      await image.decode();
      document.documentElement.style.setProperty('--hoja-poster-plate', `url("${url}")`);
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
