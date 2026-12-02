import { useState } from 'react';
import type { ObjectProps } from '../types';
import { useObjectLight } from '../kit/useObjectLight';
import { HABITS, PRESETS, crystalHabit, type Cloud, type Habit } from './model';
import '../kit/blueprint.css';
import './style.css';

function hex(radius: number, squash = 1) {
  return Array.from({ length: 6 }, (_, i) => {
    const angle = i * Math.PI / 3;
    return `${radius * Math.cos(angle)},${radius * squash * Math.sin(angle)}`;
  }).join(' ');
}

function Crystal({ habit, cloud }: { habit: Habit; cloud: Cloud }) {
  const moisture = cloud.vapour / 0.24;
  const cold = (-cloud.temp - 2) / 32;
  const radius = 18 + 11 * moisture;
  const length = 17 + 8 * moisture + 8 * cold;
  if (habit === 'column' || habit === 'needle') {
    const wide = habit === 'needle' ? 2.1 + 1.5 * moisture : 9 - cold * 2 + 2 * moisture;
    return <g transform="rotate(-25)">
      <path d={`M ${-wide} ${-length} L ${-wide} ${length} L 0 ${length + wide * .58}
        L ${wide} ${length} L ${wide} ${-length} Z`} fill="var(--bp-paper)" />
      <path d={`M 0 ${-length} V ${length + wide * .58} M ${-wide} 0 L 0 ${wide * .58} L ${wide} 0`} />
      <polygon points={hex(wide, .58)} transform={`translate(0 ${-length})`} fill="var(--bp-paper)" />
      <polygon points={hex(wide * .52, .58)} transform={`translate(0 ${-length})`} strokeDasharray="1 .8" />
    </g>;
  }
  if (habit === 'plate') {
    return <>
      <polygon points={hex(radius)} fill="var(--bp-paper)" />
      <polygon points={hex(radius * (.72 + cold * .1))} />
      {Array.from({ length: 6 }, (_, i) => <path key={i} transform={`rotate(${i * 60})`}
        d={`M 3 0 H ${radius} M ${radius * .44} 0 l 4 -3 m -4 3 l 4 3`} />)}
      <polygon points={hex(4)} fill="var(--bp-accent)" />
    </>;
  }
  return <>
    {Array.from({ length: 6 }, (_, i) => <g key={i} transform={`rotate(${i * 60})`}>
      <path d={`M 2 0 H ${radius}`} strokeWidth="1.1" />
      {[.28, .44, .61, .77].map((fraction, n) => {
        const x = radius * fraction;
        const branch = (7.5 + moisture * 5 + cold * 3) * (1 - n * .16);
        return <g key={fraction}>
          <path d={`M ${x + branch * .56} ${-branch} L ${x} 0 L ${x + branch * .56} ${branch}`} />
          <path d={`M ${x + 1.5} ${-branch * .4} l 3 -1.8 M ${x + 1.5} ${branch * .4} l 3 1.8`} strokeWidth=".38" />
        </g>;
      })}
    </g>)}
    <polygon points={hex(3.5)} fill="var(--bp-accent)" />
  </>;
}

export default function SnowflakeStage({ lang, active, table }: ObjectProps) {
  const uv = useObjectLight(table);
  const [cloud, setCloud] = useState(PRESETS.dendrite);
  const [seed, setSeed] = useState(false);
  const habit = crystalHabit(cloud);
  const es = lang === 'es';
  const changeCloud = (next: Cloud) => {
    setCloud(next);
    setSeed(false);
  };
  return <div className="hoja-blueprint hoja-snow-chamber" data-uv={uv || undefined}>
    <svg className="bp-grid" width="100%" height="73%" viewBox="0 0 108 90.52" role="img"
      aria-label={HABITS[habit][lang]}>
      <text x="5" y="7" className="bp-title">{es ? 'Cámara de nieve' : 'Snow chamber'}</text>
      <text x="103" y="7" textAnchor="end">{es ? 'Nakaya · esquema' : 'Nakaya · schematic'}</text>
      <g fill="none" stroke="var(--bp-blue)" strokeWidth=".32">
        <circle cx="54" cy="42" r="33" />
        <path d="M 17 42 h 5 m 64 0 h 5 M 54 9 v 2 m 0 62 v 2" />
      </g>
      <g transform="translate(54 42)">
        {seed
          ? <polygon points={hex(2.4)} stroke="var(--bp-ink)" fill="var(--bp-accent)" strokeWidth=".5" />
          : <g className="hoja-snow-growth" fill="none" stroke="var(--bp-blue)" strokeWidth=".62" strokeLinejoin="round">
            <Crystal habit={habit} cloud={cloud} />
          </g>}
      </g>
      <rect x="5" y="79" width="98" height="8" fill="var(--bp-paper)" />
      <text x="6" y="84.5" data-crystal-habit={habit}>
        {seed ? (es ? 'Semilla de hielo' : 'Ice seed') : HABITS[habit][lang]}
      </text>
      {!seed && <text x="100" y="84.5" textAnchor="end">
        {habit === 'needle' || habit === 'column'
          ? (es ? 'Crece a lo largo del eje' : 'Grows along its axis')
          : (es ? 'Crece hacia los lados' : 'Grows outwards')}
      </text>}
    </svg>
    <div className="bp-controls">
      <label className="bp-row"><span>{es ? 'Temperatura' : 'Temperature'}</span>
        <input disabled={!active} type="range" min="-34" max="-2" step="1" value={cloud.temp}
          onChange={(event) => changeCloud({ ...cloud, temp: event.currentTarget.valueAsNumber })} />
        <output>{cloud.temp} °C</output>
      </label>
      <label className="bp-row"><span>{es ? 'Exceso de vapor' : 'Excess vapour'}</span>
        <input disabled={!active} type="range" min="0.04" max="0.24" step="0.01" value={cloud.vapour}
          onChange={(event) => changeCloud({ ...cloud, vapour: event.currentTarget.valueAsNumber })} />
        <output>{cloud.vapour.toFixed(2)} g/m³</output>
      </label>
      <div className="bp-row">
        {(Object.keys(HABITS) as Habit[]).map((kind) =>
          <button key={kind} type="button" disabled={!active} aria-pressed={!seed && kind === habit}
            onClick={() => changeCloud(PRESETS[kind])}>{HABITS[kind][lang]}</button>)}
        <button type="button" disabled={!active} onClick={() => setSeed(!seed)}>
          {seed ? (es ? 'Crecer' : 'Grow') : (es ? 'Sembrar' : 'Seed')}
        </button>
      </div>
    </div>
  </div>;
}
