// The loupe: the pointer becomes a round lens, and whatever lies under it,
// the poster, the pages or the objects, shows larger inside the circle.
//
// A browser will not hand its own pixels to a canvas, so the lens holds a
// copy of the desk instead: the same DOM, cloned once at rest and drawn at
// POWER times its size. Type and drawings stay sharp because they are type
// and drawings. The live canvases inside the objects are copied across frame
// by frame while they are under the glass, and the object under the pointer
// is re-cloned now and then so a pressed button or a turned paddle shows.

const RADIUS = 130;
export const LENS_POWER = 3;
const POWER = LENS_POWER;
const REFRESH_MS = 350;

/** In the copy, photographs use their large file: the lens shows them big. */
function sharpen(root: HTMLElement) {
  for (const img of root.querySelectorAll('img')) {
    const src = img.getAttribute('src');
    if (src && /-s\.(webp|jpe?g)(\?|$)/.test(src)) img.setAttribute('src', src.replace(/-s\.(webp|jpe?g)/, '-l.$1'));
    img.loading = 'eager';
  }
}

type Pair = { from: HTMLCanvasElement; to: HTMLCanvasElement; box: DOMRect };

function copy(from: HTMLCanvasElement, to: HTMLCanvasElement) {
  try {
    if (to.width !== from.width) to.width = from.width;
    if (to.height !== from.height) to.height = from.height;
    const ctx = to.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, to.width, to.height);
    ctx.drawImage(from, 0, 0);
  } catch {
    // A canvas handed to a worker or a GPU context can refuse; it stays blank.
  }
}

function pairCanvases(from: ParentNode, to: ParentNode): Pair[] {
  const a = [...from.querySelectorAll('canvas')];
  const b = [...to.querySelectorAll('canvas')];
  return a.slice(0, b.length).map((canvas, i) => ({ from: canvas, to: b[i], box: canvas.getBoundingClientRect() }));
}

export class Loupe {
  private clone: HTMLElement | undefined;
  private pairs: Pair[] = [];
  private pointer: { x: number; y: number; over: boolean; kind?: string } = { x: 0, y: 0, over: false };
  private raf = 0;
  private refreshed = 0;
  private origin = { x: 0, y: 0 };

  private settle = 0;

  constructor(
    private readonly desk: HTMLElement,
    private readonly lens: HTMLElement,
    /** Moves with the pointer: a translation only, so the compositor does it. */
    private readonly view: HTMLElement,
    /** Holds the copy at a fixed scale, so it is rastered sharp once. */
    private readonly stage: HTMLElement,
  ) {}

  start() {
    this.stage.style.transform = `scale(${POWER})`;
    this.rebuild();
    // The objects redraw their canvases finer for the lens; copy them again.
    this.settle = window.setTimeout(this.rebuild, 450);
    window.addEventListener('pointermove', this.move, { passive: true });
    window.addEventListener('pointerdown', this.move, { passive: true });
    document.addEventListener('pointerleave', this.hide);
    window.addEventListener('resize', this.rebuild);
  }

  stop() {
    window.removeEventListener('pointermove', this.move);
    window.removeEventListener('pointerdown', this.move);
    document.removeEventListener('pointerleave', this.hide);
    window.removeEventListener('resize', this.rebuild);
    window.clearTimeout(this.settle);
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.clone?.remove();
    this.clone = undefined;
    this.pairs = [];
    this.lens.hidden = true;
  }

  /** Take a fresh copy of the desk, as it stands now. */
  rebuild = () => {
    this.clone?.remove();
    const clone = this.desk.cloneNode(true) as HTMLElement;
    clone.removeAttribute('aria-label');
    clone.setAttribute('aria-hidden', 'true');
    clone.inert = true;
    for (const node of clone.querySelectorAll('[id]')) node.removeAttribute('id');
    sharpen(clone);
    const box = this.desk.getBoundingClientRect();
    this.origin = { x: box.x, y: box.y };
    this.stage.style.width = `${box.width}px`;
    this.stage.style.height = `${box.height}px`;
    this.stage.replaceChildren(clone);
    this.clone = clone;
    this.pairs = pairCanvases(this.desk, clone);
    for (const pair of this.pairs) copy(pair.from, pair.to);
    this.refreshed = performance.now();
    this.paint();
  };

  private move = (event: PointerEvent) => {
    const target = event.target instanceof Element ? event.target : null;
    const over = Boolean(target && this.desk.contains(target));
    this.pointer = {
      x: event.clientX, y: event.clientY, over,
      kind: target?.closest<HTMLElement>('[data-table-object]')?.dataset.tableObject,
    };
    this.schedule();
  };

  private hide = () => {
    this.pointer = { ...this.pointer, over: false };
    this.schedule();
  };

  private schedule() {
    if (!this.raf) this.raf = requestAnimationFrame(this.frame);
  }

  private frame = () => {
    this.raf = 0;
    this.paint();
    if (this.pointer.over) this.raf = requestAnimationFrame(this.frame);
  };

  /** Re-clone the object under the glass, so what it shows stays current. */
  private refreshObject(kind: string) {
    const clone = this.clone;
    const live = this.desk.querySelector<HTMLElement>(`[data-table-object="${kind}"]`);
    const old = clone?.querySelector<HTMLElement>(`[data-table-object="${kind}"]`);
    if (!clone || !live || !old) return;
    const fresh = live.cloneNode(true) as HTMLElement;
    for (const node of fresh.querySelectorAll('[id]')) node.removeAttribute('id');
    sharpen(fresh);
    old.replaceWith(fresh);
    const stale = new Set(old.querySelectorAll('canvas'));
    this.pairs = [...this.pairs.filter(({ to }) => !stale.has(to)), ...pairCanvases(live, fresh)];
  }

  private paint() {
    const { x, y, over, kind } = this.pointer;
    this.lens.hidden = !over || !this.clone;
    if (this.lens.hidden) return;
    const now = performance.now();
    if (now - this.refreshed > REFRESH_MS) {
      this.refreshed = now;
      if (kind) this.refreshObject(kind);
      for (const pair of this.pairs) pair.box = pair.from.getBoundingClientRect();
    }
    // Only the canvases under the glass are worth copying this frame.
    const reach = RADIUS / POWER + 2;
    for (const pair of this.pairs) {
      const { box } = pair;
      if (box.right < x - reach || box.left > x + reach || box.bottom < y - reach || box.top > y + reach) continue;
      copy(pair.from, pair.to);
    }
    const px = x - this.origin.x;
    const py = y - this.origin.y;
    this.lens.style.transform = `translate3d(${x - RADIUS}px, ${y - RADIUS}px, 0)`;
    this.view.style.transform = `translate3d(${RADIUS - px * POWER}px, ${RADIUS - py * POWER}px, 0)`;
  }
}

export const LOUPE_RADIUS = RADIUS;
