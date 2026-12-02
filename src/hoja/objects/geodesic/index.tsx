// Armillary great-circle desk globe (116 × 124 mm circular meridian + pedestal silhouette).
//
// Renders Earth in orthographic projection via d3-geo + lazy-loaded 54 KB
// world-atlas/land-110m.json onto a DPR-aware canvas. Drag to spin with smooth
// damped inertia, or pick destinations from Alejandro's passport to compare
// the exact great-circle geodesic against the flat-map rhumb line from Málaga.

import '../kit/object-style.css';
import { geoGraticule, geoOrthographic, geoPath } from 'd3-geo';
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { feature } from 'topojson-client';
import { bi, tx } from '../../i18n';
import { FONT, INK, MM, PAPER, TINT, pt } from '../../tokens';
import { canvasPainted } from '../kit/canvasPaint';
import { BODY_SHADOW_FILTER } from '../kit/shadow';
import type { ObjectProps } from '../types';
import { H, W } from './meta';
import {
  DESTINATIONS,
  MALAGA,
  clampLat,
  computeRoute,
  wrapLon,
  type DestinationId,
} from './model';

const CX = 58;
const CY = 52;
const R = 42;
const GRATICULE = geoGraticule().step([15, 15])();

let landPromise: Promise<object | null> | null = null;
let cachedLand: object | null = null;

function loadLand(): Promise<object | null> {
  if (cachedLand) return Promise.resolve(cachedLand);
  landPromise ??= import('world-atlas/land-110m.json')
    .then((mod) => {
      const atlas = (mod.default ?? mod) as { objects: { land: unknown } };
      cachedLand = feature(atlas as never, atlas.objects.land as never);
      return cachedLand;
    })
    .catch(() => null);
  return landPromise;
}

function shortestDeltaLon(from: number, to: number): number {
  let d = ((to - from + 540) % 360) - 180;
  if (d < -180) d += 360;
  return d;
}

