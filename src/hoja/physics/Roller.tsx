import { useId, useLayoutEffect, useRef, type ReactNode } from 'react';
import type { Lang } from '../i18n';
import { INK, LIGHT, MM } from '../tokens';
import { lambert, type Vector } from './geometry';
import { copyPrintMetrics, measureLines } from './measureLines';
import { rollerPose } from './rollerMath';
import './physics.css';

export type RollerProps = {
  heightMm: number;
  radiusMm: number;
  /** Native scroll offset as a ratio of the available travel (0–1). */
  onProgress?: (fraction: number) => void;
  children: ReactNode;
  lang?: Lang;
  label?: string;
  light?: Vector;
};

type Slice = { element: HTMLDivElement; print: HTMLElement };
type Grab = { id: number; y: number; time: number; velocity: number };

const FOCAL_LENGTH = 170; // mm from the flat reading surface
const SLICES = 16;
const SLICE_PAD = 0.65;
const SVG_NS = 'http://www.w3.org/2000/svg';

function svgEl<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  return el;
}

/** Size the parent as you would a plain scrolling column. The original
 * children remain in the focusable native scroller, including at zoom. */
export function Roller({ heightMm, radiusMm, onProgress, children, lang = 'es', label, light = LIGHT }: RollerProps) {
  const shadowId = `roller-${useId()}`;
  const root = useRef<HTMLDivElement>(null);
  const source = useRef<HTMLDivElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const topCopies = useRef<HTMLDivElement>(null);
  const bottomCopies = useRef<HTMLDivElement>(null);
  const chromeRef = useRef<SVGSVGElement>(null);
  const progress = useRef(onProgress);
  const radius = Math.max(0, Math.min(radiusMm, heightMm / 2 - 1));
  const rx = radius * MM;
  const { x: lx, y: ly, z: lz } = light;

  useLayoutEffect(() => { progress.current = onProgress; }, [onProgress]);

  useLayoutEffect(() => {
    const region = root.current!;
    const scrolling = viewport.current!;
    const paper = source.current!;
    const chrome = chromeRef.current!;
    const top = { overlay: topCopies.current!, slices: [] as Slice[] };
    const bottom = { overlay: bottomCopies.current!, slices: [] as Slice[] };
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const lightVector = { x: lx, y: ly, z: lz };
    const flatLit = Math.max(0.05, lambert({ x: 0, y: 0, z: 1 }, lightVector));
    let snapshot: HTMLElement | null = null;
    let paperLeft = 0;
    let measured = false;
    let disposed = false;
    let frame = 0;
    let momentum = 0;
    let visible = true;
    let grab: Grab | null = null;
    let lastProgress = -1;
    let lastChromeKey = '';

    // Leave a 3px physical lip at the far rim so the 90° horizon edge and
    // cast shadow underneath the curved sheet remain cleanly visible.
    const lipPx = Math.min(4, rx * 0.12);
    const effectiveRadius = Math.max(0, radius - lipPx / MM);
    const erx = effectiveRadius * MM;

    const silhouette = Math.acos(effectiveRadius / (FOCAL_LENGTH + effectiveRadius));
    const focal = FOCAL_LENGTH * MM;

    function project(angle: number) {
      if (angle <= 0) return { y: 0, scale: 1 };
      const pose = rollerPose(effectiveRadius * angle, 0, effectiveRadius);
      const scale = focal / (focal - pose.z * MM);
      return { y: pose.y * MM * scale, scale };
    }

    function makeSlice(overlay: HTMLDivElement): Slice {
      const element = document.createElement('div');
      element.className = 'hoja-roller-strip';
      const print = snapshot!.cloneNode(true) as HTMLElement;
      print.classList.add('hoja-roller-impression');
      print.style.left = `${paperLeft}px`;
      print.style.right = 'auto';
      element.append(print);
      overlay.append(element);
      return { element, print };
    }

    function paintChrome(topAngle: number, bottomAngle: number, w: number, flatH: number) {
      const h = rx * 2 + flatH;
      const key = `${topAngle}:${bottomAngle}:${w}:${h}`;
      if (key === lastChromeKey) return;
      lastChromeKey = key;
      chrome.replaceChildren();
      if ((!topAngle && !bottomAngle) || w <= 0) return;
      chrome.setAttribute('viewBox', `0 0 ${w} ${h}`);

      const defs = svgEl('defs', {});
      chrome.append(defs);
      function drawEdge(angle: number, bottom: boolean) {
        if (!angle) return;
        const sign = bottom ? 1 : -1;
        const tangent = bottom ? rx + flatH : rx;
        const id = shadowId + (bottom ? '-b' : '-t');
        const shadow = svgEl('linearGradient', { id, x1: 0, y1: bottom ? 0 : 1, x2: 0, y2: bottom ? 1 : 0 });
        shadow.append(
          svgEl('stop', { offset: 0, 'stop-color': INK.navy, 'stop-opacity': .28 }),
          svgEl('stop', { offset: 1, 'stop-color': INK.navy, 'stop-opacity': 0 }),
        );
        defs.append(shadow);

        const rim = project(angle);
        const rimY = tangent + sign * rim.y;
        const rimInset = w * (1 - rim.scale) / 2;
        const surfaceId = id + '-surface';
        const surface = svgEl('linearGradient', {
          id: surfaceId, gradientUnits: 'userSpaceOnUse', x1: 0, x2: 0, y1: tangent, y2: rimY,
        });
        const left = [];
        const right = [];
        const stepSize = silhouette / SLICES;
        const count = Math.ceil(angle / stepSize);
        for (let step = 0; step <= count; step++) {
          const theta = Math.min(angle, step * stepSize);
          const { y, scale } = project(theta);
          const inset = w * (1 - scale) / 2;
          left.push(`${inset},${tangent + sign * y}`);
          right.push(`${w - inset},${tangent + sign * y}`);
          const normal = { x: 0, y: sign * Math.sin(theta), z: Math.cos(theta) };
          const lit = lambert(normal, lightVector);
          const falloff = Math.max(0, 1 - lit / flatLit);
          const turning = Math.sin(theta) ** 2.6;
          const opacity = (bottom ? .28 : .18) * falloff + (bottom ? .17 : .13) * turning;
          surface.append(svgEl('stop', { offset: y / rim.y, 'stop-color': INK.navy, 'stop-opacity': opacity }));
        }
        defs.append(surface);

        const outline = [...left, ...right.reverse()].join(' ');
        const shade = Math.min(5, Math.max(1, -lx * 8)) * angle / silhouette;
        chrome.append(
          svgEl('rect', { x: rimInset, y: bottom ? rimY : rimY - shade,
            width: w * rim.scale, height: shade, fill: `url(#${id})` }),
          svgEl('polygon', { points: outline, fill: `url(#${surfaceId})`, style: 'mix-blend-mode:multiply' }),
          svgEl('polyline', { points: outline, fill: 'none',
            stroke: INK.navy, 'stroke-opacity': bottom ? .33 : .23, 'stroke-width': 1 }),
        );
      }
      drawEdge(topAngle, false);
      drawEdge(bottomAngle, true);
    }

    function paint() {
      frame = 0;
      const offset = scrolling.scrollTop;
      const flatHeight = scrolling.clientHeight;
      const max = Math.max(0, scrolling.scrollHeight - flatHeight);
      const value = max ? offset / max : 0;
      if (value !== lastProgress) {
        lastProgress = value;
        progress.current?.(value);
      }
      const curved = erx > 0 && !reduced.matches && visible && snapshot;
      const topAngle = curved && offset > .5 ? Math.min(silhouette, offset / erx) : 0;
      const bottomAngle = curved && max - offset > .5 ? Math.min(silhouette, (max - offset) / erx) : 0;
      region.toggleAttribute('data-roller-top', topAngle > 0);
      region.toggleAttribute('data-roller-bottom', bottomAngle > 0);

      function paintEdge({ overlay, slices }: typeof top, angle: number, bottom: boolean) {
        const sign = bottom ? 1 : -1;
        const flatEdge = bottom ? flatHeight : 0;
        const tangent = rx + flatEdge;
        // Project each narrow chord as a trapezoid. Adjacent chords share
        // both endpoints, so the curve carries the same strokes and spacing
        // continuously across the boundaries between slices.
        const step = silhouette / SLICES;
        const count = Math.ceil(angle / step);
        for (let k = 0; k < count; k++) {
          const t0 = k * step;
          const t1 = Math.min(angle, t0 + step);
          const near = project(t0), far = project(t1);
          const first = bottom ? near : far;
          const last = bottom ? far : near;
          const arcH = erx * (t1 - t0);
          const y0 = tangent + sign * first.y;
          const y1 = tangent + sign * last.y;
          const q0 = 1 / first.scale;
          const q1 = 1 / last.scale;
          const ySlope = (q1 * y1 - q0 * y0) / arcH;
          const qSlope = (q1 - q0) / arcH;
          const arcTop = offset + flatEdge + sign * erx * (bottom ? t0 : t1);
          const bleed = (bottom ? k < count - 1 : k > 0) ? SLICE_PAD : 0;

          const slice = slices[k] ?? (slices[k] = makeSlice(overlay));
          slice.element.hidden = false;
          slice.element.style.height = `${arcH + bleed}px`;
          slice.element.style.transformOrigin = '50% 0';
          slice.element.style.transform = `matrix3d(1,0,0,0,0,${ySlope},0,${qSlope},0,0,1,0,0,${q0 * y0},0,${q0})`;
          slice.print.style.top = `${-arcTop}px`;
        }
        for (let k = count; k < slices.length; k++) slices[k].element.hidden = true;
      }

      paintEdge(top, topAngle, false);
      paintEdge(bottom, bottomAngle, true);
      paintChrome(topAngle, bottomAngle, region.clientWidth, flatHeight);
    }

    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(paint);
    };

    let measureFrame = 0;
    const queueMeasure = () => {
      measured = false;
      if (disposed || measureFrame || !visible) return;
      measureFrame = requestAnimationFrame(() => {
        measureFrame = 0;
        if (!visible) return;
        paperLeft = paper.offsetLeft;
        const overflows = paper.offsetHeight > scrolling.clientHeight;
        if (!reduced.matches && erx > 0 && overflows && measureLines(paper).length) {
          const clone = paper.cloneNode(true) as HTMLElement;
          clone.querySelectorAll('[id]').forEach((element) => element.removeAttribute('id'));
          clone.querySelectorAll('[data-reprint-copy], .hf-prose-copy').forEach((element) => element.remove());
          // Ensure prose text is fully visible inside curved impressions even if a reprint animation ran.
          clone.querySelectorAll<HTMLElement>('.hf-prose-text, [data-ink-line]').forEach((el) => {
            el.style.opacity = '';
            el.style.transform = '';
          });
          copyPrintMetrics(paper, clone);
          snapshot = clone;
        } else {
          snapshot = null;
        }
        for (const edge of [top, bottom]) {
          edge.overlay.replaceChildren();
          edge.slices.length = 0;
        }
        lastChromeKey = '';
        measured = true;
        schedule();
      });
    };

    function stopMomentum() {
      cancelAnimationFrame(momentum);
      momentum = 0;
    }
    function wheel(event: WheelEvent) {
      stopMomentum();
      if (scrolling.contains(event.target as Node) || event.ctrlKey) return;
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? scrolling.clientHeight : 1;
      const target = Math.max(0, Math.min(scrolling.scrollHeight - scrolling.clientHeight, scrolling.scrollTop + event.deltaY * unit));
      if (target === scrolling.scrollTop) return;
      event.preventDefault();
      scrolling.scrollTop = target;
    }
    function down(event: PointerEvent) {
      if (event.pointerType !== 'mouse' || event.button > 1 || grab) return;
      const target = event.target as HTMLElement;
      if (!(event.altKey || event.button === 1 || target === region || target === scrolling
        || target.closest('.hoja-roller-grip'))) return;
      stopMomentum();
      event.preventDefault();
      region.setPointerCapture(event.pointerId);
      region.setAttribute('data-roller-grabbing', '');
      grab = { id: event.pointerId, y: event.clientY, time: event.timeStamp, velocity: 0 };
    }
    function move(event: PointerEvent) {
      if (grab?.id !== event.pointerId) return;
      const scale = region.getBoundingClientRect().height / region.offsetHeight || 1;
      const delta = (grab.y - event.clientY) / scale;
      scrolling.scrollTop += delta;
      const dt = Math.max(8, event.timeStamp - grab.time);
      grab = { id: grab.id, y: event.clientY, time: event.timeStamp,
        velocity: 0.35 * grab.velocity + 0.65 * delta / dt };
    }
    function release(event: PointerEvent) {
      if (grab?.id !== event.pointerId) return;
      let velocity = Math.max(-3, Math.min(3, grab.velocity * Math.exp(-(event.timeStamp - grab.time) / 55)));
      grab = null;
      region.removeAttribute('data-roller-grabbing');
      if (event.type !== 'pointerup' || reduced.matches) return;
      let previous = performance.now();
      let position = scrolling.scrollTop;
      const coast = (time: number) => {
        const dt = Math.min(34, time - previous);
        previous = time;
        const next = velocity * Math.exp(-dt / 140);
        position += (velocity - next) * 140;
        velocity = next;
        const max = scrolling.scrollHeight - scrolling.clientHeight;
        scrolling.scrollTop = position;
        if (visible && position >= 0 && position <= max && Math.abs(velocity) > 0.01) {
          momentum = requestAnimationFrame(coast);
        }
      };
      momentum = requestAnimationFrame(coast);
    }
    function key(event: KeyboardEvent) {
      if (event.target !== scrolling) return;
      const page = Math.max(1, scrolling.clientHeight * 0.9);
      const delta = { PageUp: -page, PageDown: page, ' ': event.shiftKey ? -page : page,
        ArrowUp: -32, ArrowDown: 32 }[event.key];
      if (delta === undefined && event.key !== 'Home' && event.key !== 'End') return;
      event.preventDefault();
      stopMomentum();
      scrolling.scrollTop = delta !== undefined ? scrolling.scrollTop + delta
        : event.key === 'Home' ? 0 : scrolling.scrollHeight;
    }

    const resize = new ResizeObserver(queueMeasure);
    resize.observe(scrolling);
    resize.observe(paper);
    const mutations = new MutationObserver((records) => {
      const ignoredOnly = records.every((record) => {
        const target = record.target instanceof Element ? record.target : record.target.parentElement;
        if (target?.closest('[data-reprint-copy], .hf-prose-copy')) return true;
        if (record.type === 'childList') {
          const touched = [...record.addedNodes, ...record.removedNodes];
          return touched.length > 0 && touched.every((node) =>
            node instanceof Element && (node.hasAttribute('data-reprint-copy') || node.classList.contains('hf-prose-copy')));
        }
        return false;
      });
      if (!ignoredOnly) queueMeasure();
    });
    mutations.observe(paper, { childList: true, characterData: true, subtree: true, attributes: true });
    const visibility = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (!visible) stopMomentum();
      if (visible && !measured) queueMeasure();
      schedule();
    });
    visibility.observe(region);
    document.fonts.addEventListener('loadingdone', queueMeasure);
    void document.fonts.ready.then(queueMeasure);
    reduced.addEventListener('change', queueMeasure);
    scrolling.addEventListener('scroll', schedule, { passive: true });
    scrolling.addEventListener('keydown', key);
    region.addEventListener('wheel', wheel, { passive: false });
    region.addEventListener('pointerdown', down);
    region.addEventListener('pointermove', move);
    region.addEventListener('pointerup', release);
    region.addEventListener('pointercancel', release);
    region.addEventListener('lostpointercapture', release);
    queueMeasure();

    return () => {
      disposed = true;
      cancelAnimationFrame(measureFrame);
      cancelAnimationFrame(frame);
      stopMomentum();
      resize.disconnect();
      mutations.disconnect();
      visibility.disconnect();
      document.fonts.removeEventListener('loadingdone', queueMeasure);
      reduced.removeEventListener('change', queueMeasure);
      scrolling.removeEventListener('scroll', schedule);
      scrolling.removeEventListener('keydown', key);
      region.removeEventListener('wheel', wheel);
      region.removeEventListener('pointerdown', down);
      region.removeEventListener('pointermove', move);
      region.removeEventListener('pointerup', release);
      region.removeEventListener('pointercancel', release);
      region.removeEventListener('lostpointercapture', release);
      top.overlay.replaceChildren();
      bottom.overlay.replaceChildren();
      chrome.replaceChildren();
    };
  }, [radius, rx, lx, ly, lz, shadowId]);

  return (
    <div className="hoja-roller" ref={root} lang={lang}
      style={{ height: heightMm * MM, '--roller-radius': `${rx}px` } as React.CSSProperties}>
      <div className="hoja-roller-viewport" ref={viewport} tabIndex={0} role="region"
        aria-label={label ?? (lang === 'es' ? 'Columna de lectura' : 'Reading column')}>
        <div ref={source} className="hoja-roller-print">{children}</div>
      </div>
      <div className="hoja-roller-edges" aria-hidden="true" inert>
        <div ref={topCopies} className="hoja-roller-optics hoja-roller-optics-top"
          style={{ perspective: 'none', background: 'none' }} />
        <div ref={bottomCopies} className="hoja-roller-optics hoja-roller-optics-bottom"
          style={{ perspective: 'none', background: 'none' }} />
        <svg ref={chromeRef} className="hoja-roller-chrome"
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }} />
      </div>
      <div className="hoja-roller-grip" aria-hidden="true" title={lang === 'es' ? 'Arrastrar para desplazar' : 'Drag to scroll'} />
    </div>
  );
}
