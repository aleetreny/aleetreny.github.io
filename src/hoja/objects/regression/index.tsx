import '../petri/instrument.css';
import { useId, useMemo, useState, type PointerEvent } from 'react';
import { bi, tx } from '../../i18n';
import { FONT, INK, MM, PAPER, TINT, pt } from '../../tokens';
import { clamp } from '../../../lib/world/rng';
import { Card, cardLayout } from '../kit/Card';
import type { ObjectProps } from '../types';
import { influence, ols, predict, theilSen, type Point } from './fit';
import { meta } from './meta';

const { w, h } = cardLayout('A7', true).figure;
const plot = { left: 9, right: 94, top: 3, bottom: 35, minX: -4, maxX: 16, minY: -8, maxY: 16 };
const x = (v: number) => plot.left + (v - plot.minX) * (plot.right - plot.left) / (plot.maxX - plot.minX);
const y = (v: number) => plot.bottom - (v - plot.minY) * (plot.bottom - plot.top) / (plot.maxY - plot.minY);
const initial = [0.4, -0.6, 0.9, -0.3, -0.7, 0.4, 0.2, -0.8, 0.6, -0.2, 0.5, -0.4]
  .map((error, i) => ({ x: 1 + i * 0.75, y: 1.5 + i * 0.56 + error }));

