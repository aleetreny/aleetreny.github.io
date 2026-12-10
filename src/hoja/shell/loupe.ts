// A second, optically scaled view of the desk. Only the prints that intersect
// the glass are active; recently visited mirrors stay parked in an LRU pool so
// sweeping back and forth across objects costs near-zero layout or clone work,
// and heavy photo/canvas upgrades wait until pointer motion slows down.
import { observeCanvasPaint } from '../objects/kit/canvasPaint';

export const LENS_POWER = 4.5;
const PRINTS = '[data-table-object], [data-sheet-face], [data-poster-overlay], [data-pop-up], .hoja-table-ink';
// A little off-glass room prewarms the next print and prevents it from
// cycling in and out when the pointer rests on an edge.
const EDGE = 12;
/** Keep all visited table object mirrors parked (visibility: hidden, observers
 *  disconnected, canvases released) so fast sweeps never clone, destroy, or reflow. */
const MIRROR_POOL_MAX = 72;
/** Pointer speed (CSS px/ms) above which hit-testing, photo decodes, and 5.6×
 *  canvas reallocations pause until the hand slows down (~40–80 ms). */
const FAST_SPEED = 0.18;
const FAST_RELEASE_MS = 40;
const SETTLE_MS = 80;
const MAX_CONCURRENT_DECODES = 2;
const IGNORED_MIRROR_ATTRS = new Set(['data-frame-ms', 'data-exhibit-canvas-font']);

type Point = { x: number; y: number };
type Print = {
  source: HTMLElement;
  slot: Comment;
  box?: DOMRect;
  mirror?: Mirror;
  parked?: boolean;
  lastUsed?: number;
};

type Photo = { image: HTMLImageElement; box?: DOMRect; upgraded?: boolean; loading?: boolean };
type Patch = { source: HTMLCanvasElement; image: HTMLCanvasElement; unobserve: () => void; x?: number; y?: number; w?: number; h?: number };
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

