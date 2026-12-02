// Dendritic snow crystal grown on a hexagonal sapphire cryo-stage (108 × 124 mm).
//
// Reiter (2005) hexagonal diffusion-attachment model mapped onto the Nakaya
// temperature / humidity diagram. Changing cloud temperature mid-growth alters
// the growing tips immediately while preserving internal growth-ring history.

import '../kit/object-style.css';
import './style.css';
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { tx } from '../../i18n';
import { FONT, INK, MM, PAPER, TINT, pt } from '../../tokens';
import { canvasPainted } from '../kit/canvasPaint';
import { useLazyRef } from '../kit/useLazyRef';
import { BODY_SHADOW_FILTER } from '../kit/shadow';
import type { ObjectProps } from '../types';
import { meta } from './meta';
import {
  HEX_RADIUS,
  NAKAYA_PRESETS,
  createSnowLattice,
  nakayaLabel,
  stepSnowLattice,
  type NakayaRegime,
} from './model';

const W = meta.size.w; // 108 mm
const H = meta.size.h; // 124 mm
const CX = 54;
const CY = 46;
const HEX_OUTER_R = 45.5;
const HEX_STAGE_R = 39.5;
const SQRT3 = Math.sqrt(3);

function hexPolygonPoints(cx: number, cy: number, r: number, flatTop = false): string {
  const pts: string[] = [];
  for (let i = 0; i < 6; i += 1) {
    const a = (i * Math.PI) / 3 + (flatTop ? 0 : -Math.PI / 6);
    pts.push(`${(cx + Math.cos(a) * r).toFixed(2)},${(cy + Math.sin(a) * r).toFixed(2)}`);
  }
  return pts.join(' ');
}

function makeInitialCrystal() {
  const lat = createSnowLattice(NAKAYA_PRESETS.dendrite, HEX_RADIUS);
  // Multi-cloud flight profile: brief plate core -> rich lacy stellar branches!
  stepSnowLattice(lat, { tempC: -6, beta: 0.62 }, 22);
  stepSnowLattice(lat, { tempC: -15, beta: 0.56 }, 190);
  return lat;
}

