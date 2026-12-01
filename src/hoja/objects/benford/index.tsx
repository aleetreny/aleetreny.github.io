import '../petri/instrument.css';
import { useMemo, useState } from 'react';
import { bi, tx } from '../../i18n';
import { FONT, INK, MM, PAPER, TINT, pt } from '../../tokens';
import { Card, cardLayout } from '../kit/Card';
import type { ObjectProps } from '../types';
import { meta } from './meta';
import { BENFORD_EXPECTED, CHI2_CRITICAL_05, DIGITS, baseCounts, evaluateBenford, type DatasetId } from './model';

const { w, h } = cardLayout('A7', true).figure;
const PLOT = { left: 10, right: 94, top: 13, bottom: 34 };
const BAR_STEP = (PLOT.right - PLOT.left) / 9;
const barX = (i: number) => PLOT.left + i * BAR_STEP + BAR_STEP * 0.5;

const DATASETS: ReadonlyArray<{ id: DatasetId; es: string; en: string }> = [
  { id: 'pow2', es: '2ⁿ', en: '2ⁿ' },
  { id: 'fib', es: 'Fib', en: 'Fib' },
  { id: 'lognorm', es: 'Log-N', en: 'Log-N' },
  { id: 'uniform', es: 'Unif', en: 'Unif' },
];

