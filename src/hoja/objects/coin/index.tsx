import { useInstrumentActivity } from '../petri/useInstrumentActivity';
import '../petri/instrument.css';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { bi, tx } from '../../i18n';
import { FONT, INK, MM, TINT, pt } from '../../tokens';
import { Card, cardLayout } from '../kit/Card';
import { BODY_SHADOW_FILTER } from '../kit/shadow';
import type { ObjectProps } from '../types';
import { cardLeft, diameter, meta, radius } from './meta';
import { betaPosterior, halfTurns } from './posterior';

const { w, h } = cardLayout('A8', true).figure;
const bias = 0.62;
const reed = Array.from({ length: 92 }, (_, i) => {
  const angle = i * 2 * Math.PI / 92;
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return `M${(11.37 * c).toFixed(3)},${(11.37 * s).toFixed(3)}l${(-0.52 * c).toFixed(3)},${(-0.52 * s).toFixed(3)}`;
}).join('');
const marks = [[-4, 2.9], [-2.5, 0], [-1.7, 1.55], [-0.1, -1.25], [1.3, 0.35], [2.1, -2.8], [3.7, -2.4]];

function Face({ heads, reverse }: { heads: boolean; reverse: boolean }) {
  return (
    <svg viewBox={`${-radius} ${-radius} ${diameter} ${diameter}`} width={diameter * MM} height={diameter * MM}
      aria-hidden="true" style={{ position: 'absolute', inset: 0, backfaceVisibility: 'hidden',
        transform: `rotateX(${reverse ? 180 : 0}deg) translateZ(${0.9 * MM}px)` }}>
      <circle r={radius} fill={INK.navy} />
      <path d={reed} stroke={TINT.blueSoft} strokeWidth=".25" />
      <circle r="10.47" fill={INK.blue} stroke={INK.navy} strokeWidth=".25" />
      <circle r="8.13" fill={TINT.blueSoft} stroke={INK.navy} strokeWidth=".25" />
      <circle r="7.58" fill="none" stroke={INK.blue} strokeWidth=".25" />
      {heads ? (
        <g stroke={INK.navy} strokeWidth=".25" fill={INK.navy}>
          <path d="M-5,-3.7V4.1H5M-4.7,3.1L4.1,-3.2" fill="none" />
          {marks.map(([x, y], i) => <circle key={i} cx={x} cy={y} r=".42" />)}
        </g>
      ) : (
        <g stroke={INK.navy} strokeWidth=".25" fill="none">
          <path d="M-5.4,3.7h10.8M-4.9,3.7c2.6,0 2.5-6.8 4.9-6.8s2.3,6.8 4.9,6.8" />
          <path d="M-3,3.7v-1M0,3.7V-2.9M3,3.7v-1" strokeDasharray=".45 .35" />
        </g>
      )}
      <text x="0" y="6.5" fill={INK.navy} textAnchor="middle" fontFamily={FONT.code} fontSize={pt(6)}>
        {heads ? 'A' : 'B'}
      </text>
    </svg>
  );
}

