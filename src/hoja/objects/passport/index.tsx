import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { tx, type Lang } from '../../i18n';
import { FONT, INK, MM, OVERPRINT, PAPER, SPRING, TINT, pt } from '../../tokens';
import { TABLE_SHADOW, shadowOffset } from '../kit/shadow';
import type { ObjectProps } from '../types';
import { lambertLeafLighting, stepSpring, type SpringState } from './spring';
import {
  LEAF_H,
  LEAF_W,
  PASSPORT_STAMPS,
  PASSPORT_STATS,
  TOTAL_PAGES,
  buildGuillochePath,
  layoutLeafStamps,
  stampImperfection,
  uvFibresForPage,
  type PlacedStamp,
  type StampInk,
  type TransportMark,
} from './stamps';

const COVER_W = 88;
const COVER_H = 125;
const SPREAD_W = COVER_W * 2;
const BOARD_INSET_X = 1.5;
const BOARD_INSET_Y = 2;
const MAX_SPREAD = Math.floor((TOTAL_PAGES - 1) / 2); // 0..7 → pages 1-2 .. 15-16

type ActiveTurn = {
  dir: 1 | -1;
  fromSpread: number;
  toSpread: number;
  /** 0 = flat on right, 1 = flat on left. */
  spring: SpringState;
  target: 0 | 1;
};

function inkColors(ink: StampInk, uv: boolean, selected: boolean) {
  if (selected) {
    return { stroke: INK.navy, fill: INK.lime, accent: INK.navy, overprint: false };
  }
  if (uv) {
    if (ink === 'lime') return { stroke: INK.lime, fill: 'none', accent: INK.lime, overprint: false };
    if (ink === 'blue') return { stroke: TINT.blueSoft, fill: 'none', accent: INK.lime, overprint: false };
    return { stroke: TINT.line, fill: 'none', accent: TINT.blueSoft, overprint: false };
  }
  if (ink === 'navy') return { stroke: INK.navy, fill: 'none', accent: INK.navy, overprint: false };
  if (ink === 'blue') return { stroke: INK.blue, fill: 'none', accent: INK.blue, overprint: false };
  // Lime rubber stamp uses real blue-over-lime overprint (#0a4532) with a pale lime ink pad ring.
  return { stroke: OVERPRINT.blueOnLime, fill: TINT.limePale, accent: INK.navy, overprint: true };
}

function TransportGlyph({ kind, color }: { kind: TransportMark; color: string }) {
  switch (kind) {
    case 'air':
      return <path d="M-2.2,0.4 L0,-1.8 L2.2,0.4 M0,-1.8 L0,1.9 M-1.1,1.3 L1.1,1.3" stroke={color} strokeWidth={0.32} fill="none" strokeLinecap="round" />;
    case 'rail':
      return <path d="M-1.4,-1.4 H1.4 V0.9 H-1.4 Z M-1.1,1.6 L-0.6,0.9 M1.1,1.6 L0.6,0.9" stroke={color} strokeWidth={0.3} fill="none" />;
    case 'sea':
      return <path d="M-2,0.6 Q-1,0 0,0.6 T2,0.6 M-1.3,-0.1 L0,-1.5 L1.3,-0.1 Z" stroke={color} strokeWidth={0.3} fill="none" />;
    case 'road':
      return <path d="M-1.5,1.4 L-0.7,-1.4 M1.5,1.4 L0.7,-1.4 M0,-1.1 V-0.3 M0,0.3 V1.1" stroke={color} strokeWidth={0.3} fill="none" />;
  }
}

