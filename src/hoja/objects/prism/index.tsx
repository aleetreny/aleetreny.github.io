// Rotatable optical spectrometer goniometer & equilateral glass prism (128 × 98 mm).
// Sculpted silhouette: protruding collimator barrel on left, circular Vernier
// turntable in center, curved spectral projection arc on right, and bottom apron.
// Pure event-driven SVG raytracing (zero rAF loop at rest), three-ink Cauchy
// dispersion ramp, total internal reflection, and hidden 365 nm UV ray.

import '../kit/object-style.css';
import './prism.css';
import { useCallback, useId, useMemo, useRef, useState, useSyncExternalStore, type PointerEvent } from 'react';
import { bi, tx } from '../../i18n';
import { FONT, INK, MM, PAPER, RAMP, TINT, pt } from '../../tokens';
import { BODY_SHADOW_FILTER } from '../kit/shadow';
import type { ObjectProps } from '../types';
import { meta } from './meta';
import {
  GLASSES,
  minDeviationRotationDeg,
  prismVertices,
  traceSpectrum,
  type GlassId,
} from './model';

const W = meta.size.w; // 128 mm
const H = meta.size.h; // 98 mm
const CX = 64;
const CY = 43;
const DIAL_R = 39;
const PRISM_R = 19;
const BEAM_Y = 40;
const BEAM_START = { x: 26, y: BEAM_Y };

const GLASS_ORDER: readonly GlassId[] = ['bk7', 'sf11', 'diamond'];

function rayColor(index: number, uvOnly: boolean, isUv: boolean): string {
  if (uvOnly) return INK.lime;
  if (isUv) {
    return [TINT.limePale, TINT.paperSoft, TINT.blueSoft, TINT.blueSoft, INK.blue, PAPER][index] ?? TINT.blueSoft;
  }
  // Ordered three-ink RAMP from long wavelength (656 nm) to short wavelength (405 nm)
  return [TINT.limePale, INK.lime, TINT.blueSoft, INK.blue, TINT.blueHover, INK.navy][index] ?? INK.navy;
}

