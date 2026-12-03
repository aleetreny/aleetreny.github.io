// A second, optically scaled view of the desk. Only the prints that intersect
// the glass have a copy, and only those copies subscribe to live artwork.
import { observeCanvasPaint } from '../objects/kit/canvasPaint';

export const LENS_POWER = 4.5;
const PRINTS = '[data-table-object], [data-sheet-face], [data-poster-overlay], [data-pop-up], .hoja-table-ink';
// A little off-glass room prewarms the next print and prevents it from
// cycling in and out when the pointer rests on an edge.
const EDGE = 12;

type Point = { x: number; y: number };
type Print = {
  source: HTMLElement;
  slot: Comment;
  box?: DOMRect;
  mirror?: Mirror;
  parked?: boolean;
};

type Photo = { image: HTMLImageElement; box?: DOMRect; upgraded?: boolean; loading?: boolean };
type Patch = { source: HTMLCanvasElement; image: HTMLCanvasElement; unobserve: () => void; x?: number; y?: number };
export type LoupeCallback = (state: { active: boolean; near: ReadonlySet<string>; raster: ReadonlySet<string> }) => void;

const EMPTY_SET: ReadonlySet<string> = new Set();

function sameSet(a: ReadonlySet<string>, b: ReadonlySet<string>) {
  if (a.size !== b.size) return false;
  for (const item of a) if (!b.has(item)) return false;
  return true;
}

function inside(box: DOMRect, { x, y }: Point, reach: number) {
  return box.right >= x - reach && box.left <= x + reach && box.bottom >= y - reach && box.top <= y + reach;
}

function coversGlass(box: DOMRect, { x, y }: Point, reach: number) {
  return x - reach > box.left && x + reach < box.right && y - reach > box.top && y + reach < box.bottom;
}

function syncAttribute(source: Element, image: Element, name: string) {
  let value = source.getAttribute(name);
  if (source instanceof HTMLCanvasElement && (name === 'width' || name === 'height')) return;
  if (value === null || name === 'autofocus') {
    image.removeAttribute(name);
    return;
  }
  // Namespace the SVG masks/patterns and HTML IDs without altering links
  // into the site's navigation.
  if (name === 'id') value = `hoja-lens-${value}`;
  else if (image instanceof SVGElement && /^(?:xlink:)?href$/.test(name) && value.startsWith('#')) value = `#hoja-lens-${value.slice(1)}`;
  else if (value.includes('url(#')) value = value.replaceAll('url(#', 'url(#hoja-lens-');
  if (image.getAttribute(name) !== value) image.setAttribute(name, value);
}

function prepareElement(source: Element, image: Element) {
  if (image.hasAttribute('autofocus')) image.removeAttribute('autofocus');
  for (const { name, value } of source.attributes) {
    if (name === 'id' || name.endsWith('href') || value.includes('url(#')) syncAttribute(source, image, name);
  }
  if (image instanceof HTMLCanvasElement) release(image);
}

function release(canvas: HTMLCanvasElement) {
  canvas.width = canvas.height = 0;
}

function upgradedSource(source: HTMLImageElement, box?: DOMRect): string | undefined {
  const src = source.getAttribute('src') ?? '';
  const high = src.replace(/-film\.webp(?=\?|$)/, '-s.webp');
  if (high !== src) return high;
  if (box && source.closest('.hp-film')) {
    const density = LENS_POWER * window.devicePixelRatio;
    if (source.naturalWidth >= box.width * density && source.naturalHeight >= box.height * density) return undefined;
  }
  const large = src.replace(/-s\.(webp|jpe?g)(?=\?|$)/, '-l.$1');
  return large === src ? undefined : large;
}

class Mirror {
  readonly image: HTMLElement;
  readonly photos = new Map<HTMLImageElement, Photo>();
  private photosDirty = true;
  private stopped = false;
  readonly canvases = new Map<HTMLCanvasElement, () => void>();
  private readonly nodes = new WeakMap<Node, Node>();
  private readonly observer = new MutationObserver((records) => {
    // Coalesce animated writes and reconcile each changed parent once, at the
    // rendering opportunity. Neither a pointer event nor a mutation walks
    // or measures the live desk.
    this.records.push(...records);
    this.wake();
  });
  private records: MutationRecord[] = [];