export default function BenfordLaw({ lang }: ObjectProps) {
  const [dataset, setDataset] = useState<DatasetId>('fib');
  const [extra, setExtra] = useState<number[]>(() => Array<number>(9).fill(0));
  const label = (es: string, en: string) => tx(bi(es, en), lang);

  const counts = useMemo(() => {
    const base = baseCounts(dataset);
    return base.map((c, i) => c + extra[i]);
  }, [dataset, extra]);

  const stats = useMemo(() => evaluateBenford(counts), [counts]);
  const tampered = extra.some((v) => v > 0);
  const maxP = Math.max(0.36, Math.ceil(10 * Math.max(...stats.proportions)) / 10);
  const py = (p: number) => PLOT.bottom - p / maxP * (PLOT.bottom - PLOT.top);
  const grid = maxP < 0.5 ? [0.1, 0.2, 0.3] : [0.2, 0.4, 0.6, 0.8].filter((p) => p <= maxP);

  const selectDataset = (id: DatasetId) => {
    setDataset(id);
    setExtra(Array<number>(9).fill(0));
  };

  const tamperDigit = (index: number) => {
    setExtra((prev) => prev.map((v, i) => (i === index ? v + 20 : v)));
  };

  const curvePath = BENFORD_EXPECTED.map((p, i) => `${i === 0 ? 'M' : 'L'}${barX(i).toFixed(2)},${py(p).toFixed(2)}`).join(' ');

  return (
    <Card
      size="A7"
      landscape
      code="S3·08"
      title={meta.name}
      lang={lang}
      legend={
        <span>
          P(d) = log<sub>10</sub>(1 + 1/d) · {label('pulsa una barra para manipular datos.', 'click a bar to tamper with counts.')}
        </span>
      }
    >
      <div
        style={{ width: w * MM, height: h * MM, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}
        onPointerDown={(e) => e.stopPropagation()}
      >
        <svg
          width={w * MM}
          height={40.5 * MM}
          viewBox={`0 0 ${w} 40.5`}
          fontFamily={FONT.code}
          fontSize={pt(5.5)}
          fill={INK.navy}
          role="group"
          aria-label={tx(meta.name, lang)}
        >
          {grid.map((p) => (
            <g key={p}>
              <line x1={PLOT.left} y1={py(p)} x2={PLOT.right} y2={py(p)} stroke={TINT.line} strokeWidth={0.22} />
              <text x={PLOT.left - 1.5} y={py(p) + 0.65} textAnchor="end" fill={TINT.muted}>{Math.round(p * 100)}%</text>
            </g>
          ))}
          <path d={`M${PLOT.left},${PLOT.top} V${PLOT.bottom} H${PLOT.right}`} fill="none" stroke={INK.navy} strokeWidth={0.25} />

          {/* Interactive digit bars */}
          {DIGITS.map((digit, i) => {
            const p = stats.proportions[i];
            const cx = barX(i);
            const bw = BAR_STEP * 0.62;
            const yTop = py(p);
            const barH = Math.max(0.4, PLOT.bottom - yTop);
            const isForged = extra[i] > 0;
            return (
              <g
                key={digit}
                role="button"
                tabIndex={0}
                className="science-focus"
                aria-label={label(
                  `Dígito ${digit}: ${(p * 100).toFixed(1)} %. Pulsa para añadir 20 entradas.`,
                  `Digit ${digit}: ${(p * 100).toFixed(1)}%. Press to forge 20 entries.`,
                )}
                onClick={() => tamperDigit(i)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    tamperDigit(i);
                  }
                }}
                style={{ cursor: 'pointer' }}
              >
                {/* Generous clickable column hit target (≥ 8.5 × 31 mm) */}
                <rect x={cx - BAR_STEP * 0.45} y={PLOT.top} width={BAR_STEP * 0.9} height={PLOT.bottom - PLOT.top + 4.5} fill="transparent" />
                <rect
                  x={cx - bw / 2}
                  y={yTop}
                  width={bw}
                  height={barH}
                  fill={isForged ? INK.navy : TINT.blueSoft}
                  stroke={INK.navy}
                  strokeWidth={0.24}
                />
                <text x={cx} y={PLOT.bottom + 3.6} textAnchor="middle" fill={INK.navy}>{digit}</text>
              </g>
            );
          })}

          {/* Exact Benford reference curve */}
          <path d={curvePath} fill="none" stroke={INK.blue} strokeWidth={0.48} pointerEvents="none" />
          {BENFORD_EXPECTED.map((p, i) => (
            <circle key={i} cx={barX(i)} cy={py(p)} r={0.85} fill={PAPER} stroke={INK.blue} strokeWidth={0.35} pointerEvents="none" />
          ))}

          {/* Forensic χ² status readout badge (lime ONLY on anomaly) */}
          <g transform="translate(54.5, 2.6)" pointerEvents="none">
            <rect
              x={0}
              y={0}
              width={38.5}
              height={8.8}
              fill={stats.anomaly ? INK.lime : PAPER}
              stroke={INK.navy}
              strokeWidth={0.24}
            />
            <text x={2.0} y={3.6} fill={INK.navy} fontWeight={600}>
              χ² {stats.chi2.toFixed(1)} / {CHI2_CRITICAL_05.toFixed(1)}
            </text>
            <text x={2.0} y={7.2} fill={stats.anomaly ? INK.navy : TINT.muted}>
              {stats.anomaly ? label('ANOMALÍA (p<0,05)', 'ANOMALY (p<0.05)') : `MAD ${(stats.mad * 100).toFixed(1)}% · OK`}
            </text>
          </g>
        </svg>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1.2 * MM, height: 7 * MM }}>
          <div style={{ display: 'flex', gap: 1.0 * MM }}>
            {DATASETS.map((ds) => (
              <button
                key={ds.id}
                type="button"
                className="science-tab"
                aria-pressed={dataset === ds.id}
                onClick={() => selectDataset(ds.id)}
                style={{ minWidth: 4.4 * MM, minHeight: 4.4 * MM, cursor: 'pointer' }}
              >
                {lang === 'es' ? ds.es : ds.en}
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 1.2 * MM }}>
            <output className="science-reading" style={{ fontSize: pt(5.5) * MM }}>
              N {stats.total}
            </output>
            {tampered && (
              <button
                type="button"
                className="science-tab"
                onClick={() => setExtra(Array<number>(9).fill(0))}
                style={{ minWidth: 4.4 * MM, minHeight: 4.4 * MM, cursor: 'pointer' }}
              >
                ↺
              </button>
            )}
          </div>
        </div>
      </div>
    </Card>
  );
}
