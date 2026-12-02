// Avocado cutaway microeconomics instrument (94 × 126 mm real pear silhouette).
//
// Inspired by Alejandro's venture Frulogy (Axarquía, Málaga organic avocados
// direct from farmer to European table in 48 h). Transparent outside the organic
// avocado cross-section: the creamy mesocarp holds an interactive supply/demand
// chart with directly draggable S and D curves, consumer/producer surplus, and
// deadweight loss; the wooden avocado pit at the bottom toggles between the
// classic middleman chain and Frulogy 48 h direct shipping.

import '../kit/object-style.css';
import { useCallback, useId, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { bi, tx } from '../../i18n';
import { FONT, INK, MM, PAPER, TINT, pt } from '../../tokens';
import { BODY_SHADOW_FILTER } from '../kit/shadow';
import type { ObjectProps } from '../types';
import { H, W } from './meta';
import {
  P_MAX,
  Q_MAX,
  SHOCKS,
  clampDemandShift,
  clampSupplyShift,
  demandPrice,
  solveMarket,
  supplyPrice,
  type ChannelMode,
  type ShockId,
} from './model';

// Chart rectangle tucked safely inside the creamy avocado flesh
const CHART = { x: 21, y: 29.5, w: 52, h: 42.5 };
const PIT = { cx: 47, cy: 99.6, rx: 14.6, ry: 10.4 };

// Organic Hass avocado silhouette paths (centred at x = 47 mm, transparent outside)
const SKIN_OUTER =
  'M 47,5.2 C 65,5.2 79,15 86,34 C 92.5,52 93.8,72 91.2,91.5 C 88.6,112 70.5,125.4 47,125.4 C 23.5,125.4 5.4,112 2.8,91.5 C 0.2,72 1.5,52 8,34 C 15,15 29,5.2 47,5.2 Z';
const SKIN_INNER =
  'M 47,8.4 C 63,8.4 76,17.4 82.6,35 C 88.6,52.2 89.8,71.5 87.4,90.5 C 85,109 68.5,121.8 47,121.8 C 25.5,121.8 9,109 6.6,90.5 C 4.2,71.5 5.4,52.2 11.4,35 C 18,17.4 31,8.4 47,8.4 Z';
const STEM_NUB = 'M 44.3,5.5 L 45.2,1.3 C 46.4,0.8 47.6,0.8 48.8,1.3 L 49.7,5.5 Z';

function qToX(q: number): number {
  return CHART.x + (q / Q_MAX) * CHART.w;
}

function pToY(p: number): number {
  return CHART.y + CHART.h - (p / P_MAX) * CHART.h;
}

function lineClipToChart(pAt0: number, slope: number): { x1: number; y1: number; x2: number; y2: number } | null {
  // Curve p(q) = pAt0 + slope * q clipped to q in [0, Q_MAX], p in [0, P_MAX]
  const pts: Array<[number, number]> = [];
  const check = (q: number, p: number) => {
    if (q >= -1e-6 && q <= Q_MAX + 1e-6 && p >= -1e-6 && p <= P_MAX + 1e-6) {
      const cq = Math.max(0, Math.min(Q_MAX, q));
      const cp = Math.max(0, Math.min(P_MAX, p));
      if (!pts.some(([aq, ap]) => Math.hypot(aq - cq, ap - cp) < 0.05)) {
        pts.push([cq, cp]);
      }
    }
  };
  check(0, pAt0);
  check(Q_MAX, pAt0 + slope * Q_MAX);
  if (Math.abs(slope) > 1e-6) {
    check(-pAt0 / slope, 0);
    check((P_MAX - pAt0) / slope, P_MAX);
  }
  if (pts.length < 2) return null;
  pts.sort((a, b) => a[0] - b[0]);
  return {
    x1: qToX(pts[0][0]),
    y1: pToY(pts[0][1]),
    x2: qToX(pts[pts.length - 1][0]),
    y2: pToY(pts[pts.length - 1][1]),
  };
}

export default function AvocadoMarket({ lang, active, table }: ObjectProps) {
  const uid = useId().replace(/:/g, '');
  const skinHatchId = `avo-skin-${uid}`;
  const dwlHatchId = `avo-dwl-${uid}`;
  const chartClipId = `avo-clip-${uid}`;

  const subscribeLight = useCallback((onChange: () => void) => table.on('light', onChange), [table]);
  const isUv = useSyncExternalStore(subscribeLight, () => table.light) === 'uv';

  const [demandShift, setDemandShift] = useState(0);
  const [supplyShift, setSupplyShift] = useState(0);
  const [mode, setMode] = useState<ChannelMode>('middlemen');
  const [activeShock, setActiveShock] = useState<ShockId | null>('normal');
  const [dragging, setDragging] = useState<'demand' | 'supply' | null>(null);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragRef = useRef<{ curve: 'demand' | 'supply'; startClientY: number; startShift: number } | null>(null);

  const eq = useMemo(
    () => solveMarket({ demandShift, supplyShift, mode }),
    [demandShift, supplyShift, mode],
  );

  const label = (es: string, en: string) => tx(bi(es, en), lang);

  const applyShock = (id: ShockId) => {
    if (!active) return;
    setDemandShift(SHOCKS[id].demandShift);
    setSupplyShift(SHOCKS[id].supplyShift);
    setActiveShock(id);
  };

  const toggleMode = () => {
    if (!active) return;
    setMode((m) => (m === 'middlemen' ? 'frulogy' : 'middlemen'));
  };

  const onCurvePointerDown = (curve: 'demand' | 'supply', e: React.PointerEvent<SVGGElement>) => {
    if (!active || !e.isPrimary || e.button !== 0) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    dragRef.current = {
      curve,
      startClientY: e.clientY,
      startShift: curve === 'demand' ? demandShift : supplyShift,
    };
    setDragging(curve);
    setActiveShock(null);
  };

  const onCurvePointerMove = (e: React.PointerEvent<SVGGElement>) => {
    const drag = dragRef.current;
    if (!drag || !active) return;
    const svg = svgRef.current;
    const rect = svg?.getBoundingClientRect();
    const pxPerMmActual = rect ? rect.height / H : MM;
    const dyMm = (e.clientY - drag.startClientY) / pxPerMmActual;
    const dp = -(dyMm / CHART.h) * P_MAX;
    if (drag.curve === 'demand') {
      setDemandShift(clampDemandShift(drag.startShift + dp));
    } else {
      setSupplyShift(clampSupplyShift(drag.startShift + dp));
    }
  };

  const onCurvePointerUp = () => {
    dragRef.current = null;
    setDragging(null);
  };

  const onCurveKeyDown = (curve: 'demand' | 'supply', e: React.KeyboardEvent<SVGGElement>) => {
    if (!active) return;
    const step = e.key === 'ArrowUp' || e.key === 'ArrowRight' ? 0.35 : e.key === 'ArrowDown' || e.key === 'ArrowLeft' ? -0.35 : 0;
    if (!step) return;
    e.preventDefault();
    e.stopPropagation();
    setActiveShock(null);
    if (curve === 'demand') setDemandShift((v) => clampDemandShift(v + step));
    else setSupplyShift((v) => clampSupplyShift(v + step));
  };

  // Coordinates for SVG geometry
  const dLine = lineClipToChart(eq.ad, -0.08);
  const sLine = lineClipToChart(eq.as, 0.08);
  const sWedgeLine = lineClipToChart(eq.as + eq.tau, 0.08);

  const qStarX = qToX(eq.qStar);
  const pConsY = pToY(eq.pConsumer);
  const pFarmY = pToY(eq.pFarmer);
  const qFreeX = qToX(eq.qFree);
  const pFreeY = pToY(eq.pFree);

  // Draggable handles placed on unobstructed sections of D and S
  const dHandleQ = 76;
  const dHandleP = Math.max(0.8, Math.min(P_MAX - 0.7, demandPrice(eq.ad, dHandleQ)));
  const sHandleQ = 78;
  const sHandleP = Math.max(0.8, Math.min(P_MAX - 0.7, supplyPrice(eq.as, sHandleQ)));

  const isFrulogy = mode === 'frulogy';
  const sold = eq.qStar / 5;
  const possible = eq.qFree / 5;
  const crateWidth = 62 / Math.max(1, Math.ceil(possible));
  const farmWidth = eq.farmerShare * 62;
  const skinBg = isUv ? '#0f1d45' : TINT.paperSoft;
  const fleshBg = isUv ? INK.navy : PAPER;
  const inkMain = isUv ? PAPER : INK.navy;
  const inkMuted = isUv ? TINT.blueSoft : TINT.muted;
  const inkLine = isUv ? TINT.blueSoft : INK.navy;

  const SHOCK_LIST: ReadonlyArray<{ id: ShockId; es: string; en: string }> = [
    { id: 'drought', es: 'SEQUÍA', en: 'DROUGHT' },
    { id: 'normal', es: 'NORMAL', en: 'NORMAL' },
    { id: 'harvest', es: 'COSECHA', en: 'HARVEST' },
    { id: 'boom', es: 'BOOM', en: 'BOOM' },
  ];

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
      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        width={W * MM}
        height={H * MM}
        role="img"
        aria-label={label(
          `Lonja del aguacate Frulogy. Modo ${isFrulogy ? 'directo 48 h' : 'intermediarios'}. Precio al consumidor ${eq.pConsumer.toFixed(2)} euros por kilo, agricultor ${eq.pFarmer.toFixed(2)} euros por kilo.`,
          `Frulogy avocado market. Mode ${isFrulogy ? '48 h direct' : 'middlemen'}. Consumer price ${eq.pConsumer.toFixed(2)} euros per kg, farmer ${eq.pFarmer.toFixed(2)} euros per kg.`,
        )}
        style={{ position: 'absolute', inset: 0, display: 'block' }}
      >
        <defs>
          <pattern id={skinHatchId} width="2.2" height="2.2" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
            <circle cx="0.8" cy="0.8" r="0.32" fill={isUv ? TINT.blueSoft : INK.navy} fillOpacity={isUv ? 0.35 : 0.22} />
            <circle cx="1.9" cy="1.8" r="0.24" fill={isUv ? INK.blue : INK.navy} fillOpacity={isUv ? 0.45 : 0.16} />
          </pattern>
          <pattern id={dwlHatchId} width="1.8" height="1.8" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">
            <line x1="0" y1="0" x2="0" y2="1.8" stroke={isUv ? TINT.blueSoft : INK.navy} strokeWidth={0.42} />
          </pattern>
          <clipPath id={chartClipId}>
            <rect x={CHART.x} y={CHART.y} width={CHART.w} height={CHART.h} />
          </clipPath>
        </defs>

        {/* Botanical stem pedicel */}
        <path d={STEM_NUB} fill={isUv ? INK.blue : INK.navy} stroke={inkLine} strokeWidth={0.28} />

        {/* Hass avocado textured outer epicarp skin */}
        <path d={SKIN_OUTER} fill={skinBg} stroke={inkLine} strokeWidth={0.38} />
        <path d={SKIN_OUTER} fill={`url(#${skinHatchId})`} pointerEvents="none" />

        {/* Creamy inner mesocarp flesh */}
        <path d={SKIN_INNER} fill={fleshBg} stroke={isUv ? INK.blue : TINT.fieldLine} strokeWidth={0.28} />

        {/* Top botanical/market title tucked in the avocado neck */}
        <text
          x={W / 2}
          y={16.5}
          textAnchor="middle"
          fontFamily={FONT.display}
          fontWeight={700}
          fontSize={pt(9.5)}
          letterSpacing="0.04em"
          fill={inkMain}
        >
          {label('LONJA DEL AGUACATE', 'AVOCADO MARKET')}
        </text>
        <text
          x={W / 2}
          y={22.2}
          textAnchor="middle"
          fontFamily={FONT.code}
          fontSize={3.15}
          fill={isUv ? TINT.blueSoft : INK.blue}
        >
          {label('PAGO POR KILO · CUOTA DEL CAMPO', 'PRICE PER KILO · FARM SHARE')}
        </text>
        <rect x={16} y={24.4} width={62} height={2.45} fill={fleshBg} stroke={inkLine} strokeWidth=".28" />
        <rect x={16} y={24.4} width={farmWidth} height={2.45} fill={isUv ? TINT.blueSoft : INK.blue} />
        <path d={`M ${16 + farmWidth} 24.4 V 26.85`} stroke={inkLine} strokeWidth=".38" />

        {/* ---- Marshallian Supply & Demand Chart (x=21..73, y=29.5..72) ---- */}
        <g>
          {/* Chart backing */}
          <rect
            x={CHART.x}
            y={CHART.y}
            width={CHART.w}
            height={CHART.h}
            fill={isUv ? '#101d42' : TINT.paperSoft}
            fillOpacity={isUv ? 0.9 : 0.45}
            stroke={isUv ? TINT.blueSoft : TINT.line}
            strokeWidth={0.22}
          />

          {/* Subtle price grid lines */}
          {[2, 4, 6, 8].map((p) => {
            const y = pToY(p);
            return (
              <g key={p}>
                <line
                  x1={CHART.x}
                  y1={y}
                  x2={CHART.x + CHART.w}
                  y2={y}
                  stroke={isUv ? INK.blue : TINT.line}
                  strokeOpacity={isUv ? 0.4 : 0.85}
                  strokeWidth={0.18}
                  strokeDasharray="1 1.2"
                />
                <text
                  x={CHART.x - 1.4}
                  y={y + 0.8}
                  textAnchor="end"
                  fontFamily={FONT.code}
                  fontSize={3.15}
                  fill={inkMuted}
                >
                  {p}€
                </text>
              </g>
            );
          })}

          {/* Economic areas clipped strictly to chart bounds */}
          <g clipPath={`url(#${chartClipId})`}>
            {/* Consumer surplus (CS) triangle */}
            {eq.qStar > 0.2 && (
              <polygon
                points={`${qToX(0)},${pToY(eq.ad)} ${qStarX},${pConsY} ${qToX(0)},${pConsY}`}
                fill={isUv ? INK.blue : TINT.blueSoft}
                fillOpacity={isUv ? 0.28 : 0.28}
              />
            )}

            {/* Producer surplus (PS) triangle */}
            {eq.qStar > 0.2 && (
              <polygon
                points={`${qToX(0)},${pToY(eq.as)} ${qStarX},${pFarmY} ${qToX(0)},${pFarmY}`}
                fill={isUv ? TINT.blueSoft : TINT.selectedSoft}
                fillOpacity={isUv ? 0.22 : 0.9}
              />
            )}

            {/* Middleman price wedge rectangle */}
            {eq.qStar > 0.2 && (
              <rect
                x={qToX(0)}
                y={pConsY}
                width={qStarX - qToX(0)}
                height={Math.max(0, pFarmY - pConsY)}
                fill={isUv ? '#1a37b4' : TINT.fieldLine}
                fillOpacity={isUv ? 0.38 : 0.34}
              />
            )}

            {/* Deadweight Loss (DWL) hatched triangle — vanishes with Frulogy! */}
            {eq.qFree > eq.qStar + 0.2 && (
              <polygon
                points={`${qStarX},${pConsY} ${qFreeX},${pFreeY} ${qStarX},${pFarmY}`}
                fill={`url(#${dwlHatchId})`}
                stroke={isUv ? TINT.blueSoft : INK.navy}
                strokeWidth={0.28}
              />
            )}

            {/* Supply curve with middleman wedge S + τ (dashed) */}
            {sWedgeLine && (
              <line
                x1={sWedgeLine.x1}
                y1={sWedgeLine.y1}
                x2={sWedgeLine.x2}
                y2={sWedgeLine.y2}
                stroke={isUv ? TINT.blueSoft : TINT.muted}
                strokeWidth={0.32}
                strokeDasharray="1.4 1.1"
              />
            )}

            {/* Farm Supply curve S (solid navy) */}
            {sLine && (
              <line
                x1={sLine.x1}
                y1={sLine.y1}
                x2={sLine.x2}
                y2={sLine.y2}
                stroke={inkMain}
                strokeWidth={dragging === 'supply' ? 0.85 : 0.58}
              />
            )}

            {/* Demand curve D (solid ultramarine) */}
            {dLine && (
              <line
                x1={dLine.x1}
                y1={dLine.y1}
                x2={dLine.x2}
                y2={dLine.y2}
                stroke={isUv ? TINT.blueSoft : INK.blue}
                strokeWidth={dragging === 'demand' ? 0.85 : 0.62}
              />
            )}

            {/* Equilibrium drop lines */}
            {eq.qStar > 0.2 && (
              <g stroke={inkMain} strokeWidth={0.24} strokeDasharray="0.9 0.9">
                <line x1={qStarX} y1={pConsY} x2={qStarX} y2={CHART.y + CHART.h} />
                <line x1={CHART.x} y1={pConsY} x2={qStarX} y2={pConsY} />
                <line x1={CHART.x} y1={pFarmY} x2={qStarX} y2={pFarmY} />
              </g>
            )}

            {/* UV surplus micro-annotations */}
            {isUv && eq.qStar > 8 && (
              <g fontFamily={FONT.code} fontSize={3.15} fill={TINT.blueSoft}>
                <text x={CHART.x + 2.5} y={pConsY - 2.2}>CS</text>
                <text x={CHART.x + 2.5} y={pFarmY + 4.4}>PS</text>
                {eq.deadweightLoss > 2 && (
                  <text x={qStarX + 1.8} y={(pConsY + pFarmY) / 2 + 1} fill={PAPER}>
                    DWL
                  </text>
                )}
              </g>
            )}

            {/* Frictionless reference dot */}
            <circle cx={qFreeX} cy={pFreeY} r={0.9} fill="none" stroke={inkMuted} strokeWidth={0.25} />

            {/* Farm-gate price point */}
            {eq.qStar > 0.2 && (
              <circle cx={qStarX} cy={pFarmY} r={1.35} fill={fleshBg} stroke={inkMain} strokeWidth={0.42} />
            )}

            {/* Consumer equilibrium point (the single lime dot when Frulogy active, or UV beacon) */}
            {eq.qStar > 0.2 && (
              <circle
                cx={qStarX}
                cy={pConsY}
                r={1.85}
                fill={isFrulogy || isUv ? INK.lime : INK.blue}
                stroke={INK.navy}
                strokeWidth={0.35}
              />
            )}
          </g>

          {/* Crisp axes L-frame */}
          <path
            d={`M ${CHART.x},${CHART.y} V ${CHART.y + CHART.h} H ${CHART.x + CHART.w}`}
            fill="none"
            stroke={inkLine}
            strokeWidth={0.32}
          />
          <text x={CHART.x + CHART.w} y={CHART.y + CHART.h + 3.4} textAnchor="end" fontFamily={FONT.code} fontSize={3.15} fill={inkMuted}>
            Q (t)
          </text>
          <text x={CHART.x + 1} y={CHART.y - 1.2} fontFamily={FONT.code} fontSize={3.15} fill={inkMuted}>
            P (€/kg)
          </text>

          {/* Draggable handle for Demand curve D */}
          <g
            role="slider"
            tabIndex={0}
            data-nodrag
            aria-label={label('Mover curva de demanda D (flechas arriba/abajo)', 'Drag demand curve D (up/down arrows)')}
            aria-valuemin={-2.4}
            aria-valuemax={2.4}
            aria-valuenow={Number(demandShift.toFixed(2))}
            onPointerDown={(e) => onCurvePointerDown('demand', e)}
            onPointerMove={onCurvePointerMove}
            onPointerUp={onCurvePointerUp}
            onLostPointerCapture={onCurvePointerUp}
            onKeyDown={(e) => onCurveKeyDown('demand', e)}
            style={{ cursor: 'ns-resize', touchAction: 'none' }}
          >
            <circle cx={qToX(dHandleQ)} cy={pToY(dHandleP)} r={5.5} fill="transparent" />
            <circle
              cx={qToX(dHandleQ)}
              cy={pToY(dHandleP)}
              r={2.8}
              fill={isUv ? INK.blue : PAPER}
              stroke={isUv ? PAPER : INK.blue}
              strokeWidth={0.42}
            />
            <text
              x={qToX(dHandleQ)}
              y={pToY(dHandleP) + 1.0}
              textAnchor="middle"
              fontFamily={FONT.code}
              fontWeight={700}
              fontSize={3.15}
              fill={isUv ? PAPER : INK.blue}
            >
              D
            </text>
          </g>

          {/* Draggable handle for Supply curve S */}
          <g
            role="slider"
            tabIndex={0}
            data-nodrag
            aria-label={label('Mover curva de oferta S (flechas arriba/abajo)', 'Drag supply curve S (up/down arrows)')}
            aria-valuemin={-1.6}
            aria-valuemax={2.6}
            aria-valuenow={Number(supplyShift.toFixed(2))}
            onPointerDown={(e) => onCurvePointerDown('supply', e)}
            onPointerMove={onCurvePointerMove}
            onPointerUp={onCurvePointerUp}
            onLostPointerCapture={onCurvePointerUp}
            onKeyDown={(e) => onCurveKeyDown('supply', e)}
            style={{ cursor: 'ns-resize', touchAction: 'none' }}
          >
            <circle cx={qToX(sHandleQ)} cy={pToY(sHandleP)} r={5.5} fill="transparent" />
            <circle
              cx={qToX(sHandleQ)}
              cy={pToY(sHandleP)}
              r={2.8}
              fill={isUv ? INK.navy : PAPER}
              stroke={inkLine}
              strokeWidth={0.42}
            />
            <text
              x={qToX(sHandleQ)}
              y={pToY(sHandleP) + 1.0}
              textAnchor="middle"
              fontFamily={FONT.code}
              fontWeight={700}
              fontSize={3.15}
              fill={inkMain}
            >
              S
            </text>
          </g>
        </g>

        {/* The two receipts beside the pit make the per-kilo quote readable on its own. */}
        <g fontFamily={FONT.display}>
          <path d="M 9 88 H 29 V 108 L 27 110 L 25 108 L 23 110 L 21 108 L 19 110 L 17 108 L 15 110 L 13 108 L 11 110 L 9 108 Z"
            fill={fleshBg} stroke={inkLine} strokeWidth=".3" />
          <path d="M 65 88 H 85 V 108 L 83 110 L 81 108 L 79 110 L 77 108 L 75 110 L 73 108 L 71 110 L 69 108 L 67 110 L 65 108 Z"
            fill={fleshBg} stroke={inkLine} strokeWidth=".3" />
          <text x="19" y="94" textAnchor="middle" fontSize="3.25" fill={inkMuted}>{label('Tienda', 'Shop')}</text>
          <text x="19" y="101.5" textAnchor="middle" fontSize="4.3" fontWeight="700" fill={inkMain}>
            {eq.pConsumer.toFixed(2)} €
          </text>
          <text x="75" y="94" textAnchor="middle" fontSize="3.25" fill={inkMuted}>{label('Campo', 'Farm')}</text>
          <text x="75" y="101.5" textAnchor="middle" fontSize="4.3" fontWeight="700" fill={inkMain}>
            {eq.pFarmer.toFixed(2)} €
          </text>
        </g>

        {/* Crates filled by the market; outlined crates represent forgone trade. */}
        <g transform="translate(16 111.6)" stroke={inkLine} strokeWidth=".28">
          {Array.from({ length: Math.ceil(possible) }, (_, i) => {
            const x = i * crateWidth;
            const width = Math.min(1, possible - i) * (crateWidth - .5);
            const fillWidth = Math.max(0, Math.min(1, sold - i)) * (crateWidth - .5);
            return <g key={i} transform={`translate(${x} 0)`}>
              <rect x="0" y="0" width={width} height="3.6" fill="none" />
              <rect x="0" y="0" width={fillWidth} height="3.6" fill={isUv ? TINT.blueSoft : INK.blue} stroke="none" />
              <path d={`M .3 1.8 H ${Math.max(.3, width - .3)}`} />
            </g>;
          })}
        </g>
        <text x="47" y="120" textAnchor="middle" fontFamily={FONT.display} fontSize="3.2" fill={inkMain}>
          {eq.qStar.toFixed(1)} {label('t/semana', 't/week')} · {label('pérdida', 'loss')} {eq.deadweightLoss.toFixed(1)} k€
        </text>

        {/* ---- Interactive Avocado Pit: Frulogy Direct vs Middlemen toggle ---- */}
        <g
          role="button"
          tabIndex={0}
          data-nodrag
          aria-pressed={isFrulogy}
          aria-label={label(
            isFrulogy
              ? 'Hueso Frulogy activo: venta directa en 48 horas. Pulsa para volver a intermediarios.'
              : 'Cadena con intermediarios. Pulsa el hueso para activar Frulogy directo 48 horas.',
            isFrulogy
              ? 'Frulogy 48 hour direct mode active. Press pit to restore middlemen.'
              : 'Traditional middlemen active. Press pit to switch to Frulogy 48 hour direct.',
          )}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={toggleMode}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              e.stopPropagation();
              toggleMode();
            }
          }}
          style={{ cursor: 'pointer' }}
        >
          {/* Pit outer recessed socket */}
          <ellipse
            cx={PIT.cx}
            cy={PIT.cy}
            rx={PIT.rx + 1.6}
            ry={PIT.ry + 1.5}
            fill={isUv ? '#0b1433' : TINT.paperSoft}
            stroke={isUv ? INK.blue : TINT.fieldLine}
            strokeWidth={0.25}
          />
          {/* Engraved woody pit body */}
          <ellipse
            cx={PIT.cx}
            cy={PIT.cy}
            rx={PIT.rx}
            ry={PIT.ry}
            fill={isFrulogy ? INK.navy : isUv ? '#16285a' : PAPER}
            stroke={isFrulogy ? (isUv ? TINT.blueSoft : INK.navy) : inkLine}
            strokeWidth={0.42}
          />
          {/* Concentric botanical seed-coat rings */}
          <ellipse
            cx={PIT.cx}
            cy={PIT.cy}
            rx={PIT.rx - 2.2}
            ry={PIT.ry - 2.1}
            fill="none"
            stroke={isFrulogy ? TINT.blueSoft : TINT.fieldLine}
            strokeOpacity={0.65}
            strokeWidth={0.22}
            strokeDasharray="1.8 1.2"
          />
          {/* Top-left specular seed highlight */}
          <path
            d={`M ${PIT.cx - 10.5},${PIT.cy - 5.2} Q ${PIT.cx - 5},${PIT.cy - 9} ${PIT.cx + 2},${PIT.cy - 8.7}`}
            fill="none"
            stroke={isFrulogy ? TINT.blueSoft : PAPER}
            strokeOpacity={0.65}
            strokeWidth={0.55}
            strokeLinecap="round"
          />
          {/* Pit label & farmer share readout */}
          <text
            x={PIT.cx}
            y={PIT.cy - 3.15}
            textAnchor="middle"
            fontFamily={FONT.display}
            fontWeight={700}
            fontSize={3.2}
            letterSpacing="0.06em"
            fill={isFrulogy ? PAPER : inkMain}
          >
            {isFrulogy ? 'FRULOGY 48H' : label('CADENA', 'CHAIN')}
          </text>
          <text
            x={PIT.cx}
            y={PIT.cy + 1.8}
            textAnchor="middle"
            fontFamily={FONT.code}
            fontWeight={600}
            fontSize={3.15}
            fill={isFrulogy ? PAPER : isUv ? TINT.blueSoft : INK.blue}
          >
            {`${Math.round(eq.farmerShare * 100)}% ${label('CAMPO', 'FARM')}`}
          </text>
          <text
            x={PIT.cx}
            y={PIT.cy + 6.8}
            textAnchor="middle"
            fontFamily={FONT.code}
            fontSize={3.15}
            fill={isFrulogy ? TINT.blueSoft : inkMuted}
          >
            {`τ ${eq.tau.toFixed(2)}€`}
          </text>
        </g>
      </svg>

      {/* Middle wide belt: 4 compact shock buttons positioned cleanly above the pit */}
      <div
        data-nodrag
        onPointerDown={(e) => e.stopPropagation()}
        style={{
          position: 'absolute',
          left: 11 * MM,
          right: 11 * MM,
          top: 76.2 * MM,
          display: 'grid',
          gridTemplateColumns: 'repeat(4, 1fr)',
          gap: 1.2 * MM,
        }}
      >
        {SHOCK_LIST.map((item) => {
          const on = activeShock === item.id;
          return (
            <button
              key={item.id}
              type="button"
              className="hoja-printed-tab"
              aria-pressed={on}
              onClick={() => applyShock(item.id)}
              style={{
                minHeight: 6.5 * MM,
                padding: `0 ${0.6 * MM}px`,
                fontSize: 3.15 * MM,
                background: on ? (isUv ? INK.blue : TINT.selectedSoft) : fleshBg,
                color: isUv ? PAPER : on ? INK.blue : INK.navy,
                borderColor: isUv ? TINT.blueSoft : on ? INK.blue : INK.navy,
              }}
            >
              {lang === 'es' ? item.es : item.en}
            </button>
          );
        })}
      </div>
    </div>
  );
}
