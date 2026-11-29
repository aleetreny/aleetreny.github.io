import { useEffect, useId, useMemo, useState } from 'react';
import { bi, tx } from '../../i18n';
import { FONT, INK, MM, PAPER, TINT, pt } from '../../tokens';
import { clamp, mulberry32 } from '../../../lib/world/rng';
import { Card, cardLayout } from '../kit/Card';
import type { ObjectProps } from '../types';
import { meta } from './meta';
import { walk } from './walk';

const { w, h } = cardLayout('A7', true).figure;
const steps = 96;
const bins = 16;
const batch = 32;
const timeX = (t: number) => 8 + 52 * t / steps;
const density = (z: number) => Math.exp(-z * z / 2) / Math.sqrt(2 * Math.PI);
const controlStyle = { font: 'inherit', color: INK.navy, border: '1px solid', cursor: 'pointer', minHeight: 3.9 * MM };
const dialStyle = { width: 19 * MM, height: 3 * MM, margin: 0, accentColor: INK.blue };

export default function RandomWalk({ lang, active, reducedMotion }: ObjectProps) {
  const clip = useId();
  const random = useMemo(() => mulberry32(671042), []);
  const [drift, setDrift] = useState(0.08);
  const [sigma, setSigma] = useState(0.8);
  const [path, setPath] = useState([0]);
  const [index, setIndex] = useState(0);
  const [running, setRunning] = useState(false);
  const [hist, setHist] = useState({ count: 0, bins: Array<number>(bins).fill(0) });
  const label = (es: string, en: string) => tx(bi(es, en), lang);
  const drawing = running && index < steps && active;

  useEffect(() => {
    if (!drawing) return;
    const id = window.setInterval(() => setIndex((t) => Math.min(steps, t + (reducedMotion ? steps : 1))), 36);
    return () => window.clearInterval(id);
  }, [drawing, reducedMotion]);

  function clearPath() {
    setPath([0]);
    setIndex(0);
    setRunning(false);
  }

  function reset() {
    const add = Array<number>(bins).fill(0);
    const endMean = steps * drift;
    const endSD = sigma * Math.sqrt(steps);
    for (let i = 0; i < batch; i++) {
      const end = walk(random, steps, drift, sigma)[steps];
      const z = (end - endMean) / endSD;
      add[clamp(Math.floor((z + 4) * 2), 0, bins - 1)]++;
    }
    setHist((old) => ({ count: old.count + batch, bins: old.bins.map((v, i) => v + add[i]) }));
    clearPath();
  }

  function start() {
    if (running && index < steps) { setRunning(false); return; }
    if (path.length === 1 || index === steps) {
      setPath(walk(random, steps, drift, sigma));
      setIndex(reducedMotion ? steps : 0);
    }
    setRunning(!reducedMotion);
    if (reducedMotion) setIndex(steps);
  }

  function parameter(set: (value: number) => void, value: number) {
    set(value);
    clearPath();
    setHist({ count: 0, bins: Array<number>(bins).fill(0) });
  }

  const chart = useMemo(() => {
    const max = Math.abs(drift * steps) + 3.5 * sigma * Math.sqrt(steps);
    const extent = Math.ceil(max / 10) * 10;
    const at = (v: number) => 17 - v * 12 / extent;
    const envelope = (sign: number) => Array.from({ length: 49 }, (_, i) => {
      const t = i * 2;
      return `${timeX(t)},${at(drift * t + sign * 2 * sigma * Math.sqrt(t))}`;
    }).join(' ');
    return { at, extent, upper: envelope(1), lower: envelope(-1), mean: steps * drift, variance: steps * sigma ** 2 };
  }, [drift, sigma]);
  const { at: pathY, extent, mean, variance } = chart;
  const histogram = useMemo(() => {
    const scale = Math.max(0.25, ...hist.bins.map((n) => hist.count ? n / hist.count : 0));
    const barsY = (p: number) => 29 - p * 21 / scale;
    return <>
      {hist.bins.map((v, i) => {
        const top = barsY(hist.count ? v / hist.count : 0);
        return <rect key={i} x={67.2 + i * 1.72} y={top} width="1.52" height={29 - top} fill={TINT.blueSoft} />;
      })}
      <polyline points={Array.from({ length: 65 }, (_, i) =>
        `${67 + i * 0.43},${barsY(density((i - 32) / 8) / 2)}`).join(' ')}
        stroke={INK.blue} fill="none" strokeWidth=".35" />
    </>;
  }, [hist]);
  const trace = path.slice(0, index + 1).map((v, t) => `${timeX(t)},${pathY(v)}`).join(' ');
  const end = path[index];

  return (
    <Card size="A7" landscape code="S3·03" title={meta.name} lang={lang}
      legend={label('Cada reinicio añade 32 caminatas. Las barras de los extremos incluyen las colas.',
        'Each reset adds 32 walks. The two outer bins include the tails.')}>
      <svg width={w * MM} height={h * MM} viewBox={`0 0 ${w} ${h}`} fontFamily={FONT.code} fontSize={pt(6)} fill={INK.navy}
        role="img" aria-label={label('Trayectoria, envolvente de dos sigmas e histograma de extremos', 'Path, two-sigma envelope and endpoint histogram')}>
        <defs><clipPath id={clip}><rect x="8" y="5" width="52" height="24" /></clipPath></defs>
        <text x="8" y="3.5">Xₜ · μt ± 2σ√t</text>
        <text x="67" y="3.5">{label('Extremos', 'Endpoints')} · n={hist.count}</text>
        {[extent, 0, -extent].map((v) => (
          <g key={v}><path d={`M7,${pathY(v)}H60`} stroke={TINT.fieldLine} strokeWidth=".25" />
            <text x="6" y={pathY(v) + 0.7} textAnchor="end">{v}</text></g>
        ))}
        <g clipPath={`url(#${clip})`}>
          <polyline points={chart.upper} fill="none" stroke={TINT.blueSoft} strokeDasharray="1 .7" strokeWidth=".35" />
          <polyline points={chart.lower} fill="none" stroke={TINT.blueSoft} strokeDasharray="1 .7" strokeWidth=".35" />
          <path d={`M8,17L60,${pathY(drift * steps)}`} stroke={TINT.fieldLine} strokeWidth=".25" />
          <polyline points={trace} fill="none" stroke={INK.blue} strokeWidth=".46" strokeLinejoin="round" />
          <circle cx={timeX(index)} cy={pathY(end)} r=".85" fill={INK.lime} stroke={INK.navy} strokeWidth=".25" />
          {index > 0 && <g transform={`translate(${timeX(index)},${pathY(end)}) rotate(27)`}>
            <path d="M0,0l-1,-2v-6h2v6Z" fill={TINT.blueSoft} stroke={INK.navy} strokeWidth=".25" />
            <path d="M0,0l-.42,-.85h.84Z" fill={INK.navy} />
          </g>}
        </g>
        <path d="M8,5V29H60M67,6V29H95" fill="none" stroke={INK.navy} strokeWidth=".25" />
        {[0, 24, 48, 72, 96].map((v) => <g key={v}>
          <path d={`M${timeX(v)},29v1.25`} stroke={INK.navy} strokeWidth=".25" />
          <text x={timeX(v)} y="33" textAnchor="middle">{v}</text>
        </g>)}
        {histogram}
        {[-4, 0, 4].map((z) => <g key={z}>
          <path d={`M${67 + (z + 4) * 3.44},29v1.25`} stroke={INK.navy} strokeWidth=".25" />
          <text x={67 + (z + 4) * 3.44} y="33" textAnchor="middle">{(mean + z * Math.sqrt(variance)).toFixed(1)}</text>
        </g>)}
        <text x="81" y="37" textAnchor="middle">N({mean.toFixed(1)}, {variance.toFixed(1)})</text>
        <text x="8" y="37">{label('Paso', 'Step')} {index}/{steps} · Xₜ {end.toFixed(2)} u</text>
      </svg>
      <div style={{ position: 'absolute', inset: 'auto 0 0', display: 'flex', gap: MM * 2, alignItems: 'center',
        justifyContent: 'space-between', fontFamily: FONT.code, fontSize: pt(6) * MM }}
        onPointerDown={(e) => e.stopPropagation()}>
        <button type="button" onClick={start} style={{ ...controlStyle, background: running && index < steps ? INK.lime : PAPER }}>
          {running && index < steps ? label('Pausa', 'Pause') : label('Dibujar', 'Draw')}
        </button>
        <button type="button" onClick={reset} style={{ ...controlStyle, background: PAPER }}>{label('Reiniciar +32', 'Reset +32')}</button>
        <label style={{ display: 'flex', alignItems: 'center', gap: MM }}>
          <span>μ {drift.toFixed(2)}</span><input type="range" aria-label={label('Deriva, unidades por paso', 'Drift, units per step')}
            min={-0.25} max={0.25} step={0.01} value={drift} style={dialStyle}
            onChange={(e) => parameter(setDrift, Number(e.target.value))} />
        </label>
        <label style={{ display: 'flex', alignItems: 'center', gap: MM }}>
          <span>σ {sigma.toFixed(2)}</span><input type="range" aria-label={label('Desviación típica por paso', 'Standard deviation per step')}
            min={0.2} max={1.6} step={0.05} value={sigma} style={dialStyle}
            onChange={(e) => parameter(setSigma, Number(e.target.value))} />
        </label>
      </div>
    </Card>
  );
}