  constructor(readonly source: HTMLElement, private readonly wake: () => void) {
    this.image = this.clone(source) as HTMLElement;
    this.observer.observe(source, { attributes: true, childList: true, characterData: true, subtree: true });
    source.addEventListener('scroll', this.scroll, true);
    source.addEventListener('input', this.input);
    if (source.hasAttribute('data-poster-overlay')) this.prewarmCallouts();
  }

  stop() {
    this.stopped = true;
    this.observer.disconnect();
    this.source.removeEventListener('scroll', this.scroll, true);
    this.source.removeEventListener('input', this.input);
    this.image.remove();
    for (const dispose of this.canvases.values()) dispose();
    this.canvases.clear();
    this.photos.clear();
    this.records = [];
  }

  flush() {
    if (!this.records.length) return;
    const records = this.records;
    this.records = [];
    const attributes = new Map<Element, Set<string>>();
    const parents = new Set<Node>();
    const removed: Node[] = [];
    for (const record of records) {
      const { target } = record;
      if (!this.nodes.has(target)) continue;
      if (target instanceof Element && record.type === 'attributes') {
        let names = attributes.get(target);
        if (!names) attributes.set(target, names = new Set());
        names.add(record.attributeName!);
      } else if (record.type === 'characterData') {
        this.nodes.get(target)!.nodeValue = target.nodeValue;
      } else if (record.type === 'childList') {
        parents.add(target);
        for (const child of record.removedNodes) removed.push(child);
      }
    }
    for (const [source, names] of attributes) {
      const image = this.nodes.get(source) as Element;
      for (const name of names) syncAttribute(source, image, name);
    }
    for (const source of parents) {
      if (!this.source.contains(source)) continue;
      const image = this.nodes.get(source)!;
      let next = image.firstChild;
      for (const child of source.childNodes) {
        const match = this.nodes.get(child) ?? this.clone(child);
        if (match === next) next = next.nextSibling;
        else image.insertBefore(match, next);
      }
      while (next) {
        const stale = next;
        next = next.nextSibling;
        image.removeChild(stale);
      }
    }
    for (const source of removed) {
      if (!this.source.contains(source)) this.forget(source);
    }
    if (parents.size) {
      this.syncScroll();
      this.wake();
    }
    if (parents.size || attributes.size) this.photosDirty = true;
  }

  /** Pre-decode the pinned Europe map callout photos off-DOM so crossing them
   *  under the glass never triggers a synchronous decode or layout shift. */
  private prewarmCallouts() {
    for (const [source, photo] of this.photos) {
      if (!source.closest('.hp-callout')) continue;
      const large = upgradedSource(source);
      if (large) this.decodeAndSwap(photo, large);
    }
  }

  private decodeAndSwap(photo: Photo, large: string) {
    if (photo.upgraded || photo.loading) return;
    photo.loading = true;
    const pre = new Image();
    pre.decoding = 'async';
    pre.src = large;
    void pre.decode().then(() => {
      photo.loading = false;
      if (this.stopped) return;
      photo.upgraded = true;
      photo.image.loading = 'eager';
      photo.image.setAttribute('src', large);
    }, () => {
      photo.loading = false;
    });
  }

  photoUpgrades(pointer: Point, reach: number, geometryChanged: boolean) {
    if (!this.photos.size) return;
    const measure = geometryChanged || this.photosDirty;
    this.photosDirty = false;
    for (const [source, photo] of this.photos) {
      if (photo.upgraded || photo.loading) continue;
      if (measure || !photo.box) photo.box = source.getBoundingClientRect();
      const box = photo.box;
      if (!box.width || !inside(box, pointer, reach)) continue;
      const large = upgradedSource(source, box);
      if (large) this.decodeAndSwap(photo, large);
      else photo.upgraded = true;
    }
  }

  seed() {
    // These values live on DOM properties, outside the attributes a clone
    // inherits. The original stays the only interactive print.
    this.syncScroll();
  }

  private clone(source: Node): Node {
    const image = source.cloneNode(true);
    this.link(source, image);
    return image;
  }

