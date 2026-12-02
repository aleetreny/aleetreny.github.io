// True-size (148 × 86 mm) Málaga Common Swift (*Apus apus*) wing specimen.
//
// Irregular feathered wing silhouette floating directly over bare table
// (transparent surround + BODY_SHADOW_FILTER). Dragging the wing vertically
// (or using the angle-of-attack slider α) tilts the wing in live airflow:
// laminar streamlines hug the cambered leading edge and shed into rolling
// stall vortices past 15° unless the hinged thumb-feather (Alula) pops open
// to energize the boundary layer. Under UV light, the hidden avian wing
// skeleton (humerus, radius, ulna, carpometacarpus, alular digit) glows lime.

import '../kit/object-style.css';
import './birdwing.css';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type PointerEvent,
} from 'react';
import { bi, tx } from '../../i18n';
import { FONT, INK, MM, PAPER, TINT, pt } from '../../tokens';
import { canvasPainted } from '../kit/canvasPaint';
import { BODY_SHADOW_FILTER } from '../kit/shadow';
import type { ObjectProps } from '../types';
import {
  DEFAULT_ALPHA_DEG,
  MAX_ALPHA_DEG,
  MIN_ALPHA_DEG,
  WING_H,
  WING_W,
  evaluateWingAero,
} from './model';
import { useAwake } from '../kit/useAwake';

const PIVOT_X = 54;
const PIVOT_Y = 39;

