import { useLayoutEffect, useRef, type ReactNode } from 'react';
import type { Lang } from '../i18n';
import { INK, LIGHT, MM, PAPER } from '../tokens';
import { lambert, type Vector } from './geometry';
import { measureLines, type LineBox } from './measureLines';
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

type Slice = { element: HTMLDivElement; print: HTMLElement; shade: HTMLDivElement };
type Grab = { id: number; y: number; time: number; velocity: number };

const QUARTER = Math.PI / 2;
const SLICES = 22;
const EDGE_TAPER = 0.024;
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
    let boxes: LineBox[] = [];
    let paperWidth = 0;
    let paperLeft = 0;
    let measured = false;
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

    function syncTypography(target: HTMLElement) {
      const style = getComputedStyle(paper);
      target.style.fontFamily = style.fontFamily;
      target.style.fontSize = style.fontSize;
      target.style.fontWeight = style.fontWeight;
      target.style.fontStyle = style.fontStyle;
      target.style.letterSpacing = style.letterSpacing;
      target.style.wordSpacing = style.wordSpacing;
      target.style.lineHeight = style.lineHeight;
      target.style.fontVariantNumeric = style.fontVariantNumeric;
      target.style.color = style.color;
    }

    function makeSlice(overlay: HTMLDivElement): Slice {
      const element = document.createElement('div');
      element.className = 'hoja-roller-strip';
      const print = snapshot!.cloneNode(true) as HTMLElement;
      print.classList.add('hoja-roller-impression');
      print.style.left = `${paperLeft}px`;
      print.style.right = 'auto';
      print.style.width = `${paperWidth}px`;
      const shade = document.createElement('div');
      shade.className = 'hoja-fold-layer';
      shade.style.background = INK.navy;
      shade.style.mixBlendMode = 'multiply';
      element.append(print, shade);
      overlay.append(element);
      return { element, print, shade };
    }

    function paintChrome(hasTop: boolean, hasBottom: boolean, w: number, flatH: number) {
      const h = rx * 2 + flatH;
      const key = `${hasTop ? 1 : 0}:${hasBottom ? 1 : 0}:${Math.round(w)}:${Math.round(h)}`;
      if (key === lastChromeKey) return;
      lastChromeKey = key;
      chrome.setAttribute('viewBox', `0 0 ${w} ${h}`);
      chrome.replaceChildren();
      if ((!hasTop && !hasBottom) || erx <= 0 || w <= 0) return;

      const defs = svgEl('defs', {});
      const shadowId = `roller-shadow-${Math.round(w)}-${Math.round(h)}`;
      const bottomShadow = svgEl('linearGradient', { id: `${shadowId}-b`, x1: 0, y1: 0, x2: 0, y2: 1 });
      bottomShadow.append(
        svgEl('stop', { offset: '0%', 'stop-color': INK.navy, 'stop-opacity': 0.28 }),
        svgEl('stop', { offset: '100%', 'stop-color': INK.navy, 'stop-opacity': 0 }),
      );
      const topShadow = svgEl('linearGradient', { id: `${shadowId}-t`, x1: 0, y1: 1, x2: 0, y2: 0 });
      topShadow.append(
        svgEl('stop', { offset: '0%', 'stop-color': INK.navy, 'stop-opacity': 0.2 }),
        svgEl('stop', { offset: '100%', 'stop-color': INK.navy, 'stop-opacity': 0 }),
      );
      defs.append(bottomShadow, topShadow);
      chrome.append(defs);

      const drawEdgeChrome = (isBottom: boolean) => {
        const yTan = isBottom ? rx + flatH : rx;
        const dir = isBottom ? 1 : -1;
        const ptsL: string[] = [];
        const ptsR: string[] = [];
        const steps = 18;
        for (let i = 0; i <= steps; i++) {
          const theta = (i / steps) * QUARTER;
          const dx = (w * EDGE_TAPER * (1 - Math.cos(theta))) / 2;
          const y = yTan + dir * erx * Math.sin(theta);
          ptsL.push(`${dx.toFixed(2)},${y.toFixed(2)}`);
          ptsR.push(`${(w - dx).toFixed(2)},${y.toFixed(2)}`);
        }
        const rimInset = (w * EDGE_TAPER) / 2;
        const yRim = yTan + dir * erx;

        // Mask the flat slice corners outside the tapering cylinder contour
        // back to paper white, leaving a subtle directional shadow on the right
        // side (opposite top-left LIGHT) so the curved paper edge reads cleanly
        // both inside bordered panels and directly on a white A4 face.
        const leftWedge = `M -1,${yTan} L ${ptsL.join(' L ')} L -1,${yRim} Z`;
        const rightWedge = `M ${w + 1},${yTan} L ${ptsR.join(' L ')} L ${w + 1},${yRim} Z`;
        chrome.append(
          svgEl('path', { d: leftWedge, fill: PAPER }),
          svgEl('path', { d: rightWedge, fill: PAPER }),
        );
        // Subtle cast shadow peeking from behind the curved right paper edge.
        if (isBottom) {
          const shadowR = ptsR.map((pt, i) => {
            const [px, py] = pt.split(',').map(Number);
            const spread = (i / steps) * 2.5;
            return `${(px + spread).toFixed(2)},${py.toFixed(2)}`;
          });
          chrome.append(
            svgEl('path', {
              d: `M ${ptsR.join(' L ')} L ${shadowR.reverse().join(' L ')} Z`,
              fill: INK.navy,
              opacity: 0.14,
            }),
          );
        }

        // Cast shadow & underside return lip at the 90° horizon rim.
        if (isBottom) {
          const castOffset = Math.max(1.5, -lx * 4);
          chrome.append(
            svgEl('rect', {
              x: rimInset + castOffset * 0.5,
              y: yRim,
              width: Math.max(0, w - rimInset * 2),
              height: Math.max(2, lipPx),
              fill: `url(#${shadowId}-b)`,
            }),
            // Subtle curved underside rim where paper turns beneath itself
            svgEl('line', {
              x1: rimInset,
              y1: yRim,
              x2: w - rimInset,
              y2: yRim,
              stroke: INK.navy,
              'stroke-opacity': 0.32,
              'stroke-width': 0.9,
            }),
          );
        } else {
          chrome.append(
            svgEl('rect', {
              x: rimInset,
              y: 0,
              width: Math.max(0, w - rimInset * 2),
              height: Math.max(1.5, lipPx),
              fill: `url(#${shadowId}-t)`,
            }),
            svgEl('line', {
              x1: rimInset,
              y1: yRim,
              x2: w - rimInset,
              y2: yRim,
              stroke: INK.navy,
              'stroke-opacity': 0.24,
              'stroke-width': 0.85,
            }),
          );
        }

        // Crisp curved left & right paper contour edges going round the cylinder.
        chrome.append(
          svgEl('polyline', {
            points: ptsL.join(' '),
            fill: 'none',
            stroke: INK.navy,
            'stroke-opacity': 0.28,
            'stroke-width': 0.85,
          }),
          svgEl('polyline', {
            points: ptsR.join(' '),
            fill: 'none',
            stroke: INK.navy,
            'stroke-opacity': 0.42,
            'stroke-width': 1,
          }),
        );

        // Minimal drafting tangency ticks at the left & right paper edges.
        const tick = 5;
        chrome.append(
          svgEl('line', {
            x1: 0, y1: yTan, x2: tick, y2: yTan,
            stroke: INK.blue, 'stroke-opacity': 0.45, 'stroke-width': 0.8,
          }),
          svgEl('line', {
            x1: w - tick, y1: yTan, x2: w, y2: yTan,
            stroke: INK.blue, 'stroke-opacity': 0.45, 'stroke-width': 0.8,
          }),
        );
      };

      if (hasTop) drawEdgeChrome(false);
      if (hasBottom) drawEdgeChrome(true);
    }

    function paint() {
      frame = 0;
      const offset = scrolling.scrollTop;
      const flatHeight = scrolling.clientHeight;
      const flatMm = flatHeight / MM;
      const max = Math.max(0, scrolling.scrollHeight - flatHeight);
      const value = max ? offset / max : 0;
      if (value !== lastProgress) {
        lastProgress = value;
        progress.current?.(value);
      }
      const curved = erx > 0 && !reduced.matches && visible && boxes.length > 0;
      const hasTop = curved && offset > 0.5;
      const hasBottom = curved && offset < max - 0.5;
      region.toggleAttribute('data-roller-top', hasTop);
      region.toggleAttribute('data-roller-bottom', hasBottom);

      const dTheta = QUARTER / SLICES;
      const arcH = erx * dTheta;

      function paintEdge(edge: typeof top, active: boolean, isBottom: boolean) {
        const { overlay, slices } = edge;
        if (!active || !snapshot) {
          for (const slice of slices) {
            if (!slice.element.hidden) slice.element.hidden = true;
          }
          return;
        }
        for (let k = 0; k < SLICES; k++) {
          const theta0 = k * dTheta;
          const theta1 = (k + 1) * dTheta;
          const thetaMid = (theta0 + theta1) / 2;
          const s0 = isBottom ? flatMm + effectiveRadius * theta0 : -effectiveRadius * theta0;
          const s1 = isBottom ? flatMm + effectiveRadius * theta1 : -effectiveRadius * theta1;
          const p0 = rollerPose(s0, flatMm, effectiveRadius);
          const p1 = rollerPose(s1, flatMm, effectiveRadius);
          const y0 = rx + p0.y * MM;
          const y1 = rx + p1.y * MM;
          const projH = Math.max(0.25, Math.abs(y1 - y0));
          const scaleY = projH / arcH;
          const sliceH = k < SLICES - 1 ? arcH + SLICE_PAD : arcH;

          const slice = slices[k] ?? (slices[k] = makeSlice(overlay));
          if (slice.element.hidden) slice.element.hidden = false;
          slice.element.style.height = `${sliceH}px`;
          if (isBottom) {
            const arcTop = offset + flatHeight + erx * theta0;
            slice.element.style.transformOrigin = '50% 0%';
            slice.element.style.transform = `translate3d(0,${y0}px,0) scaleY(${scaleY})`;
            slice.print.style.top = `${-arcTop}px`;
          } else {
            const arcBottom = offset - erx * theta0;
            slice.element.style.transformOrigin = '50% 100%';
            slice.element.style.transform = `translate3d(0,${y0 - sliceH}px,0) scaleY(${scaleY})`;
            slice.print.style.top = `${-(arcBottom - sliceH)}px`;
          }

          // Lambert cylindrical shading driven by tokens LIGHT.
          const normal = { x: 0, y: (isBottom ? 1 : -1) * Math.sin(thetaMid), z: Math.cos(thetaMid) };
          const lit = lambert(normal, lightVector);
          const deficit = Math.max(0, (flatLit - lit) / flatLit);
          let shadeOpacity: number;
          if (isBottom) {
            const turnAO = Math.pow(Math.sin(thetaMid), 2.1) * 0.16;
            shadeOpacity = Math.min(0.48, deficit * 0.34 + turnAO);
          } else {
            const pastCrest = Math.max(0, (thetaMid - 0.5) / (QUARTER - 0.5));
            const backTurn = Math.pow(pastCrest, 1.65) * 0.28;
            shadeOpacity = Math.min(0.36, deficit * 0.24 + backTurn);
          }
          slice.shade.style.opacity = shadeOpacity.toFixed(4);
        }
      }

      paintEdge(top, hasTop, false);
      paintEdge(bottom, hasBottom, true);
      paintChrome(hasTop, hasBottom, region.clientWidth, flatHeight);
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
        boxes = !reduced.matches && erx > 0 ? measureLines(paper) : [];
        paperWidth = paper.offsetWidth || scrolling.clientWidth;
        paperLeft = paper.offsetLeft;
        if (boxes.length) {
          const clone = paper.cloneNode(true) as HTMLElement;
          clone.querySelectorAll('[id]').forEach((element) => element.removeAttribute('id'));
          clone.querySelectorAll('[data-reprint-copy], .hf-prose-copy').forEach((element) => element.remove());
          // Ensure prose text is fully visible inside curved impressions even if a reprint animation ran.
          clone.querySelectorAll<HTMLElement>('.hf-prose-text, [data-ink-line]').forEach((el) => {
            el.style.opacity = '';
            el.style.transform = '';
          });
          snapshot = clone;
        } else {
          snapshot = null;
        }
        syncTypography(top.overlay);
        syncTypography(bottom.overlay);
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
  }, [radius, rx, lx, ly, lz]);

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