  private link(source: Node, image: Node) {
    this.nodes.set(source, image);
    if (source instanceof Element && image instanceof Element) prepareElement(source, image);
    if (source instanceof HTMLImageElement && image instanceof HTMLImageElement) {
      if (source.complete && source.naturalWidth > 0 && image.loading === 'lazy') image.loading = 'eager';
      if (/-(?:s|film)\.(webp|jpe?g)(?=\?|$)/.test(source.getAttribute('src') ?? '')) {
        this.photos.set(source, { image });
      }
    }
    if (source instanceof HTMLCanvasElement && image instanceof HTMLCanvasElement) {
      const unobserve = observeCanvasPaint(source, () => {
        if (!source.width || !source.height || source.hidden) return;
        if (image.width !== source.width) image.width = source.width;
        if (image.height !== source.height) image.height = source.height;
        const ctx = image.getContext('2d');
        if (!ctx) return;
        ctx.globalCompositeOperation = 'copy';
        ctx.drawImage(source, 0, 0);
      });
      this.canvases.set(source, () => { unobserve(); release(image); });
    }
    let imageChild = image.firstChild;
    for (let child = source.firstChild; child && imageChild; child = child.nextSibling) {
      this.link(child, imageChild);
      imageChild = imageChild.nextSibling;
    }
  }

  private forget(source: Node) {
    this.nodes.delete(source);
    if (source instanceof HTMLCanvasElement) {
      this.canvases.get(source)?.();
      this.canvases.delete(source);
    } else if (source instanceof HTMLImageElement) {
      this.photos.delete(source);
    }
    for (const child of source.childNodes) this.forget(child);
  }

  private syncScroll() {
    for (const source of this.source.querySelectorAll('[data-native-scroll]')) {
      if (source.scrollTop || source.scrollLeft) this.scroll({ target: source });
    }
    for (const source of this.source.querySelectorAll('input, textarea, select')) this.input({ target: source });
  }

  private scroll = ({ target }: { target: EventTarget | null }) => {
    if (!(target instanceof Element)) return;
    const image = this.nodes.get(target);
    if (image instanceof Element) {
      image.scrollTop = target.scrollTop;
      image.scrollLeft = target.scrollLeft;
      this.photosDirty = true;
      this.wake();
    }
  };

  private input = ({ target }: { target: EventTarget | null }) => {
    if (!(target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement)) return;
    const image = this.nodes.get(target);
    if (image instanceof HTMLInputElement || image instanceof HTMLTextAreaElement || image instanceof HTMLSelectElement) image.value = target.value;
    if (image instanceof HTMLInputElement && target instanceof HTMLInputElement) image.checked = target.checked;
  };
}

export class Loupe {
  private readonly prints: Print[] = [];
  private readonly structure = new Map<Element, Element>();
  private readonly patches: Patch[] = [];
  private readonly roots = new MutationObserver((records) => {
    for (const { target, attributeName } of records) {
      const image = this.structure.get(target as Element);
      if (image && attributeName) syncAttribute(target as Element, image, attributeName);
    }
    this.invalidate();
  });
  private readonly sizes = new ResizeObserver(() => this.invalidate());
  private readonly moveEvent = 'onpointerrawupdate' in window ? 'pointerrawupdate' : 'pointermove';
  private origin = { x: 0, y: 0 };
  private radius = 0;
  private needsMeasure = true;
  private width = 0;
  private height = 0;
  private pointer: Point | undefined;
  private dirty = true;
  private raf = 0;
  private prewarmRaf = 0;
  private poster?: Print;
  private flatPoster?: DOMRect;
  private lastActive = false;
  private lastNear: ReadonlySet<string> = EMPTY_SET;
  private lastRaster: ReadonlySet<string> = EMPTY_SET;

  constructor(
    private readonly desk: HTMLElement,
    private readonly lens: HTMLElement,
    private readonly view: HTMLElement,
    private readonly stage: HTMLElement,
    private readonly onState: LoupeCallback,
  ) {}

  start() {
    this.stage.style.zoom = String(LENS_POWER);
    this.stage.append(this.build(this.desk));
    window.addEventListener(this.moveEvent, this.move, { passive: true });
    window.addEventListener('pointerdown', this.move, { passive: true });
    document.addEventListener('pointerleave', this.hide);
    window.addEventListener('blur', this.hide);
    window.addEventListener('resize', this.resize);
    this.notifyState(true, EMPTY_SET, EMPTY_SET);
    // Pre-clone the poster print on the next frame so the first crossing onto
    // the Europe map never stalls to clone and lay out the entire poster.
    this.prewarmRaf = requestAnimationFrame(() => {
      this.prewarmRaf = 0;
      if (this.needsMeasure) this.measure();
      const poster = this.poster;
      if (!poster || poster.mirror || poster.source.hasAttribute('data-culled')) return;
      poster.mirror = new Mirror(poster.source, this.schedule);
      poster.mirror.image.toggleAttribute('data-parked', true);
      poster.parked = true;
      poster.slot.after(poster.mirror.image);
      poster.mirror.seed();
    });
  }

