import { useEffect, useState, type PointerEvent } from 'react';
import type { ObjectProps } from '../types';
import { useAwake } from '../kit/useAwake';
import { useObjectLight } from '../kit/useObjectLight';
import { inertialPosition, rotatingPosition, screenOmega, type LaunchSpec } from './model';
import '../kit/blueprint.css';

const CX = 54;
const CY = 45;
const RADIUS = 33;
const SPEED = 0.58;
const FLIGHT = 1 / SPEED;
const TICKS = Array.from({ length: 36 }, (_, i) => i);
const TIMES = Array.from({ length: 65 }, (_, i) => i / 64 * FLIGHT);
const DEFAULT_AIM = { x: 0, y: -1 };

export default function CoriolisTurntable({ lang, active, reducedMotion, table }: ObjectProps) {
  const es = lang === 'es';
  const uv = useObjectLight(table);
  const awake = useAwake('coriolis', active);
  const [direction, setDirection] = useState<LaunchSpec['hemisphere']>('north');
  const [frame, setFrame] = useState<'disc' | 'room'>('disc');
  const [speed, setSpeed] = useState(1);
  const [aim, setAim] = useState(DEFAULT_AIM);
  const [time, setTime] = useState(FLIGHT);
  const [launching, setLaunching] = useState(false);
  const spec = { r0: { x: 0, y: 0 }, target: aim, speed: SPEED, hemisphere: direction, omegaMul: speed };
  const omega = screenOmega(direction, speed);
  const deg = 180 / Math.PI;
  const angle = omega * time * deg;
  const diskAngle = frame === 'room' ? angle : 0;
  const trajectory = frame === 'room' ? inertialPosition : rotatingPosition;
  const position = trajectory(spec, time);
  const trace = TIMES.filter((sample) => sample <= time).map((sample) => trajectory(spec, sample));
  trace.push(position);
  const plot = trace.map(({ x, y }) => `${x * RADIUS},${y * RADIUS}`).join(' ');

  useEffect(() => {
    if (!awake || !launching || reducedMotion) return;
    const start = performance.now();
    let raf = requestAnimationFrame(function tick(now) {
      const elapsed = Math.min(FLIGHT, (now - start) / 1000);
      setTime(elapsed);
      if (elapsed < FLIGHT) raf = requestAnimationFrame(tick);
      else setLaunching(false);
    });
    return () => cancelAnimationFrame(raf);
  }, [awake, launching, reducedMotion]);

  const finish = () => {
    setLaunching(false);
    setTime(FLIGHT);
  };
  const launch = () => {
    if (reducedMotion) finish();
    else if (!launching) {
      setTime(0);
      setLaunching(true);
    }
  };
  const aimAt = (event: PointerEvent<SVGSVGElement>) => {
    if (!active || !event.isPrimary || event.button !== 0) return;
    const transform = event.currentTarget.getScreenCTM();
    if (!transform) return;
    const pos = new DOMPoint(event.clientX, event.clientY).matrixTransform(transform.inverse());
    const distance = Math.hypot(pos.x - CX, pos.y - CY);
    if (distance < 1 || distance > RADIUS + 3) return;
    setAim({ x: (pos.x - CX) / distance, y: (pos.y - CY) / distance });
    launch();
  };

  return <div className="hoja-blueprint" data-uv={uv || undefined}>
    <svg className="bp-grid" width="100%" height="77%" viewBox="0 0 108 93.94" role="img"
      aria-label={es ? 'Trayectoria de la bola en el disco' : 'Ball path on the disc'}
      data-exhibit-target={active ? (es ? 'Apuntar al borde del disco' : 'Aim at the rim') : undefined}
      onPointerDown={aimAt}>
      <text x="5" y="7" className="bp-title">{es ? 'Plato giratorio' : 'Rotating turntable'}</text>
      <text x="103" y="7" textAnchor="end">ω {(Math.abs(omega)).toFixed(2)} rad/s</text>
      <g transform={`translate(${CX} ${CY})`} fill="none" stroke="var(--bp-ink)">
        <circle r={RADIUS + 3} strokeWidth=".4" fill="var(--bp-paper)" />
        <g transform={`rotate(${diskAngle})`}>
          <circle r={RADIUS} strokeWidth=".5" />
          {[11, 22].map((r) => <circle key={r} r={r} stroke="var(--bp-grid)" strokeWidth=".44" />)}
          <path d="M -33 0 H 33 M 0 -33 V 33" stroke="var(--bp-grid)" strokeWidth=".44" />
          {TICKS.map((i) => <path key={i} transform={`rotate(${i * 10})`}
            d={`M 0 -33 v ${i % 3 === 0 ? 2.7 : 1.4}`} strokeWidth={i % 3 === 0 ? '.55' : '.27'} />)}
          <path d="M -2 -33 L 0 -29 L 2 -33 Z" fill="var(--bp-ink)" />
        </g>
        <line x1="0" y1="0" x2={aim.x * RADIUS} y2={aim.y * RADIUS} strokeDasharray="1.2 .9" strokeWidth=".45" />
        <polyline points={plot} stroke="var(--bp-blue)" strokeWidth="1.05" />
        <circle r="1.3" fill="var(--bp-paper)" strokeWidth=".45" />
        <circle cx={position.x * RADIUS} cy={position.y * RADIUS} r="2.2" fill="var(--bp-accent)"
          stroke="var(--ink-navy)" strokeWidth=".5" />
        <circle r={RADIUS} stroke="transparent" strokeWidth="1" fill="transparent" style={{ cursor: active ? 'crosshair' : undefined }} />
      </g>
      <rect x="5" y="84" width="98" height="7.5" stroke="var(--bp-ink)" strokeWidth=".25" fill="var(--bp-paper)" />
      <text x="7" y="89.2">{frame === 'disc' ? (es ? 'Desde el disco' : 'From the disc') : (es ? 'Desde fuera' : 'From the room')}</text>
      <text x="101" y="89.2" textAnchor="end">{es ? 'Giro del plato' : 'Disc rotation'} {(-angle).toFixed(0)}°</text>
    </svg>
    <div className="bp-controls">
      <label className="bp-row"><span>{es ? 'Velocidad del plato' : 'Spin rate'}</span>
        <input disabled={!active} type="range" min="0" max="2" step=".1" value={speed}
          onChange={(event) => { setSpeed(event.currentTarget.valueAsNumber); finish(); }} />
        <output>{speed.toFixed(1)}×</output>
      </label>
      <div className="bp-row">
        <button type="button" disabled={!active} onClick={() => setDirection(direction === 'north' ? 'south' : 'north')}
          aria-label={es ? 'Invertir el giro' : 'Reverse the spin'}>
          {direction === 'north' ? (es ? '↺ Norte' : '↺ North') : (es ? '↻ Sur' : '↻ South')}
        </button>
        <button type="button" disabled={!active} aria-pressed={frame === 'disc'} onClick={() => setFrame('disc')}>
          {es ? 'Disco' : 'Disc'}
        </button>
        <button type="button" disabled={!active} aria-pressed={frame === 'room'} onClick={() => setFrame('room')}>
          {es ? 'Fuera' : 'Room'}
        </button>
        <button type="button" disabled={!active} onClick={launching ? finish : (reducedMotion ? () => {
          setAim({ x: -aim.y, y: aim.x });
          finish();
        } : launch)}>
          {launching ? (es ? 'Ver llegada' : 'Show hit') : reducedMotion ? (es ? 'Otro tiro' : 'Next shot') : (es ? 'Lanzar' : 'Roll')}
        </button>
      </div>
    </div>
  </div>;
}