export default function Coin({ lang, active: enabled, reducedMotion }: ObjectProps) {
  const [tally, setTally] = useState({ heads: 0, flips: 0, face: true });
  const [flipping, setFlipping] = useState(false);
  const rotor = useRef<HTMLDivElement>(null);
  const active = useInstrumentActivity(rotor, enabled);
  const animation = useRef<Animation | null>(null);
  const label = (es: string, en: string) => tx(bi(es, en), lang);
  const posterior = useMemo(() => tally.flips >= 8 ? betaPosterior(tally.heads, tally.flips) : null, [tally.heads, tally.flips]);

  useEffect(() => () => {
    animation.current?.cancel();
    animation.current = null;
  }, []);

  useEffect(() => {
    const running = animation.current;
    if (!running) return;
    if (reducedMotion) running.finish();
    else if (active) running.play();
    else running.pause();
  }, [active, reducedMotion]);

  function flip() {
    if (animation.current || !active) return;
    const face = Math.random() < bias;
    const land = () => {
      setTally((old) => ({ face, heads: old.heads + Number(face), flips: old.flips + 1 }));
      setFlipping(false);
    };
    if (reducedMotion || !rotor.current) { land(); return; }
    setFlipping(true);
    const degrees = 180 * halfTurns(tally.face, face, 3 + Math.floor(Math.random() * 2));
    // Matching transform lists let CSS interpolate the angle itself and keep every full turn.
    const run = rotor.current.animate([
      { transform: 'translateZ(0px) rotateX(0deg)' },
      { transform: `translateZ(${7 * MM}px) rotateX(${degrees * 0.53}deg)`, offset: 0.5 },
      { transform: `translateZ(0px) rotateX(${degrees}deg)` },
    ], { duration: 820, easing: 'cubic-bezier(.22,.12,.38,1)', fill: 'forwards' });
    animation.current = run;
    run.onfinish = () => {
      // Commit the new base face before the completed transform is removed.
      land();
    };
  }

  useLayoutEffect(() => {
    if (!flipping && animation.current) {
      animation.current.cancel();
      animation.current = null;
    }
  }, [flipping]);

  const x = (p: number) => 3 + p * (w - 6);
  const percent = (p: number) => `${(p * 100).toFixed(1)}\u2009%`;

  return (
    <>
      <button className="science-focus" type="button" onClick={flip} onPointerDown={(e) => e.stopPropagation()}
        aria-label={label('Lanzar la moneda', 'Flip the coin')} aria-disabled={flipping}
        style={{ position: 'absolute', left: 0, top: (meta.size.h - diameter) / 2 * MM,
          width: diameter * MM, height: diameter * MM, border: 0, padding: 0, borderRadius: '50%',
          appearance: 'none', background: 'transparent', cursor: 'pointer', filter: BODY_SHADOW_FILTER }}>
        <div ref={rotor} style={{ position: 'absolute', inset: 0, transformStyle: 'preserve-3d' }}>
          <svg width={diameter * MM} height={1.8 * MM} viewBox={`0 0 ${diameter} 1.8`} aria-hidden="true"
            style={{ position: 'absolute', top: (radius - 0.9) * MM, left: 0, transform: 'rotateX(90deg)' }}>
            <rect width={diameter} height="1.8" fill={INK.navy} />
            <path d={Array.from({ length: 46 }, (_, i) => `M${(i + 0.5) * diameter / 46},0v1.8`).join('')}
              stroke={TINT.blueSoft} strokeWidth=".25" />
          </svg>
          <Face heads={tally.face} reverse={false} />
          <Face heads={!tally.face} reverse />
        </div>
      </button>
      <div style={{ position: 'absolute', left: cardLeft * MM, top: 0 }}>
        <Card size="A8" landscape code="S3·06" title={bi('Registro de lanzamientos', 'Toss record')} lang={lang}
          legend={label('A · cara con diagrama de dispersión.', 'A · face with scatter plot.')}>
          <svg width={w * MM} height={h * MM} viewBox={`0 0 ${w} ${h}`}
            fontFamily={FONT.code} fontSize={pt(5.5)} fill={TINT.muted} aria-hidden="true">
            <text x="3" y="4">A {tally.heads} / {tally.flips} · {label('última', 'last')} {tally.flips ? tally.face ? 'A' : 'B' : '—'}</text>
            <path d={`M3,6H${w - 3}`} stroke={TINT.fieldLine} strokeWidth=".25" />
            {posterior ? <>
              <text x="3" y="10">{label('Previa', 'Prior')} Beta(1,1)  →  {label('Posterior', 'Posterior')} Beta({posterior.a},{posterior.b})</text>
              <text x="3" y="14.4">{label('Media', 'Mean')} {percent(posterior.mean)} · {label('ICr', 'CrI')} 95{'\u2009'}%</text>
              <path d={`M${x(posterior.lower)},19H${x(posterior.upper)}`} stroke={INK.blue} strokeWidth=".75" />
              <circle cx={x(posterior.mean)} cy="19" r=".95" fill={INK.blue} />
              <text x="3" y="28">[{percent(posterior.lower)}, {percent(posterior.upper)}]</text>
            </> : <>
              <text x="3" y="11">{label('Previa', 'Prior')} Beta(1,1)</text>
              <text x="3" y="28">{label('Posterior tras 8 lanzamientos', 'Posterior after 8 tosses')}</text>
            </>}
            <path d={`M3,20.6H${w - 3}M3,20.6v1M${w / 2},20.6v1M${w - 3},20.6v1`}
              stroke={INK.navy} strokeWidth=".25" />
            <text x="3" y="24.2" textAnchor="middle">0</text>
            <text x={w / 2} y="24.2" textAnchor="middle">.5</text>
            <text x={w - 3} y="24.2" textAnchor="middle">1</text>
          </svg>
          <output style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clipPath: 'inset(50%)' }}>
            {tally.flips ? `${label('Última', 'Last')} ${tally.face ? 'A' : 'B'} · A ${tally.heads}/${tally.flips}` : label('Lanza la moneda', 'Flip the coin')}
            {posterior && ` · ${label('Previa', 'Prior')} Beta(1,1) · ${label('Posterior', 'Posterior')} Beta(${posterior.a},${posterior.b}) · ${label('Media', 'Mean')} ${percent(posterior.mean)} · 95\u2009% [${percent(posterior.lower)}, ${percent(posterior.upper)}]`}
          </output>
        </Card>
      </div>
    </>
  );
}
