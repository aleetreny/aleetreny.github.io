import '../petri/instrument.css';
import { useId, useMemo, useState } from 'react';
import { bi, tx } from '../../i18n';
import { FONT, INK, MM, PAPER, TINT, pt } from '../../tokens';
import { Card, cardLayout } from '../kit/Card';
import type { ObjectProps } from '../types';
import { meta } from './meta';
import { analyseSimpson } from './model';

const { w, h } = cardLayout('A7', true).figure;
const PLOT = { left: 9, right: 94, top: 2.5, bottom: 36, minX: 0.5, maxX: 9.8, minY: 0, maxY: 11 };
const sx = (v: number) => PLOT.left + ((v - PLOT.minX) * (PLOT.right - PLOT.left)) / (PLOT.maxX - PLOT.minX);
const sy = (v: number) => PLOT.bottom - ((v - PLOT.minY) * (PLOT.bottom - PLOT.top)) / (PLOT.maxY - PLOT.minY);
const fmtSlope = (v: number) => `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(2)}`;

export default function SimpsonParadox({ lang }: ObjectProps) {
  const clipId = useId();
  const [grouped, setGrouped] = useState(true);
  const [shift, setShift] = useState(1.0);
  const data = useMemo(() => analyseSimpson(shift), [shift]);
  const label = (es: string, en: string) => tx(bi(es, en), lang);

  return (
    <Card
      size="A7"
      landscape
      code="S3·07"
      title={meta.name}
      lang={lang}
      legend={label(
        'Recta global MCO frente a pendientes intragrupo.',
        'Pooled OLS line versus within-group slopes.',
      )}
    >
      <div
        style={{ width: w * MM, height: h * MM, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}
        onPointerDown={(e) => e.stopPropagation()}
      >
        <svg
          width={w * MM}
          height={41 * MM}
          viewBox={`0 0 ${w} 41`}
          fontFamily={FONT.code}
          fontSize={pt(5.5)}
          fill={INK.navy}
          role="img"
          aria-label={label(
            `Paradoja de Simpson: pendiente global ${fmtSlope(data.pooled.slope)}, media intragrupo ${fmtSlope(data.meanWithinSlope)}`,
            `Simpson’s paradox: pooled slope ${fmtSlope(data.pooled.slope)}, mean within-group ${fmtSlope(data.meanWithinSlope)}`,
          )}
        >
          <defs>
            <clipPath id={clipId}>
              <rect x={PLOT.left} y={PLOT.top} width={PLOT.right - PLOT.left} height={PLOT.bottom - PLOT.top} />
            </clipPath>
          </defs>

          {[2, 5, 8, 11].map((v) => (
            <g key={`y-${v}`}>
              <line x1={PLOT.left} y1={sy(v)} x2={PLOT.right} y2={sy(v)} stroke={TINT.line} strokeWidth={0.22} />
              <text x={PLOT.left - 1.5} y={sy(v) + 0.65} textAnchor="end" fill={TINT.muted}>{v}</text>
            </g>
          ))}
          {[2, 4, 6, 8].map((v) => (
            <g key={`x-${v}`}>
              <line x1={sx(v)} y1={PLOT.top} x2={sx(v)} y2={PLOT.bottom} stroke={TINT.line} strokeWidth={0.22} />
              <text x={sx(v)} y={PLOT.bottom + 3.4} textAnchor="middle" fill={TINT.muted}>{v}</text>
            </g>
          ))}
          <path d={`M${PLOT.left},${PLOT.top} V${PLOT.bottom} H${PLOT.right}`} fill="none" stroke={INK.navy} strokeWidth={0.25} />

          <g clipPath={`url(#${clipId})`}>
            {/* Pooled OLS trend line */}
            <line
              x1={sx(PLOT.minX)}
              y1={sy(data.pooled.intercept + data.pooled.slope * PLOT.minX)}
              x2={sx(PLOT.maxX)}
              y2={sy(data.pooled.intercept + data.pooled.slope * PLOT.maxX)}
              stroke={INK.blue}
              strokeWidth={0.55}
            />

            {/* Within-group regression lines when stratified */}
            {grouped && data.groups.map((g) => (
              <line
                key={`fit-${g.group}`}
                x1={sx(g.minX - 0.35)}
                y1={sy(g.fit.intercept + g.fit.slope * (g.minX - 0.35))}
                x2={sx(g.maxX + 0.35)}
                y2={sy(g.fit.intercept + g.fit.slope * (g.maxX + 0.35))}
                stroke={INK.navy}
                strokeWidth={0.38}
                strokeDasharray="1.1 0.7"
              />
            ))}

            {/* 30 observations: identical circles when pooled, 3 distinct geometric marks when stratified */}
            {data.points.map((p, i) => {
              const cx = sx(p.x);
              const cy = sy(p.y);
              if (!grouped) {
                return <circle key={i} cx={cx} cy={cy} r={0.85} fill={PAPER} stroke={INK.navy} strokeWidth={0.26} />;
              }
              if (p.group === 0) {
                return <circle key={i} cx={cx} cy={cy} r={0.95} fill={TINT.selectedSoft} stroke={INK.navy} strokeWidth={0.26} />;
              }
              if (p.group === 1) {
                return <rect key={i} x={cx - 0.85} y={cy - 0.85} width={1.7} height={1.7} fill={TINT.blueSoft} stroke={INK.navy} strokeWidth={0.26} />;
              }
              return (
                <polygon
                  key={i}
                  points={`${cx},${cy - 1.05} ${cx + 0.98},${cy + 0.82} ${cx - 0.98},${cy + 0.82}`}
                  fill={INK.navy}
                  stroke={INK.navy}
                  strokeWidth={0.2}
                />
              );
            })}
          </g>

          {/* Top-right compact slope legend & single lime reversal badge */}
          <g transform="translate(55, 4.5)">
            <rect x={0} y={0} width={38} height={9.2} fill={PAPER} stroke={TINT.fieldLine} strokeWidth={0.22} />
            <line x1={1.8} y1={3.0} x2={5.8} y2={3.0} stroke={INK.blue} strokeWidth={0.55} />
            <text x={7.0} y={3.7} fill={INK.navy}>{label('Global', 'Pooled')} {fmtSlope(data.pooled.slope)}</text>
            <line x1={1.8} y1={6.8} x2={5.8} y2={6.8} stroke={INK.navy} strokeWidth={0.38} strokeDasharray="1.1 0.7" />
            <text x={7.0} y={7.5} fill={grouped ? INK.navy : TINT.muted}>
              {label('Grupos', 'Groups')} {grouped ? fmtSlope(data.meanWithinSlope) : '—'}
            </text>
          </g>

          {data.reversed && (
            <g transform="translate(11.2, 29.8)">
              <rect x={0} y={0} width={19.5} height={4.4} fill={INK.lime} stroke={INK.navy} strokeWidth={0.22} />
              <text x={9.75} y={3.0} textAnchor="middle" fill={INK.navy} fontWeight={600}>
                {label('INVERTIDA', 'REVERSED')}
              </text>
            </g>
          )}
        </svg>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1.8 * MM, height: 7 * MM }}>
          <button
            type="button"
            className="science-tab"
            aria-pressed={grouped}
            onClick={() => setGrouped((v) => !v)}
            style={{ minHeight: 4.4 * MM, cursor: 'pointer' }}
          >
            {grouped ? label('Ocultar grupos', 'Hide groups') : label('Ver grupos', 'Show groups')}
          </button>

          <label style={{ display: 'flex', alignItems: 'center', gap: 1.4 * MM, fontFamily: FONT.code, fontSize: pt(5.5) * MM, color: INK.navy }}>
            <span>δ</span>
            <input
              type="range"
              className="science-focus"
              aria-label={label('Sesgo entre grupos δ', 'Between-group shift δ')}
              min={-0.3}
              max={1.3}
              step={0.05}
              value={shift}
              onChange={(e) => setShift(Number(e.target.value))}
              style={{ width: 25 * MM, margin: 0, minHeight: 4.4 * MM }}
            />
          </label>

          <output className="science-reading" style={{ fontSize: pt(5.5) * MM }}>
            r {data.pooled.r.toFixed(2)}
          </output>
        </div>
      </div>
    </Card>
  );
}
