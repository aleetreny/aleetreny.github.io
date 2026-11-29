import { useEffect, useRef, useState } from 'react';
import { tx } from '../../i18n';
import { FONT, INK, MM, PAPER, TINT, pt } from '../../tokens';
import { BODY_SHADOW_FILTER } from '../kit/shadow';
import type { ObjectProps } from '../types';
import { advance, createField, INITIAL_REGIME, inoculate, N, REGIMES } from './model';

const DISH = 90;
const FIELD = 82;
const PRINT_GRID = N * 2;
const arrows: Record<string, [number, number]> = { ArrowLeft: [-4, 0], ArrowRight: [4, 0], ArrowUp: [0, -4], ArrowDown: [0, 4] };
const MAP = { w: 45, h: 22, x: 22.5, y: 61 };
const px = (k: number) => 6 + (k - 0.038) / 0.028 * 32;
const py = (f: number) => 15.5 - (f - 0.006) / 0.06 * 13;
const tones = [PAPER, TINT.selectedSoft, TINT.blueSoft, INK.blue, TINT.blueHover].map(
  (c) => [1, 3, 5].map((start) => parseInt(c.slice(start, start + 2), 16)),
);
const measure = { fontFamily: FONT.code, fontSize: pt(6) * MM, lineHeight: 1 };