/** Draw the sculpted Common Swift feathered wing centered on its aerodynamic pivot. */
function drawFeatheredWing(
  ctx: CanvasRenderingContext2D,
  alulaDeploy: number,
  uv: boolean,
) {
  const fillBody = uv ? '#14265d' : PAPER;
  const fillSoft = uv ? '#1b3478' : TINT.paperSoft;
  const fillCovert = uv ? '#11204f' : TINT.selectedSoft;
  const strokeMain = uv ? PAPER : INK.navy;
  const strokeVane = uv ? TINT.blueSoft : TINT.muted;

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // 1. Primary remiges fanning from wrist (x=8) to sweeping scimitar tip (x=89)
  const primaries: ReadonlyArray<{
    bx: number;
    by: number;
    tx: number;
    ty: number;
    bendY: number;
    w: number;
  }> = [
    { bx: 8, by: -6, tx: 88, ty: -8.5, bendY: -12, w: 3.3 },
    { bx: 6, by: -3.5, tx: 84, ty: -2.2, bendY: -7.5, w: 3.4 },
    { bx: 3, by: -1, tx: 76, ty: 3.5, bendY: -3, w: 3.5 },
    { bx: -1, by: 1, tx: 66, ty: 8.5, bendY: 1, w: 3.5 },
    { bx: -6, by: 2.5, tx: 54, ty: 12.2, bendY: 4.5, w: 3.5 },
    { bx: -12, by: 3.5, tx: 42, ty: 14.8, bendY: 7.5, w: 3.6 },
    { bx: -18, by: 4, tx: 30, ty: 16.5, bendY: 9.5, w: 3.6 },
    { bx: -24, by: 4, tx: 18, ty: 17.5, bendY: 10.5, w: 3.6 },
    { bx: -30, by: 3.5, tx: 6, ty: 17.2, bendY: 11, w: 3.6 },
    { bx: -36, by: 2.5, tx: -6, ty: 16.2, bendY: 10.2, w: 3.6 },
  ];

  // Paint from trailing inner feathers toward leading outer scimitar blade
  for (let i = primaries.length - 1; i >= 0; i -= 1) {
    const f = primaries[i];
    const mx = (f.bx + f.tx) * 0.52;
    const my = f.bendY;
    ctx.beginPath();
    ctx.moveTo(f.bx, f.by - f.w * 0.55);
    ctx.quadraticCurveTo(mx, my - f.w * 0.72, f.tx, f.ty);
    ctx.quadraticCurveTo(mx + 2, my + f.w * 0.9, f.bx, f.by + f.w * 0.85);
    ctx.closePath();
    ctx.fillStyle = i % 2 === 0 ? fillBody : fillSoft;
    ctx.fill();
    ctx.strokeStyle = strokeMain;
    ctx.lineWidth = 0.3;
    ctx.stroke();

    // Central feather rachis (quill shaft)
    ctx.beginPath();
    ctx.moveTo(f.bx, f.by);
    ctx.quadraticCurveTo(mx, my, f.tx - 0.8, f.ty);
    ctx.strokeStyle = strokeVane;
    ctx.lineWidth = 0.24;
    ctx.stroke();
  }

  // 2. Cambered leading-edge wing mantle & median/greater coverts
  ctx.beginPath();
  ctx.moveTo(-40, 2);
  ctx.bezierCurveTo(-36, -13, -12, -16.5, 16, -12.8);
  ctx.bezierCurveTo(38, -10.5, 65, -11.5, 86, -8.8);
  ctx.bezierCurveTo(64, -5.5, 36, -2.5, 12, 2.5);
  ctx.bezierCurveTo(-8, 6.8, -26, 12.2, -38, 12.8);
  ctx.quadraticCurveTo(-43, 8.5, -40, 2);
  ctx.closePath();
  ctx.fillStyle = fillCovert;
  ctx.fill();
  ctx.strokeStyle = strokeMain;
  ctx.lineWidth = 0.38;
  ctx.stroke();

  // Scalloped covert feather rows along leading arch
  ctx.strokeStyle = uv ? TINT.blueSoft : TINT.fieldLine;
  ctx.lineWidth = 0.26;
  ctx.beginPath();
  for (let row = 0; row < 2; row += 1) {
    const yOff = row * 4.2;
    for (let k = 0; k < 8; k += 1) {
      const cx = -32 + k * 10.5;
      const cy = -4.5 + yOff - Math.sin((k / 7) * Math.PI) * 3.8;
      ctx.moveTo(cx - 4.2, cy);
      ctx.quadraticCurveTo(cx, cy + 3.2, cx + 4.8, cy + 0.8);
    }
  }
  ctx.stroke();

  // 3. Hinged leading-edge Alula (thumb-feather winglet!)
  ctx.save();
  ctx.translate(-3, -13.6);
  // Pops upward & forward creating a crisp aerodynamic leading-edge slot when open
  ctx.rotate(-0.1 - alulaDeploy * 0.44);
  ctx.translate(0, -alulaDeploy * 3.1);

  ctx.beginPath();
  ctx.moveTo(-2.5, 1.4);
  ctx.quadraticCurveTo(9, -4.4, 24, -1.6);
  ctx.quadraticCurveTo(11, 2.8, -2.5, 2.5);
  ctx.closePath();
  ctx.fillStyle = alulaDeploy > 0.3 ? INK.lime : fillBody;
  ctx.fill();
  ctx.strokeStyle = strokeMain;
  ctx.lineWidth = 0.36;
  ctx.stroke();

  // Alula quill shaft
  ctx.beginPath();
  ctx.moveTo(-1, 1.4);
  ctx.quadraticCurveTo(10, -1.4, 22.5, -1.4);
  ctx.strokeStyle = alulaDeploy > 0.3 ? INK.navy : INK.blue;
  ctx.lineWidth = 0.28;
  ctx.stroke();
  ctx.restore();

  // 4. UV Mode: Avian skeletal X-ray glowing lime inside the wing!
  if (uv) {
    ctx.save();
    ctx.strokeStyle = INK.lime;
    ctx.fillStyle = INK.lime;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Humerus (shoulder → elbow)
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-37, 4);
    ctx.lineTo(-22, 6.5);
    ctx.stroke();

    // Radius & Ulna (elbow → wrist)
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-22, 6.5);
    ctx.lineTo(-3, -10.5); // ulna
    ctx.moveTo(-21, 3.8);
    ctx.lineTo(-4, -12.4); // radius
    ctx.stroke();

    // Carpometacarpus + Phalanges extending along leading edge
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.moveTo(-3, -11.2);
    ctx.lineTo(24, -9.8);
    ctx.lineTo(49, -9.2);
    ctx.lineTo(66, -8.8);
    ctx.stroke();

    // Alular thumb digit
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(-3, -11.6);
    ctx.lineTo(9, -14.2 - alulaDeploy * 3.8);
    ctx.stroke();

    // Glowing synovial joint pins
    for (const [jx, jy] of [
      [-37, 4],
      [-22, 6.5],
      [-3, -11.2],
      [24, -9.8],
      [49, -9.2],
    ]) {
      ctx.beginPath();
      ctx.arc(jx, jy, 1.45, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  ctx.restore();
}

export default function BirdWing({ lang, active: enabled, pxPerMm, reducedMotion, table }: ObjectProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const readoutRef = useRef<HTMLOutputElement>(null);

  const subscribeLight = useCallback((onChange: () => void) => table.on('light', onChange), [table]);
  const isUv = useSyncExternalStore(subscribeLight, () => table.light) === 'uv';

  const [alphaDeg, setAlphaDeg] = useState(DEFAULT_ALPHA_DEG);
  const [alulaOpen, setAlulaOpen] = useState(false);

  const [onScreen, setOnScreen] = useState(true);
  useEffect(() => {
    const el = rootRef.current;
    if (!el || !enabled) return;
    let intersecting = true;
    const sync = () => setOnScreen(intersecting && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => {
      intersecting = entry.isIntersecting;
      sync();
    });
    observer.observe(el);
    document.addEventListener('visibilitychange', sync);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', sync);
    };
  }, [enabled]);

  const active = enabled && onScreen;
  const awake = useAwake('birdwing', active);

  const alphaTargetRef = useRef(alphaDeg);
  const alphaSmoothRef = useRef(alphaDeg);
  const alulaTargetRef = useRef(0);
  const alulaSmoothRef = useRef(0);
  const uvRef = useRef(isUv);
  const flowTimeRef = useRef(0);
  const dragRef = useRef<{ startY: number; startAlpha: number } | null>(null);

  useEffect(() => {
    alphaTargetRef.current = alphaDeg;
    if (reducedMotion) alphaSmoothRef.current = alphaDeg;
  }, [alphaDeg, reducedMotion]);

  useEffect(() => {
    alulaTargetRef.current = alulaOpen ? 1 : 0;
    if (reducedMotion) alulaSmoothRef.current = alulaOpen ? 1 : 0;
  }, [alulaOpen, reducedMotion]);

  useEffect(() => {
    uvRef.current = isUv;
  }, [isUv]);

  const label = (es: string, en: string) => tx(bi(es, en), lang);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const scale = Math.min(14, Math.max(2.5, pxPerMm * dpr));
    const targetW = Math.round(WING_W * scale);
    const targetH = Math.round(WING_H * scale);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, WING_W, WING_H);

    const uv = uvRef.current;
    const curAlpha = alphaSmoothRef.current;
    const curAlula = alulaSmoothRef.current;
    const aero = evaluateWingAero(curAlpha, curAlula > 0.5);
    const t = flowTimeRef.current;

    // 1. Live airflow streamlines sweeping left-to-right across the wing
    const lines = 9;
    const alphaRad = (curAlpha * Math.PI) / 180;
    const sep = aero.separation;

    ctx.save();
    for (let l = 0; l < lines; l += 1) {
      const yBase = 10 + l * 6.4;
      const isUpper = yBase < PIVOT_Y + 2;
      ctx.beginPath();
      const segs = 34;
      for (let s = 0; s <= segs; s += 1) {
        const u = s / segs;
        const x = 3 + u * (WING_W - 6);
        // Upwash ahead of leading edge, camber acceleration over back, downwash in wake
        const dx = (x - PIVOT_X) / 48;
        const nearWing = Math.exp(-dx * dx * 1.4) * Math.exp(-Math.pow((yBase - PIVOT_Y) / 24, 2));
        let dy = -Math.sin(alphaRad) * nearWing * 13 + (u > 0.45 ? (u - 0.45) * aero.cl * 9.5 : 0);

        // When stalled, upper-surface streamlines detach and ripple into turbulent wake eddies
        if (isUpper && sep > 0.08 && x > 32) {
          const wakeEnv = Math.min(1, (x - 32) / 52) * Math.exp(-Math.pow((yBase - 24) / 16, 2));
          const eddy = Math.sin(x * 0.22 - t * 9.5 + l * 1.1) * 5.8 * sep * wakeEnv;
          dy -= 6.5 * sep * wakeEnv;
          dy += eddy;
        }
        const py = yBase + dy;
        if (s === 0) ctx.moveTo(x, py);
        else ctx.lineTo(x, py);
      }

      const isSlotStream = curAlula > 0.4 && l === 2;
      ctx.strokeStyle = isSlotStream
        ? (uv ? TINT.blueSoft : INK.blue)
        : isUpper && sep > 0.45
          ? uv
            ? INK.lime
            : INK.navy
          : uv
            ? 'rgba(157,180,246,0.55)'
            : 'rgba(12,74,234,0.34)';
      ctx.lineWidth = isSlotStream ? 0.52 : 0.3;
      ctx.setLineDash([2.8, 2.2]);
      ctx.lineDashOffset = -t * 18;
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Separated Kármán stall eddies spinning behind trailing edge when stalled
    if (sep > 0.32) {
      ctx.strokeStyle = uv ? INK.lime : INK.blue;
      ctx.lineWidth = 0.38;
      for (let v = 0; v < 3; v += 1) {
        const prog = (t * 0.85 + v / 3) % 1;
        const vx = 58 + prog * 74;
        const vy = 22 + Math.sin(prog * Math.PI * 2 + v * 2) * 5.5 - v * 1.8;
        const vr = (2.1 + prog * 3.6) * sep;
        const rot = t * 6.5 * (v % 2 === 0 ? 1 : -1);
        ctx.beginPath();
        ctx.arc(vx, vy, vr, rot, rot + Math.PI * 1.45);
        ctx.stroke();
      }
    }
    ctx.restore();

    // 2. Sculptural feathered Swift wing pitched around aerodynamic pivot
    // Positive angle of attack pitches leading edge UP (negative canvas angle since nose is left)
    ctx.save();
    ctx.translate(PIVOT_X, PIVOT_Y);
    ctx.rotate((curAlpha * Math.PI) / 180 * 0.72);
    drawFeatheredWing(ctx, curAlula, uv);
    ctx.restore();

    // 3. Live Lift (L) & Drag (D) aerodynamic force vectors anchored at center of pressure
    const liftLen = Math.max(0, aero.cl * 14.5);
    const dragLen = Math.min(26, aero.cd * 26);
    const ax = PIVOT_X - 6;
    const ay = PIVOT_Y - 2;

    if (liftLen > 1.5) {
      ctx.strokeStyle = uv ? INK.lime : INK.blue;
      ctx.fillStyle = uv ? INK.lime : INK.blue;
      ctx.lineWidth = 0.65;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(ax, ay - liftLen);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(ax, ay - liftLen - 2.1);
      ctx.lineTo(ax - 1.5, ay - liftLen + 0.9);
      ctx.lineTo(ax + 1.5, ay - liftLen + 0.9);
      ctx.closePath();
      ctx.fill();
    }

    if (dragLen > 1) {
      ctx.strokeStyle = uv ? TINT.blueSoft : INK.navy;
      ctx.fillStyle = uv ? TINT.blueSoft : INK.navy;
      ctx.lineWidth = 0.55;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(ax + dragLen, ay);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(ax + dragLen + 1.9, ay);
      ctx.lineTo(ax + dragLen - 0.8, ay - 1.3);
      ctx.lineTo(ax + dragLen - 0.8, ay + 1.3);
      ctx.closePath();
      ctx.fill();
    }

    // Center-of-pressure pin
    ctx.beginPath();
    ctx.arc(ax, ay, 1.25, 0, Math.PI * 2);
    ctx.fillStyle = aero.stalled ? INK.lime : PAPER;
    ctx.fill();
    ctx.strokeStyle = uv ? PAPER : INK.navy;
    ctx.lineWidth = 0.3;
    ctx.stroke();

    if (readoutRef.current) {
      const txt = aero.stalled
        ? `α ${Math.round(curAlpha)}° · ${lang === 'es' ? 'PÉRDIDA' : 'STALL'} · L/D ${aero.ld.toFixed(1)}`
        : `α ${Math.round(curAlpha)}° · Cₗ ${aero.cl.toFixed(2)} · L/D ${aero.ld.toFixed(1)}`;
      if (readoutRef.current.textContent !== txt) readoutRef.current.textContent = txt;
    }

    canvasPainted(canvas);
  }, [lang, pxPerMm]);

  useEffect(() => {
    draw();
  }, [draw, isUv, alphaDeg, alulaOpen]);

  useEffect(() => {
    if (!awake || reducedMotion) return;
    let id = 0;
    let last = 0;
    const step = (now: number) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
      last = now;
      flowTimeRef.current += dt;
      // Smooth spring-like convergence for pitch and alula deployment
      const k = 1 - Math.exp(-dt * 14);
      alphaSmoothRef.current += (alphaTargetRef.current - alphaSmoothRef.current) * k;
      alulaSmoothRef.current += (alulaTargetRef.current - alulaSmoothRef.current) * k;
      draw();
      id = requestAnimationFrame(step);
    };
    id = requestAnimationFrame(step);
    return () => cancelAnimationFrame(id);
  }, [awake, draw, reducedMotion]);

  const onDragStart = (e: PointerEvent<HTMLDivElement>) => {
    if (!active || !e.isPrimary || e.button !== 0) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { startY: e.clientY, startAlpha: alphaTargetRef.current };
  };

  const onDragMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const box = e.currentTarget.getBoundingClientRect();
    const deltaY = (dragRef.current.startY - e.clientY) / Math.max(1, box.height);
    const next = Math.round(Math.max(MIN_ALPHA_DEG, Math.min(MAX_ALPHA_DEG, dragRef.current.startAlpha + deltaY * 34)));
    setAlphaDeg(next);
  };

  const aero = evaluateWingAero(alphaDeg, alulaOpen);
  const barBg = isUv ? INK.navy : PAPER;
  const barBorder = isUv ? TINT.blueSoft : INK.navy;

  return (
    <div
      ref={rootRef}
      style={{
        position: 'relative',
        width: WING_W * MM,
        height: WING_H * MM,
        color: isUv ? PAPER : INK.navy,
        userSelect: 'none',
      }}
    >
      {/* Dynamic wing & airflow canvas casting organic feather silhouette shadow onto bare table */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          width: WING_W * MM,
          height: WING_H * MM,
          display: 'block',
          pointerEvents: 'none',
          filter: BODY_SHADOW_FILTER,
        }}
      />

      {/* Interactive wing drag surface (vertical drag adjusts angle of attack α) */}
      <div
        role="slider"
        tabIndex={0}
        data-nodrag
        className="hoja-wing-focus"
        aria-label={label(
          'Ángulo de ataque del ala de vencejo. Arrastra arriba o abajo o usa las flechas.',
          'Swift wing angle of attack. Drag up or down or use arrow keys.',
        )}
        aria-valuemin={MIN_ALPHA_DEG}
        aria-valuemax={MAX_ALPHA_DEG}
        aria-valuenow={alphaDeg}
        aria-valuetext={`${alphaDeg}°`}
        onPointerDown={onDragStart}
        onPointerMove={onDragMove}
        onPointerUp={() => {
          dragRef.current = null;
        }}
        onPointerCancel={() => {
          dragRef.current = null;
        }}
        onKeyDown={(e) => {
          if (!active) return;
          if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
            e.preventDefault();
            setAlphaDeg((v) => Math.min(MAX_ALPHA_DEG, v + 2));
          } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
            e.preventDefault();
            setAlphaDeg((v) => Math.max(MIN_ALPHA_DEG, v - 2));
          } else if (e.key === ' ') {
            e.preventDefault();
            setAlulaOpen((v) => !v);
          }
        }}
        style={{
          position: 'absolute',
          left: 8 * MM,
          top: 6 * MM,
          width: 134 * MM,
          height: 58 * MM,
          cursor: 'ns-resize',
          touchAction: 'none',
        }}
      />

      {/* Compact wind-tunnel instrument strip tucked cleanly under the wing root */}
      <div
        data-nodrag
        onPointerDown={(e) => e.stopPropagation()}
        style={{
          position: 'absolute',
          left: 4 * MM,
          bottom: 1.5 * MM,
          width: 118 * MM,
          background: barBg,
          border: `${0.3 * MM}px solid ${barBorder}`,
          padding: `${1.4 * MM}px ${2.2 * MM}px`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 2 * MM,
        }}
      >
        <label
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 1.3 * MM,
            fontFamily: FONT.code,
            fontSize: pt(7.2) * MM,
            color: isUv ? TINT.blueSoft : TINT.muted,
          }}
        >
          <span>α</span>
          <input
            type="range"
            className="hoja-wing-slider hoja-wing-focus"
            data-uv={isUv ? '' : undefined}
            aria-label={label('Ángulo de ataque α', 'Angle of attack α')}
            aria-valuetext={`${alphaDeg}°`}
            min={MIN_ALPHA_DEG}
            max={MAX_ALPHA_DEG}
            step={1}
            value={alphaDeg}
            onChange={(e) => setAlphaDeg(Number(e.target.value))}
            style={{ width: 25 * MM, minHeight: 5.6 * MM }}
          />
        </label>

        <button
          type="button"
          className="hoja-printed-tab hoja-wing-focus"
          aria-pressed={alulaOpen}
          onClick={() => setAlulaOpen((v) => !v)}
          style={{
            minHeight: 5.6 * MM,
            padding: `0 ${1.8 * MM}px`,
            fontSize: pt(7.2) * MM,
            background: alulaOpen && !isUv ? TINT.selectedSoft : 'transparent',
            borderColor: alulaOpen ? (isUv ? TINT.blueSoft : INK.blue) : barBorder,
            color: alulaOpen ? (isUv ? TINT.blueSoft : INK.blue) : isUv ? PAPER : INK.navy,
          }}
        >
          {alulaOpen ? label('ÁLULA ON', 'ALULA ON') : label('ÁLULA', 'ALULA')}
        </button>

        <output
          ref={readoutRef}
          aria-live="off"
          style={{
            fontFamily: FONT.code,
            fontSize: pt(7.2) * MM,
            color: aero.stalled ? (isUv ? INK.lime : INK.blue) : isUv ? PAPER : INK.navy,
            fontVariantNumeric: 'tabular-nums',
            whiteSpace: 'nowrap',
          }}
        >
          {`α ${alphaDeg}° · Cₗ ${aero.cl.toFixed(2)} · L/D ${aero.ld.toFixed(1)}`}
        </output>
      </div>
    </div>
  );
}