function RubberStamp({
  stamp,
  lang,
  uv,
  selected,
  interactive,
  onSelect,
}: {
  stamp: PlacedStamp;
  lang: Lang;
  uv: boolean;
  selected: boolean;
  interactive: boolean;
  onSelect?: (id: string) => void;
}) {
  const imp = useMemo(() => stampImperfection(stamp.id), [stamp.id]);
  const colors = inkColors(stamp.ink, uv, selected);
  const place = tx(stamp.place, lang).toUpperCase();
  const city = tx(stamp.city, lang);
  const fullPlace = place.length > 16 ? `${place.slice(0, 15)}·` : place;
  const placeSizeRound = fullPlace.length > 11 ? 1.55 : fullPlace.length > 8 ? 1.75 : 2.05;
  const placeSizeRect = fullPlace.length > 12 ? 2.65 : fullPlace.length > 9 ? 3.05 : 3.45;
  const placeSizeOval = fullPlace.length > 11 ? 1.4 : fullPlace.length > 8 ? 1.72 : 2.0;
  const placeSizeShield = fullPlace.length > 10 ? 2.15 : 2.75;
  const w = stamp.w;
  const h = stamp.h;
  const rx = w / 2;
  const ry = h / 2;

  const shapeSvg = (
    <svg
      width={w * MM}
      height={h * MM}
      viewBox={`${-rx - 1} ${-ry - 1} ${w + 2} ${h + 2}`}
      style={{ display: 'block', overflow: 'visible' }}
      aria-hidden="true"
    >
      {/* Selected lime halo */}
      {selected && (
        <rect
          x={-rx - 0.9}
          y={-ry - 0.9}
          width={w + 1.8}
          height={h + 1.8}
          rx={stamp.shape === 'round' || stamp.shape === 'oval' ? rx : 2.2}
          fill={INK.lime}
          fillOpacity={0.38}
          stroke={INK.lime}
          strokeWidth={0.55}
        />
      )}

      <g opacity={selected ? 1 : imp.inkAlpha}>
        {stamp.shape === 'round' && (
          <>
            <circle
              cx={0}
              cy={0}
              r={rx - 0.6}
              fill={colors.overprint ? colors.fill : 'none'}
              fillOpacity={colors.overprint ? 0.55 : 0}
              stroke={colors.stroke}
              strokeWidth={0.62}
              strokeDasharray={imp.dashPattern}
              transform={`rotate(${imp.breakAngle})`}
            />
            <circle
              cx={imp.doubleDx}
              cy={imp.doubleDy}
              r={rx - 2.3}
              fill="none"
              stroke={colors.stroke}
              strokeWidth={0.28}
              strokeDasharray="1.1 0.8"
            />
            <line x1={-rx + 3.2} y1={-3.5} x2={rx - 3.2} y2={-3.5} stroke={colors.stroke} strokeWidth={0.24} />
            <line x1={-rx + 3.2} y1={3.8} x2={rx - 3.2} y2={3.8} stroke={colors.stroke} strokeWidth={0.24} />
            <text
              x={0}
              y={-5.2}
              textAnchor="middle"
              fontFamily={FONT.code}
              fontSize={placeSizeRound}
              fontWeight={500}
              letterSpacing={0.2}
              fill={colors.stroke}
            >
              {fullPlace}
            </text>
            <text
              x={-1.8}
              y={1.9}
              textAnchor="middle"
              fontFamily={FONT.display}
              fontSize={6.8}
              fontWeight={700}
              letterSpacing={0.4}
              fill={colors.accent}
            >
              {stamp.code}
            </text>
            <g transform="translate(5.8, 0)">
              <TransportGlyph kind={imp.transport} color={colors.stroke} />
            </g>
            <text
              x={0}
              y={7.4}
              textAnchor="middle"
              fontFamily={FONT.code}
              fontSize={2.3}
              fontWeight={500}
              fill={colors.stroke}
            >
              {stamp.year} · {imp.serial}
            </text>
          </>
        )}

        {stamp.shape === 'rect' && (
          <>
            <rect
              x={-rx + 0.5}
              y={-ry + 0.5}
              width={w - 1}
              height={h - 1}
              rx={1.8}
              fill={colors.overprint ? colors.fill : 'none'}
              fillOpacity={colors.overprint ? 0.52 : 0}
              stroke={colors.stroke}
              strokeWidth={0.65}
              strokeDasharray={imp.dashPattern}
            />
            <rect
              x={-rx + 1.8 + imp.doubleDx}
              y={-ry + 1.8 + imp.doubleDy}
              width={w - 3.6}
              height={h - 3.6}
              rx={1.0}
              fill="none"
              stroke={colors.stroke}
              strokeWidth={0.25}
            />
            {/* Corner Schengen-like code pill */}
            <rect
              x={-rx + 2.8}
              y={-ry + 2.8}
              width={7.4}
              height={5.4}
              rx={0.6}
              fill="none"
              stroke={colors.stroke}
              strokeWidth={0.32}
            />
            <text
              x={-rx + 6.5}
              y={-ry + 6.8}
              textAnchor="middle"
              fontFamily={FONT.display}
              fontSize={4.8}
              fontWeight={700}
              fill={colors.accent}
            >
              {stamp.code}
            </text>
            <g transform={`translate(${rx - 5.2}, ${-ry + 5.4})`}>
              <TransportGlyph kind={imp.transport} color={colors.stroke} />
            </g>
            <line x1={-rx + 2.6} y1={0.5} x2={rx - 2.6} y2={0.5} stroke={colors.stroke} strokeWidth={0.22} />
            <text
              x={0}
              y={4.2}
              textAnchor="middle"
              fontFamily={FONT.display}
              fontSize={placeSizeRect}
              fontWeight={600}
              letterSpacing={0.28}
              fill={colors.stroke}
            >
              {fullPlace}
            </text>
            <text
              x={0}
              y={7.2}
              textAnchor="middle"
              fontFamily={FONT.code}
              fontSize={2.15}
              fill={colors.stroke}
            >
              {stamp.year} · E/{imp.serial}
            </text>
          </>
        )}

        {stamp.shape === 'oval' && (
          <>
            <ellipse
              cx={0}
              cy={0}
              rx={rx - 0.5}
              ry={ry - 0.5}
              fill={colors.overprint ? colors.fill : 'none'}
              fillOpacity={colors.overprint ? 0.52 : 0}
              stroke={colors.stroke}
              strokeWidth={0.62}
              strokeDasharray={imp.dashPattern}
            />
            <ellipse
              cx={imp.doubleDx}
              cy={imp.doubleDy}
              rx={rx - 2.1}
              ry={ry - 2.1}
              fill="none"
              stroke={colors.stroke}
              strokeWidth={0.25}
            />
            <circle cx={-rx + 4.4} cy={0} r={0.55} fill={colors.stroke} />
            <circle cx={rx - 4.4} cy={0} r={0.55} fill={colors.stroke} />
            <text
              x={0}
              y={-3.6}
              textAnchor="middle"
              fontFamily={FONT.code}
              fontSize={placeSizeOval}
              letterSpacing={0.18}
              fill={colors.stroke}
            >
              {fullPlace}
            </text>
            <text
              x={0}
              y={2.1}
              textAnchor="middle"
              fontFamily={FONT.display}
              fontSize={6.4}
              fontWeight={700}
              letterSpacing={0.45}
              fill={colors.accent}
            >
              {stamp.code}
            </text>
            <text
              x={0}
              y={6.2}
              textAnchor="middle"
              fontFamily={FONT.code}
              fontSize={2.15}
              fill={colors.stroke}
            >
              {stamp.year}
            </text>
          </>
        )}

        {stamp.shape === 'shield' && (
          <>
            <path
              d={`M${-rx + 1.2},${-ry + 1.2} H${rx - 1.2} V${-1} Q${rx - 1.2},${ry - 3} 0,${ry - 0.6} Q${-rx + 1.2},${ry - 3} ${-rx + 1.2},${-1} Z`}
              fill={colors.overprint ? colors.fill : 'none'}
              fillOpacity={colors.overprint ? 0.52 : 0}
              stroke={colors.stroke}
              strokeWidth={0.62}
              strokeDasharray={imp.dashPattern}
            />
            <path
              d={`M${-rx + 2.6 + imp.doubleDx},${-ry + 2.6 + imp.doubleDy} H${rx - 2.6 + imp.doubleDx} V${-1.2} Q${rx - 2.6},${ry - 4.4} ${imp.doubleDx},${ry - 2.2} Q${-rx + 2.6},${ry - 4.4} ${-rx + 2.6 + imp.doubleDx},${-1.2} Z`}
              fill="none"
              stroke={colors.stroke}
              strokeWidth={0.24}
            />
            <line x1={-rx + 2.8} y1={-5.2} x2={rx - 2.8} y2={-5.2} stroke={colors.stroke} strokeWidth={0.25} />
            <text
              x={0}
              y={-6.6}
              textAnchor="middle"
              fontFamily={FONT.code}
              fontSize={2.05}
              letterSpacing={0.2}
              fill={colors.stroke}
            >
              {stamp.year}
            </text>
            <text
              x={0}
              y={0.8}
              textAnchor="middle"
              fontFamily={FONT.display}
              fontSize={6.8}
              fontWeight={700}
              letterSpacing={0.35}
              fill={colors.accent}
            >
              {stamp.code}
            </text>
            <text
              x={0}
              y={5.3}
              textAnchor="middle"
              fontFamily={FONT.display}
              fontSize={placeSizeShield}
              fontWeight={600}
              letterSpacing={0.16}
              fill={colors.stroke}
            >
              {fullPlace}
            </text>
            <g transform="translate(0, 8.6) scale(0.75)">
              <TransportGlyph kind={imp.transport} color={colors.stroke} />
            </g>
          </>
        )}
      </g>
    </svg>
  );

  const posStyle: React.CSSProperties = {
    position: 'absolute',
    left: (stamp.cx - w / 2) * MM,
    top: (stamp.cy - h / 2) * MM,
    width: w * MM,
    height: h * MM,
    transform: `rotate(${stamp.rot}deg)`,
    mixBlendMode: uv || selected ? 'normal' : 'multiply',
    padding: 0,
    border: 'none',
    background: 'transparent',
    cursor: interactive ? 'pointer' : 'default',
  };

  if (!interactive) {
    return (
      <div style={posStyle} aria-hidden="true">
        {shapeSvg}
      </div>
    );
  }

  return (
    <button
      type="button"
      data-stamp={stamp.id}
      aria-pressed={selected}
      aria-label={`${tx(stamp.place, lang)}${city ? `, ${city}` : ''} (${stamp.year})`}
      title={`${tx(stamp.place, lang)}${city ? ` · ${city}` : ''} · ${stamp.year}`}
      onClick={(event) => {
        event.stopPropagation();
        onSelect?.(stamp.id);
      }}
      style={posStyle}
    >
      {shapeSvg}
    </button>
  );
}

