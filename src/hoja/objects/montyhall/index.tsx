import { useInstrumentActivity } from '../petri/useInstrumentActivity';
import '../petri/instrument.css';
import { useEffect, useMemo, useRef, useState } from 'react';
import { bi, tx } from '../../i18n';
import { FONT, INK, MM, PAPER, TINT, pt } from '../../tokens';
import { mulberry32 } from '../../../lib/world/rng';
import { Card, cardLayout } from '../kit/Card';
import type { ObjectProps } from '../types';
import { hostDoor, montyProbabilities, simulateSwitch, wilson } from './game';
import { meta } from './meta';

type Round = { prize: number; pick: number; opened: number; final: number | null };
const { w } = cardLayout('A7', true).figure;
const keyStyle = { font: 'inherit', color: INK.navy, border: `${0.25 * MM}px solid ${INK.navy}`, background: PAPER };
const pct = (p: number) => `${(100 * p).toFixed(1)}\u2009%`;
const chartX = (p: number) => 4 + p * 89;

function DoorMark({ prize }: { prize: boolean }) {
  return <svg viewBox="0 0 24 12" width={14 * MM} height={7 * MM} aria-hidden="true" fill="none" stroke={INK.navy} strokeWidth=".43">
    {prize
      ? <><path d="M3,8V6L6,5 8,2h8l3,3 2,1v2H3ZM8,5h8l-1-2H9Z" /><circle cx="7" cy="8.5" r="1.5" fill={INK.blue} /><circle cx="17" cy="8.5" r="1.5" fill={INK.blue} /></>
      : <path d="M4,8l1-3 3-1h6l3-2h3v2l2,1-2,2-2-1-3,2H7L4,6M7,8v3M14,8v3M17,2l-1-2M19,2l1-2" />}
  </svg>;
}

function DoorKnob() {
  return <svg viewBox="0 0 24 12" width={14 * MM} height={7 * MM} aria-hidden="true"
    fill="none" stroke={INK.navy} strokeWidth=".43">
    <path d="M6,11.5V.5h12v11M7.5,11V2h9v9M9,4h6M9,8h6" />
    <circle cx="15" cy="6" r=".58" fill={INK.blue} />
  </svg>;
}

function SwitchExperiment({ lang, active, reducedMotion }: Pick<ObjectProps, 'lang' | 'active' | 'reducedMotion'>) {
  const random = useMemo(() => mulberry32(285661), []);
  const [auto, setAuto] = useState({ wins: 0, games: 0 });
  const [remaining, setRemaining] = useState(0);
  const [count, setCount] = useState(1000);
  const label = (es: string, en: string) => tx(bi(es, en), lang);
  const running = remaining > 0;

  useEffect(() => {
    if (!active || !running) return;
    const timer = window.setTimeout(() => {
      const games = reducedMotion ? remaining : count / 20;
      const wins = simulateSwitch(3, games, random);
      setAuto((tally) => ({ wins: tally.wins + wins, games: tally.games + games }));
      setRemaining(remaining - games);
    }, reducedMotion ? 0 : 54);
    return () => window.clearTimeout(timer);
  }, [active, running, remaining, count, reducedMotion, random]);

  function run() {
    if (reducedMotion) {
      const wins = simulateSwitch(3, count, random);
      setAuto((tally) => ({ wins: tally.wins + wins, games: tally.games + count }));
      return;
    }
    setRemaining(count);
  }

  const interval = wilson(auto.wins, auto.games);
  const rate = auto.games ? auto.wins / auto.games : 0;
  return <>
    <div style={{ display: 'flex', alignItems: 'center', gap: 1.4 * MM, borderTop: '1px solid var(--tint-line)', paddingTop: 0.8 * MM }}>
      <button className="science-tab" type="button" aria-pressed={running} style={{ cursor: running ? 'default' : 'pointer', minHeight: 4.5 * MM }}
        disabled={running} onClick={run}>{label('Simular', 'Simulate')}</button>
      <label>N <select className="science-focus" aria-label={label('Partidas por simulación', 'Games per simulation')} style={{ ...keyStyle, minHeight: 4.5 * MM }}
        value={count} disabled={running} onChange={(e) => setCount(Number(e.target.value))}>
        {[100, 1000, 10000].map((v) => <option key={v} value={v}>{v}</option>)}
      </select></label>
      <output className="science-reading" aria-live="off" aria-label={label('Victorias al cambiar', 'Wins when switching')}>
        {label('Cambio', 'Switch')} {auto.wins}/{auto.games} · {auto.games ? pct(rate) : '—'}
      </output>
    </div>
    <svg width={w * MM} height={13 * MM} viewBox={`0 0 ${w} 13`} fontFamily={FONT.code} fontSize={pt(6)} fill={INK.navy}
      aria-label={label('Intervalo de Wilson del 95 % y referencia de dos tercios', '95% Wilson interval and two-thirds reference')}
      role="img">
      <path d="M4,4H93" stroke={INK.navy} strokeWidth=".25" />
      {[0, 1 / 3, 2 / 3, 1].map((v, i) => (
        <g key={v}><path d={`M${chartX(v)},${i === 2 ? 0.5 : 3}V5.7`} stroke={INK.navy} strokeWidth=".25" />
          <text x={chartX(v)} y="8.3" textAnchor="middle">{['0', '⅓', '⅔', '1'][i]}</text></g>
      ))}
      {interval && <>
        <path d={`M${chartX(interval[0])},2.5v3M${chartX(interval[0])},4H${chartX(interval[1])}m0,-1.5v3`}
          fill="none" stroke={INK.blue} strokeWidth=".45" />
        <circle cx={chartX(rate)} cy="4" r=".85" fill={INK.blue} />
      </>}
      <text x="4" y="12" fill={TINT.muted} fontSize={pt(5.5)}>Wilson 95 % · {interval ? `[${pct(interval[0])}, ${pct(interval[1])}]` : '—'}</text>
    </svg>
  </>;
}