export default function GeodesicGlobe({ lang, active, pxPerMm, reducedMotion, table }: ObjectProps) {
  const subscribeLight = useCallback((onChange: () => void) => table.on('light', onChange), [table]);
  const isUv = useSyncExternalStore(subscribeLight, () => table.light) === 'uv';

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [destId, setDestId] = useState<DestinationId>('tokyo');
  const [landReady, setLandReady] = useState(() => cachedLand !== null);

  const dest = useMemo(() => DESTINATIONS.find((d) => d.id === destId) ?? DESTINATIONS[0], [destId]);
  const route = useMemo(() => computeRoute(dest), [dest]);

  // Initial rotation frames the dramatic Málaga -> Tokyo polar arc right away!
  const rotRef = useRef<[number, number]>([-route.midpoint[0], -Math.min(58, Math.max(-45, route.midpoint[1] - 4))]);
  const targetRotRef = useRef<[number, number] | null>(null);
  const velRef = useRef<[number, number]>([0, 0]);
  const dragRef = useRef<{ lastX: number; lastY: number; lastTs: number } | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastFrameRef = useRef<number | null>(null);

  const routeRef = useRef(route);
  const destRef = useRef(dest);
  const isUvRef = useRef(isUv);
  const langRef = useRef(lang);

  useEffect(() => {
    routeRef.current = route;
    destRef.current = dest;
    isUvRef.current = isUv;
    langRef.current = lang;
  }, [dest, isUv, lang, route]);

  useEffect(() => {
    if (cachedLand) return;
    let mounted = true;
    void loadLand().then((g) => {
      if (mounted && g) setLandReady(true);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
  const scale = Math.min(18, Math.max(4, pxPerMm * dpr));
  const canvasW = Math.round(W * scale);
  const canvasH = Math.round(H * scale);

  const draw = useCallback(() => {
    const el = canvasRef.current;
    if (!el) return;
    const ctx = el.getContext('2d');
    if (!ctx) return;

    const uv = isUvRef.current;
    const curRoute = routeRef.current;
    const curDest = destRef.current;
    const [rLon, rLat] = rotRef.current;

    const sx = el.width / W;
    const sy = el.height / H;
    ctx.setTransform(sx, 0, 0, sy, 0, 0);
    ctx.clearRect(0, 0, W, H);

    const proj = geoOrthographic()
      .scale(R)
      .translate([CX, CY])
      .rotate([rLon, rLat, 0])
      .clipAngle(90);
    const path = geoPath(proj, ctx);

    // 1. Ocean sphere
    ctx.beginPath();
    ctx.arc(CX, CY, R, 0, Math.PI * 2);
    ctx.fillStyle = uv ? '#0d193d' : PAPER;
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.arc(CX, CY, R - 0.15, 0, Math.PI * 2);
    ctx.clip();

    // 2. Graticule lines
    ctx.beginPath();
    path(GRATICULE);
    ctx.strokeStyle = uv ? INK.blue : TINT.line;
    ctx.globalAlpha = uv ? 0.45 : 0.85;
    ctx.lineWidth = 0.2;
    ctx.stroke();
    ctx.globalAlpha = 1;

    // 3. Continents (world-atlas/land-110m)
    if (cachedLand) {
      ctx.beginPath();
      path(cachedLand);
      ctx.fillStyle = uv ? '#193173' : TINT.paperSoft;
      ctx.fill();
      ctx.strokeStyle = uv ? TINT.blueSoft : INK.navy;
      ctx.lineWidth = 0.24;
      ctx.stroke();
    }

    // 4. Flat-map Mercator straight line (rhumb line) in dashed navy/soft-blue
    const rhumbGeo = {
      type: 'LineString',
      coordinates: curRoute.rhumbPoints,
    };
    ctx.beginPath();
    path(rhumbGeo);
    ctx.strokeStyle = uv ? TINT.blueSoft : TINT.muted;
    ctx.lineWidth = 0.45;
    ctx.setLineDash([1.3, 1.1]);
    ctx.stroke();
    ctx.setLineDash([]);

    // 5. True Great-Circle geodesic arc (solid bold ultramarine)
    const gcGeo = {
      type: 'LineString',
      coordinates: curRoute.geodesicPoints,
    };
    ctx.beginPath();
    path(gcGeo);
    ctx.strokeStyle = uv ? PAPER : INK.blue;
    ctx.lineWidth = 0.92;
    ctx.lineCap = 'round';
    ctx.stroke();

    // 6. Plot origin (Málaga AGP - single lime highlight!) & destination city markers if on front hemisphere
    const drawPin = (coords: [number, number], code: string, isHome: boolean) => {
      // Check visibility on front hemisphere using angular distance to center (-rLon, -rLat)
      const pt2 = proj(coords);
      if (!pt2) return;
      const [px, py] = pt2;
      // Clip test via geoPath point visibility
      const dotCheck = path({ type: 'Point', coordinates: coords });
      if (dotCheck === undefined && Math.hypot(px - CX, py - CY) > R) return;
      // Exact dot-product front-hemisphere check
      const rad = Math.PI / 180;
      const lon1 = coords[0] * rad;
      const lat1 = coords[1] * rad;
      const lon0 = -rLon * rad;
      const lat0 = -rLat * rad;
      const cosC = Math.sin(lat0) * Math.sin(lat1) + Math.cos(lat0) * Math.cos(lat1) * Math.cos(lon1 - lon0);
      if (cosC < 0.02) return;

      ctx.beginPath();
      ctx.arc(px, py, isHome ? 2.1 : 1.75, 0, Math.PI * 2);
      ctx.fillStyle = isHome ? INK.lime : uv ? INK.blue : PAPER;
      ctx.fill();
      ctx.strokeStyle = isHome ? INK.navy : uv ? PAPER : INK.blue;
      ctx.lineWidth = isHome ? 0.38 : 0.6;
      ctx.stroke();

      // Code pill next to pin
      ctx.font = `700 ${pt(6.2)}px ${FONT.code}`;
      ctx.textAlign = px > CX + 20 ? 'right' : 'left';
      ctx.textBaseline = 'middle';
      const txPos = px > CX + 20 ? px - 3.0 : px + 3.0;
      ctx.lineWidth = 1.1;
      ctx.strokeStyle = uv ? '#0d193d' : PAPER;
      ctx.strokeText(code, txPos, py - 1.2);
      ctx.fillStyle = uv ? PAPER : INK.navy;
      ctx.fillText(code, txPos, py - 1.2);
    };

    drawPin(MALAGA.coords, MALAGA.code, true);
    drawPin(curDest.coords, curDest.code, false);

    // Subtle top-left spherical shading highlight (pure hairline arc, no gradients)
    ctx.beginPath();
    ctx.arc(CX, CY, R - 2.6, Math.PI * 1.08, Math.PI * 1.42);
    ctx.strokeStyle = uv ? TINT.blueSoft : PAPER;
    ctx.globalAlpha = uv ? 0.35 : 0.85;
    ctx.lineWidth = 0.85;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.globalAlpha = 1;

    ctx.restore();

    // Crisp outer rim of globe
    ctx.beginPath();
    ctx.arc(CX, CY, R, 0, Math.PI * 2);
    ctx.strokeStyle = uv ? TINT.blueSoft : INK.navy;
    ctx.lineWidth = 0.38;
    ctx.stroke();

    canvasPainted(el);
  }, []);

  const stopLoop = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    lastFrameRef.current = null;
  }, []);

  const kickLoop = useCallback(() => {
    if (!active || reducedMotion || rafRef.current !== null) return;
    lastFrameRef.current = null;
    const tick = (ts: number) => {
      const prev = lastFrameRef.current ?? ts;
      lastFrameRef.current = ts;
      const dt = Math.min(0.05, Math.max(0.001, (ts - prev) / 1000));
      let keepGoing = false;

      const tgt = targetRotRef.current;
      if (tgt) {
        const dLon = shortestDeltaLon(rotRef.current[0], tgt[0]);
        const dLat = tgt[1] - rotRef.current[1];
        const k = 1 - Math.exp(-8.5 * dt);
        rotRef.current = [wrapLon(rotRef.current[0] + dLon * k), clampLat(rotRef.current[1] + dLat * k)];
        if (Math.hypot(dLon, dLat) < 0.15) {
          rotRef.current = [tgt[0], tgt[1]];
          targetRotRef.current = null;
        } else {
          keepGoing = true;
        }
      } else {
        const [vx, vy] = velRef.current;
        if (Math.hypot(vx, vy) > 0.6) {
          rotRef.current = [wrapLon(rotRef.current[0] + vx * dt), clampLat(rotRef.current[1] + vy * dt)];
          const decay = Math.exp(-4.2 * dt);
          velRef.current = [vx * decay, vy * decay];
          keepGoing = true;
        } else {
          velRef.current = [0, 0];
        }
      }

      draw();
      if (keepGoing && active) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        rafRef.current = null;
        lastFrameRef.current = null;
      }
    };
    rafRef.current = requestAnimationFrame(tick);
  }, [active, draw, reducedMotion]);

  useEffect(() => {
    draw();
  }, [draw, canvasW, canvasH, isUv, lang, landReady, destId]);

  useEffect(() => {
    if (!active) stopLoop();
    return stopLoop;
  }, [active, stopLoop]);

  const pickDestination = (id: DestinationId) => {
    setDestId(id);
    const nextDest = DESTINATIONS.find((d) => d.id === id) ?? DESTINATIONS[0];
    const nextRoute = computeRoute(nextDest);
    routeRef.current = nextRoute;
    destRef.current = nextDest;
    velRef.current = [0, 0];
    const goal: [number, number] = [
      wrapLon(-nextRoute.midpoint[0]),
      clampLat(-Math.min(58, Math.max(-45, nextRoute.midpoint[1] - 4))),
    ];
    if (reducedMotion || !active) {
      targetRotRef.current = null;
      rotRef.current = goal;
      draw();
    } else {
      targetRotRef.current = goal;
      kickLoop();
    }
  };

  const onGlobePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!active || !e.isPrimary || e.button !== 0) return;
    e.stopPropagation();
    stopLoop();
    targetRotRef.current = null;
    velRef.current = [0, 0];
    e.currentTarget.setPointerCapture?.(e.pointerId);
    dragRef.current = { lastX: e.clientX, lastY: e.clientY, lastTs: performance.now() };
  };

  const onGlobePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || !active) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const degPerPx = 180 / Math.max(40, rect.width);
    const dx = (e.clientX - drag.lastX) * degPerPx;
    const dy = (e.clientY - drag.lastY) * degPerPx;
    const now = performance.now();
    const dt = Math.max(0.008, (now - drag.lastTs) / 1000);

    rotRef.current = [wrapLon(rotRef.current[0] + dx), clampLat(rotRef.current[1] - dy)];
    velRef.current = [Math.max(-220, Math.min(220, dx / dt)), Math.max(-140, Math.min(140, -dy / dt))];
    drag.lastX = e.clientX;
    drag.lastY = e.clientY;
    drag.lastTs = now;
    draw();
  };

  const onGlobePointerUp = () => {
    if (!dragRef.current) return;
    dragRef.current = null;
    if (!reducedMotion && Math.hypot(velRef.current[0], velRef.current[1]) > 4) {
      kickLoop();
    } else {
      velRef.current = [0, 0];
    }
  };

  const onGlobeKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!active) return;
    const step = e.shiftKey ? 24 : 10;
    const map: Record<string, [number, number]> = {
      ArrowLeft: [step, 0],
      ArrowRight: [-step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    };
    const delta = map[e.key];
    if (delta) {
      e.preventDefault();
      e.stopPropagation();
      targetRotRef.current = null;
      rotRef.current = [wrapLon(rotRef.current[0] + delta[0]), clampLat(rotRef.current[1] + delta[1])];
      draw();
    } else if (e.key === 'Home') {
      e.preventDefault();
      pickDestination(destId);
    }
  };

  const label = (es: string, en: string) => tx(bi(es, en), lang);
  const bg = isUv ? INK.navy : PAPER;
  const fg = isUv ? PAPER : INK.navy;
  const edge = isUv ? TINT.blueSoft : INK.navy;
  const muted = isUv ? TINT.blueSoft : TINT.muted;

  // Meridian arc geometry (half-ring sweeping around the right side of the globe)
  const arcR = 47.4;
  const ticks = [-75, -60, -45, -30, -15, 0, 15, 30, 45, 60, 75];

  return (
    <div
      style={{
        position: 'relative',
        width: W * MM,
        height: H * MM,
        userSelect: 'none',
        filter: BODY_SHADOW_FILTER,
      }}
    >
      {/* Armillary meridian arc & engraved brass-style pedestal silhouette (transparent outside) */}
      <svg
        viewBox={`0 0 ${W} ${H}`}
        width={W * MM}
        height={H * MM}
        aria-hidden="true"
        style={{ position: 'absolute', inset: 0, display: 'block', pointerEvents: 'none' }}
      >
        {/* Polar axle pins joining meridian arc to globe */}
        <line x1={CX} y1={CY - arcR} x2={CX} y2={CY - R} stroke={edge} strokeWidth={1.1} />
        <line x1={CX} y1={CY + R} x2={CX} y2={CY + arcR} stroke={edge} strokeWidth={1.1} />

        {/* Engraved graduated right half-meridian ring */}
        <path
          d={`M ${CX},${CY - arcR} A ${arcR},${arcR} 0 0 1 ${CX},${CY + arcR}`}
          fill="none"
          stroke={isUv ? '#101d42' : TINT.paperSoft}
          strokeWidth={3.6}
          strokeLinecap="round"
        />
        <path
          d={`M ${CX},${CY - arcR - 1.8} A ${arcR + 1.8},${arcR + 1.8} 0 0 1 ${CX},${CY + arcR + 1.8}`}
          fill="none"
          stroke={edge}
          strokeWidth={0.32}
        />
        <path
          d={`M ${CX},${CY - arcR + 1.8} A ${arcR - 1.8},${arcR - 1.8} 0 0 1 ${CX},${CY + arcR - 1.8}`}
          fill="none"
          stroke={edge}
          strokeWidth={0.28}
        />
        {ticks.map((deg) => {
          const a = (deg * Math.PI) / 180;
          const major = deg % 30 === 0;
          const r1 = arcR - 1.7;
          const r2 = arcR + (major ? 1.5 : 0.4);
          return (
            <line
              key={deg}
              x1={CX + Math.cos(a) * r1}
              y1={CY + Math.sin(a) * r1}
              x2={CX + Math.cos(a) * r2}
              y2={CY + Math.sin(a) * r2}
              stroke={edge}
              strokeWidth={major ? 0.3 : 0.2}
            />
          );
        })}

        {/* Polar cap finials */}
        <circle cx={CX} cy={CY - arcR} r={1.6} fill={bg} stroke={edge} strokeWidth={0.3} />
        <circle cx={CX} cy={CY + arcR} r={1.8} fill={bg} stroke={edge} strokeWidth={0.3} />

        {/* Turned pedestal stem + instrument console plinth (y = 97..123.5 mm) */}
        <rect x={CX - 4.5} y={CY + arcR - 0.5} width={9} height={5.2} fill={isUv ? '#101d42' : TINT.paperSoft} stroke={edge} strokeWidth={0.3} />
        <path
          d="M 10,102 H 106 L 111,107 V 120.5 C 111,122.4 109.5,123.6 107.4,123.6 H 8.6 C 6.5,123.6 5,122.4 5,120.5 V 107 Z"
          fill={bg}
          stroke={edge}
          strokeWidth={0.38}
        />
        <line x1={9} y1={113.4} x2={W - 9} y2={113.4} stroke={isUv ? INK.blue : TINT.line} strokeWidth={0.22} />

        {/* Route telemetry engraved on upper plinth band */}
        <text x={11} y={109.2} fontFamily={FONT.display} fontWeight={700} fontSize={pt(7.8)} fill={fg}>
          {`AGP → ${dest.code} (${lang === 'es' ? dest.es : dest.en})`}
        </text>
        <text x={W - 11} y={109.1} textAnchor="end" fontFamily={FONT.code} fontSize={pt(6.2)} fill={fg}>
          {`${Math.round(route.geodesicKm).toLocaleString('en-US')}\u2009km`}
          <tspan fill={isUv ? TINT.blueSoft : INK.blue}>
            {` · ${label('ahorra', 'saves')} ${Math.round(route.savedKm)}\u2009km`}
          </tspan>
        </text>
      </svg>

      {/* DPR-aware orthographic Earth canvas */}
      <canvas
        ref={canvasRef}
        width={canvasW}
        height={canvasH}
        data-exhibit-canvas-font={(pt(6.2) * canvasW) / W}
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          width: W * MM,
          height: H * MM,
          pointerEvents: 'none',
          display: 'block',
        }}
      />

      {/* Circular interactive drag & keyboard sphere surface */}
      <div
        role="application"
        tabIndex={0}
        data-nodrag
        aria-label={label(
          `Globo ortodrómico de Málaga a ${dest.es}: ${Math.round(route.geodesicKm)} km, ahorra ${Math.round(route.savedKm)} km frente al mapa plano. Arrastra o usa las flechas para girar.`,
          `Great-circle globe from Málaga to ${dest.en}: ${Math.round(route.geodesicKm)} km, saving ${Math.round(route.savedKm)} km over a flat map. Drag or use arrows to spin.`,
        )}
        onPointerDown={onGlobePointerDown}
        onPointerMove={onGlobePointerMove}
        onPointerUp={onGlobePointerUp}
        onPointerCancel={onGlobePointerUp}
        onKeyDown={onGlobeKeyDown}
        style={{
          position: 'absolute',
          left: (CX - R) * MM,
          top: (CY - R) * MM,
          width: R * 2 * MM,
          height: R * 2 * MM,
          borderRadius: '50%',
          cursor: 'grab',
          touchAction: 'none',
        }}
      />

      {/* Compact legend stamp top-left floating subtly? Keep zero loose text outside silhouette —
          all info lives cleanly on the engraved plinth! */}
      <div
        data-nodrag
        onPointerDown={(e) => e.stopPropagation()}
        role="group"
        aria-label={label('Destinos desde Málaga', 'Destinations from Málaga')}
        style={{
          position: 'absolute',
          left: 8.5 * MM,
          right: 8.5 * MM,
          bottom: 2.2 * MM,
          display: 'grid',
          gridTemplateColumns: 'repeat(6, 1fr)',
          gap: 1.0 * MM,
        }}
      >
        {DESTINATIONS.map((item) => {
          const on = item.id === destId;
          return (
            <button
              key={item.id}
              type="button"
              className="hoja-printed-tab"
              aria-pressed={on}
              onClick={() => pickDestination(item.id)}
              style={{
                minHeight: 6.2 * MM,
                padding: `0 ${0.4 * MM}px`,
                fontSize: pt(6.2) * MM,
                background: on ? (isUv ? INK.blue : TINT.selectedSoft) : bg,
                color: isUv ? PAPER : on ? INK.blue : muted,
                borderColor: isUv ? TINT.blueSoft : on ? INK.blue : INK.navy,
              }}
            >
              {item.code}
            </button>
          );
        })}
      </div>
    </div>
  );
}