/** Static guilloché security rosettes shared across leaves (finely detailed banknote filigree). */
const OUTER_GUILLOCHE = buildGuillochePath(LEAF_W / 2, LEAF_H / 2, 28, 24, 1.9, 320);
const COUNTER_GUILLOCHE = buildGuillochePath(LEAF_W / 2, LEAF_H / 2, 26.2, 24, -1.9, 320);
const INNER_GUILLOCHE = buildGuillochePath(LEAF_W / 2, LEAF_H / 2, 16.5, 16, 1.25, 240);
const MICRO_GUILLOCHE = buildGuillochePath(LEAF_W / 2, LEAF_H / 2, 34.5, 36, 0.85, 360);

function PassportLeaf({
  page,
  side,
  lang,
  uv,
  pickedId,
  interactive,
  shade,
  sheen,
  onSelectStamp,
}: {
  page: number;
  side: 'left' | 'right';
  lang: Lang;
  uv: boolean;
  pickedId: string | null;
  interactive: boolean;
  shade?: number;
  sheen?: number;
  onSelectStamp?: (id: string) => void;
}) {
  const placed = useMemo(() => {
    const raw = PASSPORT_STAMPS.filter((s) => s.page === page);
    return layoutLeafStamps(raw, side, LEAF_W, LEAF_H);
  }, [page, side]);

  const fibres = useMemo(() => uvFibresForPage(page, 22), [page]);
  const isRemarksPage = page === TOTAL_PAGES && placed.length === 0;
  const pageBg = uv ? '#0c1433' : PAPER;
  const borderCol = uv ? 'rgba(218, 239, 55, 0.34)' : TINT.line;
  const textCol = uv ? TINT.blueSoft : TINT.muted;
  const folioStr = String(page).padStart(2, '0');
  const radiusStyle =
    side === 'left'
      ? `${2.4 * MM}px 0 0 ${2.4 * MM}px`
      : `0 ${2.4 * MM}px ${2.4 * MM}px 0`;

  return (
    <div
      data-passport-page={page}
      style={{
        position: 'relative',
        width: LEAF_W * MM,
        height: LEAF_H * MM,
        background: pageBg,
        borderRadius: radiusStyle,
        overflow: 'hidden',
        boxSizing: 'border-box',
        border: `${0.25 * MM}px solid ${uv ? 'rgba(157,180,246,0.28)' : INK.navy}`,
        borderRight: side === 'left' ? `${0.18 * MM}px solid ${borderCol}` : undefined,
        borderLeft: side === 'right' ? `${0.18 * MM}px solid ${borderCol}` : undefined,
      }}
    >
      {/* Background security engraving + UV fluorescent layer */}
      <svg
        width={LEAF_W * MM}
        height={LEAF_H * MM}
        viewBox={`0 0 ${LEAF_W} ${LEAF_H}`}
        style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
        aria-hidden="true"
      >
        <defs>
          {uv && (
            <filter id={`pass-uv-glow-${page}`} x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="0.65" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          )}
        </defs>

        {/* Fine daylight security frame & faint watermark */}
        <rect
          x={3.6}
          y={4.2}
          width={LEAF_W - 7.2}
          height={LEAF_H - 8.4}
          rx={1.2}
          fill="none"
          stroke={uv ? 'rgba(218, 239, 55, 0.35)' : TINT.line}
          strokeWidth={0.2}
        />
        <rect
          x={4.6}
          y={5.2}
          width={LEAF_W - 9.2}
          height={LEAF_H - 10.4}
          rx={0.8}
          fill="none"
          stroke={uv ? 'rgba(157, 180, 246, 0.22)' : TINT.paperSoft}
          strokeWidth={0.18}
          strokeDasharray="1.2 1.2"
        />

        {/* Subtle daylight watermark compass */}
        <g opacity={uv ? 0.15 : 0.45}>
          <path
            d={INNER_GUILLOCHE}
            fill="none"
            stroke={uv ? TINT.blueSoft : TINT.paperSoft}
            strokeWidth={0.22}
          />
          <circle
            cx={LEAF_W / 2}
            cy={LEAF_H / 2}
            r={8.5}
            fill="none"
            stroke={uv ? TINT.blueSoft : TINT.line}
            strokeWidth={0.18}
          />
        </g>

        {/* UV-only security printing: intricate counter-phased guilloché weave, fibres, and UV serial */}
        {uv && (
          <g filter={`url(#pass-uv-glow-${page})`}>
            <g transform={`rotate(${page * 5} ${LEAF_W / 2} ${LEAF_H / 2})`}>
              <path d={MICRO_GUILLOCHE} fill="none" stroke={INK.lime} strokeWidth={0.16} opacity={0.48} />
              <path d={OUTER_GUILLOCHE} fill="none" stroke={INK.lime} strokeWidth={0.2} opacity={0.85} />
              <path d={COUNTER_GUILLOCHE} fill="none" stroke={TINT.blueSoft} strokeWidth={0.16} opacity={0.62} />
              <path d={INNER_GUILLOCHE} fill="none" stroke={TINT.limePale} strokeWidth={0.2} opacity={0.82} />
              {/* Fine compass radial security ticks */}
              {Array.from({ length: 24 }, (_, idx) => {
                const a = (idx * Math.PI) / 12;
                return (
                  <line
                    key={idx}
                    x1={LEAF_W / 2 + Math.cos(a) * 19.5}
                    y1={LEAF_H / 2 + Math.sin(a) * 19.5}
                    x2={LEAF_W / 2 + Math.cos(a) * 23.2}
                    y2={LEAF_H / 2 + Math.sin(a) * 23.2}
                    stroke={INK.lime}
                    strokeWidth={idx % 3 === 0 ? 0.22 : 0.12}
                    opacity={0.55}
                  />
                );
              })}
            </g>
            {/* Cardinal UV registration crosshairs */}
            <circle cx={LEAF_W / 2} cy={LEAF_H / 2} r={22} fill="none" stroke={INK.lime} strokeWidth={0.15} strokeDasharray="0.7 1.4" opacity={0.62} />
            <text
              x={LEAF_W / 2}
              y={LEAF_H / 2 + 1.3}
              textAnchor="middle"
              fontFamily={FONT.code}
              fontSize={3.2}
              letterSpacing={1.1}
              fill={INK.lime}
              opacity={0.58}
            >
              TD3 · {folioStr}
            </text>
            <text
              x={LEAF_W / 2}
              y={16.5}
              textAnchor="middle"
              fontFamily={FONT.code}
              fontSize={1.9}
              letterSpacing={0.9}
              fill={INK.lime}
              opacity={0.7}
            >
              UV SECURITY · UNA HOJA · 365 nm
            </text>
            {/* Scattered fluorescent fibres embedded in the paper pulp */}
            {fibres.map((fibre, idx) => (
              <path
                key={idx}
                d={fibre.d}
                fill="none"
                stroke={fibre.tone === 'lime' ? INK.lime : TINT.blueSoft}
                strokeWidth={0.24}
                strokeLinecap="round"
                opacity={fibre.opacity}
              />
            ))}
          </g>
        )}

        {/* Header micro-bar: VISADOS · VISAS and folio */}
        <line x1={5.5} y1={10.4} x2={LEAF_W - 5.5} y2={10.4} stroke={borderCol} strokeWidth={0.18} />
        <text
          x={side === 'left' ? 6.5 : LEAF_W - 6.5}
          y={8.7}
          textAnchor={side === 'left' ? 'start' : 'end'}
          fontFamily={FONT.code}
          fontSize={pt(6)}
          fontWeight={500}
          fill={uv ? INK.lime : INK.navy}
        >
          {folioStr}
        </text>
        <text
          x={LEAF_W / 2}
          y={8.7}
          textAnchor="middle"
          fontFamily={FONT.code}
          fontSize={pt(5.5)}
          letterSpacing={0.5}
          fill={textCol}
        >
          {isRemarksPage ? 'OBSERVACIONES · REMARKS' : 'VISADOS · VISAS'}
        </text>

        {/* Bottom laser-perforated passport serial pin-dots */}
        <g opacity={uv ? 0.65 : 0.45}>
          {Array.from({ length: 18 }, (_, i) => (
            <circle
              key={i}
              cx={16 + i * 3.1}
              cy={LEAF_H - 6.8}
              r={0.32}
              fill={uv ? INK.lime : TINT.muted}
            />
          ))}
        </g>
        <text
          x={LEAF_W / 2}
          y={LEAF_H - 9.1}
          textAnchor="middle"
          fontFamily={FONT.code}
          fontSize={pt(5)}
          letterSpacing={0.7}
          fill={textCol}
        >
          ATO·TD3·{String(PASSPORT_STATS.total).padStart(4, '0')}
        </text>

        {/* Spine binding gutter shading & stitch marks */}
        {side === 'left' ? (
          <>
            <rect x={LEAF_W - 5} y={0} width={5} height={LEAF_H} fill={INK.navy} opacity={uv ? 0.25 : 0.055} />
            <rect x={LEAF_W - 1.5} y={0} width={1.5} height={LEAF_H} fill={INK.navy} opacity={uv ? 0.4 : 0.11} />
          </>
        ) : (
          <>
            <rect x={0} y={0} width={5} height={LEAF_H} fill={INK.navy} opacity={uv ? 0.2 : 0.045} />
            <rect x={0} y={0} width={1.5} height={LEAF_H} fill={INK.navy} opacity={uv ? 0.35 : 0.09} />
          </>
        )}
      </svg>

      {/* Page 16 authentic ICAO Remarks / Summary leaf */}
      {isRemarksPage && (
        <div
          style={{
            position: 'absolute',
            left: 10 * MM,
            right: 10 * MM,
            top: 22 * MM,
            bottom: 18 * MM,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            color: uv ? TINT.paperSoft : INK.navy,
            pointerEvents: 'none',
          }}
        >
          <div>
            <div style={{ fontFamily: FONT.display, fontWeight: 700, fontSize: pt(14) * MM, lineHeight: 1.05, letterSpacing: '0.02em' }}>
              {lang === 'es' ? 'Registro de viajes' : 'Travel Register'}
            </div>
            <div style={{ marginTop: 2.5 * MM, height: 0.25 * MM, background: uv ? INK.lime : INK.navy }} />
            <dl
              style={{
                margin: `${4 * MM}px 0 0`,
                display: 'grid',
                gridTemplateColumns: '1fr auto',
                rowGap: 2.4 * MM,
                fontFamily: FONT.code,
                fontSize: pt(6) * MM,
              }}
            >
              <dt style={{ color: textCol }}>{lang === 'es' ? 'SELLOS' : 'STAMPS'}</dt>
              <dd style={{ margin: 0, fontWeight: 500, color: uv ? INK.lime : INK.navy }}>{PASSPORT_STATS.total}</dd>
              <dt style={{ color: textCol }}>{lang === 'es' ? 'PAÍSES / CÓDIGOS' : 'COUNTRIES / CODES'}</dt>
              <dd style={{ margin: 0, fontWeight: 500 }}>{PASSPORT_STATS.countries}</dd>
              <dt style={{ color: textCol }}>{lang === 'es' ? 'PERIODO' : 'SPAN'}</dt>
              <dd style={{ margin: 0, fontWeight: 500 }}>
                {PASSPORT_STATS.firstYear}–{PASSPORT_STATS.lastYear}
              </dd>
              <dt style={{ color: textCol }}>{lang === 'es' ? 'FORMATO' : 'STANDARD'}</dt>
              <dd style={{ margin: 0, fontWeight: 500 }}>ICAO TD3 · 88×125</dd>
            </dl>
          </div>
          <div
            style={{
              fontFamily: FONT.code,
              fontSize: pt(5.5) * MM,
              lineHeight: 1.45,
              color: textCol,
              borderTop: `${0.2 * MM}px solid ${borderCol}`,
              paddingTop: 2.5 * MM,
            }}
          >
            {lang === 'es'
              ? 'Pulsa cualquier sello para abrir la fotografía y su nota.'
              : 'Select any stamp to open its photograph and note.'}
          </div>
        </div>
      )}

      {/* Rubber stamps on this leaf */}
      {placed.map((stamp) => (
        <RubberStamp
          key={stamp.id}
          stamp={stamp}
          lang={lang}
          uv={uv}
          selected={pickedId === stamp.id}
          interactive={interactive}
          onSelect={onSelectStamp}
        />
      ))}

      {/* Dynamic Lambert shading overlay while this leaf is mid-turn */}
      {shade !== undefined && shade > 0.002 && (
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            background: INK.navy,
            opacity: shade,
            pointerEvents: 'none',
          }}
        />
      )}
      {sheen !== undefined && sheen > 0.002 && (
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            background: PAPER,
            opacity: sheen,
            pointerEvents: 'none',
          }}
        />
      )}
    </div>
  );
}

