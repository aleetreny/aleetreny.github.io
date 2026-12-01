// Only a visible magnified copy subscribes. A 2D canvas keeps its pixels;
// WebGL can supply a redraw because its default back buffer is transient.
const viewers = new WeakMap<HTMLCanvasElement, () => void>();
const redraws = new WeakMap<HTMLCanvasElement, () => void>();

export function canvasPainted(canvas: HTMLCanvasElement) {
  viewers.get(canvas)?.();
}

export function registerCanvasRedraw(canvas: HTMLCanvasElement, redraw: () => void) {
  redraws.set(canvas, redraw);
  return () => { redraws.delete(canvas); };
}

export function observeCanvasPaint(canvas: HTMLCanvasElement, copy: () => void) {
  viewers.set(canvas, copy);
  const redraw = redraws.get(canvas);
  if (redraw) redraw();
  else copy();
  return () => { viewers.delete(canvas); };
}