export default function SnowflakeStage({ lang, active, pxPerMm, reducedMotion, table }: ObjectProps) {
  const subscribeLight = useCallback((onChange: () => void) => table.on('light', onChange), [table]);
  const isUv = useSyncExternalStore(subscribeLight, () => table.light) === 'uv';

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const readoutRef = useRef<HTMLOutputElement | null>(null);
  const latticeRef = useLazyRef(makeInitialCrystal);

  const [tempC, setTempC] = useState(NAKAYA_PRESETS.dendrite.tempC);
  const [beta, setBeta] = useState(NAKAYA_PRESETS.dendrite.beta);
  const [regime, setRegime] = useState<NakayaRegime>('dendrite');
  const [growing, setGrowing] = useState(false);

  const paramsRef = useRef({ ...NAKAYA_PRESETS.dendrite });
  const rafRef = useRef<number | null>(null);

  const outerHex = useMemo(() => hexPolygonPoints(CX, CY, HEX_OUTER_R, false), []);
  const bevelHex = useMemo(() => hexPolygonPoints(CX, CY, HEX_OUTER_R - 2.6, false), []);
  const stageHex = useMemo(() => hexPolygonPoints(CX, CY, HEX_STAGE_R, false), []);

  const syncReadout = useCallback(() => {
    if (!readoutRef.current) return;
    const lat = latticeRef.current;
    const { tempC: t, beta: b } = paramsRef.current;
    const rh = Math.round(100 + (b - 0.3) * 45);
    const radiusMm = (lat.maxReach * 0.052).toFixed(2);
    const text = `${t.toFixed(0)}°C · ${rh}% · r ${radiusMm}\u2009mm`;
    if (readoutRef.current.textContent !== text) readoutRef.current.textContent = text;
  }, [latticeRef]);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const scale = Math.min(16, Math.max(4, pxPerMm * dpr));
    const targetW = Math.round(W * scale);
    const targetH = Math.round(H * scale);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, W, H);

    // Clip cleanly to hexagonal sapphire stage interior
    ctx.save();
    ctx.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const a = (i * Math.PI) / 3 - Math.PI / 6;
      const vx = CX + Math.cos(a) * (HEX_STAGE_R - 0.3);
      const vy = CY + Math.sin(a) * (HEX_STAGE_R - 0.3);
      if (i === 0) ctx.moveTo(vx, vy);
      else ctx.lineTo(vx, vy);
    }
    ctx.closePath();
    ctx.clip();

    // Background cryo-plate field
    ctx.fillStyle = isUv ? INK.navy : TINT.paperSoft;
    ctx.fillRect(CX - HEX_STAGE_R, CY - HEX_STAGE_R, HEX_STAGE_R * 2, HEX_STAGE_R * 2);

    // Subtle 6-fold crystallographic a-axes & concentric mm rings
    ctx.save();
    ctx.translate(CX, CY);
    ctx.strokeStyle = isUv ? 'rgba(157, 180, 246, 0.28)' : TINT.line;
    ctx.lineWidth = 0.2;
    for (const ringR of [11, 22, 33]) {
      ctx.beginPath();
      ctx.arc(0, 0, ringR, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (let k = 0; k < 3; k += 1) {
      const a = (k * Math.PI) / 3 - Math.PI / 6;
      ctx.beginPath();
      ctx.moveTo(-Math.cos(a) * HEX_STAGE_R, -Math.sin(a) * HEX_STAGE_R);
      ctx.lineTo(Math.cos(a) * HEX_STAGE_R, Math.sin(a) * HEX_STAGE_R);
      ctx.stroke();
    }

    const lat = latticeRef.current;
    const R = lat.radius;
    const stride = lat.stride;
    const cellPitch = (HEX_STAGE_R - 2.4) / (R * 0.96);
    const hexR = cellPitch * 0.64;

    // Precompute 6 unit-hex facet corners for crisp vector crystals (zero blocky pixels)
    const hx = new Float32Array(6);
    const hy = new Float32Array(6);
    for (let i = 0; i < 6; i += 1) {
      const a = (i * Math.PI) / 3;
      hx[i] = Math.cos(a) * hexR;
      hy[i] = Math.sin(a) * hexR;
    }

    // Draw vapour supersaturation halo softly around crystal arms
    ctx.fillStyle = isUv ? 'rgba(12, 74, 234, 0.16)' : 'rgba(157, 180, 246, 0.24)';
    ctx.beginPath();
    for (let q = 1; q <= R; q += 1) {
      for (let r = 0; r <= q; r += 1) {
        const idx = q * stride + r;
        const val = lat.s[idx];
        if (val >= 1.0 || val < paramsRef.current.beta - 0.04) continue;
        // Draw gentle depletion halo cells right beside crystal arms
        if (q > lat.maxReach + 5) continue;
        const x0 = cellPitch * (q - r * 0.5);
        const y0 = cellPitch * (r * SQRT3 * 0.5);
        for (let rot = 0; rot < 6; rot += 1) {
          const ang = (rot * Math.PI) / 3 - Math.PI / 6;
          const ca = Math.cos(ang);
          const sa = Math.sin(ang);
          const px = x0 * ca - y0 * sa;
          const py = x0 * sa + y0 * ca;
          ctx.moveTo(px + hexR * 0.45, py);
          ctx.arc(px, py, hexR * 0.45, 0, Math.PI * 2);
          if (r > 0 && r < q) {
            const mx = x0 * ca + y0 * sa;
            const my = x0 * sa - y0 * ca;
            ctx.moveTo(mx + hexR * 0.45, my);
            ctx.arc(mx, my, hexR * 0.45, 0, Math.PI * 2);
          }
        }
      }
    }
    ctx.fill();

    // Batch frozen facets by tone tier so rendering stays < 0.35 ms even at 4000 facets!
    const bands: Array<Array<[number, number]>> = [[], [], [], []];
    const frontier: Array<[number, number]> = [];
    const rimThresh = Math.max(1, lat.maxReach - 2);

    for (let q = 0; q <= R; q += 1) {
      for (let r = 0; r <= q; r += 1) {
        const idx = q * stride + r;
        const val = lat.s[idx];
        if (val < 1.0) continue;
        const bTemp = lat.birth[idx] >= 0 ? lat.birth[idx] : 0.5;
        const isTip = q >= rimThresh && val < 1.24;
        const tier = val > 1.38 ? 0 : bTemp > 0.62 ? 1 : bTemp > 0.3 ? 2 : 3;

        const x0 = cellPitch * (q - r * 0.5);
        const y0 = cellPitch * (r * SQRT3 * 0.5);

        if (q === 0) {
          bands[0].push([0, 0]);
          continue;
        }
        for (let rot = 0; rot < 6; rot += 1) {
          const ang = (rot * Math.PI) / 3 - Math.PI / 6;
          const ca = Math.cos(ang);
          const sa = Math.sin(ang);
          const px = x0 * ca - y0 * sa;
          const py = x0 * sa + y0 * ca;
          if (isTip) frontier.push([px, py]);
          else bands[tier].push([px, py]);

          if (r > 0 && r < q) {
            const mx = x0 * ca + y0 * sa;
            const my = x0 * sa - y0 * ca;
            if (isTip) frontier.push([mx, my]);
            else bands[tier].push([mx, my]);
          }
        }
      }
    }

    const fillColors = isUv
      ? [PAPER, TINT.blueSoft, INK.blue, '#4c77f0']
      : [INK.navy, INK.blue, TINT.blueSoft, PAPER];

    for (let t = 0; t < bands.length; t += 1) {
      const list = bands[t];
      if (list.length === 0) continue;
      ctx.beginPath();
      for (let i = 0; i < list.length; i += 1) {
        const [px, py] = list[i];
        ctx.moveTo(px + hx[0], py + hy[0]);
        for (let c = 1; c < 6; c += 1) ctx.lineTo(px + hx[c], py + hy[c]);
        ctx.closePath();
      }
      ctx.fillStyle = fillColors[t];
      ctx.fill();
      if (t === 3 && !isUv) {
        ctx.strokeStyle = INK.navy;
        ctx.lineWidth = 0.16;
        ctx.stroke();
      }
    }

    // Active growing crystal tips: single lime element when growing or in UV!
    if (frontier.length > 0) {
      ctx.beginPath();
      for (let i = 0; i < frontier.length; i += 1) {
        const [px, py] = frontier[i];
        ctx.moveTo(px + hx[0], py + hy[0]);
        for (let c = 1; c < 6; c += 1) ctx.lineTo(px + hx[c], py + hy[c]);
        ctx.closePath();
      }
      ctx.fillStyle = isUv || growing ? INK.lime : INK.blue;
      ctx.fill();
    }

    // Fine hexagonal core facet lines for crystalline depth
    ctx.strokeStyle = isUv ? 'rgba(255, 255, 255, 0.55)' : 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 0.22;
    ctx.beginPath();
    for (let k = 0; k < 6; k += 1) {
      const a = (k * Math.PI) / 3 - Math.PI / 6;
      const len = Math.min(HEX_STAGE_R - 4, lat.maxReach * cellPitch * 0.92);
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
    }
    ctx.stroke();

    ctx.restore();
    ctx.restore();
    canvasPainted(canvas);
  }, [growing, isUv, pxPerMm, latticeRef]);

  const stopLoop = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  useEffect(() => {
    paramsRef.current = { tempC, beta };
    syncReadout();
    draw();
  }, [draw, syncReadout, tempC, beta, isUv, pxPerMm]);

  useEffect(() => {
    if (!active || !growing || reducedMotion) {
      stopLoop();
      return;
    }
    let last = 0;
    const tick = (now: number) => {
      const lat = latticeRef.current;
      if (lat.reachedRim) {
        setGrowing(false);
        stopLoop();
        return;
      }
      if (!last || now - last >= 28) {
        last = now;
        stepSnowLattice(lat, paramsRef.current, 3);
        syncReadout();
        draw();
      }
      if (!lat.reachedRim) rafRef.current = requestAnimationFrame(tick);
      else setGrowing(false);
    };
    rafRef.current = requestAnimationFrame(tick);
    return stopLoop;
  }, [active, draw, growing, reducedMotion, stopLoop, syncReadout, latticeRef]);

  const reseed = useCallback((nextTemp = paramsRef.current.tempC, nextBeta = paramsRef.current.beta) => {
    const lat = createSnowLattice({ tempC: nextTemp, beta: nextBeta }, HEX_RADIUS);
    if (reducedMotion) {
      stepSnowLattice(lat, { tempC: nextTemp, beta: nextBeta }, 155);
      latticeRef.current = lat;
      setGrowing(false);
      syncReadout();
      draw();
      return;
    }
    stepSnowLattice(lat, { tempC: nextTemp, beta: nextBeta }, 8);
    latticeRef.current = lat;
    syncReadout();
    draw();
    setGrowing(true);
  }, [draw, reducedMotion, syncReadout, latticeRef]);

  const pickPreset = (nextRegime: NakayaRegime) => {
    const p = NAKAYA_PRESETS[nextRegime];
    setRegime(nextRegime);
    setTempC(p.tempC);
    setBeta(p.beta);
    paramsRef.current = p;
    reseed(p.tempC, p.beta);
  };

  const toggleGrow = () => {
    if (!active) return;
    if (reducedMotion) {
      const lat = latticeRef.current;
      if (lat.reachedRim) {
        reseed();
      } else {
        stepSnowLattice(lat, paramsRef.current, 32);
        syncReadout();
        draw();
      }
      return;
    }
    if (latticeRef.current.reachedRim) {
      reseed();
    } else {
      setGrowing((v) => !v);
    }
  };

  const habit = nakayaLabel(tempC, beta);

  return (
    <div
      style={{
        position: 'relative',
        width: W * MM,
        height: H * MM,
        background: 'transparent',
        filter: BODY_SHADOW_FILTER,
        userSelect: 'none',
      }}
      onPointerDown={(e) => e.stopPropagation()}
    >
      {/* Hexagonal cryo-stage housing & lower controller plinth silhouette */}
      <svg
        width={W * MM}
        height={H * MM}
        viewBox={`0 0 ${W} ${H}`}
        style={{ position: 'absolute', inset: 0, display: 'block', pointerEvents: 'none' }}
        aria-hidden="true"
      >
        {/* Left & right machined cryogenic clamping lugs protruding from hex flats */}
        <rect x={2} y={40} width={14} height={12} rx={1.2} fill={isUv ? INK.navy : TINT.paperSoft} stroke={isUv ? TINT.blueSoft : INK.navy} strokeWidth={0.28} />
        <rect x={92} y={40} width={14} height={12} rx={1.2} fill={isUv ? INK.navy : TINT.paperSoft} stroke={isUv ? TINT.blueSoft : INK.navy} strokeWidth={0.28} />
        <circle cx={6.2} cy={46} r={1.8} fill={isUv ? INK.blue : PAPER} stroke={isUv ? TINT.blueSoft : INK.navy} strokeWidth={0.25} />
        <circle cx={101.8} cy={46} r={1.8} fill={isUv ? INK.blue : PAPER} stroke={isUv ? TINT.blueSoft : INK.navy} strokeWidth={0.25} />

        {/* Lower tapered cryo-controller plinth */}
        <path
          d="M 14,84 L 94,84 L 101,94 L 101,123.5 L 7,123.5 L 7,94 Z"
          fill={isUv ? INK.navy : PAPER}
          stroke={isUv ? TINT.blueSoft : INK.navy}
          strokeWidth={0.3}
        />

        {/* Beveled hexagonal sapphire microscope stage */}
        <polygon points={outerHex} fill={isUv ? INK.navy : PAPER} stroke={isUv ? TINT.blueSoft : INK.navy} strokeWidth={0.34} />
        <polygon points={bevelHex} fill="none" stroke={isUv ? INK.blue : TINT.fieldLine} strokeWidth={0.25} />
        <polygon points={stageHex} fill={isUv ? INK.navy : TINT.paperSoft} stroke={isUv ? TINT.blueSoft : INK.navy} strokeWidth={0.25} />

        {/* Engraved crystallographic 60° mark tucked cleanly inside upper-left stage */}
        <text
          x={23.5}
          y={28.2}
          textAnchor="start"
          fontFamily={FONT.code}
          fontSize={pt(6.2)}
          fill={isUv ? TINT.blueSoft : TINT.muted}
        >
          D₆ · 60°
        </text>
        <text
          x={11}
          y={94.2}
          fontFamily={FONT.display}
          fontWeight={600}
          fontSize={pt(9)}
          fill={isUv ? PAPER : INK.navy}
        >
          {tx(habit, lang).toUpperCase()}
        </text>
      </svg>

      {/* Live hexagonal snow crystal canvas */}
      <canvas
        ref={canvasRef}
        aria-label={tx({
          es: `Cristal de nieve hexagonal a ${tempC} grados. Pulsa para sembrar un copo nuevo.`,
          en: `Hexagonal snow crystal at ${tempC} degrees Celsius. Click to nucleate a new flake.`,
        }, lang)}
        tabIndex={0}
        role="button"
        data-nodrag
        onClick={() => reseed()}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            toggleGrow();
          } else if (e.key === 'ArrowLeft') {
            e.preventDefault();
            setTempC((v) => Math.max(-22, v - 1));
          } else if (e.key === 'ArrowRight') {
            e.preventDefault();
            setTempC((v) => Math.min(-2, v + 1));
          }
        }}
        style={{
          position: 'absolute',
          inset: 0,
          width: W * MM,
          height: H * MM,
          display: 'block',
          cursor: 'pointer',
          clipPath: 'polygon(50% 4%, 87% 20%, 87% 54%, 50% 70%, 13% 54%, 13% 20%)',
        }}
      />

      {/* Live tabular Nakaya readout */}
      <output
        ref={readoutRef}
        aria-live="off"
        style={{
          position: 'absolute',
          right: 11 * MM,
          top: 90.3 * MM,
          fontFamily: FONT.code,
          fontSize: pt(7.5) * MM,
          color: isUv ? TINT.blueSoft : TINT.muted,
          fontVariantNumeric: 'tabular-nums',
          pointerEvents: 'none',
          whiteSpace: 'nowrap',
        }}
      />

      {/* Temperature & supersaturation sliders on plinth */}
      <div
        data-nodrag
        style={{
          position: 'absolute',
          left: 10.5 * MM,
          right: 10.5 * MM,
          top: 96.5 * MM,
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: 3 * MM,
        }}
      >
        <label style={{ display: 'flex', alignItems: 'center', gap: 1.4 * MM, fontFamily: FONT.code, fontSize: pt(7.5) * MM, color: isUv ? PAPER : INK.navy }}>
          <span>T</span>
          <input
            type="range"
            className="snow-range"
            data-uv={isUv ? '' : undefined}
            min={-22}
            max={-2}
            step={1}
            value={tempC}
            aria-label={tx({ es: 'Temperatura de la nube en grados Celsius', en: 'Cloud temperature in degrees Celsius' }, lang)}
            onChange={(e) => {
              const v = Number(e.target.value);
              setTempC(v);
              paramsRef.current.tempC = v;
              if (!latticeRef.current.reachedRim && !reducedMotion) setGrowing(true);
            }}
            style={{ width: '100%' }}
          />
        </label>
        <label style={{ display: 'flex', alignItems: 'center', gap: 1.4 * MM, fontFamily: FONT.code, fontSize: pt(7.5) * MM, color: isUv ? PAPER : INK.navy }}>
          <span>β</span>
          <input
            type="range"
            className="snow-range"
            data-uv={isUv ? '' : undefined}
            min={0.34}
            max={0.76}
            step={0.02}
            value={beta}
            aria-label={tx({ es: 'Sobresaturación de vapor de agua', en: 'Water vapour supersaturation' }, lang)}
            onChange={(e) => {
              const v = Number(e.target.value);
              setBeta(v);
              paramsRef.current.beta = v;
              if (!latticeRef.current.reachedRim && !reducedMotion) setGrowing(true);
            }}
            style={{ width: '100%' }}
          />
        </label>
      </div>

      {/* Physical regime & control tabs */}
      <div
        data-nodrag
        style={{
          position: 'absolute',
          left: 10.5 * MM,
          right: 10.5 * MM,
          top: 104.5 * MM,
          display: 'grid',
          gridTemplateColumns: '1fr 1fr 1fr',
          gap: 1.6 * MM,
        }}
      >
        {([
          ['dendrite', { es: 'Estelar', en: 'Stellar' }],
          ['fern', { es: 'Helecho', en: 'Fern' }],
          ['plate', { es: 'Placa', en: 'Plate' }],
        ] as const).map(([id, title]) => (
          <button
            key={id}
            type="button"
            className="snow-tab"
            data-uv={isUv ? '' : undefined}
            aria-pressed={regime === id}
            style={{ fontSize: pt(7.5) * MM }}
            onClick={() => pickPreset(id)}
          >
            {tx(title, lang)}
          </button>
        ))}
      </div>

      <div
        data-nodrag
        style={{
          position: 'absolute',
          left: 10.5 * MM,
          right: 10.5 * MM,
          top: 113.2 * MM,
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: 1.8 * MM,
        }}
      >
        <button
          type="button"
          className="snow-tab"
          data-uv={isUv ? '' : undefined}
          aria-pressed={reducedMotion ? undefined : growing}
          style={{ fontSize: pt(7.8) * MM }}
          onClick={toggleGrow}
        >
          {reducedMotion
            ? tx({ es: 'Avanzar', en: 'Step' }, lang)
            : growing
              ? tx({ es: 'Pausar', en: 'Pause' }, lang)
              : tx({ es: 'Crecer', en: 'Grow' }, lang)}
        </button>
        <button
          type="button"
          className="snow-tab"
          data-uv={isUv ? '' : undefined}
          style={{ fontSize: pt(7.8) * MM }}
          onClick={() => reseed()}
        >
          {tx({ es: 'Sembrar', en: 'Seed' }, lang)}
        </button>
      </div>
    </div>
  );
}