/** Closed passport cover SVG: ICAO TD3 navy cloth + ORIGINAL lime foil emblem. */
function ClosedCover({ uv }: { uv: boolean }) {
  return (
    <svg
      width={COVER_W * MM}
      height={COVER_H * MM}
      viewBox={`0 0 ${COVER_W} ${COVER_H}`}
      style={{ display: 'block', borderRadius: `0 ${3.2 * MM}px ${3.2 * MM}px 0` }}
      aria-hidden="true"
    >
      <defs>
        {/* Fine staggered linen bookcloth micro-weave (authentic at 10 px/mm) */}
        <pattern id="pass-cloth-weave" width="0.9" height="0.9" patternUnits="userSpaceOnUse">
          <path d="M0,0.22 H0.45 M0.45,0.67 H0.9" stroke="#ffffff" strokeWidth="0.14" opacity="0.045" />
          <path d="M0.22,0.45 V0.9 M0.67,0 V0.45" stroke="#ffffff" strokeWidth="0.12" opacity="0.035" />
          <path d="M0.45,0.22 H0.9 M0,0.67 H0.45" stroke="#000000" strokeWidth="0.14" opacity="0.1" />
        </pattern>
        <clipPath id="pass-cover-clip">
          <path d={`M0,0 H${COVER_W - 3.2} Q${COVER_W},0 ${COVER_W},3.2 V${COVER_H - 3.2} Q${COVER_W},${COVER_H} ${COVER_W - 3.2},${COVER_H} H0 Z`} />
        </clipPath>
        {uv && (
          <filter id="pass-cover-uv" x="-25%" y="-25%" width="150%" height="150%">
            <feGaussianBlur stdDeviation="0.9" result="g" />
            <feMerge>
              <feMergeNode in="g" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        )}
      </defs>

      <g clipPath="url(#pass-cover-clip)">
        {/* Stacked white pages peeking at right fore-edge (1.4 mm) */}
        <rect x={COVER_W - 1.6} y={1.5} width={1.6} height={COVER_H - 3} fill={PAPER} />
        <line x1={COVER_W - 1.1} y1={1.8} x2={COVER_W - 1.1} y2={COVER_H - 1.8} stroke={TINT.line} strokeWidth={0.18} />
        <line x1={COVER_W - 0.55} y1={1.8} x2={COVER_W - 0.55} y2={COVER_H - 1.8} stroke={TINT.fieldLine} strokeWidth={0.18} />

        {/* Navy cloth board */}
        <path
          d={`M0,0 H${COVER_W - 4.4} Q${COVER_W - 1.2},0 ${COVER_W - 1.2},3.2 V${COVER_H - 3.2} Q${COVER_W - 1.2},${COVER_H} ${COVER_W - 4.4},${COVER_H} H0 Z`}
          fill={INK.navy}
        />
        <rect x={0} y={0} width={COVER_W - 1.2} height={COVER_H} fill="url(#pass-cloth-weave)" />

        {/* Blind-debossed spine hinge groove (left 6.2 mm) */}
        <rect x={0} y={0} width={6} height={COVER_H} fill="#000000" opacity={0.12} />
        <line x1={6} y1={0} x2={6} y2={COVER_H} stroke="#000000" strokeWidth={0.45} opacity={0.34} />
        <line x1={6.5} y1={0} x2={6.5} y2={COVER_H} stroke="#ffffff" strokeWidth={0.25} opacity={0.12} />
        <line x1={0.25} y1={0.25} x2={COVER_W - 4.4} y2={0.25} stroke="#ffffff" strokeWidth={0.25} opacity={0.12} />

        {/* Subtle foil-stamped inner hairline frame */}
        <rect
          x={10.5}
          y={7}
          width={COVER_W - 16.5}
          height={COVER_H - 14}
          rx={1.4}
          fill="none"
          stroke={INK.lime}
          strokeWidth={0.22}
          opacity={uv ? 0.55 : 0.28}
        />

        {/* Lime foil stamping: title, original compass-meridian crest, ICAO chip */}
        <g filter={uv ? 'url(#pass-cover-uv)' : undefined}>
          <text
            x={46.5}
            y={22}
            textAnchor="middle"
            fontFamily={FONT.display}
            fontWeight={600}
            fontSize={pt(14)}
            letterSpacing={1.4}
            fill={INK.lime}
          >
            PASAPORTE
          </text>
          <text
            x={46.5}
            y={27.2}
            textAnchor="middle"
            fontFamily={FONT.code}
            fontWeight={400}
            fontSize={pt(6)}
            letterSpacing={1.3}
            fill={INK.lime}
            opacity={0.84}
          >
            PASSPORT
          </text>

          {/* ORIGINAL emblem: meridian astrolabe + folded-sheet compass crest */}
          <g transform="translate(46.5, 61.5)" fill="none" stroke={INK.lime}>
            {/* Outer astrolabe degree ring */}
            <circle cx={0} cy={0} r={17.5} strokeWidth={0.42} />
            <circle cx={0} cy={0} r={15.6} strokeWidth={0.2} strokeDasharray="0.9 1.1" />
            {/* 16 compass ticks */}
            {Array.from({ length: 16 }, (_, i) => {
              const a = (i * Math.PI) / 8;
              const r0 = i % 4 === 0 ? 12.6 : i % 2 === 0 ? 13.8 : 14.6;
              return (
                <line
                  key={i}
                  x1={Math.cos(a) * r0}
                  y1={Math.sin(a) * r0}
                  x2={Math.cos(a) * 15.6}
                  y2={Math.sin(a) * 15.6}
                  strokeWidth={i % 4 === 0 ? 0.42 : 0.22}
                />
              );
            })}
            {/* Meridian globe lines */}
            <circle cx={0} cy={0} r={11.2} strokeWidth={0.35} />
            <ellipse cx={0} cy={0} rx={5.6} ry={11.2} strokeWidth={0.25} />
            <ellipse cx={0} cy={0} rx={11.2} ry={4.6} strokeWidth={0.25} />
            <line x1={-11.2} y1={0} x2={11.2} y2={0} strokeWidth={0.26} />
            <line x1={0} y1={-11.2} x2={0} y2={11.2} strokeWidth={0.26} />
            {/* Central folded-sheet diamond & 4-point star */}
            <polygon
              points="0,-7.4 2.1,-2.1 7.4,0 2.1,2.1 0,7.4 -2.1,2.1 -7.4,0 -2.1,-2.1"
              fill={INK.navy}
              stroke={INK.lime}
              strokeWidth={0.42}
            />
            <polygon points="0,-4.1 4.1,0 0,4.1 -4.1,0" fill={INK.lime} stroke="none" opacity={0.9} />
            <circle cx={0} cy={0} r={1.35} fill={INK.navy} stroke="none" />
          </g>

          {/* Subtle meridian rule below crest */}
          <line x1={29} y1={87} x2={64} y2={87} stroke={INK.lime} strokeWidth={0.22} opacity={0.55} />
          <text
            x={46.5}
            y={93}
            textAnchor="middle"
            fontFamily={FONT.code}
            fontSize={pt(5.5)}
            letterSpacing={0.8}
            fill={INK.lime}
            opacity={0.78}
          >
            UNA HOJA · TD3 · {PASSPORT_STATS.total}
          </text>

          {/* Standard ICAO biometric e-Passport pictogram */}
          <g transform="translate(46.5, 107.5)" stroke={INK.lime} fill="none">
            <rect x={-5.8} y={-3.4} width={11.6} height={6.8} rx={0.6} strokeWidth={0.42} />
            <line x1={-5.8} y1={0} x2={-2.1} y2={0} strokeWidth={0.42} />
            <line x1={2.1} y1={0} x2={5.8} y2={0} strokeWidth={0.42} />
            <circle cx={0} cy={0} r={2.05} strokeWidth={0.42} />
          </g>
        </g>

        {/* Outer 0.25 mm hairline contour */}
        <path
          d={`M0.125,0.125 H${COVER_W - 3.2} Q${COVER_W - 0.125},0.125 ${COVER_W - 0.125},3.2 V${COVER_H - 3.2} Q${COVER_W - 0.125},${COVER_H - 0.125} ${COVER_W - 3.2},${COVER_H - 0.125} H0.125 Z`}
          fill="none"
          stroke={INK.navy}
          strokeWidth={0.25}
        />
      </g>
    </svg>
  );
}

