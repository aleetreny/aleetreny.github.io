import '../petri/instrument.css';
import { useEffect, useRef, useState } from 'react';
import { tx } from '../../i18n';
import { FONT, INK, MM, PAPER, TINT, pt } from '../../tokens';
import { BODY_BOX_SHADOW } from '../kit/shadow';
import { cancelAmbientFrame, requestAmbientFrame } from '../kit/ambientFrames';
import { canvasPainted } from '../kit/canvasPaint';
import type { ObjectProps } from '../types';
import { inkTones } from '../petri/ink';
import { advance, AGENTS, CENTRE, createCulture, GRID, placeFood, RADIUS } from './model';

const FIELD = 54;
const ratio = FIELD / GRID;
const palette = inkTones([PAPER, TINT.selectedSoft, TINT.blueSoft, INK.blue, INK.navy]);
const arrows: Record<string, [number, number]> = { ArrowLeft: [-4, 0], ArrowRight: [4, 0], ArrowUp: [0, -4], ArrowDown: [0, 4] };

export default function Physarum({ lang, active, pxPerMm, reducedMotion }: ObjectProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const model = useRef<ReturnType<typeof createCulture> | null>(null);
  const warmupLeft = useRef(110);
  const [aim, setAim] = useState<[number, number] | null>(null);
  const [revision, redraw] = useState(0);

  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext('2d');
    if (!el || !ctx) return;
    if (!model.current) {
      model.current = createCulture();
      if (reducedMotion) {
        for (let i = 0; i < 110; i += 1) advance(model.current);
        warmupLeft.current = 0;
      } else {
        for (let i = 0; i < 12; i += 1) advance(model.current);
        warmupLeft.current = 98;
      }
    }
    const culture = model.current;
    el.width = el.height = Math.min(2048, Math.max(GRID * 2, Math.round(FIELD * Math.max(4, pxPerMm * window.devicePixelRatio))));
    const source = document.createElement('canvas');
    source.width = source.height = GRID;
    const sourceCtx = source.getContext('2d')!;
    const image = sourceCtx.createImageData(GRID, GRID);
    const scale = el.width / GRID;
    const draw = () => {
      const data = image.data;
      for (let i = 0, p = 0; i < culture.trail.length; i += 1, p += 4) {
        const [r, g, b] = palette[Math.max(0, Math.min(255, Math.round(culture.trail[i] * 350 - 13)))];
        data[p] = r;
        data[p + 1] = g;
        data[p + 2] = b;
        data[p + 3] = 255;
      }
      sourceCtx.putImageData(image, 0, 0);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(source, 0, 0, el.width, el.height);
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.lineWidth = 0.25 / ratio;
      for (const [index, food] of culture.food.entries()) {
        ctx.beginPath();
        ctx.arc(food.x, food.y, 1.45, 0, Math.PI * 2);
        ctx.fillStyle = index === culture.food.length - 1 ? INK.lime : PAPER;
        ctx.fill();
        ctx.strokeStyle = INK.navy;
        ctx.stroke();
      }
      canvasPainted(el);
    };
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
      const batch = Math.min(active ? 12 : 8, warmupLeft.current);
      for (let i = 0; i < batch; i += 1) advance(culture);
      warmupLeft.current -= batch;
      if (warmupLeft.current === 0 || (active && warmupLeft.current % 24 < 12)) draw();
      scheduleWarmup();
    };
    scheduleWarmup();
    if (!active || reducedMotion || !revision) return cancelWarmup;
    let id = 0;
    let samples = 0;
    let sum = 0;
    const tick = () => {
      const start = performance.now();
      advance(culture);
      advance(culture);
      draw();
      sum += performance.now() - start;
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
  }, [active, pxPerMm, reducedMotion, revision]);

  function drop(x: number, y: number) {
    const culture = model.current;
    if (!active || !culture || !placeFood(culture, x, y)) return;
    if (reducedMotion) for (let i = 0; i < 26; i += 1) advance(culture);
    redraw((value) => value + 1);
  }

  return (
    <div style={{ position: 'relative', width: 60 * MM, height: 60 * MM, borderRadius: '50%', boxShadow: BODY_BOX_SHADOW }}>
      <svg width={60 * MM} height={60 * MM} viewBox="0 0 60 60" style={{ display: 'block' }} aria-hidden="true">
        <circle cx="30" cy="30" r="29.875" fill={TINT.paperSoft} stroke={INK.navy} strokeWidth=".25" />
        <circle cx="30" cy="30" r="28.85" fill={PAPER} stroke={INK.navy} strokeWidth=".25" />
        <circle cx="30" cy="30" r="27.25" fill={TINT.fieldLine} stroke={INK.navy} strokeWidth=".25" />
      </svg>
      <button className="science-focus"
        type="button" data-nodrag data-action="food"
        aria-label={tx({ es: 'Depositar alimento. Usa las flechas para elegir el punto.', en: 'Place food. Use the arrow keys to aim.' }, lang)}
        onPointerDown={(event) => { event.stopPropagation(); setAim(null); }}
        onBlur={() => setAim(null)}
        onKeyDown={(event) => {
          const delta = arrows[event.key];
          if (!delta) return;
          event.preventDefault();
          event.stopPropagation();
          const [x, y] = aim ?? [CENTRE, CENTRE];
          const nextX = x + delta[0], nextY = y + delta[1];
          if (Math.hypot(nextX - CENTRE, nextY - CENTRE) < RADIUS - 1) setAim([nextX, nextY]);
        }}
        onClick={(event) => {
          const box = event.currentTarget.getBoundingClientRect();
          if (event.detail) drop((event.clientX - box.left) / box.width * GRID, (event.clientY - box.top) / box.height * GRID);
          else drop(...(aim ?? [CENTRE, CENTRE]));
        }}
        style={{ position: 'absolute', inset: 3 * MM, border: 0, padding: 0, borderRadius: '50%', overflow: 'hidden', background: PAPER, cursor: 'crosshair' }}
      >
        <canvas ref={canvas} aria-hidden="true" style={{ width: '100%', height: '100%', display: 'block' }} />
      </button>
      <svg width={60 * MM} height={60 * MM} viewBox="0 0 60 60" aria-hidden="true" style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
        <path d="M 2 29 A 28 28 0 0 1 23 2.9" stroke={PAPER} strokeWidth=".25" fill="none" />
        <rect x="17" y="45" width="26" height="10" fill={PAPER} stroke={INK.navy} strokeWidth=".25" />
        <text x="30" y="48.8" fontFamily={FONT.text} fontSize={pt(7.5)} fontStyle="italic" textAnchor="middle" fill={INK.navy}>P. polycephalum</text>
        <text x="30" y="52.6" fontFamily={FONT.code} fontSize={pt(5.5)} textAnchor="middle" fill={TINT.muted}>{AGENTS} {tx({ es: 'agentes', en: 'agents' }, lang)}</text>
        {aim && <path transform={`translate(${3 + aim[0] * ratio} ${3 + aim[1] * ratio})`} d="M-2 0h4 M0-2v4" stroke={INK.navy} strokeWidth=".25" />}
      </svg>
    </div>
  );
}
