import { useInstrumentActivity } from '../petri/useInstrumentActivity';
import '../petri/instrument.css';
import { useEffect, useMemo, useRef, useState } from 'react';
import { bi, tx } from '../../i18n';
import { FONT, INK, MM, PAPER, TINT, pt } from '../../tokens';
import { clamp, mulberry32 } from '../../../lib/world/rng';
import { Card, cardLayout } from '../kit/Card';
import type { ObjectProps } from '../types';
import { centre, covariance, dot, principalAxis, trace, varianceAlong, type Vec } from './pca';
import { meta } from './meta';

const { w, h } = cardLayout('A7', true).figure;
const home = { yaw: -0.9, pitch: 0.2 };
const turns = 2 * Math.PI;

function makeCloud() {
  const rng = mulberry32(826);
  const points: Vec[] = Array.from({ length: 144 }, (_, i) => {
    const t = (i / 143 - 0.5) * 2;
    const bend = (Math.sin(Math.PI * t) * 0.24 + (rng() - 0.5) * 0.25);
    const thickness = (rng() - 0.5) * 0.13;
    return [
      t * 0.6 - bend * 0.8,
      t * 0.48 + bend * 0.36 - thickness * 0.8,
      t * 0.64 + bend * 0.48 + thickness * 0.6,
    ];
  });
  return { points: centre(points), covariance: covariance(points) };
}