/** Tipped-in full-colour specimen photo card shown when clicking a stamp. */
function StampPhotoCard({
  stamp,
  side,
  lang,
  onClose,
}: {
  stamp: PlacedStamp;
  side: 'left' | 'right';
  lang: Lang;
  onClose: () => void;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const place = tx(stamp.place, lang);
  const city = tx(stamp.city, lang);
  const note = tx(stamp.note, lang);

  // Place card over the opposite leaf so the clicked stamp stays visible.
  const cardW = 76;
  const cardH = 108;
  const leftMm = side === 'left' ? COVER_W + (COVER_W - cardW) / 2 : (COVER_W - cardW) / 2;
  const topMm = (COVER_H - cardH) / 2;

  return (
    <section
      role="dialog"
      aria-label={`${place} (${stamp.year})`}
      data-passport-card={stamp.id}
      onClick={(event) => event.stopPropagation()}
      style={{
        position: 'absolute',
        left: leftMm * MM,
        top: topMm * MM,
        width: cardW * MM,
        minHeight: cardH * MM,
        background: PAPER,
        border: `${0.25 * MM}px solid ${INK.navy}`,
        borderRadius: 0.9 * MM,
        boxShadow: TABLE_SHADOW,
        padding: 4 * MM,
        display: 'flex',
        flexDirection: 'column',
        gap: 3 * MM,
        zIndex: 8,
        color: INK.navy,
      }}
    >
      {/* Top specimen strip + close button */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderBottom: `${0.2 * MM}px solid ${TINT.line}`,
          paddingBottom: 1.5 * MM,
        }}
      >
        <span style={{ fontFamily: FONT.code, fontSize: pt(6) * MM, color: TINT.muted }}>
          <strong style={{ color: INK.navy }}>{stamp.code}</strong> · P.{String(stamp.page).padStart(2, '0')} · {stamp.year}
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label={lang === 'es' ? 'Cerrar fotografía' : 'Close photograph'}
          style={{
            border: `${0.2 * MM}px solid ${TINT.fieldLine}`,
            background: PAPER,
            color: INK.navy,
            borderRadius: 0.5 * MM,
            width: 5.5 * MM,
            height: 5.5 * MM,
            lineHeight: 1,
            fontFamily: FONT.code,
            fontSize: pt(7.5) * MM,
            cursor: 'pointer',
            padding: 0,
            display: 'grid',
            placeItems: 'center',
          }}
        >
          ×
        </button>
      </div>

      {/* Full-colour tipped-in photograph (L3 permits full colour when opened) */}
      <div
        style={{
          position: 'relative',
          width: '100%',
          height: 54 * MM,
          background: TINT.paperSoft,
          border: `${0.2 * MM}px solid ${INK.navy}`,
          overflow: 'hidden',
        }}
      >
        {stamp.assetUrl && !imgFailed ? (
          <img
            src={stamp.assetUrl}
            alt={`${place}${city ? ` — ${city}` : ''}`}
            onError={() => setImgFailed(true)}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              display: 'block',
            }}
          />
        ) : (
          <div
            style={{
              width: '100%',
              height: '100%',
              display: 'grid',
              placeItems: 'center',
              fontFamily: FONT.code,
              fontSize: pt(6) * MM,
              color: TINT.muted,
              textAlign: 'center',
              padding: 3 * MM,
            }}
          >
            {stamp.code} · {place}
          </div>
        )}
        {/* Photo-mounting corner tabs */}
        <svg
          width="100%"
          height="100%"
          viewBox="0 0 68 54"
          preserveAspectRatio="none"
          style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
          aria-hidden="true"
        >
          <polygon points="0,0 5,0 0,5" fill={INK.navy} opacity={0.85} />
          <polygon points="68,0 63,0 68,5" fill={INK.navy} opacity={0.85} />
          <polygon points="0,54 5,54 0,49" fill={INK.navy} opacity={0.85} />
          <polygon points="68,54 63,54 68,49" fill={INK.navy} opacity={0.85} />
        </svg>
      </div>

      {/* Place, city, note */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 1.2 * MM }}>
        <div style={{ fontFamily: FONT.display, fontWeight: 700, fontSize: pt(14) * MM, lineHeight: 1.05 }}>
          {place}
        </div>
        {city && (
          <div style={{ fontFamily: FONT.code, fontSize: pt(6) * MM, color: INK.blue }}>
            {city} · {stamp.year}
          </div>
        )}
        <p
          style={{
            margin: `${1 * MM}px 0 0`,
            fontFamily: FONT.text,
            fontSize: pt(7.5) * MM,
            lineHeight: 1.35,
            color: note ? INK.navy : TINT.muted,
          }}
        >
          {note || '—'}
        </p>
      </div>
    </section>
  );
}

