import './instrument.css';
import { useEffect, useRef, useState } from 'react';
import { tx } from '../../i18n';
import { FONT, INK, MM, PAPER, TINT, pt } from '../../tokens';
import { BODY_BOX_SHADOW } from '../kit/shadow';
import { cancelAmbientFrame, requestAmbientFrame } from '../kit/ambientFrames';
import { canvasPainted } from '../kit/canvasPaint';
import type { ObjectProps } from '../types';
import { inkTones } from './ink';
import { advance, createField, INITIAL_REGIME, inoculate, N, REGIMES } from './model';

const DISH = 90;
const FIELD = 82;
const arrows: Record<string, [number, number]> = { ArrowLeft: [-4, 0], ArrowRight: [4, 0], ArrowUp: [0, -4], ArrowDown: [0, 4] };
const MAP = { w: 45, h: 22, x: 22.5, y: 61 };
const px = (k: number) => 6 + (k - 0.038) / 0.028 * 32;
const py = (f: number) => 15.5 - (f - 0.006) / 0.06 * 13;
const tones = inkTones([PAPER, TINT.selectedSoft, TINT.blueSoft, INK.blue, INK.navy]);
const measure = { fontFamily: FONT.code, fontSize: pt(6) * MM, lineHeight: 1 };

export default function Petri({ active, lang, pxPerMm, reducedMotion }: ObjectProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const model = useRef<ReturnType<typeof createField> | null>(null);
  const warmupLeft = useRef(620);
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
      if (reducedMotion) {
        advance(model.current, REGIMES[INITIAL_REGIME], 620);
        warmupLeft.current = 0;
      } else {
        advance(model.current, REGIMES[INITIAL_REGIME], 40);
        warmupLeft.current = 580;
      }
    }
    const field = model.current;
    el.width = el.height = Math.min(2048, Math.max(N * 2, Math.round(FIELD * Math.max(4, pxPerMm * window.devicePixelRatio))));
    const source = document.createElement('canvas');
    source.width = source.height = N;
    const ink = source.getContext('2d')!;
    const image = ink.createImageData(N, N);
    function draw() {
      if (!ctx || !el) return;
      const data = image.data;
      for (let i = 0, p = 0; i < field.v.length; i += 1, p += 4) {
        const [r, g, b] = tones[Math.min(255, Math.round(field.v[i] * 710))];
        data[p] = r;
        data[p + 1] = g;
        data[p + 2] = b;
        data[p + 3] = 255;
      }
      ink.putImageData(image, 0, 0);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high'; // bicubic
      ctx.drawImage(source, 0, 0, el.width, el.height);
      canvasPainted(el);
    }
    draw();
    let warmId = 0;
    let warmIdle = 0;
    const ric = window.requestIdleCallback as ((cb: (d: IdleDeadline) => void, opts?: { timeout: number }) => number) | undefined;
    const cic = window.cancelIdleCallback as ((handle: number) => void) | undefined;
    const scheduleWarmup = () => {
      if (warmupLeft.current <= 0) return;
      if (active) {
        warmId = requestAmbientFrame(stepWarmup);
      } else if (typeof ric === 'function') {
        warmIdle = ric(stepWarmup, { timeout: 600 });
      } else {
        warmIdle = window.setTimeout(stepWarmup, 40);
      }
    };
    const cancelWarmup = () => {
      if (warmId) { cancelAmbientFrame(warmId); warmId = 0; }
      if (warmIdle) {
        if (typeof cic === 'function') cic(warmIdle);
        else window.clearTimeout(warmIdle);
        warmIdle = 0;
      }
    };
    const stepWarmup = () => {
      warmId = 0;
      warmIdle = 0;
      if (warmupLeft.current <= 0) return;
      const batch = Math.min(active ? 48 : 28, warmupLeft.current);
      advance(field, REGIMES[INITIAL_REGIME], batch);
      warmupLeft.current -= batch;
      if (warmupLeft.current === 0 || (active && warmupLeft.current % 96 < 48)) draw();
      scheduleWarmup();
    };
    scheduleWarmup();
    if (!active || reducedMotion || !running) return cancelWarmup;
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
      id = requestAmbientFrame(tick);
    };
    const observer = new IntersectionObserver(([entry]) => {
      cancelAmbientFrame(id);
      if (entry.isIntersecting) id = requestAmbientFrame(tick);
    });
    observer.observe(el);
    return () => { observer.disconnect(); cancelAmbientFrame(id); cancelWarmup(); };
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
    <div style={{ width: DISH * MM, height: DISH * MM, position: 'relative', borderRadius: '50%', boxShadow: BODY_BOX_SHADOW }}>
      <svg viewBox="0 0 90 90" width={DISH * MM} height={DISH * MM} style={{ display: 'block' }} aria-hidden="true">
        <circle cx="45" cy="45" r="44.875" fill={TINT.paperSoft} stroke={INK.navy} strokeWidth=".25" />
        <circle cx="45" cy="45" r="43.4" fill={PAPER} stroke={INK.navy} strokeWidth=".25" />
        <circle cx="45" cy="45" r="41.3" fill={TINT.fieldLine} stroke={INK.navy} strokeWidth=".25" />
      </svg>
      <button className="science-focus"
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
        <path d="M 3.3 43 A 41.8 41.8 0 0 1 35 4.4" fill="none" stroke={PAPER} strokeWidth=".25" />
        <path d="M 7.5 31 A 40 40 0 0 1 31 7.5" fill="none" stroke={PAPER} strokeWidth=".25" />
        <rect x="31" y="7.5" width="28" height="5" fill={PAPER} stroke={TINT.fieldLine} strokeWidth=".25" />
        <text x="45" y="10.8" textAnchor="middle" fill={INK.navy} fontSize={pt(6)} fontFamily={FONT.code}>S1·01  /  GRAY–SCOTT</text>
        {aim && <path transform={`translate(${4 + aim[0] * FIELD / N} ${4 + aim[1] * FIELD / N})`} d="M-2 0h4 M0-2v4" stroke={INK.navy} strokeWidth=".25" />}
      </svg>
      <div
        role="group" aria-label={tx({ es: 'Mapa de parámetros Gray–Scott. Seleccionar preajuste', en: 'Gray–Scott parameter map. Select a preset' }, lang)}
        style={{ position: 'absolute', left: MAP.x * MM, top: MAP.y * MM, width: MAP.w * MM, height: MAP.h * MM, background: PAPER, border: `${0.25 * MM}px solid ${INK.navy}` }}
      >
        <svg viewBox={`0 0 ${MAP.w} ${MAP.h}`} width="100%" height="100%" aria-hidden="true">
          <path d="M4 2 V17.5 H41 M4 8 H41 M16 2 V17.5 M28 2 V17.5" fill="none" stroke={TINT.fieldLine} strokeWidth=".25" />
          <path d="M4 2 V17.5 H41" fill="none" stroke={INK.navy} strokeWidth=".25" />
          <g fill={INK.navy} fontFamily={FONT.code} fontSize={pt(6)}>
            <text x="1.2" y="4">F</text><text x="42" y="17.5">k</text>
            <text x="22.5" y="20.5" textAnchor="middle" fill={TINT.muted} fontSize={pt(6)}>F {regime.f.toFixed(3)}  ·  k {regime.k.toFixed(3)}</text>
          </g>
        </svg>
        {REGIMES.map(({ code, f, k }, i) => (
          <button className="science-focus"
            key={code} type="button" data-nodrag data-regime={code}
            aria-label={`${code} · F ${f.toFixed(3)} · k ${k.toFixed(3)}`}
            aria-pressed={selected === i}
            onPointerDown={(event) => event.stopPropagation()}
            onClick={() => activate(i)}
            style={{
              ...measure, position: 'absolute', cursor: 'pointer',
              left: px(k) * MM, top: py(f) * MM, transform: 'translate(-50%, -50%)',
              width: 4.5 * MM, height: 4.5 * MM, padding: 0, border: 0, background: 'transparent',
              display: 'grid', placeItems: 'center', color: INK.navy,
            }}
          >
            <span style={{
              width: 4 * MM, height: 4 * MM, borderRadius: '50%', display: 'grid', placeItems: 'center',
              border: `${0.25 * MM}px solid ${INK.navy}`, background: selected === i ? INK.lime : PAPER,
            }}>{code}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