export default function PcaLamp({ lang, active: enabled, reducedMotion }: ObjectProps) {
  const figure = useRef<SVGSVGElement>(null);
  const active = useInstrumentActivity(figure, enabled);
  const cloud = useMemo(makeCloud, []);
  const [view, setView] = useState(home);
  const [target, setTarget] = useState<{ from: typeof home; to: typeof home } | null>(null);
  const elapsed = useRef(0);
  const [aligned, setAligned] = useState(false);
  const drag = useRef<{ x: number; y: number; view: typeof home } | null>(null);
  const label = (es: string, en: string) => tx(bi(es, en), lang);

  useEffect(() => {
    if (!target || !active) return;
    let last: number | undefined;
    let frame = requestAnimationFrame(function tick(now) {
      if (last !== undefined) elapsed.current += Math.min(now - last, 40);
      last = now;
      const t = reducedMotion ? 1 : Math.min(1, elapsed.current / 680);
      const progress = 1 - (1 - t) ** 3;
      setView({
        yaw: target.from.yaw + (target.to.yaw - target.from.yaw) * progress,
        pitch: target.from.pitch + (target.to.pitch - target.from.pitch) * progress,
      });
      if (t < 1) frame = requestAnimationFrame(tick);
      else setTarget(null);
    });
    return () => cancelAnimationFrame(frame);
  }, [active, reducedMotion, target]);

  function align() {
    if (aligned) {
      setAligned(false);
      setTarget(null);
      return;
    }
    const [x, y, z] = principalAxis(cloud.covariance).axis;
    const yaw = Math.atan2(y, x);
    const end = { yaw: yaw + Math.round((view.yaw - yaw) / turns) * turns, pitch: Math.asin(z) };
    setAligned(true);
    if (reducedMotion) setView(end);
    else {
      elapsed.current = 0;
      setTarget({ from: view, to: end });
    }
  }

  const c = Math.cos(view.yaw);
  const s = Math.sin(view.yaw);
  const cp = Math.cos(view.pitch);
  const sp = Math.sin(view.pitch);
  const horizontal: Vec = [c * cp, s * cp, sp];
  const depth: Vec = [-s, c, 0];
  const height: Vec = [-c * sp, -s * sp, cp];
  const total = trace(cloud.covariance);
  const retained = varianceAlong(cloud.covariance, horizontal) / total;
  const groups = ['', '', ''];
  let projection = '';
  for (const p of cloud.points) {
    const x = 48.5 + 33 * dot(p, horizontal);
    const y = 19.5 + 15 * dot(p, depth);
    const tone = clamp(Math.floor((dot(p, height) + 0.55) / 0.37), 0, 2);
    groups[tone] += `M${x.toFixed(2)},${y.toFixed(2)}h.01`;
    projection += `M${x.toFixed(2)},35v3.5`;
  }

  return (
    <Card size="A7" landscape code="S3·02" title={meta.name} lang={lang}
      legend={label('Proyección 1D · varianza de la sombra / traza de la covarianza.',
        '1D projection · shadow variance / covariance trace.')}>
      <svg ref={figure} width={w * MM} height={h * MM} viewBox={`0 0 ${w} ${h}`} fontFamily={FONT.code} fontSize={pt(6)}
        fill={INK.navy} role="group" className="science-focus" tabIndex={0} aria-label={label('Gira la nube con las flechas', 'Rotate the cloud with the arrow keys')}
        style={{ cursor: 'grab', touchAction: 'none' }}
        onPointerDown={(e) => {
          e.stopPropagation();
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { x: e.clientX, y: e.clientY, view };
          setAligned(false);
          setTarget(null);
        }}
        onPointerMove={(e) => {
          if (!drag.current || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
          const ratio = w / e.currentTarget.getBoundingClientRect().width;
          setView({
            yaw: drag.current.view.yaw + (e.clientX - drag.current.x) * ratio * 0.047,
            pitch: clamp(drag.current.view.pitch + (e.clientY - drag.current.y) * ratio * 0.043, -Math.PI / 2, Math.PI / 2),
          });
        }}
        onLostPointerCapture={() => { drag.current = null; }}
        onKeyDown={(e) => {
          const dx = Number(e.key === 'ArrowRight') - Number(e.key === 'ArrowLeft');
          const dy = Number(e.key === 'ArrowDown') - Number(e.key === 'ArrowUp');
          if (!dx && !dy) return;
          e.preventDefault();
          e.stopPropagation();
          setAligned(false);
          setTarget(null);
          setView({ yaw: view.yaw + dx * 0.12, pitch: clamp(view.pitch + dy * 0.12, -Math.PI / 2, Math.PI / 2) });
        }}>
        <path d="M37,7H60L92,33H5Z" fill={TINT.paperSoft} />
        <path d="M5,33L37,7M60,7L92,33" fill="none" stroke={TINT.fieldLine} strokeWidth=".25" />
        <rect x="37" y="2.5" width="23" height="4.5" rx=".5" fill={TINT.blueSoft} stroke={INK.navy} strokeWidth=".25" />
        <path d="M38,7H59" stroke={aligned ? INK.lime : INK.blue} strokeWidth="1" />
        <text x="3" y="6">{label('NUBE 3D', '3D CLOUD')}</text>
        {groups.map((path, i) => (
          <path key={i} d={path} fill="none" stroke={[TINT.blueSoft, INK.blue, INK.navy][i]} strokeWidth={0.8 + i * 0.1} strokeLinecap="round" />
        ))}
        <rect x="5" y="34" width="87" height="5.5" fill={PAPER} stroke={INK.navy} strokeWidth=".25" />
        <text x="5" y="32">{label('PANTALLA', 'SCREEN')}</text>
        <path d={projection} stroke={INK.blue} strokeWidth=".25" opacity=".38" />
        {[-1, 0, 1].map((v) => <g key={v}><path d={`M${48.5 + v * 33},39.5v1.4`} stroke={INK.navy} strokeWidth=".25" />
          <text x={48.5 + v * 33} y="43.3" textAnchor="middle">{v}</text></g>)}
        <text x="93.8" y="43.3">u</text>
      </svg>
      <div style={{ position: 'absolute', inset: 'auto 0 0', display: 'flex', gap: MM * 3, alignItems: 'center',
        fontFamily: FONT.code, fontSize: pt(6) * MM }}>
        <button className="science-tab" type="button" aria-pressed={aligned} aria-label={label('Alinear con la primera componente', 'Align with the first component')}
          onPointerDown={(e) => e.stopPropagation()} onClick={align}
          style={{ cursor: 'pointer' }}>PCA</button>
        <div role="meter" aria-label={label('Varianza retenida', 'Variance retained')}
          aria-valuenow={100 * retained} aria-valuemin={0} aria-valuemax={100}
          style={{ width: 36 * MM, height: 3 * MM, border: `${0.25 * MM}px solid ${INK.navy}`, background: TINT.paperSoft }}>
          <div style={{ width: `${100 * retained}%`, height: '100%', background: INK.blue }} />
        </div>
        <output className="science-reading" aria-live="off">{(100 * retained).toFixed(2)}{'\u2009'}% {label('retenida', 'retained')}</output>
      </div>
    </Card>
  );
}