export default function PassportObject({ lang, active, reducedMotion, table }: ObjectProps) {
  const subscribeLight = useCallback(
    (onStoreChange: () => void) => table.on('light', onStoreChange),
    [table],
  );
  const light = useSyncExternalStore(subscribeLight, () => table.light);
  const [isOpen, setIsOpen] = useState(false);
  const [spread, setSpread] = useState(0); // 0..MAX_SPREAD (pages 1-2 .. 15-16)
  const [pickedId, setPickedId] = useState<string | null>(null);

  // Spring-driven visual state synced from a single rAF loop (stops at rest and when !active).
  const [openP, setOpenP] = useState(0);
  const [turnView, setTurnView] = useState<{
    dir: 1 | -1;
    fromSpread: number;
    toSpread: number;
    progress: number;
  } | null>(null);

  const openSpringRef = useRef<SpringState>({ value: 0, velocity: 0 });
  const openTargetRef = useRef<0 | 1>(0);
  const turnRef = useRef<ActiveTurn | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number>(0);

  const stopLoop = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const ensureLoop = useCallback(() => {
    if (!active || reducedMotion || rafRef.current !== null) return;
    lastTimeRef.current = performance.now();
    const tick = (now: number) => {
      rafRef.current = null;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTimeRef.current) / 1000));
      lastTimeRef.current = now;

      let keepGoing = false;

      // 1. Open/close booklet spring
      const openNext = stepSpring(openSpringRef.current, openTargetRef.current, SPRING.fold, dt);
      openSpringRef.current = { value: openNext.value, velocity: openNext.velocity };
      setOpenP(openNext.value);
      if (!openNext.settled) keepGoing = true;

      // 2. Page turn spring (interruptible!)
      const activeTurn = turnRef.current;
      if (activeTurn) {
        const turnNext = stepSpring(activeTurn.spring, activeTurn.target, SPRING.fold, dt);
        activeTurn.spring = { value: turnNext.value, velocity: turnNext.velocity };
        if (turnNext.settled) {
          const finalSpread = activeTurn.target === 1 ? activeTurn.toSpread : activeTurn.fromSpread;
          turnRef.current = null;
          setSpread(finalSpread);
          setTurnView(null);
        } else {
          setTurnView({
            dir: activeTurn.dir,
            fromSpread: activeTurn.fromSpread,
            toSpread: activeTurn.toSpread,
            progress: Math.min(1, Math.max(0, turnNext.value)),
          });
          keepGoing = true;
        }
      }

      if (keepGoing) {
        rafRef.current = requestAnimationFrame(tick);
      }
    };
    rafRef.current = requestAnimationFrame(tick);
  }, [active, reducedMotion]);

  useEffect(() => {
    if (!active) {
      stopLoop();
      return;
    }
    const openNeedsTick = Math.abs(openSpringRef.current.value - openTargetRef.current) > 0.0008;
    if (openNeedsTick || turnRef.current) ensureLoop();
    return stopLoop;
  }, [active, ensureLoop, stopLoop]);

  const setBookletOpen = useCallback(
    (next: boolean) => {
      setIsOpen(next);
      openTargetRef.current = next ? 1 : 0;
      if (!next) {
        setPickedId(null);
        turnRef.current = null;
        setTurnView(null);
      }
      if (reducedMotion || !active) {
        openSpringRef.current = { value: next ? 1 : 0, velocity: 0 };
        setOpenP(next ? 1 : 0);
        return;
      }
      ensureLoop();
    },
    [active, ensureLoop, reducedMotion],
  );

  const turnSpread = useCallback(
    (dir: 1 | -1) => {
      setPickedId(null);
      const current = turnRef.current;
      // Interruptible mid-flight: reversing direction smoothly retargets the in-flight leaf!
      if (current) {
        if (dir === -current.dir) {
          current.target = current.target === 1 ? 0 : 1;
          ensureLoop();
          return;
        }
        // Pressing same direction again finishes current leaf immediately and starts next.
        const landed = current.target === 1 ? current.toSpread : current.fromSpread;
        const nextTarget = Math.min(MAX_SPREAD, Math.max(0, landed + dir));
        setSpread(landed);
        if (nextTarget === landed) {
          turnRef.current = null;
          setTurnView(null);
          return;
        }
        turnRef.current = {
          dir,
          fromSpread: landed,
          toSpread: nextTarget,
          spring: { value: dir === 1 ? 0 : 1, velocity: 0 },
          target: dir === 1 ? 1 : 0,
        };
        if (reducedMotion || !active) {
          turnRef.current = null;
          setSpread(nextTarget);
          setTurnView(null);
        } else {
          ensureLoop();
        }
        return;
      }

      const nextSpread = Math.min(MAX_SPREAD, Math.max(0, spread + dir));
      if (nextSpread === spread) return;

      if (reducedMotion || !active) {
        setSpread(nextSpread);
        return;
      }

      // progress: 0 = flat on right, 1 = flat on left.
      // Turning forward lifts right leaf (0 -> 1); turning back lifts left leaf (1 -> 0).
      turnRef.current = {
        dir,
        fromSpread: spread,
        toSpread: nextSpread,
        spring: { value: dir === 1 ? 0 : 1, velocity: 0 },
        target: dir === 1 ? 1 : 0,
      };
      setTurnView({
        dir,
        fromSpread: spread,
        toSpread: nextSpread,
        progress: dir === 1 ? 0 : 1,
      });
      ensureLoop();
    },
    [active, ensureLoop, reducedMotion, spread],
  );

  const onSelectStamp = useCallback((id: string) => {
    setPickedId((prev) => (prev === id ? null : id));
  }, []);

  const uv = light === 'uv';

  // Determine resting left/right pages + turning leaf pages.
  const baseSpread = turnView ? turnView.fromSpread : spread;
  const destSpread = turnView ? turnView.toSpread : spread;
  const underLeftPage = turnView
    ? turnView.dir === 1
      ? baseSpread * 2 + 1
      : destSpread * 2 + 1
    : spread * 2 + 1;
  const underRightPage = turnView
    ? turnView.dir === 1
      ? destSpread * 2 + 2
      : baseSpread * 2 + 2
    : spread * 2 + 2;

  const movingFrontPage = turnView
    ? turnView.dir === 1
      ? baseSpread * 2 + 2
      : destSpread * 2 + 2
    : 0;
  const movingBackPage = turnView
    ? turnView.dir === 1
      ? destSpread * 2 + 1
      : baseSpread * 2 + 1
    : 0;

  const displayedSpread = turnView && ((turnView.dir === 1 && turnView.progress > 0.5) || (turnView.dir === -1 && turnView.progress < 0.5))
    ? turnView.toSpread
    : spread;

  const pickedInfo = useMemo(() => {
    if (!pickedId) return null;
    const leftPage = spread * 2 + 1;
    const rightPage = spread * 2 + 2;
    const leftList = layoutLeafStamps(PASSPORT_STAMPS.filter((s) => s.page === leftPage), 'left');
    const hitLeft = leftList.find((s) => s.id === pickedId);
    if (hitLeft) return { stamp: hitLeft, side: 'left' as const };
    const rightList = layoutLeafStamps(PASSPORT_STAMPS.filter((s) => s.page === rightPage), 'right');
    const hitRight = rightList.find((s) => s.id === pickedId);
    if (hitRight) return { stamp: hitRight, side: 'right' as const };
    return null;
  }, [pickedId, spread]);

  const showSpread = openP > 0.02 || isOpen;
  const leafLighting = turnView ? lambertLeafLighting(turnView.progress) : null;
  const coverAngleDeg = -openP * 180;
  const spineShiftMm = openP * COVER_W;
  const liftShadow = shadowOffset(Math.sin(openP * Math.PI) * 5);

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (!isOpen) {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        setBookletOpen(true);
      }
      return;
    }
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      turnSpread(1);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      turnSpread(-1);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      if (pickedId) setPickedId(null);
      else setBookletOpen(false);
    }
  };

  return (
    <div
      role="region"
      tabIndex={0}
      aria-label={
        isOpen
          ? lang === 'es'
            ? `Pasaporte abierto, páginas ${displayedSpread * 2 + 1} a ${displayedSpread * 2 + 2} de ${TOTAL_PAGES}`
            : `Open passport, pages ${displayedSpread * 2 + 1} to ${displayedSpread * 2 + 2} of ${TOTAL_PAGES}`
          : lang === 'es'
            ? 'Pasaporte cerrado, 88 × 125 mm. Pulsa para abrir.'
            : 'Closed passport, 88 × 125 mm. Press to open.'
      }
      data-passport-open={isOpen ? 'true' : 'false'}
      data-passport-uv={uv ? 'true' : 'false'}
      onKeyDown={handleKeyDown}
      style={{
        position: 'relative',
        width: COVER_W * MM,
        height: COVER_H * MM,
        zIndex: showSpread ? 24 : 1,
        outlineOffset: 2 * MM,
        userSelect: 'none',
      }}
    >
      {/* Open spread layer (grows cleanly to the right: x = 0..176 mm) */}
      {showSpread && (
        <div
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width: SPREAD_W * MM,
            height: COVER_H * MM,
            opacity: Math.min(1, openP * 2.2),
            perspective: 1400 * MM,
          }}
        >
          {/* Open navy binding cover backing */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: INK.navy,
              borderRadius: 3.2 * MM,
              boxShadow: TABLE_SHADOW,
              border: `${0.25 * MM}px solid ${INK.navy}`,
            }}
          />

          {/* Stacked page-block thickness peeking along left and right margins */}
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              left: 0.9 * MM,
              top: BOARD_INSET_Y * MM,
              width: (LEAF_W + 0.6) * MM,
              height: LEAF_H * MM,
              background: uv ? '#15204a' : TINT.paperSoft,
              borderRadius: `${2.5 * MM}px 0 0 ${2.5 * MM}px`,
              borderLeft: `${0.2 * MM}px solid ${TINT.line}`,
            }}
          />
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              right: 0.9 * MM,
              top: BOARD_INSET_Y * MM,
              width: (LEAF_W + 0.6) * MM,
              height: LEAF_H * MM,
              background: uv ? '#15204a' : TINT.paperSoft,
              borderRadius: `0 ${2.5 * MM}px ${2.5 * MM}px 0`,
              borderRight: `${0.2 * MM}px solid ${TINT.line}`,
            }}
          />

          {/* Resting left & right pages */}
          <div
            style={{
              position: 'absolute',
              left: (BOARD_INSET_X + 1.5) * MM,
              top: BOARD_INSET_Y * MM,
              display: 'flex',
              width: LEAF_W * 2 * MM,
              height: LEAF_H * MM,
              transformStyle: 'preserve-3d',
            }}
          >
            <PassportLeaf
              page={underLeftPage}
              side="left"
              lang={lang}
              uv={uv}
              pickedId={pickedId}
              interactive={!turnView}
              onSelectStamp={onSelectStamp}
            />
            <PassportLeaf
              page={underRightPage}
              side="right"
              lang={lang}
              uv={uv}
              pickedId={pickedId}
              interactive={!turnView}
              onSelectStamp={onSelectStamp}
            />

            {/* Cast shadow from the turning leaf */}
            {turnView && leafLighting && (
              <div
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  top: 0,
                  left: leafLighting.shadowSide === 'right' ? LEAF_W * MM : 0,
                  width: LEAF_W * MM,
                  height: LEAF_H * MM,
                  background: `linear-gradient(${leafLighting.shadowSide === 'right' ? '90deg' : '270deg'}, rgba(23,41,89,${leafLighting.castAlpha.toFixed(3)}) 0%, rgba(23,41,89,0) 68%)`,
                  pointerEvents: 'none',
                  zIndex: 3,
                }}
              />
            )}

            {/* Turning rigid leaf hinged along the central spine */}
            {turnView && leafLighting && (
              <div
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  left: LEAF_W * MM,
                  top: 0,
                  width: LEAF_W * MM,
                  height: LEAF_H * MM,
                  transformOrigin: '0% 50%',
                  transformStyle: 'preserve-3d',
                  transform: `rotateY(${(-turnView.progress * 180).toFixed(2)}deg)`,
                  zIndex: 5,
                  pointerEvents: 'none',
                }}
              >
                <div style={{ position: 'absolute', inset: 0, backfaceVisibility: 'hidden' }}>
                  <PassportLeaf
                    page={movingFrontPage}
                    side="right"
                    lang={lang}
                    uv={uv}
                    pickedId={null}
                    interactive={false}
                    shade={leafLighting.frontShade}
                    sheen={leafLighting.sheen}
                  />
                </div>
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    backfaceVisibility: 'hidden',
                    transform: 'rotateY(180deg)',
                  }}
                >
                  <PassportLeaf
                    page={movingBackPage}
                    side="left"
                    lang={lang}
                    uv={uv}
                    pickedId={null}
                    interactive={false}
                    shade={leafLighting.backShade}
                    sheen={leafLighting.sheen}
                  />
                </div>
              </div>
            )}

            {/* Sewn centre-spine stitch marks */}
            <svg
              aria-hidden="true"
              width={4 * MM}
              height={LEAF_H * MM}
              viewBox={`0 0 4 ${LEAF_H}`}
              style={{
                position: 'absolute',
                left: (LEAF_W - 2) * MM,
                top: 0,
                pointerEvents: 'none',
                zIndex: 6,
              }}
            >
              <line x1={2} y1={0} x2={2} y2={LEAF_H} stroke={INK.navy} strokeWidth={0.22} opacity={uv ? 0.6 : 0.25} />
              {[18, 40, 60.5, 81, 103].map((y) => (
                <line
                  key={y}
                  x1={2}
                  y1={y - 2.6}
                  x2={2}
                  y2={y + 2.6}
                  stroke={uv ? INK.lime : TINT.fieldLine}
                  strokeWidth={0.42}
                  strokeLinecap="round"
                />
              ))}
            </svg>
          </div>

          {/* Tipped-in stamp photograph & note card */}
          {pickedInfo && !turnView && (
            <StampPhotoCard
              stamp={pickedInfo.stamp}
              side={pickedInfo.side}
              lang={lang}
              onClose={() => setPickedId(null)}
            />
          )}

          {/* Tactile bottom navigation strip positioned cleanly under the right leaf
              so it never overlaps ObjectFrame's left-aligned table caption. */}
          <div
            style={{
              position: 'absolute',
              left: (COVER_W + 2) * MM,
              right: 0,
              top: (COVER_H + 3.2) * MM,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 2 * MM,
              fontFamily: FONT.code,
              fontSize: pt(6) * MM,
              zIndex: 7,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 1.5 * MM }}>
              <button
                type="button"
                data-passport-prev
                disabled={displayedSpread <= 0}
                onClick={(e) => {
                  e.stopPropagation();
                  turnSpread(-1);
                }}
                aria-label={lang === 'es' ? 'Página anterior' : 'Previous spread'}
                style={navBtnStyle(displayedSpread <= 0, uv)}
              >
                ‹
              </button>
              <span
                style={{
                  minWidth: 16 * MM,
                  textAlign: 'center',
                  color: uv ? TINT.paperSoft : INK.navy,
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {String(displayedSpread * 2 + 1).padStart(2, '0')}–{String(displayedSpread * 2 + 2).padStart(2, '0')} / {TOTAL_PAGES}
              </span>
              <button
                type="button"
                data-passport-next
                disabled={displayedSpread >= MAX_SPREAD}
                onClick={(e) => {
                  e.stopPropagation();
                  turnSpread(1);
                }}
                aria-label={lang === 'es' ? 'Página siguiente' : 'Next spread'}
                style={navBtnStyle(displayedSpread >= MAX_SPREAD, uv)}
              >
                ›
              </button>
            </div>
            <button
              type="button"
              data-passport-close
              onClick={(e) => {
                e.stopPropagation();
                setBookletOpen(false);
              }}
              aria-label={lang === 'es' ? 'Cerrar pasaporte' : 'Close passport'}
              style={navBtnStyle(false, uv)}
            >
              {lang === 'es' ? 'Cerrar ×' : 'Close ×'}
            </button>
          </div>
        </div>
      )}

      {/* Closed / swinging front cover (smoothly swings open from x=0..88 to flip onto left half) */}
      {openP < 0.96 && (
        <div
          style={{
            position: 'absolute',
            left: spineShiftMm * MM,
            top: 0,
            width: COVER_W * MM,
            height: COVER_H * MM,
            perspective: 1400 * MM,
            pointerEvents: isOpen ? 'none' : 'auto',
            zIndex: 10,
          }}
        >
          <button
            type="button"
            data-passport-cover
            aria-label={lang === 'es' ? 'Abrir pasaporte' : 'Open passport'}
            onClick={() => setBookletOpen(true)}
            style={{
              display: 'block',
              width: COVER_W * MM,
              height: COVER_H * MM,
              padding: 0,
              border: 'none',
              background: 'transparent',
              cursor: 'pointer',
              transformOrigin: '0% 50%',
              transform: `rotateY(${coverAngleDeg.toFixed(2)}deg)`,
              backfaceVisibility: 'hidden',
              borderRadius: `0 ${3.2 * MM}px ${3.2 * MM}px 0`,
              boxShadow:
                openP > 0.02
                  ? `${liftShadow.dx * MM}px ${liftShadow.dy * MM}px ${liftShadow.blur * MM}px rgba(23,41,89,0.22)`
                  : TABLE_SHADOW,
            }}
          >
            <ClosedCover uv={uv} />
          </button>
        </div>
      )}
    </div>
  );
}

function navBtnStyle(disabled: boolean, uv: boolean): React.CSSProperties {
  return {
    border: `${0.25 * MM}px solid ${disabled ? TINT.line : uv ? INK.lime : INK.navy}`,
    background: uv ? '#0c1433' : PAPER,
    color: disabled ? TINT.muted : uv ? INK.lime : INK.navy,
    borderRadius: 0.7 * MM,
    padding: `${0.9 * MM}px ${2.4 * MM}px`,
    fontFamily: FONT.code,
    fontSize: pt(6) * MM,
    lineHeight: 1.1,
    cursor: disabled ? 'default' : 'pointer',
    opacity: disabled ? 0.45 : 1,
  };
}