function copyCanvasBitmap(source: HTMLCanvasElement, image: HTMLCanvasElement) {
  if (!source.width || !source.height || source.hidden) return;
  if (image.width !== source.width) image.width = source.width;
  if (image.height !== source.height) image.height = source.height;
  const ctx = image.getContext('2d');
  if (!ctx) return;
  ctx.globalCompositeOperation = 'copy';
  ctx.drawImage(source, 0, 0);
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
  private parkedState = false;
  readonly canvasPairs = new Map<HTMLCanvasElement, HTMLCanvasElement>();
  private readonly canvasUnsubs = new Map<HTMLCanvasElement, () => void>();
  private readonly nodes = new WeakMap<Node, Node>();
  private readonly observer = new MutationObserver((records) => {
    // Coalesce animated writes and ignore diagnostic canvas metrics so live
    // simulations never wake Mirror.flush() unnecessarily.
    let added = false;
    for (const record of records) {
      if (record.type === 'attributes' && record.attributeName && IGNORED_MIRROR_ATTRS.has(record.attributeName)) continue;
      this.records.push(record);
      added = true;
    }
    if (added) this.wake();
  });
  private records: MutationRecord[] = [];
  private activeDecodes = 0;

  constructor(
    readonly source: HTMLElement,
    private readonly wake: () => void,
    startParked = false,
    private readonly isSliding?: () => boolean,
  ) {
    this.image = this.clone(source) as HTMLElement;
    if (startParked) {
      this.parkedState = true;
      this.image.toggleAttribute('data-parked', true);
    } else {
      this.attachLive();
    }
  }

  get hasCanvases() {
    return this.canvasPairs.size > 0;
  }

  private watchCanvas(src: HTMLCanvasElement, img: HTMLCanvasElement) {
    let lastCopy = 0;
    let first = true;
    return observeCanvasPaint(src, () => {
      const now = performance.now();
      // Always paint the initial snapshot immediately (never blank); while the
      // user is actively sliding the glass, cap 60fps simulation blits to ~30fps
      // so GPU texture uploads never compete with glass motion.
      if (!first && this.isSliding?.() && now - lastCopy < 32) return;
      first = false;
      lastCopy = now;
      copyCanvasBitmap(src, img);
    });
  }

  private attachLive() {
    this.observer.observe(this.source, { attributes: true, childList: true, characterData: true, subtree: true });
    this.source.addEventListener('scroll', this.scroll, true);
    this.source.addEventListener('input', this.input);
    for (const [src, img] of this.canvasPairs) {
      if (this.canvasUnsubs.has(src)) continue;
      this.canvasUnsubs.set(src, this.watchCanvas(src, img));
    }
  }

  private detachLive(releaseCanvases: boolean) {
    this.observer.disconnect();
    this.source.removeEventListener('scroll', this.scroll, true);
    this.source.removeEventListener('input', this.input);
    this.records = [];
    for (const [src, unobserve] of this.canvasUnsubs) {
      unobserve();
      if (releaseCanvases) {
        const img = this.canvasPairs.get(src);
        if (img) release(img);
      }
    }
    this.canvasUnsubs.clear();
  }

  park(detach = false) {
    if (this.parkedState || this.stopped) return;
    this.parkedState = true;
    this.detachLive(true);
    if (detach) this.image.remove();
    else this.image.toggleAttribute('data-parked', true);
  }

  unpark(slot?: Comment) {
    if (!this.parkedState || this.stopped) return;
    this.parkedState = false;
    if (!this.image.isConnected && slot) slot.after(this.image);
    this.image.toggleAttribute('data-parked', false);
    this.attachLive();
    this.syncScroll();
  }

  stop() {
    this.stopped = true;
    this.detachLive(true);
    this.image.remove();
    this.canvasPairs.clear();
    this.photos.clear();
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

  /** Pre-decode one pending pinned Europe map callout photo at a time during
   *  idle so crossing callouts never triggers a burst of 8 simultaneous decodes. */
  prewarmNextCallout(): boolean {
    if (this.activeDecodes >= 1) return true;
    for (const [source, photo] of this.photos) {
      if (photo.upgraded || photo.loading || !source.closest('.hp-callout')) continue;
      const large = upgradedSource(source);
      if (large) {
        this.decodeAndSwap(photo, large);
        return true;
      }
      photo.upgraded = true;
    }
    return false;
  }

  private decodeAndSwap(photo: Photo, large: string) {
    if (photo.upgraded || photo.loading || this.activeDecodes >= MAX_CONCURRENT_DECODES) return;
    photo.loading = true;
    this.activeDecodes++;
    const pre = new Image();
    pre.decoding = 'async';
    pre.src = large;
    void pre.decode().then(() => {
      photo.loading = false;
      this.activeDecodes = Math.max(0, this.activeDecodes - 1);
      if (this.stopped) return;
      photo.upgraded = true;
      photo.image.loading = 'eager';
      photo.image.setAttribute('src', large);
    }, () => {
      photo.loading = false;
      this.activeDecodes = Math.max(0, this.activeDecodes - 1);
    });
  }

  photoUpgrades(pointer: Point, reach: number, geometryChanged: boolean) {
    if (!this.photos.size || this.activeDecodes >= MAX_CONCURRENT_DECODES) return;
    const measure = geometryChanged || this.photosDirty;
    this.photosDirty = false;
    for (const [source, photo] of this.photos) {
      if (this.activeDecodes >= MAX_CONCURRENT_DECODES) break;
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
      this.canvasPairs.set(source, image);
      if (!this.parkedState) {
        this.canvasUnsubs.set(source, this.watchCanvas(source, image));
      }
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
      this.canvasUnsubs.get(source)?.();
      this.canvasUnsubs.delete(source);
      const img = this.canvasPairs.get(source);
      if (img) release(img);
      this.canvasPairs.delete(source);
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
  private readonly printBySource = new Map<Element, Print>();
  private readonly structure = new Map<Element, Element>();
  private readonly patches: Patch[] = [];
  private readonly dirtyPrints = new Set<Print>();
  private readonly roots = new MutationObserver((records) => {
    let structural = false;
    for (const { target, attributeName } of records) {
      const el = target as Element;
      const image = this.structure.get(el);
      if (image && attributeName) {
        syncAttribute(el, image, attributeName);
        structural = true;
      } else {
        const print = this.printBySource.get(el);
        if (print) this.dirtyPrints.add(print);
        else structural = true;
      }
    }
    if (structural) this.invalidate();
    else if (this.dirtyPrints.size) this.schedule();
  });
  private readonly sizes = new ResizeObserver((entries) => {
    for (const { target } of entries) {
      const print = this.printBySource.get(target);
      if (print) this.dirtyPrints.add(print);
      else this.dirty = true;
    }
    this.schedule();
  });
  private readonly app: HTMLElement | null;
  private shield: HTMLDivElement | null = null;
  private origin = { x: 0, y: 0 };
  private radius = 0;
  private needsMeasure = true;
  private width = 0;
  private height = 0;
  private pointer: Point | undefined;
  private lastMove: { x: number; y: number; t: number } | undefined;
  private fast = false;
  private fastTimer = 0;
  private settleTimer = 0;
  private dirty = true;
  private raf = 0;
  private prewarmRaf = 0;
  private idleHandle = 0;
  private idleTimer = 0;
  private prewarmIdx = 0;
  private prewarmOrder: Print[] = [];
  private useClock = 0;
  private poster?: Print;
  private flatPoster?: DOMRect;
  private lastActive = false;
  private lastNear: ReadonlySet<string> = EMPTY_SET;
  private lastRaster: ReadonlySet<string> = EMPTY_SET;
  private pendingNear: ReadonlySet<string> = EMPTY_SET;
  private pendingRaster: ReadonlySet<string> = EMPTY_SET;
  private readonly isSliding = () => this.fast || Boolean(this.lastMove && performance.now() - this.lastMove.t < 50);

  constructor(
    private readonly desk: HTMLElement,
    private readonly lens: HTMLElement,
    private readonly view: HTMLElement,
    private readonly stage: HTMLElement,
    private readonly onState: LoupeCallback,
  ) {
    this.app = desk.closest<HTMLElement>('.hoja-app');
  }

  start() {
    this.stage.style.zoom = String(LENS_POWER);
    this.stage.append(this.build(this.desk));
    if (this.app) {
      const shield = document.createElement('div');
      shield.className = 'hoja-loupe-shield';
      shield.setAttribute('aria-hidden', 'true');
      this.app.appendChild(shield);
      this.shield = shield;
    }
    // Use `pointermove` (vsync-aligned) instead of 1000Hz `pointerrawupdate`
    // so high-polling mice don't thrash style writes multiple times per frame.
    window.addEventListener('pointermove', this.move, { passive: true });
    window.addEventListener('pointerdown', this.down, { passive: true });
    document.addEventListener('pointerleave', this.hide);
    window.addEventListener('blur', this.hide);
    window.addEventListener('resize', this.resize);
    this.notifyState(true, EMPTY_SET, EMPTY_SET);
    // Pre-clone the poster print on the next frame, then gently pre-clone
    // visible objects detached in memory so sweeping across them skips cloneNode.
    this.prewarmRaf = requestAnimationFrame(() => {
      this.prewarmRaf = 0;
      if (this.needsMeasure) this.measure();
      if (this.dirty) this.measurePrints();
      const poster = this.poster;
      if (poster && !poster.mirror && !poster.source.hasAttribute('data-culled')) {
        poster.mirror = new Mirror(poster.source, this.schedule, true);
        poster.parked = true;
        poster.slot.after(poster.mirror.image);
      }
      // Order object prewarming by distance from the Loupe button (top center)
      // so objects directly beneath it (like volcano) are cloned on the very
      // first idle slice instead of waiting alphabetically for 'v'.
      const cx = this.origin.x + this.width / 2;
      const cy = this.origin.y + 80;
      this.prewarmOrder = this.prints
        .filter((p) => p !== poster && p.box && p.source.dataset.tableObject && !p.source.hasAttribute('data-offscreen'))
        .sort((a, b) => {
          const ax = a.box!.left + a.box!.width / 2 - cx;
          const ay = a.box!.top + a.box!.height / 2 - cy;
          const bx = b.box!.left + b.box!.width / 2 - cx;
          const by = b.box!.top + b.box!.height / 2 - cy;
          return (ax * ax + ay * ay) - (bx * bx + by * by);
        });
      this.prewarmIdx = 0;
      this.scheduleIdlePrewarm();
    });
  }

  stop() {
    cancelAnimationFrame(this.prewarmRaf);
    this.prewarmRaf = 0;
    this.cancelIdlePrewarm();
    this.clearTimers();
    this.setFast(false);
    this.shield?.remove();
    this.shield = null;
    this.roots.disconnect();
    this.sizes.disconnect();
    window.removeEventListener('pointermove', this.move);
    window.removeEventListener('pointerdown', this.down);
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
    this.printBySource.clear();
    this.dirtyPrints.clear();
    for (const patch of this.patches) { patch.unobserve(); release(patch.image); }
    this.patches.length = 0;
    this.prints.length = 0;
    this.prewarmOrder.length = 0;
    this.poster = undefined;
    this.flatPoster = undefined;
  }

  private clearTimers() {
    if (this.fastTimer) { window.clearTimeout(this.fastTimer); this.fastTimer = 0; }
    if (this.settleTimer) { window.clearTimeout(this.settleTimer); this.settleTimer = 0; }
  }

  private setFast(on: boolean) {
    if (this.fast === on) return;
    this.fast = on;
    if (this.shield) this.shield.style.pointerEvents = on ? 'auto' : 'none';
    this.app?.toggleAttribute('data-loupe-fast', on);
  }

  private scheduleIdlePrewarm() {
    const ric = window.requestIdleCallback as ((cb: (d: IdleDeadline) => void, opts?: { timeout: number }) => number) | undefined;
    const step = (deadline: IdleDeadline) => {
      this.idleHandle = 0;
      this.idleTimer = 0;
      if (this.fast || document.hidden) {
        this.idleTimer = window.setTimeout(() => this.scheduleIdlePrewarm(), 250);
        return;
      }
      // First pre-clone the nearest 10 objects below the Loupe button (e.g. volcano)
      // in tiny slices before callout decodes delay the queue, then prewarm poster
      // callout photos and finally pre-clone the rest of the table up to MIRROR_POOL_MAX.
      let cloned = 0;
      let poolCount = 0;
      for (const p of this.prints) {
        if (p.mirror && p !== this.poster) poolCount++;
      }
      const priorityDone = this.prewarmIdx >= Math.min(10, this.prewarmOrder.length);
      if (priorityDone && this.poster?.mirror?.prewarmNextCallout()) {
        this.idleTimer = window.setTimeout(() => this.scheduleIdlePrewarm(), 120);
        return;
      }
      while (this.prewarmIdx < this.prewarmOrder.length && poolCount < MIRROR_POOL_MAX && cloned < 3 && (deadline.timeRemaining() > 8 || cloned === 0)) {
        const print = this.prewarmOrder[this.prewarmIdx++];
        if (print === this.poster || print.mirror) continue;
        if (!print.source.dataset.tableObject || print.source.hasAttribute('data-offscreen')) continue;
        print.mirror = new Mirror(print.source, this.schedule, true, this.isSliding);
        print.parked = true;
        print.lastUsed = 0;
        cloned++;
        poolCount++;
      }
      if (this.prewarmIdx < this.prewarmOrder.length && poolCount < MIRROR_POOL_MAX) {
        this.scheduleIdlePrewarm();
      } else if (this.poster?.mirror?.prewarmNextCallout()) {
        this.idleTimer = window.setTimeout(() => this.scheduleIdlePrewarm(), 120);
      }
    };
    if (typeof ric === 'function') {
      this.idleHandle = ric(step, { timeout: 600 });
    } else {
      this.idleTimer = window.setTimeout(() => step({ didTimeout: false, timeRemaining: () => 10 } as IdleDeadline), 120);
    }
  }

  private cancelIdlePrewarm() {
    const cic = window.cancelIdleCallback as ((handle: number) => void) | undefined;
    if (this.idleHandle && typeof cic === 'function') cic(this.idleHandle);
    this.idleHandle = 0;
    if (this.idleTimer) { window.clearTimeout(this.idleTimer); this.idleTimer = 0; }
  }

  private notifyState(active: boolean, near: ReadonlySet<string>, raster: ReadonlySet<string>) {
    if (active === this.lastActive && sameSet(near, this.lastNear) && sameSet(raster, this.lastRaster)) return;
    this.lastActive = active;
    this.lastNear = near;
    this.lastRaster = raster;
    this.onState({ active, near, raster });
  }

  private build(source: HTMLElement): Node {
    if (source.matches(PRINTS)) {
      // Only watch visibility/culling attributes on individual prints, never
      // every style mutation on 67 objects, to avoid full-scene re-measurement.
      this.roots.observe(source, { attributeFilter: ['data-culled', 'data-offscreen', 'hidden'] });
      const slot = document.createComment('');
      const print: Print = { source, slot };
      this.prints.push(print);
      this.printBySource.set(source, print);
      if (source.hasAttribute('data-poster-overlay')) this.poster = print;
      this.sizes.observe(source);
      return slot;
    }
    this.roots.observe(source, { attributeFilter: ['style', 'data-culled', 'data-offscreen', 'data-on', 'hidden', 'data-pull-back', 'data-poster-flat', 'data-raised-layer'] });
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

  private measurePrints() {
    this.dirty = false;
    this.dirtyPrints.clear();
    for (const print of this.prints) {
      const { source } = print;
      print.box = source.matches('[data-offscreen], [data-culled], [hidden]') ? undefined : source.getBoundingClientRect();
    }
    this.updateFlatPoster();
  }

  private updateFlatPoster() {
    this.flatPoster = undefined;
    if (this.poster?.box) {
      const transform = new DOMMatrixReadOnly(this.poster.source.style.transform || undefined);
      if (transform.is2D && transform.b === 0 && transform.c === 0) this.flatPoster = this.poster.box;
    }
  }

  private invalidate() {
    this.dirty = true;
    this.schedule();
  }

  private down = (event: PointerEvent) => {
    if (event.pointerType === 'touch') return;
    // Immediately release fast-mode shield on any click intent.
    this.setFast(false);
    this.move(event);
  };

  private move = (event: PointerEvent) => {
    if (event.pointerType === 'touch') return;
    const target = event.target;
    if (!(target instanceof Node) || (target !== this.shield && !this.desk.contains(target))) {
      this.hide();
      return;
    }
    const now = performance.now();
    const x = event.clientX;
    const y = event.clientY;
    if (this.lastMove) {
      const dt = Math.max(1, now - this.lastMove.t);
      const speed = Math.hypot(x - this.lastMove.x, y - this.lastMove.y) / dt;
      if (speed > FAST_SPEED) {
        this.setFast(true);
        if (this.fastTimer) window.clearTimeout(this.fastTimer);
        this.fastTimer = window.setTimeout(() => {
          this.fastTimer = 0;
          this.setFast(false);
          this.schedule();
        }, FAST_RELEASE_MS);
      }
    }
    this.lastMove = { x, y, t: now };
    this.pointer = { x, y };
    if (!this.needsMeasure) this.position(this.pointer);
    this.schedule();
    // Defer expensive high-res canvas reallocations and photo upgrades until
    // the hand pauses briefly (~75 ms) so fast sweeps stay locked at 60/120fps.
    if (this.settleTimer) window.clearTimeout(this.settleTimer);
    this.settleTimer = window.setTimeout(() => {
      this.settleTimer = 0;
      if (!this.pointer) return;
      this.notifyState(true, this.pendingNear, this.pendingRaster);
      this.schedule();
    }, SETTLE_MS);
  };

  private hide = () => {
    this.clearTimers();
    this.setFast(false);
    this.lastMove = undefined;
    if (!this.pointer && this.lens.hidden) return;
    this.pointer = undefined;
    this.lens.hidden = true;
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.pendingNear = EMPTY_SET;
    this.pendingRaster = EMPTY_SET;
    this.notifyState(this.lastActive, EMPTY_SET, EMPTY_SET);
    for (const print of this.prints) {
      if (print.mirror) {
        print.mirror.park(print !== this.poster);
        print.parked = true;
      }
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

  private evictPoolIfNeeded() {
    const parkedObjects: Print[] = [];
    let totalObjects = 0;
    for (const print of this.prints) {
      if (!print.mirror || print === this.poster) continue;
      totalObjects++;
      if (print.parked) parkedObjects.push(print);
    }
    if (totalObjects <= MIRROR_POOL_MAX || !parkedObjects.length) return;
    parkedObjects.sort((a, b) => (a.lastUsed ?? 0) - (b.lastUsed ?? 0));
    const evict = totalObjects - MIRROR_POOL_MAX;
    for (let i = 0; i < evict && i < parkedObjects.length; i++) {
      const victim = parkedObjects[i];
      victim.mirror?.stop();
      victim.mirror = undefined;
      victim.parked = false;
    }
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
      this.measurePrints();
    } else if (this.dirtyPrints.size) {
      for (const print of this.dirtyPrints) {
        const { source } = print;
        print.box = source.matches('[data-offscreen], [data-culled], [hidden]') ? undefined : source.getBoundingClientRect();
        if (print === this.poster) this.updateFlatPoster();
      }
      this.dirtyPrints.clear();
    }

    const wanted = this.prints.map(print => {
      const { box, source } = print;
      if (!box) return false;
      if (source.classList.contains('hoja-table-ink')) return !!source.childElementCount;
      return inside(box, pointer, reach + EDGE + (print.mirror && !print.parked ? EDGE : 0));
    });

    // Only upgrade callout/filmstrip photos when moving slowly or settled —
    // never decode 60 filmstrip images mid-sweep.
    if (!this.fast) {
      this.prints.forEach((print, i) => {
        if (!wanted[i]) return;
        print.mirror?.photoUpgrades(pointer, reach + EDGE, geometryChanged);
      });
    }

    if (this.lens.hidden) this.lens.hidden = false;
    const nearObjects = new Set<string>();
    const rasterObjects = new Set<string>();
    const tick = ++this.useClock;
    let addedMirror = false;

    this.prints.forEach((print, i) => {
      if (!wanted[i]) {
        if (print.mirror && !print.parked) {
          // Keep the poster connected with visibility: hidden (zero poster
          // reflow on re-entry), and detach exited object mirrors into JS memory
          // so .hoja-lens-stage only ever lays out & paints the 1–3 objects
          // touching the glass while still avoiding cloneNode on revisits.
          print.mirror.park(print !== this.poster);
          print.parked = true;
        }
        return;
      }
      print.lastUsed = tick;
      if (print.mirror) {
        if (print.parked) {
          print.mirror.unpark(print.slot);
          print.parked = false;
        } else if (!print.mirror.image.isConnected) {
          print.slot.after(print.mirror.image);
        }
        print.mirror.flush();
      } else {
        print.mirror = new Mirror(print.source, this.schedule, false, this.isSliding);
        print.parked = false;
        print.slot.after(print.mirror.image);
        print.mirror.seed();
        addedMirror = true;
      }
      // Only wake/upgrade objects actually inside the visible glass aperture
      // (reach, not the wider pre-unpark halo) so approaching one object never
      // wakes or resizes 3–4 adjacent instruments simultaneously.
      const kind = print.source.dataset.tableObject;
      if (kind && print.box && inside(print.box, pointer, reach)) {
        nearObjects.add(kind);
        if (print.mirror.hasCanvases) rasterObjects.add(kind);
      }
    });

    if (addedMirror) this.evictPoolIfNeeded();

    this.pendingNear = nearObjects;
    this.pendingRaster = rasterObjects;
    // During fast sweeps, keep distant objects quiet without thrashing React
    // and 5.6× canvas reallocations on every grazed object. When settled
    // (settleTimer === 0 && !fast), upgrade the focused objects immediately.
    if (!this.fast && !this.settleTimer) {
      this.notifyState(true, nearObjects, rasterObjects);
    }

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
    if (patch.x !== undefined && patch.y !== undefined && Math.abs(sx - patch.x) < 2 && Math.abs(sy - patch.y) < 2) return;
    const width = Math.ceil(2 * reach * densityX) + 4;
    const height = Math.ceil(2 * reach * densityY) + 4;
    if (patch.w !== width || patch.h !== height) {
      patch.w = width;
      patch.h = height;
      image.width = width;
      image.height = height;
      image.style.width = `${width / densityX}px`;
      image.style.height = `${height / densityY}px`;
    }
    image.style.transform = `translate3d(${sx / densityX}px, ${sy / densityY}px, 0)`;
    const ctx = image.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(source, sx, sy, width, height, 0, 0, width, height);
    patch.x = sx;
    patch.y = sy;
  }
}