export default function Regression({ lang }: ObjectProps) {
  const clip = useId();
  const [points, setPoints] = useState(initial);
  const [selected, setSelected] = useState(initial.length - 1);
  const least = useMemo(() => ols(points), [points]);
  const robust = useMemo(() => theilSen(points), [points]);
  const stats = least && influence(least, points[selected]);
  const label = (es: string, en: string) => tx(bi(es, en), lang);

  function move(i: number, p: Point) {
    setPoints((current) => current.map((point, index) => index === i ? {
      x: clamp(p.x, plot.minX + 0.25, plot.maxX - 0.25),
      y: clamp(p.y, plot.minY + 0.65, plot.maxY - 0.65),
    } : point));
  }

  function drag(event: PointerEvent<SVGRectElement>, i: number) {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const svg = event.currentTarget.ownerSVGElement;
    const transform = svg?.getScreenCTM();
    if (!transform) return;
    const local = new DOMPoint(event.clientX, event.clientY).matrixTransform(transform.inverse());
    move(i, {
      x: plot.minX + (local.x - plot.left) * (plot.maxX - plot.minX) / (plot.right - plot.left),
      y: plot.minY + (plot.bottom - local.y) * (plot.maxY - plot.minY) / (plot.bottom - plot.top),
    });
  }

  return (
    <Card size="A7" landscape code="S3·01" title={meta.name} lang={lang}
      legend={label('Residuos MCO · distancias verticales a la recta.', 'OLS residuals · vertical distances to the fitted line.')}>
      <svg width={w * MM} height={h * MM} viewBox={`0 0 ${w} ${h}`} fontFamily={FONT.code}
        fontSize={pt(6)} fill={INK.navy} role="group" aria-label={tx(meta.name, lang)}>
        <defs><clipPath id={clip}><rect x={plot.left} y={plot.top} width="85" height="32" /></clipPath></defs>
        {[-8, 0, 8, 16].map((v) => (
          <g key={v}>
            <path d={`M8,${y(v)}H94`} stroke={v === 0 ? TINT.fieldLine : TINT.line} strokeWidth=".25" />
            <text x="6.5" y={y(v) + 0.7} textAnchor="end">{v}</text>
          </g>
        ))}
        {[-4, 0, 4, 8, 12, 16].map((v) => (
          <g key={v}>
            <path d={`M${x(v)},3V36`} stroke={v === 0 ? TINT.fieldLine : TINT.line} strokeWidth=".25" />
            <text x={x(v)} y="39" textAnchor="middle">{v}</text>
          </g>
        ))}
        <path d="M9,3V35H94" fill="none" stroke={INK.navy} strokeWidth=".25" />
        <text x="96" y="39">x</text><text x="2" y="1.8">y</text>
        <g clipPath={`url(#${clip})`}>
          {least && points.map((p, i) => (
            <line key={i} x1={x(p.x)} x2={x(p.x)} y1={y(p.y)} y2={y(predict(least, p.x))}
              stroke={i === selected ? INK.navy : TINT.muted} strokeWidth=".25" />
          ))}
          {least && <line x1="9" x2="94" y1={y(predict(least, -4))} y2={y(predict(least, 16))}
            stroke={INK.blue} strokeWidth=".45" />}
          {robust && <line x1="9" x2="94" y1={y(predict(robust, -4))} y2={y(predict(robust, 16))}
            stroke={INK.navy} strokeDasharray="1.25 .85" strokeWidth=".4" />}
        </g>
        {points.map((p, i) => (
          <g key={i}>
            <rect className="s3-fit-point" x={x(p.x) - 1.85} y={y(p.y) - 1.85}
              width={3.7} height={3.7} fill="transparent"
            tabIndex={0} role="button" aria-label={`${label('Punto', 'Point')} ${i + 1}: x ${p.x.toFixed(1)}, y ${p.y.toFixed(1)}`}
            aria-pressed={i === selected} style={{ cursor: 'grab', touchAction: 'none' }}
            onClick={() => setSelected(i)} onFocus={() => setSelected(i)}
            onPointerDown={(e) => { e.stopPropagation(); e.currentTarget.setPointerCapture(e.pointerId); setSelected(i); }}
            onPointerMove={(e) => drag(e, i)}
            onKeyDown={(e) => {
              const step = e.shiftKey ? 1 : 0.2;
              const dx = Number(e.key === 'ArrowRight') - Number(e.key === 'ArrowLeft');
              const dy = Number(e.key === 'ArrowUp') - Number(e.key === 'ArrowDown');
              if (dx || dy) { e.preventDefault(); e.stopPropagation(); move(i, { x: p.x + step * dx, y: p.y + step * dy }); }
              if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelected(i); }
            }} />
            <circle cx={x(p.x)} cy={y(p.y)} r={i === selected ? 1.35 : 1}
              fill={i === selected ? INK.lime : PAPER} stroke={INK.navy} strokeWidth=".25" pointerEvents="none" />
            <circle className="science-point-ring" cx={x(p.x)} cy={y(p.y)} r={i === selected ? 2.6 : 2.25}
              fill="none" stroke={INK.blue} strokeWidth=".25" pointerEvents="none" />
          </g>
        ))}
        <path d="M9,44h6" stroke={INK.blue} strokeWidth=".45" />
        <text x="17" y="44.7">{label('MCO', 'OLS')} β {least?.slope.toFixed(3) ?? '—'}</text>
        <path d="M48,44h6" stroke={INK.navy} strokeWidth=".4" strokeDasharray="1.25 .85" />
        <text x="56" y="44.7">Theil–Sen β {robust?.slope.toFixed(3) ?? '—'}</text>
      </svg>
      <div style={{ position: 'absolute', bottom: 0, left: 9 * MM, right: 3 * MM, display: 'flex',
        justifyContent: 'space-between', alignItems: 'center', fontFamily: FONT.code, fontSize: pt(6) * MM }}>
        <output className="science-reading" aria-label={label('Diagnóstico del punto', 'Point diagnostics')}>
          {String(selected + 1).padStart(2, '0')} · hᵢ {stats?.leverage.toFixed(3) ?? '—'} · Cook Dᵢ {stats?.cook?.toFixed(3) ?? '—'}
        </output>
        <button className="science-tab" type="button" style={{ cursor: 'pointer' }}
          onPointerDown={(e) => e.stopPropagation()} onClick={() => { setPoints(initial); setSelected(initial.length - 1); }}>
          {label('Reiniciar', 'Reset')}
        </button>
      </div>
    </Card>
  );
}
