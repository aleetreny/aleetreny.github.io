// The glass is a second view of the live desk. Keep one print at optical
// scale, then slide it behind the lens with two compositor translations.
export const LENS_POWER = 4.5;

type CanvasPair = {
  source: HTMLCanvasElement;
  image: HTMLCanvasElement;
  box?: DOMRect;
};

function copyCanvas({ source, image }: CanvasPair) {
  if (!source.width || !source.height) return;
  if (image.width !== source.width) image.width = source.width;
  if (image.height !== source.height) image.height = source.height;
  const ctx = image.getContext('2d');
  if (!ctx) return;
  ctx.globalCompositeOperation = 'copy';
  ctx.drawImage(source, 0, 0);
}

export class Loupe {
  private readonly nodes = new WeakMap<Node, Node>();
  private readonly canvases = new Map<HTMLCanvasElement, CanvasPair>();
  private readonly observer = new MutationObserver((records) => this.update(records));
  private readonly sizes = new ResizeObserver(() => {
    this.measureCanvases = true;
    this.scheduleCanvasPaint();
  });
  private readonly moveEvent = 'onpointerrawupdate' in window ? 'pointerrawupdate' : 'pointermove';
  private origin = { x: 0, y: 0 };
  private radius = 0;
  private pointer = { x: 0, y: 0 };
  private raf = 0;
  private measureCanvases = true;
  private copyBackdrop = true;

  constructor(
    private readonly desk: HTMLElement,
    private readonly lens: HTMLElement,
    private readonly view: HTMLElement,
    private readonly stage: HTMLElement,
  ) {}

  start() {
    this.measure();
    this.stage.style.transform = `scale(${LENS_POWER})`;
    this.stage.replaceChildren(this.clone(this.desk));
    this.observer.observe(this.desk, { attributes: true, childList: true, characterData: true, subtree: true });
    if (this.desk.parentElement) this.observer.observe(this.desk.parentElement, { attributeFilter: ['data-light'] });
    this.desk.addEventListener('scroll', this.scroll, { capture: true, passive: true });
    this.desk.addEventListener('input', this.input);
    window.addEventListener(this.moveEvent, this.move, { passive: true });
    window.addEventListener('pointerdown', this.move, { passive: true });
    document.addEventListener('pointerleave', this.hide);
    window.addEventListener('blur', this.hide);
    window.addEventListener('resize', this.measure);
  }

  stop() {
    this.observer.disconnect();
    this.sizes.disconnect();
    this.desk.removeEventListener('scroll', this.scroll, true);
    this.desk.removeEventListener('input', this.input);
    window.removeEventListener(this.moveEvent, this.move);
    window.removeEventListener('pointerdown', this.move);
    document.removeEventListener('pointerleave', this.hide);
    window.removeEventListener('blur', this.hide);
    window.removeEventListener('resize', this.measure);
    this.hide();
    this.stage.replaceChildren();
    this.canvases.clear();
  }

  private clone(source: Node): Node {
    const image = source.cloneNode(false);
    this.nodes.set(source, image);
    if (source instanceof Element && image instanceof Element) {
      for (const { name, value } of source.attributes) this.setAttribute(source, image, name, value);
    }
    if (image instanceof HTMLImageElement) image.loading = 'eager';
    if (source instanceof HTMLCanvasElement && image instanceof HTMLCanvasElement) {
      this.canvases.set(source, { source, image });
      this.sizes.observe(source);
      this.measureCanvases = true;
      this.copyBackdrop = true;
    }
    for (const child of source.childNodes) image.appendChild(this.clone(child));
    return image;
  }

  private setAttribute(source: Element, image: Element, name: string, value: string | null) {
    // Give the copied SVG masks, patterns and clips their own IDs. Leave
    // navigation hashes and the live scene's definitions alone.
    if (name === 'loading') return;
    if (value === null || name === 'autofocus') {
      image.removeAttribute(name);
      return;
    }
    if (name === 'id') value = `hoja-lens-${value}`;
    else if (image instanceof SVGElement && name === 'href' && value.startsWith('#')) value = `#hoja-lens-${value.slice(1)}`;
    else if (name === 'src' && source instanceof HTMLImageElement) value = this.photoSource(source, value);
    else if (value.includes('url(#')) value = value.replaceAll('url(#', 'url(#hoja-lens-');
    if (image.getAttribute(name) !== value) image.setAttribute(name, value);
  }

  private photoSource(source: HTMLImageElement, src: string) {
    const large = src.replace(/-s\.(webp|jpe?g)(?=\?|$)/, '-l.$1');
    if (src === large || source.closest('[data-culled]')) return src;
    // Film prints often already have enough pixels for the glass. Reuse
    // their decoded table images when they cover the lens's device pixels.
    if (source.closest('.hp-film') && source.naturalWidth && source.naturalHeight) {
      const { width, height } = source.getBoundingClientRect();
      const density = LENS_POWER * window.devicePixelRatio;
      if (width * density <= source.naturalWidth && height * density <= source.naturalHeight) return src;
    }
    return large;
  }

