import { useEffect, useId, useMemo, useState } from 'react';
import { bi, tx } from '../../i18n';
import { FONT, INK, MM, PAPER, RAMP, TINT, pt } from '../../tokens';
import { clamp } from '../../../lib/world/rng';
import { Card, cardLayout } from '../kit/Card';
import type { ObjectProps } from '../types';
import { meta } from './meta';
import { centreline, defaultStart, gradient, initialState, loss, rotate, step, stiffness, valley, type Method, type State, type Vec } from './optimise';

const { w, h } = cardLayout('A6', true).figure;
const domain = 2;
const plot = { left: 9, top: 4, unit: 16 };
const side = plot.unit * domain * 2;
const px = (x: number) => plot.left + (x + domain) * plot.unit;
const py = (y: number) => plot.top + (domain - y) * plot.unit;
const methods: Method[] = ['GD', 'Momentum', 'Adam', 'AdamW'];
const colours = [INK.navy, PAPER, INK.blue, INK.navy];
const dashes = ['', '1 .7', '2 .55', '.35 .75'];
const levels = [0.24, 0.65, 1.6, 5];
const maxSteps = 180;
const coordinate = ([x, y]: Vec) => `${px(x).toFixed(2)},${py(y).toFixed(2)}`;
const button = { font: 'inherit', background: PAPER, color: INK.navy, border: '1px solid', cursor: 'pointer', minHeight: 4.5 * MM };
const dial = { accentColor: INK.blue, height: 3.6 * MM, margin: 0, width: '100%' };

type Runner = { method: Method; state: State; path: string; left: boolean };
function initialise(start: Vec): Runner[] {
  return methods.map((method) => ({ method, state: initialState(start), path: coordinate(start), left: false }));
}

function advance(runners: Runner[], angle: number, rate: number, decay: number) {
  return runners.map((runner) => {
    if (runner.left) return runner;
    const state = step(runner.state, gradient(runner.state.point, angle), runner.method, rate, decay);
    const left = state.point.some((v) => Math.abs(v) > domain);
    return { ...runner, state, left, path: `${runner.path} ${coordinate(state.point)}` };
  });
}

/** Each sublevel is between y = c(x) ± √((level − V(x))/k). */
function contour(level: number, angle: number) {
  let top: string[] = [];
  let bottom: string[] = [];
  let path = '';
  for (let i = 0; i <= 640; i++) {
    const x = (i - 320) / 100;
    const allowance = level - valley(x);
    if (allowance >= 0) {
      const width = Math.sqrt(allowance / stiffness);
      const map = (y: number) => {
        const [u, v] = rotate([x, y], angle);
        return `${px(u).toFixed(2)},${py(v).toFixed(2)}`;
      };
      top.push(map(centreline(x) + width));
      bottom.push(map(centreline(x) - width));
    } else if (top.length) {
      path += `M${top.join('L')}L${bottom.reverse().join('L')}Z`;
      top = [];
      bottom = [];
    }
  }
  return path;
}