  stop() {
    cancelAnimationFrame(this.prewarmRaf);
    this.prewarmRaf = 0;
    this.roots.disconnect();
    this.sizes.disconnect();
    window.removeEventListener(this.moveEvent, this.move);
    window.removeEventListener('pointerdown', this.move);
    document.removeEventListener('pointerleave', this.hide);
    window.removeEventListener('blur', this.hide);
    window.removeEventListener('resize', this.resize);
    this.hide();
    for (const print of this.prints) {
      print.mirror?.stop();
      print.mirror = undefined;
      print.parked = false;
    }
    this.notifyState(false, EMPTY_SET, EMPTY_SET);
    this.stage.replaceChildren();
    this.structure.clear();
    for (const patch of this.patches) { patch.unobserve(); release(patch.image); }
    this.patches.length = 0;
    this.prints.length = 0;
    this.poster = undefined;
    this.flatPoster = undefined;
  }

  private notifyState(active: boolean, near: ReadonlySet<string>, raster: ReadonlySet<string>) {
    if (active === this.lastActive && sameSet(near, this.lastNear) && sameSet(raster, this.lastRaster)) return;
    this.lastActive = active;
    this.lastNear = near;
    this.lastRaster = raster;
    this.onState({ active, near, raster });
  }

  private build(source: HTMLElement): Node {
    this.roots.observe(source, { attributeFilter: ['style', 'data-culled', 'data-offscreen', 'data-on', 'hidden', 'data-pull-back', 'data-poster-flat', 'data-raised-layer'] });
    if (source.matches(PRINTS)) {
      const slot = document.createComment('');
      const print = { source, slot };
      this.prints.push(print);
      if (source.hasAttribute('data-poster-overlay')) this.poster = print;
      this.sizes.observe(source);
      return slot;
    }
    const image = source.cloneNode(false) as HTMLElement;
    prepareElement(source, image);
    this.structure.set(source, image);
    if (source instanceof HTMLCanvasElement && image instanceof HTMLCanvasElement) {
      const patch: Patch = { source, image, unobserve: observeCanvasPaint(source, () => {
        const entry = this.patches.find(value => value.source === source);
        if (entry) entry.x = undefined;
        this.schedule();
      }) };
      this.patches.push(patch);
    } else {
      for (const child of source.children) {
        if (child instanceof HTMLElement) image.append(this.build(child));
      }
    }
    return image;
  }

  private resize = () => {
    this.needsMeasure = true;
    this.invalidate();
  };

  private measure() {
    this.needsMeasure = false;
    const { x, y, width, height } = this.desk.getBoundingClientRect();
    this.origin = { x, y };
    this.width = width;
    this.height = height;
    this.radius = parseFloat(getComputedStyle(this.lens).width) / 2;
    this.stage.style.width = `${width}px`;
    this.stage.style.height = `${height}px`;
  }

  private invalidate() {
    this.dirty = true;
    this.schedule();
  }

  private move = (event: Event) => {
    if (!(event instanceof PointerEvent) || event.pointerType === 'touch') return;
    if (!(event.target instanceof Node) || !this.desk.contains(event.target)) {
      this.hide();
      return;
    }
    this.pointer = { x: event.clientX, y: event.clientY };
    if (!this.needsMeasure) this.position(this.pointer);
    this.schedule();
  };

  private hide = () => {
    if (!this.pointer && this.lens.hidden) return;
    this.pointer = undefined;
    this.lens.hidden = true;
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.notifyState(this.lastActive, EMPTY_SET, EMPTY_SET);
    for (const print of this.prints) {
      if (print.source.hasAttribute('data-poster-overlay') && print.mirror) {
        if (!print.parked) print.mirror.image.toggleAttribute('data-parked', true);
        print.parked = true;
        continue;
      }
      print.mirror?.stop();
      print.mirror = undefined;
      print.parked = false;
    }
  };

  private schedule = () => {
    if (this.pointer && !this.raf) this.raf = requestAnimationFrame(this.frame);
  };

