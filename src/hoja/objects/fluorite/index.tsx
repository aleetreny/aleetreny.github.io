// Isometric Fluorite (CaF2) mineral specimen on irregular limestone matrix (96 × 114 mm).
//
// Interactive 3D orthographic crystal with top-left Lambert shading, {111}
// octahedral cleavage animation, translucent X-ray CaF2 unit-cell lattice
// (14 FCC Ca2+ + 8 tetrahedral F-), and authentic 365->425 nm UV fluorescence.

import '../kit/object-style.css';
import './style.css';
import { useCallback, useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { tx } from '../../i18n';
import { FONT, INK, LIGHT, MM, PAPER, TINT, pt } from '../../tokens';
import { canvasPainted } from '../kit/canvasPaint';
import { BODY_SHADOW_FILTER } from '../kit/shadow';
import type { ObjectProps } from '../types';
import { meta } from './meta';
import {
  CLEAVAGE_ANGLE_DEG,
  buildCaf2UnitCell,
  buildFluoriteFaces,
  normalize3,
  rotateVec3,
  type Vec3,
} from './model';

const W = meta.size.w; // 96 mm
const H = meta.size.h; // 114 mm
const CANVAS_H = 87;
const CX = 48;
const CY = 44;
const RADIUS_MM = 22.5;
const LIGHT_DIR = normalize3([LIGHT.x, LIGHT.y, LIGHT.z]);

// Irregular geological host limestone matrix silhouette cradling the fluorite cluster
const MATRIX_PATH =
  'M 9,74 L 16,65 L 28,61 L 39,65 L 55,64 L 69,60 L 82,66 L 89,76 '
  + 'L 86,87 L 75,92 L 22,92 L 10,86 Z';

export default function FluoriteSpecimen({ lang, active, pxPerMm, reducedMotion, table }: ObjectProps) {
  const matrixId = `fluo-m-${useId().replace(/:/g, '')}`;
  const subscribeLight = useCallback((onChange: () => void) => table.on('light', onChange), [table]);
  const isUv = useSyncExternalStore(subscribeLight, () => table.light) === 'uv';

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const unitCell = useMemo(() => buildCaf2UnitCell(), []);

  const [cleaved, setCleaved] = useState(false);
  const [xray, setXray] = useState(false);

  const stateRef = useRef({
    yaw: 0.62,
    pitch: -0.48,
    vYaw: 0,
    vPitch: 0,
    cleavePos: 0,
    cleaveVel: 0,
    cleaveTarget: 0,
    dragging: false,
    lastX: 0,
    lastY: 0,
  });

  const rafRef = useRef<number | null>(null);
  const lastTsRef = useRef<number | null>(null);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const scale = Math.min(16, Math.max(4, pxPerMm * dpr));
    const targetW = Math.round(W * scale);
    const targetH = Math.round(CANVAS_H * scale);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, W, CANVAS_H);

    const s = stateRef.current;
    const faces = buildFluoriteFaces(s.cleavePos);

    // Draw two smaller secondary intergrown fluorite cubes flanking the main crystal
    const drawMiniCube = (ox: number, oy: number, r: number, yOff: number, pOff: number) => {
      const miniFaces = buildFluoriteFaces(0);
      const projected = miniFaces
        .filter((f) => f.kind === 'cap-outer')
        .map((f) => {
          const rVerts = f.verts.map((v) => rotateVec3(v, s.yaw + yOff, s.pitch + pOff));
          const rn = rotateVec3(f.normal, s.yaw + yOff, s.pitch + pOff);
          const avgZ = rVerts.reduce((acc, v) => acc + v[2], 0) / rVerts.length;
          return { rVerts, rn, avgZ };
        })
        .filter((f) => f.rn[2] > -0.05)
        .sort((a, b) => a.avgZ - b.avgZ);

      for (const f of projected) {
        const lum = Math.max(0, Math.min(1, 0.5 + 0.5 * (f.rn[0] * LIGHT_DIR[0] + f.rn[1] * LIGHT_DIR[1] + f.rn[2] * LIGHT_DIR[2])));
        ctx.beginPath();
        f.rVerts.forEach((v, i) => {
          const px = ox + v[0] * r;
          const py = oy + v[1] * r;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.closePath();
        ctx.fillStyle = isUv
          ? (lum > 0.65 ? TINT.blueSoft : INK.blue)
          : (lum > 0.68 ? PAPER : lum > 0.42 ? TINT.selectedSoft : TINT.blueSoft);
        ctx.fill();
        ctx.strokeStyle = isUv ? PAPER : INK.navy;
        ctx.lineWidth = 0.22;
        ctx.stroke();
      }
    };

    drawMiniCube(21.5, 59, 8.2, 0.55, 0.25);
    drawMiniCube(75.5, 57, 7.4, -0.7, 0.18);

    // Project main crystal faces with painter's sort
    const projectedFaces = faces.map((f) => {
      const rVerts = f.verts.map((v) => rotateVec3(v, s.yaw, s.pitch));
      const rn = rotateVec3(f.normal, s.yaw, s.pitch);
      const avgZ = rVerts.reduce((acc, v) => acc + v[2], 0) / rVerts.length;
      const lum = Math.max(0, Math.min(1, 0.5 + 0.5 * (rn[0] * LIGHT_DIR[0] + rn[1] * LIGHT_DIR[1] + rn[2] * LIGHT_DIR[2])));
      return { f, rVerts, rn, avgZ, lum };
    });

    const paintFace = (item: (typeof projectedFaces)[number], alpha: number) => {
      const { f, rVerts, lum } = item;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      rVerts.forEach((v, i) => {
        const px = CX + v[0] * RADIUS_MM;
        const py = CY + v[1] * RADIUS_MM;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();

      if (f.kind === 'octa') {
        ctx.fillStyle = isUv
          ? (lum > 0.62 ? TINT.blueSoft : INK.blue)
          : (lum > 0.66 ? TINT.selectedSoft : lum > 0.44 ? TINT.blueSoft : INK.blue);
      } else if (f.kind === 'cap-cleave') {
        // Freshly cleaved {111} inner plane catches lime highlight!
        ctx.fillStyle = isUv ? INK.lime : TINT.limePale;
      } else {
        ctx.fillStyle = isUv
          ? (lum > 0.66 ? TINT.blueSoft : lum > 0.36 ? INK.blue : INK.navy)
          : (lum > 0.72 ? PAPER : lum > 0.48 ? TINT.paperSoft : lum > 0.28 ? TINT.selectedSoft : TINT.blueSoft);
      }
      ctx.fill();

      ctx.strokeStyle = isUv
        ? (f.kind === 'octa' && s.cleavePos > 0.1 ? INK.lime : PAPER)
        : INK.navy;
      ctx.lineWidth = f.kind === 'octa' && s.cleavePos > 0.2 ? 0.34 : 0.24;
      ctx.lineJoin = 'round';
      ctx.stroke();
      ctx.restore();
    };

    // Draw back faces when X-ray lattice mode is on
    if (xray) {
      const backFaces = projectedFaces
        .filter((item) => item.rn[2] <= 0 && (item.f.kind === 'octa' ? s.cleavePos > 0.04 : true))
        .sort((a, b) => a.avgZ - b.avgZ);
      for (const item of backFaces) paintFace(item, 0.2);

      // Draw authentic 3D CaF2 lattice inside the crystal (depth-sorted)
      const rSites = unitCell.sites.map((site) => ({
        ion: site.ion,
        p: rotateVec3(site.pos, s.yaw, s.pitch),
      }));

      // Bonds first
      ctx.strokeStyle = isUv ? TINT.blueSoft : INK.navy;
      ctx.lineWidth = 0.26;
      ctx.globalAlpha = 0.72;
      ctx.beginPath();
      for (const [a, b] of unitCell.bonds) {
        const pa = rSites[a].p;
        const pb = rSites[b].p;
        ctx.moveTo(CX + pa[0] * RADIUS_MM, CY + pa[1] * RADIUS_MM);
        ctx.lineTo(CX + pb[0] * RADIUS_MM, CY + pb[1] * RADIUS_MM);
      }
      ctx.stroke();
      ctx.globalAlpha = 1;

      // Unit-cell wireframe cube
      const c = 0.66;
      const unitCorners: Vec3[] = [
        [-c, -c, -c], [c, -c, -c], [c, c, -c], [-c, c, -c],
        [-c, -c, c], [c, -c, c], [c, c, c], [-c, c, c],
      ];
      const corners = unitCorners.map((pt3) => rotateVec3(pt3, s.yaw, s.pitch));
      const edges = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]];
      ctx.strokeStyle = isUv ? PAPER : INK.blue;
      ctx.lineWidth = 0.2;
      ctx.setLineDash([0.9, 0.9]);
      ctx.beginPath();
      for (const [i, j] of edges) {
        ctx.moveTo(CX + corners[i][0] * RADIUS_MM, CY + corners[i][1] * RADIUS_MM);
        ctx.lineTo(CX + corners[j][0] * RADIUS_MM, CY + corners[j][1] * RADIUS_MM);
      }
      ctx.stroke();
      ctx.setLineDash([]);

      // Depth-sorted Ca2+ (large ultramarine/white) and F- (tetrahedral lime/navy) ions
      const order = rSites.map((item, idx) => ({ ...item, idx })).sort((a, b) => a.p[2] - b.p[2]);
      for (const atom of order) {
        const px = CX + atom.p[0] * RADIUS_MM;
        const py = CY + atom.p[1] * RADIUS_MM;
        const depthScale = 0.88 + (atom.p[2] + 1.1) * 0.14;
        const rad = (atom.ion === 'Ca' ? 1.85 : 1.25) * depthScale;
        ctx.beginPath();
        ctx.arc(px, py, rad, 0, Math.PI * 2);
        ctx.fillStyle = atom.ion === 'Ca'
          ? (isUv ? PAPER : INK.blue)
          : INK.lime;
        ctx.fill();
        ctx.strokeStyle = INK.navy;
        ctx.lineWidth = 0.26;
        ctx.stroke();
      }
    }

    // Draw front-facing crystal faces
    const frontFaces = projectedFaces
      .filter((item) => item.rn[2] > -0.02 && (item.f.kind === 'octa' ? (s.cleavePos > 0.02 || xray) : true))
      .sort((a, b) => a.avgZ - b.avgZ);

    for (const item of frontFaces) {
      paintFace(item, xray ? 0.26 : 0.94);
    }

    // UV Stokes-shift glow rim around the fluorite crystal
    if (isUv) {
      ctx.save();
      ctx.strokeStyle = INK.lime;
      ctx.lineWidth = 0.35;
      ctx.setLineDash([1.3, 1.1]);
      ctx.beginPath();
      ctx.arc(CX, CY, 33.5, -Math.PI * 0.88, -Math.PI * 0.12);
      ctx.stroke();
      ctx.restore();
    }

    canvasPainted(canvas);
  }, [isUv, pxPerMm, unitCell, xray]);

  const stopLoop = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    lastTsRef.current = null;
  }, []);

  const ensureLoop = useCallback(() => {
    if (!active || reducedMotion || rafRef.current !== null) return;
    lastTsRef.current = null;
    const tick = (ts: number) => {
      const prev = lastTsRef.current ?? ts;
      lastTsRef.current = ts;
      const dt = Math.min(0.05, Math.max(0.001, (ts - prev) / 1000));
      const s = stateRef.current;

      // Damped spring for {111} cleavage separation
      const acc = 150 * (s.cleaveTarget - s.cleavePos) - 18 * s.cleaveVel;
      s.cleaveVel += acc * dt;
      s.cleavePos = Math.max(0, Math.min(1.06, s.cleavePos + s.cleaveVel * dt));

      // Inertial coasting spin after pointer release or Spin impulse
      if (!s.dragging) {
        s.yaw += s.vYaw * dt;
        s.pitch = Math.max(-1.15, Math.min(1.15, s.pitch + s.vPitch * dt));
        const damp = Math.exp(-3.6 * dt);
        s.vYaw *= damp;
        s.vPitch *= damp;
      }

      draw();

      const busy =
        s.dragging
        || Math.abs(s.cleaveTarget - s.cleavePos) > 0.002
        || Math.abs(s.cleaveVel) > 0.006
        || Math.abs(s.vYaw) > 0.015
        || Math.abs(s.vPitch) > 0.015;

      if (busy && active) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        s.cleavePos = s.cleaveTarget;
        s.cleaveVel = 0;
        s.vYaw = 0;
        s.vPitch = 0;
        draw();
        stopLoop();
      }
    };
    rafRef.current = requestAnimationFrame(tick);
  }, [active, draw, reducedMotion, stopLoop]);

  useEffect(() => {
    draw();
    if (!active) stopLoop();
    return stopLoop;
  }, [active, draw, isUv, pxPerMm, stopLoop, xray]);

  const toggleCleave = useCallback(() => {
    setCleaved((prev) => {
      const next = !prev;
      const target = next ? 1 : 0;
      stateRef.current.cleaveTarget = target;
      if (reducedMotion) {
        stateRef.current.cleavePos = target;
        stateRef.current.cleaveVel = 0;
        draw();
      } else {
        ensureLoop();
      }
      return next;
    });
  }, [draw, ensureLoop, reducedMotion]);

  const impulseSpin = useCallback(() => {
    if (reducedMotion) {
      stateRef.current.yaw += Math.PI / 4;
      draw();
      return;
    }
    stateRef.current.vYaw = 3.2;
    stateRef.current.vPitch = 0.4;
    ensureLoop();
  }, [draw, ensureLoop, reducedMotion]);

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
      {/* Host limestone matrix rock + riveted museum specimen plate silhouette */}
      <svg
        width={W * MM}
        height={H * MM}
        viewBox={`0 0 ${W} ${H}`}
        style={{ position: 'absolute', inset: 0, display: 'block', pointerEvents: 'none' }}
        aria-hidden="true"
      >
        <defs>
          <pattern id={matrixId} width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(30)">
            <circle cx="1.2" cy="1.2" r="0.32" fill={isUv ? TINT.blueSoft : TINT.muted} opacity="0.45" />
          </pattern>
        </defs>

        {/* Irregular raw limestone/calcite host matrix rock */}
        <path d={MATRIX_PATH} fill={isUv ? '#0f1c40' : TINT.paperSoft} stroke={isUv ? TINT.blueSoft : INK.navy} strokeWidth={0.32} />
        <path d={MATRIX_PATH} fill={`url(#${matrixId})`} />
        {/* Rock fracture contour lines */}
        <path
          d="M 15,74 L 29,72 L 42,78 M 56,77 L 71,71 L 83,75 M 24,84 L 48,82 L 73,85"
          fill="none"
          stroke={isUv ? INK.blue : TINT.fieldLine}
          strokeWidth={0.25}
        />

        {/* UV Stokes-shift annotation curving above crystal when UV is on */}
        {isUv && (
          <text
            x={CX}
            y={7.2}
            textAnchor="middle"
            fontFamily={FONT.code}
            fontSize={pt(7.2)}
            fill={INK.lime}
          >
            Eu²⁺ · 365 → 425 nm
          </text>
        )}

        {/* Museum mineral specimen label plate pinned below matrix (y = 87.5..113.5 mm) */}
        <rect
          x={5}
          y={87.5}
          width={86}
          height={26}
          rx={0.8}
          fill={isUv ? INK.navy : PAPER}
          stroke={isUv ? TINT.blueSoft : INK.navy}
          strokeWidth={0.32}
        />
        <rect
          x={6.2}
          y={88.7}
          width={83.6}
          height={23.6}
          fill="none"
          stroke={isUv ? INK.blue : TINT.line}
          strokeWidth={0.22}
        />
        <text x={9} y={94.3} fontFamily={FONT.display} fontWeight={600} fontSize={pt(9.5)} fill={isUv ? PAPER : INK.navy}>
          {tx({ es: 'FLUORITA · CaF₂', en: 'FLUORITE · CaF₂' }, lang)}
        </text>
        <text x={87} y={94.3} textAnchor="end" fontFamily={FONT.code} fontSize={pt(7.2)} fill={isUv ? TINT.blueSoft : INK.blue}>
          {cleaved
            ? `{111} · ${CLEAVAGE_ANGLE_DEG.toFixed(1)}°`
            : xray
              ? 'Fm3̄m · 14Ca·8F'
              : tx({ es: 'CÚBICA {100}', en: 'CUBIC {100}' }, lang)}
        </text>
        <line x1={8.5} y1={96.5} x2={87.5} y2={96.5} stroke={isUv ? INK.blue : TINT.line} strokeWidth={0.22} />
        <text x={9} y={100.8} fontFamily={FONT.code} fontSize={pt(6.8)} fill={isUv ? TINT.blueSoft : TINT.muted}>
          {isUv
            ? tx({ es: 'FLUORESCENCIA STOKES · 365 nm', en: 'STOKES FLUORESCENCE · 365 nm' }, lang)
            : tx({ es: 'EXFOLIACIÓN OCTAÉDRICA PERFECTA', en: 'PERFECT OCTAHEDRAL CLEAVAGE' }, lang)}
        </text>
      </svg>

      {/* Interactive 3D crystal canvas */}
      <canvas
        ref={canvasRef}
        role="application"
        tabIndex={0}
        data-nodrag
        aria-label={tx({
          es: 'Cristal 3D de fluorita. Arrastra o usa las flechas para girarlo; pulsa Espacio para exfoliar en octaedro.',
          en: '3D fluorite crystal. Drag or use arrow keys to rotate; press Space to cleave into an octahedron.',
        }, lang)}
        onPointerDown={(e) => {
          if (!active || !e.isPrimary || e.button !== 0) return;
          e.stopPropagation();
          e.currentTarget.focus({ preventScroll: true });
          stateRef.current.dragging = true;
          stateRef.current.lastX = e.clientX;
          stateRef.current.lastY = e.clientY;
          stateRef.current.vYaw = 0;
          stateRef.current.vPitch = 0;
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const s = stateRef.current;
          if (!active || !s.dragging) return;
          const dx = e.clientX - s.lastX;
          const dy = e.clientY - s.lastY;
          s.lastX = e.clientX;
          s.lastY = e.clientY;
          s.yaw += dx * 0.012;
          s.pitch = Math.max(-1.15, Math.min(1.15, s.pitch + dy * 0.012));
          s.vYaw = dx * 0.14;
          s.vPitch = dy * 0.14;
          draw();
        }}
        onPointerUp={() => {
          if (!stateRef.current.dragging) return;
          stateRef.current.dragging = false;
          if (!reducedMotion) ensureLoop();
        }}
        onLostPointerCapture={() => { stateRef.current.dragging = false; }}
        onKeyDown={(e) => {
          if (!active) return;
          const s = stateRef.current;
          if (e.key === 'ArrowRight') { s.yaw += 0.22; draw(); }
          else if (e.key === 'ArrowLeft') { s.yaw -= 0.22; draw(); }
          else if (e.key === 'ArrowUp') { s.pitch = Math.max(-1.15, s.pitch - 0.18); draw(); }
          else if (e.key === 'ArrowDown') { s.pitch = Math.min(1.15, s.pitch + 0.18); draw(); }
          else if (e.key === ' ' || e.key === 'Enter') { toggleCleave(); }
          else return;
          e.preventDefault();
        }}
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: W * MM,
          height: CANVAS_H * MM,
          display: 'block',
          cursor: 'grab',
          touchAction: 'none',
        }}
      />

      {/* Three physical tabs on the mineral label plate */}
      <div
        data-nodrag
        style={{
          position: 'absolute',
          left: 8.2 * MM,
          right: 8.2 * MM,
          top: 103.5 * MM,
          display: 'grid',
          gridTemplateColumns: '1.15fr 1fr 0.75fr',
          gap: 1.5 * MM,
        }}
      >
        <button
          type="button"
          className="fluo-tab"
          data-uv={isUv ? '' : undefined}
          aria-pressed={cleaved}
          style={{ fontSize: pt(7.4) * MM }}
          onClick={toggleCleave}
        >
          {cleaved ? tx({ es: 'Cubo {100}', en: 'Cube {100}' }, lang) : tx({ es: 'Exfoliar {111}', en: 'Cleave {111}' }, lang)}
        </button>
        <button
          type="button"
          className="fluo-tab"
          data-uv={isUv ? '' : undefined}
          aria-pressed={xray}
          style={{ fontSize: pt(7.4) * MM }}
          onClick={() => setXray((v) => !v)}
        >
          {tx({ es: 'Red CaF₂', en: 'CaF₂ grid' }, lang)}
        </button>
        <button
          type="button"
          className="fluo-tab"
          data-uv={isUv ? '' : undefined}
          style={{ fontSize: pt(7.4) * MM }}
          onClick={impulseSpin}
        >
          {tx({ es: 'Girar', en: 'Spin' }, lang)}
        </button>
      </div>
    </div>
  );
}
