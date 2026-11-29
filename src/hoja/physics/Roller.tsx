import { useLayoutEffect, useRef, type ReactNode } from 'react';
import type { Lang } from '../i18n';
import { INK, LIGHT, MM } from '../tokens';
import { lambert, type Vector } from './geometry';
import { measureLines, type LineBox } from './measureLines';
import { firstLineAfter, rollerPose } from './rollerMath';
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

type Strip = { element: HTMLDivElement; print: HTMLElement; shade: HTMLDivElement };
type Grab = { id: number; y: number; time: number; velocity: number };
const quarter = Math.PI / 2;

/** Size the parent as you would a plain scrolling column. The original
 * children remain in the focusable native scroller, including at zoom. */
export function Roller({ heightMm, radiusMm, onProgress, children, lang = 'es', label, light = LIGHT }: RollerProps) {
  const root = useRef<HTMLDivElement>(null);
  const source = useRef<HTMLDivElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const topCopies = useRef<HTMLDivElement>(null);
  const bottomCopies = useRef<HTMLDivElement>(null);
  const progress = useRef(onProgress);
  const radius = Math.max(0, Math.min(radiusMm, heightMm / 2 - 1));
  const rx = radius * MM;
  const { x: lx, y: ly, z: lz } = light;

  useLayoutEffect(() => { progress.current = onProgress; }, [onProgress]);

  useLayoutEffect(() => {
    const region = root.current!;
    const scrolling = viewport.current!;
    const paper = source.current!;
    const top = { overlay: topCopies.current!, strips: [] as Strip[] };
    const bottom = { overlay: bottomCopies.current!, strips: [] as Strip[] };
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const lightVector = { x: lx, y: ly, z: lz };
    let snapshot: HTMLElement | null = null;
    let boxes: LineBox[] = [];
    let measured = false;
    let frame = 0;
    let momentum = 0;
    let visible = true;
    let grab: Grab | null = null;
    let lastProgress = -1;

    function makeStrip(overlay: HTMLDivElement): Strip {
      const element = document.createElement('div');
      element.className = 'hoja-roller-strip';
      const print = snapshot!.cloneNode(true) as HTMLElement;
      print.classList.add('hoja-roller-impression');
      const shade = document.createElement('div');
      shade.className = 'hoja-fold-layer';
      shade.style.background = INK.navy;
      element.append(print, shade);
      overlay.append(element);
      return { element, print, shade };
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
      const curved = rx > 0 && !reduced.matches && visible;
      region.toggleAttribute('data-roller-top', curved && offset > 0.5);
      region.toggleAttribute('data-roller-bottom', curved && offset < max - 0.5);
      const extent = quarter * rx;
      const overscan = boxes.length ? boxes[0].bottom - boxes[0].top + 48 : 0;

      function paintEdge({ overlay, strips }: typeof top, start: number, end: number) {
        let count = 0;
        if (curved && snapshot) {
          for (let i = firstLineAfter(boxes, start); i < boxes.length && boxes[i].center < end; i++) {
            const box = boxes[i];
            const pose = rollerPose((box.center - offset) / MM, flatHeight / MM, radius);
            if (pose.turned >= quarter) continue;
            const strip = strips[count] ?? (strips[count] = makeStrip(overlay));
            const height = box.bottom - box.top;
            const y = rx + pose.y * MM - (box.center - box.top);
            strip.element.style.cssText = `height:${height}px;transform:translate3d(0,${y}px,${pose.z * MM}px) rotateX(${pose.rotate}rad)`;
            strip.print.style.top = `${-box.top}px`;
            const normal = { x: 0, y: -Math.sin(pose.rotate), z: Math.cos(pose.rotate) };
            strip.shade.style.opacity = String(0.22 * (1 - lambert(normal, lightVector)));
            count++;
          }
        }
        for (let i = 0; i < strips.length; i++) {
          const hidden = i >= count;
          if (strips[i].element.hidden !== hidden) strips[i].element.hidden = hidden;
        }
      }
      // Include the adjoining flat line if it straddles a tangency.
      paintEdge(top, Math.max(0, offset - extent), offset > 0.5 ? offset + overscan : 0);
      paintEdge(bottom, offset + flatHeight - overscan, offset < max - 0.5 ? offset + flatHeight + extent : 0);
    }

    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(paint);
    };

    let measureFrame = 0;
    const queueMeasure = () => {
      measured = false;
      if (measureFrame || !visible) return;
      measureFrame = requestAnimationFrame(() => {
        measureFrame = 0;
        if (!visible) return;
        boxes = !reduced.matches && rx > 0 ? measureLines(paper) : [];
        snapshot = boxes.length ? paper.cloneNode(true) as HTMLElement : null;
        // Only the original DOM participates in focus, selection and document
        // links. The curved impressions are paint, with no duplicate IDs.
        snapshot?.querySelectorAll('[id]').forEach((element) => element.removeAttribute('id'));
        for (const edge of [top, bottom]) {
          edge.overlay.replaceChildren();
          edge.strips.length = 0;
        }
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
    const mutations = new MutationObserver(queueMeasure);
    mutations.observe(paper, { childList: true, characterData: true, subtree: true, attributes: true });
    const visibility = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (!visible) stopMomentum();
      if (visible && !measured) queueMeasure();
      schedule();
    });
    visibility.observe(region);
    document.fonts.addEventListener('loadingdone', queueMeasure);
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
    };
  }, [radius, rx, lx, ly, lz]);

  return (
    <div className="hoja-roller" ref={root} lang={lang}
      style={{ height: heightMm * MM, '--roller-radius': `${rx}px` } as React.CSSProperties}>
      <div className="hoja-roller-viewport" ref={viewport} tabIndex={0} role="region"
        aria-label={label ?? (lang === 'es' ? 'Columna de lectura' : 'Reading column')}>
        <div ref={source} className="hoja-roller-print">{children}</div>
      </div>
      <div className="hoja-roller-edges" aria-hidden="true" inert>
        <div ref={topCopies} className="hoja-roller-optics hoja-roller-optics-top" />
        <div ref={bottomCopies} className="hoja-roller-optics hoja-roller-optics-bottom" />
      </div>
      <div className="hoja-roller-grip" aria-hidden="true" title={lang === 'es' ? 'Arrastrar para desplazar' : 'Drag to scroll'} />
    </div>
  );
}