export default function MontyHall({ lang, active: enabled, reducedMotion }: ObjectProps) {
  const panel = useRef<HTMLDivElement>(null);
  const active = useInstrumentActivity(panel, enabled);
  const random = useMemo(() => mulberry32(258330), []);
  const [round, setRound] = useState<Round | null>(null);
  const [manual, setManual] = useState({ wins: 0, games: 0 });
  const [n, setN] = useState(4);
  const label = (es: string, en: string) => tx(bi(es, en), lang);
  function choose(door: number) {
    const prize = Math.floor(random() * 3);
    setRound({ prize, pick: door, opened: hostDoor(3, prize, door, random), final: null });
  }

  function settle(final: number) {
    if (!round || round.final !== null || final === round.opened) return;
    setRound({ ...round, final });
    setManual((tally) => ({ games: tally.games + 1, wins: tally.wins + Number(final === round.prize) }));
  }

  const p = montyProbabilities(n);

  return (
    <Card size="A7" landscape code="S3·04" title={meta.name} lang={lang}
      legend={<span title={label('Si abre n−2 cabras, cambiar gana con probabilidad (n−1)/n.',
        'If the host opens n−2 goats, switching wins with probability (n−1)/n.')}>
        {label('Una cabra revelada · cambio uniforme entre n−2 puertas.', 'One goat revealed · switch uniformly among n−2 doors.')}
      </span>}>
      <div ref={panel} style={{ fontFamily: FONT.code, fontSize: pt(6) * MM, display: 'grid', gap: 0.7 * MM }}
        onPointerDown={(e) => e.stopPropagation()}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 1.5 * MM }}>
          {[0, 1, 2].map((door) => {
            const open = round?.opened === door || (round !== null && round.final !== null);
            const selected = round?.final === door || (round?.pick === door && round.final === null);
            const doorLabel = label('Puerta', 'Door') + ' ' + (door + 1);
            const content = open ? (round?.prize === door ? label('coche', 'car') : label('cabra', 'goat')) : '';
            const action = round && !open ? (selected ? label('Quedarse', 'Stay') : label('Cambiar', 'Switch')) : '';
            return (
              <button className="science-focus" type="button" key={door} aria-label={[doorLabel, content || action].filter(Boolean).join(' · ')}
                aria-pressed={selected} disabled={open} onClick={() => round ? settle(door) : choose(door)}
                style={{ ...keyStyle, height: 13 * MM, display: 'grid', gridTemplateColumns: '1fr 2fr',
                  alignItems: 'center', cursor: open ? 'default' : 'pointer',
                  opacity: 1, background: open ? TINT.paperSoft : PAPER }}>
                <span style={{ background: selected ? INK.lime : 'transparent', justifySelf: 'center',
                  padding: `0 ${0.6 * MM}px` }}>{String(door + 1).padStart(2, '0')}</span>
                {open ? <DoorMark prize={round?.prize === door} /> : action
                  ? <span style={{ font: `600 ${pt(7.5) * MM}px ${FONT.display}`, textTransform: 'uppercase',
                    letterSpacing: '.04em' }}>{action}</span> : <DoorKnob />}
              </button>
            );
          })}
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', minHeight: 4.5 * MM }}>
          <span role="status">
            {round === null ? label('Partidas manuales', 'Manual rounds') : round.final === null
              ? label('El anfitrión revela una cabra', 'The host reveals a goat')
              : round.final === round.prize ? label('Ganaste', 'You won') : label('Salió una cabra', 'You found a goat')}
            {' · '}{manual.wins}/{manual.games}
          </span>
          {round?.final != null && <button className="science-tab" type="button" style={{ minHeight: 4.5 * MM }} onClick={() => setRound(null)}>{label('Otra ronda', 'Again')}</button>}
        </div>
        <SwitchExperiment lang={lang} active={active} reducedMotion={reducedMotion} />
        <div style={{ display: 'flex', alignItems: 'center', gap: 1.6 * MM }}>
          <label>n <select className="science-focus" aria-label={label('Número de puertas', 'Door count')} style={{ ...keyStyle, minHeight: 4.5 * MM }} value={n} onChange={(e) => setN(Number(e.target.value))}>
            {[3, 4, 5, 6, 8, 10, 20, 50].map((v) => <option key={v} value={v}>{v}</option>)}
          </select></label>
          <output className="science-reading">P({label('cambio', 'switch')}) = (n−1)/(n·(n−2)) = {pct(p.switchAfterOneReveal)}</output>
        </div>
      </div>
    </Card>
  );
}
