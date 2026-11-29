import { useInstrumentActivity } from '../petri/useInstrumentActivity';
import '../petri/instrument.css';
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { bi, tx } from '../../i18n';
import { FONT, INK, MM, PAPER, RAMP, TINT, pt } from '../../tokens';
import { clamp } from '../../../lib/world/rng';
import { Card, cardLayout } from '../kit/Card';
import type { ObjectProps } from '../types';
import { meta } from './meta';
import { centreline, defaultStart, gradient, initialState, loss, rotate, step, stiffness, valley, type Method, type State, type Vec } from './optimise';

const { h } = cardLayout('A6', true).figure;
const domain = 2;
const plot = { left: 9, top: 4, unit: 16 };
const side = plot.unit * domain * 2;
const px = (x: number) => plot.left + (x + domain) * plot.unit;
const py = (y: number) => plot.top + (domain - y) * plot.unit;
const methods: Method[] = ['GD', 'Momentum', 'Adam', 'AdamW'];
const colours = [INK.navy, TINT.blueHover, INK.blue, INK.navy];
const dashes = ['', '1 .7', '2 .55', '.35 .75'];
const levels = [0.24, 0.65, 1.6, 5];
const bandsInk = [RAMP[0], RAMP[2], TINT.selectedSoft, TINT.paperSoft];
const bandsOpacity = [0.66, 0.44, 1, 1];
const maxSteps = 180;
const coordinate = ([x, y]: Vec) => `${px(x).toFixed(2)},${py(y).toFixed(2)}`;
const tab = { cursor: 'pointer', minHeight: 4.5 * MM };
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