export default function OpticalPrism({ lang, active, table }: ObjectProps) {
  const uid = useId().replace(/:/g, '');
  const hatchId = `pr-hatch-${uid}`;
  const subscribeLight = useCallback((onChange: () => void) => table.on('light', onChange), [table]);
  const isUv = useSyncExternalStore(subscribeLight, () => table.light) === 'uv';

  const [glassId, setGlassId] = useState<GlassId>('sf11');
  const [rotDeg, setRotDeg] = useState(() => Number(minDeviationRotationDeg(GLASSES.sf11, 589).toFixed(1)));
  const dragRef = useRef<{ startAngle: number; startRot: number } | null>(null);

  const glass = GLASSES[glassId];
  const label = (es: string, en: string) => tx(bi(es, en), lang);

  const verts = useMemo(() => prismVertices(CX, CY, PRISM_R, rotDeg), [rotDeg]);
  const rays = useMemo(
    () => traceSpectrum(CX, CY, PRISM_R, rotDeg, glass, BEAM_START, DIAL_R - 1.5),
    [rotDeg, glass],
  );

  const dLine = rays.find((r) => r.line.nm === 589)!;
  const redLine = rays.find((r) => r.line.nm === 656)!;
  const violetLine = rays.find((r) => r.line.nm === 405)!;
  const uvLine = rays.find((r) => r.line.nm === 365)!;
  const spreadDeg = Math.abs(violetLine.deviationDeg - redLine.deviationDeg);
  const minDevRot = useMemo(() => minDeviationRotationDeg(glass, 589), [glass]);
  const atMinDev = !dLine.tir && Math.abs((((rotDeg - minDevRot) % 120) + 180) % 120 - 60) > 57;

  const angleFromPointer = (e: PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - box.left) / box.width) * W - CX;
    const y = ((e.clientY - box.top) / box.height) * H - CY;
    return (Math.atan2(y, x) * 180) / Math.PI;
  };

  const onPointerDown = (e: PointerEvent<SVGSVGElement>) => {
    if (!active || !e.isPrimary || e.button !== 0) return;
    const box = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - box.left) / box.width) * W;
    const y = ((e.clientY - box.top) / box.height) * H;
    if (Math.hypot(x - CX, y - CY) > DIAL_R + 6) return;
    e.stopPropagation();
    e.currentTarget.focus({ preventScroll: true });
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { startAngle: angleFromPointer(e), startRot: rotDeg };
  };

  const onPointerMove = (e: PointerEvent<SVGSVGElement>) => {
    const drag = dragRef.current;
    if (!drag || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const cur = angleFromPointer(e);
    let delta = cur - drag.startAngle;
    while (delta > 180) delta -= 360;
    while (delta < -180) delta += 360;
    const next = (((drag.startRot + delta) % 360) + 540) % 360 - 180;
    setRotDeg(Math.round(next * 2) / 2);
  };

  const onPointerUp = () => {
    dragRef.current = null;
  };

  const stroke = isUv ? TINT.blueSoft : INK.navy;
  const plateFill = isUv ? INK.navy : PAPER;
  const softFill = isUv ? '#12224d' : TINT.paperSoft;

  return (
    <div
      data-prism-uv={isUv ? '' : undefined}
      style={{ position: 'relative', width: W * MM, height: H * MM, color: isUv ? PAPER : INK.navy }}
    >
      <svg
        data-nodrag
        className="prism-dial"
        tabIndex={0}
        role="slider"
        aria-label={label(
          `Prisma óptico ${glass.labelEs}. Arrastra o usa flechas para girar el cristal. Desviación ${dLine.deviationDeg.toFixed(1)} grados.`,
          `Optical prism ${glass.labelEn}. Drag or use arrow keys to rotate the glass. Deviation ${dLine.deviationDeg.toFixed(1)} degrees.`,
        )}
        aria-valuemin={-180}
        aria-valuemax={180}
        aria-valuenow={Math.round(rotDeg)}
        aria-valuetext={`${rotDeg.toFixed(1)}°`}
        width={W * MM}
        height={H * MM}
        viewBox={`0 0 ${W} ${H}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onKeyDown={(e) => {
          if (!active || e.altKey || e.ctrlKey || e.metaKey) return;
          const step = e.shiftKey ? 5 : 1;
          if (e.key === 'ArrowRight' || e.key === 'ArrowUp') setRotDeg((r) => (((r + step + 180) % 360) + 360) % 360 - 180);
          else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') setRotDeg((r) => (((r - step + 180) % 360) + 360) % 360 - 180);
          else if (e.key === 'Home') setRotDeg(Number(minDevRot.toFixed(1)));
          else return;
          e.preventDefault();
          e.stopPropagation();
        }}
        style={{
          display: 'block',
          filter: BODY_SHADOW_FILTER,
          cursor: 'grab',
          touchAction: 'none',
          userSelect: 'none',
        }}
      >
        <defs>
          <pattern id={hatchId} width="3" height="1.1" patternUnits="userSpaceOnUse">
            <line x1="0" y1="0.55" x2="3" y2="0.55" stroke={isUv ? INK.blue : TINT.line} strokeWidth={0.22} />
          </pattern>
        </defs>

        {/* ---- Protruding left collimator lamp barrel (x = 1.5..27, y = 35..45) ---- */}
        <g stroke={stroke} strokeWidth={0.3}>
          <rect x={1.5} y={34.5} width={11} height={11} rx={1.1} fill={softFill} />
          <rect x={12.5} y={36.2} width={13.5} height={7.6} fill={plateFill} />
          <rect x={12.5} y={36.2} width={13.5} height={7.6} fill={`url(#${hatchId})`} stroke="none" />
          <rect x={12.5} y={36.2} width={13.5} height={7.6} fill="none" />
          {/* Slit thumbscrew */}
          <rect x={17} y={32.4} width={4.2} height={3.8} rx={0.4} fill={plateFill} />
          <line x1={18.2} y1={32.4} x2={18.2} y2={36.2} strokeWidth={0.22} />
          <line x1={20} y1={32.4} x2={20} y2={36.2} strokeWidth={0.22} />
          {/* Lamp aperture jewel */}
          <circle cx={6.8} cy={40} r={2.2} fill={isUv ? INK.lime : PAPER} stroke={stroke} strokeWidth={0.28} />
          <line x1={25.5} y1={37.5} x2={25.5} y2={42.5} stroke={INK.blue} strokeWidth={0.45} />
        </g>

        {/* ---- Right curved spectral projection baffle wing (spans +4° to +78° where BK7 & SF11 spectra land) ---- */}
        <path
          d={`M ${(CX + Math.cos(0.07) * 44).toFixed(2)} ${(CY + Math.sin(0.07) * 44).toFixed(2)} A 44 44 0 0 1 ${(CX + Math.cos(1.36) * 44).toFixed(2)} ${(CY + Math.sin(1.36) * 44).toFixed(2)} L ${(CX + Math.cos(1.36) * 40).toFixed(2)} ${(CY + Math.sin(1.36) * 40).toFixed(2)} A 40 40 0 0 0 ${(CX + Math.cos(0.07) * 40).toFixed(2)} ${(CY + Math.sin(0.07) * 40).toFixed(2)} Z`}
          fill={softFill}
          stroke={stroke}
          strokeWidth={0.3}
        />

        {/* ---- Bottom integrated brass control apron ---- */}
        <path
          d="M 18 76 L 110 76 L 114 82 L 114 97.2 L 14 97.2 L 14 82 Z"
          fill={plateFill}
          stroke={stroke}
          strokeWidth={0.32}
        />

        {/* ---- Main circular spectrometer goniometer disc ---- */}
        <circle cx={CX} cy={CY} r={DIAL_R} fill={plateFill} stroke={stroke} strokeWidth={0.34} />
        <circle cx={CX} cy={CY} r={DIAL_R - 4.2} fill={isUv ? '#0e1b40' : PAPER} stroke={isUv ? INK.blue : TINT.fieldLine} strokeWidth={0.24} />

        {/* Degree graduation ticks around goniometer rim (every 5°, major every 30°) */}
        {Array.from({ length: 72 }, (_, i) => {
          const deg = i * 5;
          const a = (deg * Math.PI) / 180;
          const major = deg % 30 === 0;
          const mid = deg % 15 === 0;
          const r1 = DIAL_R - (major ? 4.0 : mid ? 2.8 : 1.8);
          const r2 = DIAL_R - 0.3;
          return (
            <line
              key={deg}
              x1={CX + Math.cos(a) * r1}
              y1={CY + Math.sin(a) * r1}
              x2={CX + Math.cos(a) * r2}
              y2={CY + Math.sin(a) * r2}
              stroke={major ? stroke : isUv ? INK.blue : TINT.muted}
              strokeWidth={major ? 0.28 : 0.18}
            />
          );
        })}

        {/* Optical axis dotted reference line */}
        <line
          x1={BEAM_START.x}
          y1={BEAM_Y}
          x2={CX + DIAL_R - 4.5}
          y2={BEAM_Y}
          stroke={isUv ? INK.blue : TINT.line}
          strokeWidth={0.22}
          strokeDasharray="1.3 1.3"
        />

        {/* ---- Incoming collimated white-light beam ---- */}
        <line
          x1={BEAM_START.x}
          y1={BEAM_Y}
          x2={rays[1].points[1]?.x ?? CX}
          y2={rays[1].points[1]?.y ?? BEAM_Y}
          stroke={isUv ? TINT.blueSoft : INK.navy}
          strokeWidth={1.35}
          strokeLinecap="round"
        />
        <line
          x1={BEAM_START.x}
          y1={BEAM_Y}
          x2={rays[1].points[1]?.x ?? CX}
          y2={rays[1].points[1]?.y ?? BEAM_Y}
          stroke={PAPER}
          strokeWidth={0.55}
          strokeLinecap="round"
        />

        {/* ---- Rotating glass prism body (drawn behind refracted internal rays, outline on top) ---- */}
        <polygon
          points={verts.map((v) => `${v.x.toFixed(2)},${v.y.toFixed(2)}`).join(' ')}
          fill={isUv ? '#17306e' : TINT.selectedSoft}
          fillOpacity={isUv ? 0.65 : 0.72}
          stroke="none"
        />

        {/* ---- Dispersed Cauchy spectral rays (interior + exiting segments only; incoming white beam stays pure) ---- */}
        {rays.map((ray, idx) => {
          if (ray.line.uvOnly && !isUv) return null;
          const dispersed = ray.points.slice(1);
          if (dispersed.length < 2) return null;
          const color = rayColor(idx, Boolean(ray.line.uvOnly), isUv);
          const poly = dispersed.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(' ');
          const tip = dispersed[dispersed.length - 1];
          return (
            <g key={ray.line.nm}>
              {/* Outer soft beam halo for visible readability */}
              <polyline
                points={poly}
                fill="none"
                stroke={color}
                strokeWidth={ray.line.uvOnly ? 1.15 : 0.85}
                strokeOpacity={ray.line.uvOnly ? 0.95 : isUv ? 0.78 : 0.9}
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray={ray.line.uvOnly ? '1.6 0.8' : undefined}
              />
              {/* Crisp hairline core on bright lime rays so they read cleanly on white paper */}
              {!isUv && (color === INK.lime || color === TINT.limePale) && (
                <polyline
                  points={poly}
                  fill="none"
                  stroke={INK.navy}
                  strokeWidth={0.18}
                  strokeOpacity={0.55}
                />
              )}
              {/* Spectral line tick on receiving ring */}
              <circle
                cx={tip.x}
                cy={tip.y}
                r={ray.line.uvOnly ? 1.25 : 0.75}
                fill={ray.line.uvOnly ? INK.lime : color}
                stroke={isUv ? PAPER : INK.navy}
                strokeWidth={0.2}
              />
            </g>
          );
        })}

        {/* UV 365 nm callout label offset cleanly away from the ray */}
        {isUv && uvLine.points.length >= 2 && (() => {
          const tip = uvLine.points[uvLine.points.length - 1];
          const onRight = tip.x >= CX;
          const lx = Math.min(CX + 26, Math.max(CX - 26, tip.x + (onRight ? -10 : 10)));
          const ly = Math.min(71, Math.max(15, tip.y - 4.5));
          return (
            <text
              x={lx}
              y={ly}
              textAnchor={onRight ? 'end' : 'start'}
              fontFamily={FONT.code}
              fontSize={pt(6.2)}
              fill={INK.lime}
              stroke={INK.navy}
              strokeWidth={1.1}
              paintOrder="stroke"
            >
              365 nm UV
            </text>
          );
        })()}

        {/* ---- Crisp prism glass bevels, specular edge & rotation grip handle ---- */}
        <polygon
          points={verts.map((v) => `${v.x.toFixed(2)},${v.y.toFixed(2)}`).join(' ')}
          fill="none"
          stroke={isUv ? PAPER : INK.navy}
          strokeWidth={0.44}
          strokeLinejoin="round"
        />
        {/* Inner optical bevel triangle */}
        <polygon
          points={prismVertices(CX, CY, PRISM_R - 1.6, rotDeg).map((v) => `${v.x.toFixed(2)},${v.y.toFixed(2)}`).join(' ')}
          fill="none"
          stroke={isUv ? TINT.blueSoft : INK.blue}
          strokeOpacity={0.45}
          strokeWidth={0.2}
        />

        {/* Central brass turntable vernier knob + single lime index dot (when not UV) */}
        <circle cx={CX} cy={CY} r={2.4} fill={plateFill} stroke={stroke} strokeWidth={0.28} />
        <circle
          cx={CX + Math.cos(((rotDeg - 90) * Math.PI) / 180) * 1.3}
          cy={CY + Math.sin(((rotDeg - 90) * Math.PI) / 180) * 1.3}
          r={0.65}
          fill={isUv ? TINT.blueSoft : INK.lime}
          stroke={INK.navy}
          strokeWidth={0.18}
        />

        {/* Mini three-ink spectral ramp legend inside upper goniometer */}
        <g transform={`translate(${CX - 14} 11.5)`}>
          {RAMP.map((c, idx) => (
            <rect key={idx} x={idx * 5.6} y={0} width={5.6} height={1.4} fill={c} stroke={stroke} strokeWidth={0.14} />
          ))}
          <text x={0} y={4.4} fontFamily={FONT.code} fontSize={pt(5.5)} fill={isUv ? TINT.blueSoft : TINT.muted}>656</text>
          <text x={28} y={4.4} textAnchor="end" fontFamily={FONT.code} fontSize={pt(5.5)} fill={isUv ? TINT.blueSoft : TINT.muted}>405 nm</text>
        </g>

        {/* Live telemetry readout printed cleanly on apron header */}
        <text
          x={18}
          y={82.8}
          fontFamily={FONT.display}
          fontWeight={600}
          fontSize={pt(7.8)}
          fill={isUv ? PAPER : INK.navy}
          letterSpacing="0.04em"
        >
          {`${glass.code} · nD ${dLine.n.toFixed(3)}`}
        </text>
        <text
          x={110}
          y={82.8}
          textAnchor="end"
          fontFamily={FONT.code}
          fontSize={pt(6.3)}
          fill={dLine.tir ? (isUv ? INK.lime : INK.blue) : isUv ? TINT.blueSoft : TINT.muted}
        >
          {dLine.tir
            ? label('REFLEXIÓN TOTAL (TIR)', 'TOTAL INTERNAL REFL.')
            : `δ ${dLine.deviationDeg.toFixed(1)}° · Δ ${spreadDeg.toFixed(1)}°${atMinDev ? ' · mín' : ''}`}
        </text>
      </svg>

      {/* Tactile brass apron buttons: Glass selector + Min. Dev. snap */}
      <div
        data-nodrag
        onPointerDown={(e) => e.stopPropagation()}
        style={{
          position: 'absolute',
          left: 17 * MM,
          right: 17 * MM,
          bottom: 2.2 * MM,
          display: 'grid',
          gridTemplateColumns: '1fr 1fr 1fr 1.25fr',
          gap: 1.4 * MM,
        }}
      >
        {GLASS_ORDER.map((id) => (
          <button
            key={id}
            type="button"
            className="prism-tab"
            aria-pressed={glassId === id}
            onClick={() => {
              setGlassId(id);
              setRotDeg(Number(minDeviationRotationDeg(GLASSES[id], 589).toFixed(1)));
            }}
          >
            {lang === 'es' ? GLASSES[id].labelEs : GLASSES[id].labelEn}
          </button>
        ))}

        <button
          type="button"
          className="prism-tab"
          onClick={() => setRotDeg(Number(minDevRot.toFixed(1)))}
        >
          {label('Desv. mín', 'Min dev')}
        </button>
      </div>
    </div>
  );
}
