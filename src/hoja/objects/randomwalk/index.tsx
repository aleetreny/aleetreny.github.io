import { useInstrumentActivity } from '../petri/useInstrumentActivity';
import '../petri/instrument.css';
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { bi, tx } from '../../i18n';
import { FONT, INK, MM, TINT, pt } from '../../tokens';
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
const tab = { cursor: 'pointer', minHeight: 3.9 * MM };
const dialStyle = { width: 19 * MM, height: 3 * MM, margin: 0, accentColor: INK.blue };

function WalkTrace({ path, y, clip, lang, playing, reducedMotion, complete }: {
  path: readonly number[];
  y: (v: number) => number;
  clip: string;
  lang: ObjectProps['lang'];
  playing: boolean;
  reducedMotion: boolean;
  complete: () => void;
}) {
  const last = path.length - 1;
  const [index, setIndex] = useState(reducedMotion ? last : 0);
  useEffect(() => {
    if (!playing || index === last) return;
    const timer = window.setTimeout(() => {
      const next = reducedMotion ? last : index + 1;
      setIndex(next);
      if (next === last) complete();
    }, 36);
    return () => window.clearTimeout(timer);
  }, [complete, index, last, playing, reducedMotion]);
  const end = path[index];
  const x = timeX(index);
  const at = y(end);
  const trace = path.slice(0, index + 1).map((v, t) => `${timeX(t)},${y(v)}`).join(' ');
  return <>
    <g clipPath={`url(#${clip})`}>
      <polyline points={trace} fill="none" stroke={INK.blue} strokeWidth=".46" strokeLinejoin="round" />
      <circle cx={x} cy={at} r=".85" fill={INK.lime} stroke={INK.navy} strokeWidth=".25" />
      {index > 0 && <g transform={`translate(${x},${at}) rotate(27)`}>
        <path d="M0,0l-1,-2v-6h2v6Z" fill={TINT.blueSoft} stroke={INK.navy} strokeWidth=".25" />
        <path d="M0,0l-.42,-.85h.84Z" fill={INK.navy} />
      </g>}
    </g>
    <text x="8" y="37" fontSize={pt(5.5)} fill={TINT.muted}>
      {tx(bi('Paso', 'Step'), lang)} {index}/{steps} · Xₜ {end.toFixed(2)}{'\u2009'}u
    </text>
  </>;
}

export default function RandomWalk({ lang, active: enabled, reducedMotion }: ObjectProps) {
  const figure = useRef<SVGSVGElement>(null);
  const active = useInstrumentActivity(figure, enabled);
  const clip = useId();
  const random = useMemo(() => mulberry32(671042), []);
  const [drift, setDrift] = useState(0.08);
  const [sigma, setSigma] = useState(0.8);
  const [path, setPath] = useState([0]);
  const [series, setSeries] = useState(0);
  const [finished, setFinished] = useState(false);
  const [running, setRunning] = useState(false);
  const [hist, setHist] = useState({ count: 0, bins: Array<number>(bins).fill(0) });
  const label = (es: string, en: string) => tx(bi(es, en), lang);
  const complete = useCallback(() => { setRunning(false); setFinished(true); }, []);

  function clearPath() {
    setPath([0]);
    setSeries((n) => n + 1);
    setFinished(false);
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
    if (running) { setRunning(false); return; }
    if (path.length === 1 || finished || reducedMotion) {
      setPath(walk(random, steps, drift, sigma));
      setSeries((n) => n + 1);
      setFinished(reducedMotion);
    }
    setRunning(!reducedMotion);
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

  return (
    <Card size="A7" landscape code="S3·03" title={meta.name} lang={lang}
      legend={label('Cada reinicio añade 32 caminatas. Las barras de los extremos incluyen las colas.',
        'Each reset adds 32 walks. The two outer bins include the tails.')}>
      <svg ref={figure} width={w * MM} height={h * MM} viewBox={`0 0 ${w} ${h}`} fontFamily={FONT.code} fontSize={pt(6)} fill={INK.navy}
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
        <WalkTrace key={series} path={path} y={pathY} clip={clip} lang={lang}
          playing={running && active} reducedMotion={reducedMotion} complete={complete} />
      </svg>
      <div style={{ position: 'absolute', inset: 'auto 0 0', display: 'flex', gap: MM * 2, alignItems: 'center',
        justifyContent: 'space-between', fontFamily: FONT.code, fontSize: pt(6) * MM }}
        onPointerDown={(e) => e.stopPropagation()}>
        <button className="science-tab" type="button" onClick={start} aria-pressed={running} style={tab}>
          {running ? label('Pausa', 'Pause') : label('Dibujar', 'Draw')}
        </button>
        <button className="science-tab" type="button" onClick={reset} style={tab}>{label('Reiniciar +32', 'Reset +32')}</button>
        <label style={{ display: 'flex', alignItems: 'center', gap: MM }}>
          <span className="science-reading">μ {drift.toFixed(2)}</span><input className="science-focus" type="range" aria-label={label('Deriva, unidades por paso', 'Drift, units per step')}
            min={-0.25} max={0.25} step={0.01} value={drift} style={dialStyle}
            onChange={(e) => parameter(setDrift, Number(e.target.value))} />
        </label>
        <label style={{ display: 'flex', alignItems: 'center', gap: MM }}>
          <span className="science-reading">σ {sigma.toFixed(2)}</span><input className="science-focus" type="range" aria-label={label('Desviación típica por paso', 'Standard deviation per step')}
            min={0.2} max={1.6} step={0.05} value={sigma} style={dialStyle}
            onChange={(e) => parameter(setSigma, Number(e.target.value))} />
        </label>
      </div>
    </Card>
  );
}