  private position({ x, y }: Point) {
    const { origin, radius } = this;
    this.lens.style.transform = `translate3d(${x - radius}px, ${y - radius}px, 0)`;
    this.view.style.transform = `translate3d(${radius - (x - origin.x) * LENS_POWER}px, ${radius - (y - origin.y) * LENS_POWER}px, 0)`;
  }

  private frame = () => {
    this.raf = 0;
    const pointer = this.pointer;
    if (!pointer) return;
    if (this.needsMeasure) {
      this.measure();
      this.position(pointer);
    }
    const reach = this.radius / LENS_POWER;
    const geometryChanged = this.dirty;
    if (geometryChanged) {
      this.dirty = false;
      for (const print of this.prints) {
        const { source } = print;
        print.box = source.matches('[data-offscreen], [data-culled], [hidden]') ? undefined : source.getBoundingClientRect();
      }
      this.flatPoster = undefined;
      if (this.poster?.box) {
        const transform = new DOMMatrixReadOnly(this.poster.source.style.transform || undefined);
        if (transform.is2D && transform.b === 0 && transform.c === 0) this.flatPoster = this.poster.box;
      }
    }

    const wanted = this.prints.map(print => {
      const { box, source } = print;
      if (!box) return false;
      if (source.classList.contains('hoja-table-ink')) return !!source.childElementCount;
      return inside(box, pointer, reach + EDGE + (print.mirror && !print.parked ? EDGE : 0));
    });

    this.prints.forEach((print, i) => {
      if (!wanted[i]) return;
      print.mirror?.photoUpgrades(pointer, reach + EDGE, geometryChanged);
    });

    if (this.lens.hidden) this.lens.hidden = false;
    const nearObjects = new Set<string>();
    const rasterObjects = new Set<string>();
    this.prints.forEach((print, i) => {
      if (!wanted[i]) {
        if (print.mirror && print.source.hasAttribute('data-poster-overlay')) {
          // The poster is the largest print and gets crossed repeatedly. Keep
          // its layout warm with visibility: hidden so re-entering never reflows.
          if (!print.parked) print.mirror.image.toggleAttribute('data-parked', true);
          print.mirror.flush();
          print.parked = true;
        } else if (print.mirror) {
          print.mirror.stop();
          print.mirror = undefined;
        }
        return;
      }
      if (print.mirror?.image.isConnected) {
        if (print.parked) {
          print.mirror.image.toggleAttribute('data-parked', false);
          print.parked = false;
        }
        print.mirror.flush();
      } else {
        print.mirror ??= new Mirror(print.source, this.schedule);
        print.slot.after(print.mirror.image);
        print.mirror.seed();
        if (print.mirror.photos.size) this.schedule();
      }
      const kind = print.source.dataset.tableObject;
      if (kind) {
        nearObjects.add(kind);
        if (print.mirror.canvases.size) rasterObjects.add(kind);
      }
    });

    this.notifyState(true, nearObjects, rasterObjects);
    // The full opaque print covers the desk shadow in the glass. Leave the
    // canvas backing alone until the aperture reaches the edge of the paper.
    const shadowCovered = this.flatPoster && !this.poster?.source.hasAttribute('data-moving')
      && coversGlass(this.flatPoster, pointer, reach + 1);
    for (const patch of this.patches) {
      if (shadowCovered && patch.source.hasAttribute('data-hoja-shadow')) continue;
      this.paintPatch(patch, pointer, reach);
    }
  };

  private paintPatch(patch: Patch, { x, y }: Point, reach: number) {
    const { source, image } = patch;
    if (source.hasAttribute('data-hoja-debug') && !source.hasAttribute('data-on')) return;
    const densityX = source.width / this.width;
    const densityY = source.height / this.height;
    if (!densityX || !densityY) return;
    const sx = Math.floor((x - this.origin.x - reach) * densityX);
    const sy = Math.floor((y - this.origin.y - reach) * densityY);
    if (sx === patch.x && sy === patch.y) return;
    const width = Math.ceil(2 * reach * densityX) + 2;
    const height = Math.ceil(2 * reach * densityY) + 2;
    if (image.width !== width) image.width = width;
    if (image.height !== height) image.height = height;
    image.style.width = `${width / densityX}px`;
    image.style.height = `${height / densityY}px`;
    image.style.transform = `translate(${sx / densityX}px, ${sy / densityY}px)`;
    const ctx = image.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(source, sx, sy, width, height, 0, 0, width, height);
    patch.x = sx;
    patch.y = sy;
  }
}