export default function Descent({ lang, active, reducedMotion, table }: ObjectProps) {
  const clip = useId();
  const [angle, setAngle] = useState(0);
  const [rate, setRate] = useState(0.016);
  const [decay, setDecay] = useState(0.12);
  const [start, setStart] = useState(defaultStart);
  const [runners, setRunners] = useState(() => initialise(defaultStart));
  const [running, setRunning] = useState(false);
  const label = (es: string, en: string) => tx(bi(es, en), lang);
  const iterations = Math.max(...runners.map(({ state }) => state.t));
  const finished = iterations >= maxSteps || runners.every((r) => r.left);
  const racing = running && !finished;
  const terrain = useMemo(() => {
    const bands = levels.map((level) => contour(level, angle)).reverse();
    const basins = [-1, 1].map((x): Vec => rotate([x, centreline(x)], angle));
    return <g>
      <rect x={plot.left} y={plot.top} width={side} height={side} fill={RAMP[4]} />
      {bands.map((path, i) => <path key={i} d={path} fill={RAMP[3 - i]} stroke={INK.navy} strokeWidth=".25" />)}
      <path d={`M${px(0)},4V68M9,${py(0)}H73`} stroke={PAPER} strokeOpacity=".56" strokeWidth=".25" strokeDasharray=".5 .9" />
      {basins.map(([x, y], i) => (
        <g key={i}>
          <path d={`M${px(x) - 1},${py(y)}h2M${px(x)},${py(y) - 1}v2`} stroke={INK.navy} strokeWidth=".3" />
          <text x={px(x) + 1.5} y={py(y) + 2.8} paintOrder="stroke" stroke={PAPER} strokeWidth=".6">
            {i === 0 ? tx(bi('trampa', 'trap'), lang) : tx(bi('mínimo', 'minimum'), lang)}
          </text>
        </g>
      ))}
    </g>;
  }, [angle, lang]);

  useEffect(() => {
    if (!active || !racing) return;
    const id = window.setTimeout(() => {
      setRunners((from) => {
        if (!reducedMotion) return advance(from, angle, rate, decay);
        let result = from;
        for (let i = iterations; i < maxSteps && !result.every((r) => r.left); i++) result = advance(result, angle, rate, decay);
        return result;
      });
    }, reducedMotion ? 0 : 35);
    return () => window.clearTimeout(id);
  }, [active, angle, decay, iterations, racing, rate, reducedMotion]);

  function place(at: Vec) {
    setRunning(false);
    setStart(at);
    setRunners(initialise(at));
  }

  return (
    <Card size="A6" landscape code="S3·05" title={meta.name} lang={lang}
      legend={label('Adam: L2 acoplada · AdamW: decaimiento desacoplado · GD y momento: pérdida sin regularizar.',
        'Adam: coupled L2 · AdamW: decoupled decay · GD and momentum: unregularised loss.')}>
      <svg width={w * MM} height={h * MM} viewBox={`0 0 ${w} ${h}`} fontFamily={FONT.code} fontSize={pt(6)}
        fill={INK.navy} role="group" aria-label={label('Mapa de pérdida. Elige el inicio con las flechas.', 'Loss map. Choose a start with the arrow keys.')}
        tabIndex={0} style={{ clipPath: 'inset(0 46% 0 0)', outlineOffset: -2 }}
        onKeyDown={(e) => {
          const dx = Number(e.key === 'ArrowRight') - Number(e.key === 'ArrowLeft');
          const dy = Number(e.key === 'ArrowUp') - Number(e.key === 'ArrowDown');
          if (!dx && !dy) return;
          e.preventDefault();
          e.stopPropagation();
          const distance = e.shiftKey ? 0.25 : 0.05;
          place([clamp(start[0] + distance * dx, -domain, domain), clamp(start[1] + distance * dy, -domain, domain)]);
        }}>
        <defs><clipPath id={clip}><rect x={plot.left} y={plot.top} width={side} height={side} /></clipPath></defs>
        <g clipPath={`url(#${clip})`}>
          {terrain}
          {runners.map((runner, i) => {
            const [x, y] = runner.state.point;
            return <g key={runner.method}>
              <polyline points={runner.path} fill="none" stroke={PAPER} strokeWidth=".73" opacity=".65" />
              <polyline points={runner.path} fill="none" stroke={colours[i]} strokeWidth=".42" strokeDasharray={dashes[i]} />
              {iterations > 0 && !runner.left && <circle cx={px(x)} cy={py(y)} r={1.15 - 0.14 * i}
                fill={colours[i]} stroke={PAPER} strokeWidth=".22" />}
            </g>;
          })}
          <circle cx={px(start[0])} cy={py(start[1])} r=".85" fill={INK.lime} stroke={INK.navy} strokeWidth=".25" />
        </g>
        <rect x={plot.left} y={plot.top} width={side} height={side} fill="none" stroke={INK.navy} strokeWidth=".25" />
        {[-2, -1, 0, 1, 2].map((v) => <g key={v}>
          <path d={`M7.8,${py(v)}H9M${px(v)},68v1.2`} stroke={INK.navy} strokeWidth=".25" />
          <text x="6.6" y={py(v) + 0.7} textAnchor="end">{v}</text>
          <text x={px(v)} y="72.5" textAnchor="middle">{v}</text>
        </g>)}
        <text x="72" y="76">x</text><text x="5" y="1.9">y</text>
        <rect x={plot.left} y={plot.top} width={side} height={side} fill="transparent" style={{ cursor: 'crosshair', touchAction: 'none' }}
          onPointerDown={(e) => {
            e.stopPropagation();
            e.currentTarget.ownerSVGElement?.focus();
            const box = e.currentTarget.getBoundingClientRect();
            place([clamp((e.clientX - box.left) * 4 / box.width - 2, -2, 2),
              clamp(2 - (e.clientY - box.top) * 4 / box.height, -2, 2)]);
          }} />
      </svg>
      <div style={{ position: 'absolute', left: 79 * MM, right: 1 * MM, top: 2 * MM, bottom: 0, display: 'grid',
        alignContent: 'space-between', fontFamily: FONT.code, fontSize: pt(6) * MM, lineHeight: 1.35 }}
        onPointerDown={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid', paddingBottom: MM }}>
          <span>{label('Iteración', 'Iteration')} {iterations}/{maxSteps}</span>
          <span>L(x,y)</span>
        </div>
        {runners.map((runner, i) => (
          <div key={runner.method} style={{ display: 'grid', gridTemplateColumns: '1fr auto auto', gap: 2 * MM, alignItems: 'center' }}>
            <span>{runner.method === 'Momentum' ? label('Momento', 'Momentum') : runner.method}</span>
            <svg width={8 * MM} height={2 * MM} viewBox="0 0 8 2" aria-hidden="true">
              <rect width="8" height="2" fill={TINT.blueSoft} />
              <path d="M0,1H8" stroke={colours[i]} strokeWidth=".48" strokeDasharray={dashes[i]} />
            </svg>
            <output aria-live="off" style={{ textAlign: 'right', width: 11 * MM }}>
              {runner.left ? label('fuera', 'off map') : loss(runner.state.point, angle).toFixed(3)}
            </output>
          </div>
        ))}
        <label style={{ display: 'grid', gridTemplateColumns: `1fr ${24 * MM}px`, alignItems: 'center', borderTop: '1px solid var(--tint-line)', paddingTop: MM }}>
          <span>{label('Paso', 'Step size')} η {rate.toFixed(3)}</span>
          <input type="range" aria-label={label('Tamaño de paso', 'Step size')} style={dial}
            min={0.002} max={0.045} step={0.001} value={rate} onChange={(e) => { setRate(Number(e.target.value)); place(start); }} />
        </label>
        <label style={{ display: 'grid', gridTemplateColumns: `1fr ${24 * MM}px`, alignItems: 'center' }}>
          <span>{label('Decaimiento', 'Decay')} λ {decay.toFixed(2)}</span>
          <input type="range" aria-label={label('Decaimiento de pesos', 'Weight decay')} style={dial}
            min={0} max={0.6} step={0.01} value={decay} onChange={(e) => { setDecay(Number(e.target.value)); place(start); }} />
        </label>
        <div style={{ display: 'flex', gap: MM }}>
          <button type="button" style={{ ...button, background: racing ? INK.lime : PAPER }} onClick={() => {
            if (finished) setRunners(initialise(start));
            setRunning(!racing);
          }}>{racing ? label('Pausa', 'Pause') : label('Correr', 'Race')}</button>
          <button type="button" style={button} onClick={() => place(start)}>{label('Reiniciar', 'Reset')}</button>
          <button type="button" aria-pressed={angle !== 0} style={{ ...button, background: angle ? INK.lime : PAPER }} onClick={() => {
            const next = angle ? 0 : Math.PI / 4;
            setAngle(next);
            const moved = rotate(start, next - angle);
            place(moved.map((v) => clamp(v, -domain, domain)) as Vec);
          }}>{label('Giro 45°', 'Rotate 45°')}</button>
        </div>
        <output aria-label={label('Punto de partida', 'Starting point')}>x₀ {start[0].toFixed(2)} · y₀ {start[1].toFixed(2)}</output>
        <div style={{ display: 'flex', alignItems: 'center', gap: MM }}>
          {RAMP.map((ink, i) => <span key={ink} title={String(levels[i] ?? '∞')} style={{ background: ink, height: MM, width: 3 * MM }} />)}
          <span>0.09 → 5+ L</span>
        </div>
        <button type="button" style={{ ...button, border: 0, padding: 0, justifySelf: 'start', color: INK.blue }}
          onClick={() => table.suggest({ slug: 'investigacion-atajos' })}>{label('Pistas tramposas ↗', 'Misleading clues ↗')}</button>
      </div>
    </Card>
  );
}