  private update(records: MutationRecord[]) {
    const changedParents = new Set<Node>();
    const removed: Node[] = [];
    for (const record of records) {
      const { target } = record;
      if (target === this.desk.parentElement) this.copyBackdrop = true;
      const image = this.nodes.get(target);
      if (!image) continue;
      if (record.type === 'attributes' && target instanceof Element && image instanceof Element) {
        const name = record.attributeName!;
        // Setting a backing dimension clears a canvas. Resize it with its
        // pixels in the canvas pass.
        if (target instanceof HTMLCanvasElement && (name === 'width' || name === 'height')) continue;
        this.setAttribute(target, image, name, target.getAttribute(name));
        if (target.matches('.hoja-scene-plate, .hoja-object, .hoja-paper-face, .hoja-poster-overlay')) {
          this.measureCanvases = true;
          if (!target.matches('.hoja-object')) this.copyBackdrop = true;
        }
      } else if (record.type === 'characterData') {
        image.nodeValue = target.nodeValue;
      } else if (record.type === 'childList') {
        changedParents.add(target);
        removed.push(...record.removedNodes);
      }
    }
    // Reconcile the final order once per changed parent. An existing node
    // can move between parents or change position within one React commit.
    for (const source of changedParents) {
      if (!this.desk.contains(source)) continue;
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
      if (!this.desk.contains(source)) this.forget(source);
    }
    if (this.measureCanvases || this.copyBackdrop) this.scheduleCanvasPaint();
  }

  private forget(source: Node) {
    this.nodes.delete(source);
    if (source instanceof HTMLCanvasElement) {
      this.sizes.unobserve(source);
      this.canvases.delete(source);
    }
    for (const child of source.childNodes) this.forget(child);
  }

  private scroll = ({ target }: Event) => {
    if (!(target instanceof Element)) return;
    const image = this.nodes.get(target);
    if (!(image instanceof Element)) return;
    image.scrollTop = target.scrollTop;
    image.scrollLeft = target.scrollLeft;
    this.measureCanvases = true;
    this.scheduleCanvasPaint();
  };

  private input = ({ target }: Event) => {
    if (!(target instanceof HTMLInputElement)) return;
    const image = this.nodes.get(target);
    if (!(image instanceof HTMLInputElement)) return;
    image.value = target.value;
    image.checked = target.checked;
  };

  private measure = () => {
    const { x, y, width, height } = this.desk.getBoundingClientRect();
    this.origin = { x, y };
    this.radius = parseFloat(getComputedStyle(this.lens).width) / 2;
    this.stage.style.width = `${width}px`;
    this.stage.style.height = `${height}px`;
    this.measureCanvases = true;
    this.copyBackdrop = true;
    if (!this.lens.hidden) this.position();
    this.scheduleCanvasPaint();
  };

  private move = (event: Event) => {
    if (!(event instanceof PointerEvent) || event.pointerType === 'touch') return;
    if (!(event.target instanceof Node) || !this.desk.contains(event.target)) {
      this.hide();
      return;
    }
    this.pointer = { x: event.clientX, y: event.clientY };
    if (this.lens.hidden) this.lens.hidden = false;
    this.position();
    this.scheduleCanvasPaint();
  };

  private position() {
    const { x, y } = this.pointer;
    const radius = this.radius;
    this.lens.style.transform = `translate3d(${x - radius}px, ${y - radius}px, 0)`;
    this.view.style.transform = `translate3d(${radius - (x - this.origin.x) * LENS_POWER}px, ${radius - (y - this.origin.y) * LENS_POWER}px, 0)`;
  }

  private hide = () => {
    if (!this.lens.hidden) this.lens.hidden = true;
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  };

  private scheduleCanvasPaint() {
    if (!this.lens.hidden && !this.raf) this.raf = requestAnimationFrame(this.paintCanvases);
  }

  private paintCanvases = () => {
    this.raf = 0;
    let live = false;
    const { x, y } = this.pointer;
    const reach = this.radius / LENS_POWER + 2;
    const measure = this.measureCanvases;
    this.measureCanvases = false;
    for (const pair of this.canvases.values()) {
      const { source } = pair;
      if (source.hasAttribute('data-hoja-shadow') || source.hasAttribute('data-hoja-debug')) {
        if (this.copyBackdrop && (!source.hasAttribute('data-hoja-debug') || source.hasAttribute('data-on'))) copyCanvas(pair);
        continue;
      }
      if (measure) pair.box = source.getBoundingClientRect();
      const { box } = pair;
      if (!box?.width || !box.height || box.right < x - reach || box.left > x + reach || box.bottom < y - reach || box.top > y + reach) continue;
      copyCanvas(pair);
      live = true;
    }
    this.copyBackdrop = false;
    if (live) this.scheduleCanvasPaint();
  };
}