export default function Descent({ lang, active: enabled, reducedMotion, table }: ObjectProps) {
  const figure = useRef<SVGSVGElement>(null);
  const active = useInstrumentActivity(figure, enabled);
  const clip = useId();
  const [angle, setAngle] = useState(0);
  const [rate, setRate] = useState(0.016);
  const [decay, setDecay] = useState(0.12);
  const [start, setStart] = useState(defaultStart);
  const runners = useRef(initialise(defaultStart));
  const traces = useRef<SVGGElement>(null);
  const iteration = useRef<HTMLOutputElement>(null);
  const readings = useRef<(HTMLOutputElement | null)[]>([]);
  const [running, setRunning] = useState(false);
  const [finished, setFinished] = useState(false);
  const label = (es: string, en: string) => tx(bi(es, en), lang);
  const terrain = useMemo(() => {
    const bands = levels.map((level) => contour(level, angle)).reverse();
    const basins = [-1, 1].map((x): Vec => rotate([x, centreline(x)], angle));
    return <g>
      <rect x={plot.left} y={plot.top} width={side} height={side} fill={PAPER} />
      {bands.map((path, i) => <path key={i} d={path} fill={bandsInk[3 - i]} fillOpacity={bandsOpacity[3 - i]} stroke={TINT.muted} strokeWidth=".25" />)}
      <path d={`M${px(0)},4V68M9,${py(0)}H73`} stroke={TINT.fieldLine} strokeWidth=".25" strokeDasharray=".5 .9" />
      {basins.map(([x, y], i) => (
        <g key={i}>
          {i === 0 && <circle cx={px(x)} cy={py(y)} r="1.65" fill={PAPER} stroke={INK.navy} strokeWidth=".25" strokeDasharray=".9 .5" />}
          <path d={`M${px(x) - 1},${py(y)}h2M${px(x)},${py(y) - 1}v2`} stroke={INK.navy} strokeWidth=".25" />
          <text x={px(x) + 1.5} y={py(y) + 2.8} paintOrder="stroke" stroke={PAPER} strokeWidth=".6">
            {i === 0 ? tx(bi('trampa', 'trap'), lang) : tx(bi('mínimo', 'minimum'), lang)}
          </text>
        </g>
      ))}
    </g>;
  }, [angle, lang]);

  const draw = useCallback(() => {
    const items = runners.current;
    const steps = Math.max(...items.map(({ state }) => state.t));
    if (iteration.current) iteration.current.textContent = `${steps}/${maxSteps}`;
    for (const [index, runner] of items.entries()) {
      const group = traces.current?.children[index];
      const [x, y] = runner.state.point;
      if (group) {
        const [halo, line, marker] = group.children;
        halo.setAttribute('points', runner.path);
        line.setAttribute('points', runner.path);
        marker.setAttribute('cx', String(px(x)));
        marker.setAttribute('cy', String(py(y)));
        marker.setAttribute('visibility', steps > 0 && !runner.left ? 'visible' : 'hidden');
      }
      const value = readings.current[index];
      if (value) value.textContent = runner.left ? tx(bi('fuera', 'off map'), lang) : loss(runner.state.point, angle).toFixed(3);
    }
  }, [angle, lang]);

  useEffect(draw, [draw]);

  useEffect(() => {
    if (!active || !running) return;
    let timer = window.setTimeout(tick, reducedMotion ? 0 : 35);
    function tick() {
      let items = runners.current;
      let steps = Math.max(...items.map(({ state }) => state.t));
      do {
        items = advance(items, angle, rate, decay);
        steps += 1;
      } while (reducedMotion && steps < maxSteps && !items.every((runner) => runner.left));
      runners.current = items;
      draw();
      if (steps < maxSteps && !items.every((runner) => runner.left)) timer = window.setTimeout(tick, 35);
      else {
        setRunning(false);
        setFinished(true);
      }
    }
    return () => window.clearTimeout(timer);
  }, [active, angle, decay, draw, rate, reducedMotion, running]);

  function place(at: Vec) {
    setRunning(false);
    setFinished(false);
    setStart(at);
    runners.current = initialise(at);
    draw();
  }

  return (
    <Card size="A6" landscape code="S3·05" title={meta.name} lang={lang}
      legend={label('Adam: L2 acoplada · AdamW: decaimiento desacoplado · GD y momento: pérdida sin regularizar.',
        'Adam: coupled L2 · AdamW: decoupled decay · GD and momentum: unregularised loss.')}>
      <svg ref={figure} width={76 * MM} height={h * MM} viewBox={`0 0 76 ${h}`} fontFamily={FONT.code} fontSize={pt(6)}
        fill={INK.navy} role="group" aria-label={label('Mapa de pérdida. Elige el inicio con las flechas.', 'Loss map. Choose a start with the arrow keys.')} className="science-focus"
        tabIndex={0} data-nodrag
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
          <g ref={traces}>
            {methods.map((method, i) => (
              <g key={method}>
                <polyline fill="none" stroke={PAPER} strokeWidth=".73" opacity=".65" />
                <polyline fill="none" stroke={colours[i]} strokeWidth=".42" strokeDasharray={dashes[i]} />
                <circle r={1.15 - 0.14 * i} fill={colours[i]} stroke={PAPER} strokeWidth=".25" />
              </g>
            ))}
          </g>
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
        alignContent: 'space-between', fontFamily: FONT.code, fontSize: pt(5.5) * MM, lineHeight: 1.35 }}
        onPointerDown={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid', paddingBottom: MM }}>
          <span>{label('Iteración', 'Iteration')} <output className="science-reading" ref={iteration} aria-live="off" /></span>
          <span>L(x,y)</span>
        </div>
        {methods.map((method, i) => (
          <div key={method} style={{ display: 'grid', gridTemplateColumns: '1fr auto auto', gap: 2 * MM, alignItems: 'center' }}>
            <span>{method === 'Momentum' ? label('Momento', 'Momentum') : method}</span>
            <svg width={8 * MM} height={2 * MM} viewBox="0 0 8 2" aria-hidden="true">
              <rect width="8" height="2" fill={TINT.paperSoft} />
              <path d="M0,1H8" stroke={colours[i]} strokeWidth=".48" strokeDasharray={dashes[i]} />
            </svg>
            <output ref={(element) => { readings.current[i] = element; }} className="science-reading"
              aria-live="off" style={{ textAlign: 'right', width: 11 * MM }} />
          </div>
        ))}
        <label style={{ display: 'grid', gridTemplateColumns: `1fr ${24 * MM}px`, alignItems: 'center', borderTop: '1px solid var(--tint-line)', paddingTop: MM }}>
          <span>{label('Paso', 'Step size')} η {rate.toFixed(3)}</span>
          <input className="science-focus" type="range" aria-label={label('Tamaño de paso', 'Step size')} style={dial}
            min={0.002} max={0.045} step={0.001} value={rate} onChange={(e) => { setRate(Number(e.target.value)); place(start); }} />
        </label>
        <label style={{ display: 'grid', gridTemplateColumns: `1fr ${24 * MM}px`, alignItems: 'center' }}>
          <span>{label('Decaimiento', 'Decay')} λ {decay.toFixed(2)}</span>
          <input className="science-focus" type="range" aria-label={label('Decaimiento de pesos', 'Weight decay')} style={dial}
            min={0} max={0.6} step={0.01} value={decay} onChange={(e) => { setDecay(Number(e.target.value)); place(start); }} />
        </label>
        <div style={{ display: 'flex', gap: MM }}>
          <button className="science-tab" type="button" aria-pressed={running} style={tab} onClick={() => {
            if (finished) place(start);
            setRunning(!running);
          }}>{running ? label('Pausa', 'Pause') : label('Correr', 'Race')}</button>
          <button className="science-tab" type="button" style={tab} onClick={() => place(start)}>{label('Reiniciar', 'Reset')}</button>
          <button className="science-tab" type="button" aria-pressed={angle !== 0} style={tab} onClick={() => {
            const next = angle ? 0 : Math.PI / 4;
            setAngle(next);
            const moved = rotate(start, next - angle);
            place(moved.map((v) => clamp(v, -domain, domain)) as Vec);
          }}>{label('Giro 45°', 'Rotate 45°')}</button>
        </div>
        <output className="science-reading" aria-label={label('Punto de partida', 'Starting point')}>x₀ {start[0].toFixed(2)} · y₀ {start[1].toFixed(2)}</output>
        <div style={{ display: 'flex', alignItems: 'center', gap: MM }}>
          {[...bandsInk, PAPER].map((ink, i) => <span key={ink} title={String(levels[i] ?? '∞')} style={{ background: ink, opacity: bandsOpacity[i] ?? 1, height: MM, width: 3 * MM, border: `${0.25 * MM}px solid ${TINT.fieldLine}` }} />)}
          <span className="science-reading">0.09 → 5+ L</span>
        </div>
        <button className="science-tab" type="button" style={{ ...tab, justifySelf: 'start' }}
          onClick={() => table.suggest({ slug: 'investigacion-atajos' })}>{label('Pistas tramposas ↗', 'Misleading clues ↗')}</button>
      </div>
    </Card>
  );
}