export default function Petri({ active, lang, pxPerMm, reducedMotion }: ObjectProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const model = useRef<ReturnType<typeof createField> | null>(null);
  const [selected, setSelected] = useState(INITIAL_REGIME);
  const [aim, setAim] = useState<[number, number] | null>(null);
  const [revision, redraw] = useState(0);
  const [running, setRunning] = useState(false);
  const regime = REGIMES[selected];

  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext('2d');
    if (!el || !ctx) return;
    if (!model.current) {
      model.current = createField();
      advance(model.current, REGIMES[INITIAL_REGIME], 620);
    }
    const field = model.current;
    el.width = el.height = Math.min(1024, Math.max(N, Math.round(FIELD * pxPerMm * window.devicePixelRatio)));
    const source = document.createElement('canvas');
    source.width = source.height = PRINT_GRID;
    const ink = source.getContext('2d')!;
    const image = ink.createImageData(PRINT_GRID, PRINT_GRID);
    function draw() {
      if (!ctx || !el) return;
      const data = image.data;
      // Bilinearly sample the chemical field before separating the ink
      // levels, preserving sharp contours without enlarging the solver grid.
      for (let y = 0, p = 0; y < PRINT_GRID; y += 1) {
        const y0 = y >> 1;
        const a = y0 * N, b = Math.min(N - 1, y0 + 1) * N;
        const ty = 0.5 * (y & 1);
        for (let x = 0; x < PRINT_GRID; x += 1, p += 4) {
          const x0 = x >> 1;
          const x1 = Math.min(N - 1, x0 + 1);
          const fraction = 0.5 * (x & 1);
          const top = field.v[a + x0] * (1 - fraction) + field.v[a + x1] * fraction;
          const bottom = field.v[b + x0] * (1 - fraction) + field.v[b + x1] * fraction;
          const v = top * (1 - ty) + bottom * ty;
          const [r, g, bInk] = tones[Math.min(tones.length - 1, Math.floor(v * 12))];
          data[p] = r;
          data[p + 1] = g;
          data[p + 2] = bInk;
          data[p + 3] = 255;
        }
      }
      ink.putImageData(image, 0, 0);
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(source, 0, 0, el.width, el.height);
    }
    draw();
    if (!active || reducedMotion || !running) return;
    let id = 0;
    let samples = 0;
    let sum = 0;
    const tick = () => {
      const now = performance.now();
      advance(field, regime, 6);
      draw();
      sum += performance.now() - now;
      if (++samples === 30) {
        el.dataset.frameMs = (sum / samples).toFixed(3);
        sum = samples = 0;
      }
      id = requestAnimationFrame(tick);
    };
    const observer = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(id);
      if (entry.isIntersecting) id = requestAnimationFrame(tick);
    });
    observer.observe(el);
    return () => { observer.disconnect(); cancelAnimationFrame(id); };
  }, [active, pxPerMm, reducedMotion, regime, revision, running]);

  function activate(index: number, point?: [number, number]) {
    const field = model.current;
    if (!field || !active) return;
    if (point) inoculate(field, ...point);
    if (reducedMotion) advance(field, REGIMES[index], 54);
    setSelected(index);
    setRunning(true);
    redraw((value) => value + 1);
  }

  return (
    <div style={{ width: DISH * MM, height: DISH * MM, position: 'relative', filter: BODY_SHADOW_FILTER }}>
      <svg viewBox="0 0 90 90" width={DISH * MM} height={DISH * MM} aria-hidden="true">
        <circle cx="45" cy="45" r="44.875" fill={TINT.paperSoft} stroke={INK.navy} strokeWidth=".25" />
        <circle cx="45" cy="45" r="43.4" fill={PAPER} stroke={INK.navy} strokeWidth=".25" />
        <circle cx="45" cy="45" r="41.3" fill={TINT.fieldLine} stroke={INK.navy} strokeWidth=".25" />
      </svg>
      <button
        type="button" data-nodrag data-action="reagent"
        aria-label={tx({ es: 'Depositar reactivo. Usa las flechas para elegir el punto.', en: 'Add reagent. Use arrow keys to aim.' }, lang)}
        onPointerDown={(event) => { event.stopPropagation(); setAim(null); }}
        onBlur={() => setAim(null)}
        onKeyDown={(event) => {
          const delta = arrows[event.key];
          if (!delta) return;
          event.preventDefault();
          event.stopPropagation();
          const [x, y] = aim ?? [N / 2, N / 2];
          const nextX = x + delta[0], nextY = y + delta[1];
          if (Math.hypot(nextX - N / 2, nextY - N / 2) < N / 2 - 3) setAim([nextX, nextY]);
        }}
        onClick={(event) => {
          const box = event.currentTarget.getBoundingClientRect();
          activate(selected, event.detail ? [
            (event.clientX - box.left) / box.width * N,
            (event.clientY - box.top) / box.height * N,
          ] : (aim ?? [N / 2, N / 2]));
        }}
        style={{ position: 'absolute', inset: 4 * MM, border: 0, padding: 0, borderRadius: '50%', overflow: 'hidden', background: PAPER, cursor: 'crosshair' }}
      >
        <canvas ref={canvas} aria-hidden="true" style={{ display: 'block', width: '100%', height: '100%' }} />
      </button>
      <svg viewBox="0 0 90 90" width={DISH * MM} height={DISH * MM} aria-hidden="true" style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
        <path d="M 3.3 43 A 41.8 41.8 0 0 1 35 4.4" fill="none" stroke={PAPER} strokeWidth=".28" />
        <path d="M 7.5 31 A 40 40 0 0 1 31 7.5" fill="none" stroke={PAPER} strokeWidth=".25" />
        <rect x="31" y="7.5" width="28" height="5" fill={PAPER} stroke={TINT.fieldLine} strokeWidth=".25" />
        <text x="45" y="10.8" textAnchor="middle" fill={INK.navy} fontSize={pt(6)} fontFamily={FONT.code}>S1·01  /  GRAY–SCOTT</text>
        {aim && <path transform={`translate(${4 + aim[0] * FIELD / N} ${4 + aim[1] * FIELD / N})`} d="M-2 0h4 M0-2v4" stroke={INK.navy} strokeWidth=".25" />}
      </svg>
      <div
        role="group" aria-label={tx({ es: 'Mapa de Pearson. Seleccionar régimen', en: 'Pearson map. Select a regime' }, lang)}
        style={{ position: 'absolute', left: MAP.x * MM, top: MAP.y * MM, width: MAP.w * MM, height: MAP.h * MM, background: PAPER, border: `${0.25 * MM}px solid ${INK.navy}` }}
      >
        <svg viewBox={`0 0 ${MAP.w} ${MAP.h}`} width="100%" height="100%" aria-hidden="true">
          <path d="M4 2 V17.5 H41 M4 8 H41 M16 2 V17.5 M28 2 V17.5" fill="none" stroke={TINT.fieldLine} strokeWidth=".25" />
          <path d="M4 2 V17.5 H41" fill="none" stroke={INK.navy} strokeWidth=".25" />
          <g fill={INK.navy} fontFamily={FONT.code} fontSize={pt(6)}>
            <text x="1.2" y="4">F</text><text x="42" y="17.5">k</text>
            <text x="22.5" y="20.5" textAnchor="middle">F {regime.f.toFixed(3)}  ·  k {regime.k.toFixed(3)}</text>
          </g>
        </svg>
        {REGIMES.map(({ code, f, k }, i) => (
          <button
            key={code} type="button" data-nodrag data-regime={code}
            aria-label={`${code} · F ${f.toFixed(3)} · k ${k.toFixed(3)}`}
            aria-pressed={selected === i}
            onPointerDown={(event) => event.stopPropagation()}
            onClick={() => activate(i)}
            style={{
              ...measure, position: 'absolute', cursor: 'pointer',
              left: px(k) * MM, top: py(f) * MM, transform: 'translate(-50%, -50%)',
              width: 4 * MM, height: 4 * MM, padding: 0, borderRadius: '50%',
              border: `${0.25 * MM}px solid ${INK.navy}`, color: INK.navy,
              background: selected === i ? INK.lime : PAPER,
            }}
          >{code}</button>
        ))}
      </div>
    </div>
  );
}
