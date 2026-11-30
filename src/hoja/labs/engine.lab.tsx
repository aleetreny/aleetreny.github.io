import { useEffect, useState } from 'react';
import { PANELS } from '../engine/folding';
import { bi, tx, type Lang } from '../i18n';
import type { RegisteredObject } from '../objects/registry';
import type { ObjectProps } from '../objects/types';
import App from '../shell/App';
import { facePath, titleOf } from '../shell/routes';
import type { Scene } from '../shell/scene';
import { ALL_FACES, faceId } from '../sheet/ids';
import { FONT, INK, ISO, MM, pt, TINT } from '../tokens';

export const title = 'Rigid sheet, folds and tabletop';

const samples = [
  ['spectrum', bi('Espectro', 'Spectrum'), ISO.A6, 'bars'],
  ['dial', bi('Dial', 'Dial'), [88, 88], 'dial'],
  ['rule', bi('Regla', 'Rule'), [148, 52], 'rule'],
  ['field', bi('Campo', 'Field'), ISO.A7, 'field'],
  ['grid', bi('Retícula', 'Grid'), ISO.A7, 'grid'],
  ['circle', bi('Círculo', 'Circle'), [74, 74], 'dial'],
  ['prism', bi('Prisma', 'Prism'), ISO.A8, 'bars'],
  ['steps', bi('Peldaños', 'Steps'), [105, 74], 'field'],
] as const;

function instrument(view: string) {
  if (view === 'dial') {
    return (
      <>
        <circle cx="50" cy="37" r="26" fill="none" stroke="currentColor" />
        <circle cx="50" cy="37" r="7" fill="var(--ink-lime)" />
        <path d="M21 37h58M50 8v58M50 37 69 18" fill="none" stroke="currentColor" />
      </>
    );
  }
  if (view === 'rule') {
    return <path d="M3 8h94v55H3zM10 15v20m8-20v10m8-10v10m8-10v20m8-20v10m8-10v10m8-10v20m8-20v10m8-10v10m8-10v20m8-20v10" fill="none" stroke="currentColor" />;
  }
  if (view === 'bars') {
    return (
      <>
        <path d="M8 65V47h11v18zm16 0V32h11v33zm16 0V15h11v50zm16 0V23h11v42zm16 0V48h11v17z" fill="currentColor" />
        <path d="M7 65h80" stroke="var(--ink-navy)" />
      </>
    );
  }
  if (view === 'grid') {
    return (
      <path d="M15 14h70v45H15z M15 29h70m-70 15h70M32 14v45m18-45v45m18-45v45M15 59 85 14" fill="none" stroke="currentColor" />
    );
  }
  return <path d="M10 50c20 0 20-29 40-29s20 29 40 29m-80 5c20 0 20-22 40-22s20 22 40 22m-80 5c20 0 20-15 40-15s20 15 40 15" fill="none" stroke="currentColor" />;
}

const LAB_OBJECTS: RegisteredObject[] = samples.map(([kind, name, [w, h], view]) => ({
  meta: {
    kind: `lab-${kind}`, name, caption: bi('Pieza de ensayo', 'Test specimen'), cluster: 'T2',
    info: { what: bi('Pieza de ensayo del motor.', 'An engine test specimen.'), how: bi('Arrástrala.', 'Drag it.') },
    size: { w, h }, scale: 'real', uv: true,
    dims: [{ kind: 'linear', from: [0, 0], to: [w, 0], offset: -5, label: `${w} mm` }],
  },
  Component: function Specimen({ lang }: ObjectProps) {
    return (
      <div style={{
        width: '100%', height: '100%', position: 'relative', overflow: 'hidden',
        padding: 4 * MM, border: `${0.25 * MM}px solid ${TINT.fieldLine}`,
        background: 'var(--paper)', color: INK.navy,
      }}>
        <div style={{ font: `600 ${pt(11) * MM}px/1 ${FONT.display}` }}>{tx(name, lang)}</div>
        <svg viewBox="0 0 100 73" aria-hidden="true"
          style={{ position: 'absolute', width: '84%', height: '75%', inset: '19% 8% 5%', color: INK.blue }}>
          {instrument(view)}
        </svg>
        <svg data-uv-ink viewBox="0 0 100 73" aria-hidden="true"
          style={{ position: 'absolute', width: '84%', height: '75%', inset: '19% 8% 5%', color: INK.lime }}>
          <path d="M7 60 23 42l16 8 12-28 21 28 19-18" fill="none" stroke="currentColor" strokeWidth="3" />
        </svg>
        <span data-uv-ink style={{ position: 'absolute', right: 4 * MM, bottom: 4 * MM, fontFamily: FONT.code, fontSize: pt(6) * MM, background: INK.lime }}>
          {w}×{h}
        </span>
      </div>
    );
  },
}));

const PRESETS = [
  { route: '/', title: bi('Paquete', 'Packet') },
  ...['A3', 'A2', 'A1', 'A0'].map((size) => ({ route: `/pliego/${size}`, title: bi(size, size) })),
  { route: '/abierta', title: bi('Recto', 'Recto') },
  { route: '/reverso', title: bi('Verso', 'Verso') },
  { route: '/cv', title: bi('CV', 'CV') },
  { route: '/mesa', title: bi('Mesa', 'Table') },
];
const TARGETS = [...PRESETS.map(({ route }) => route), ...ALL_FACES.map((id) => facePath(id))];
const panelCode = (i: number) => faceId('recto', PANELS[i].col, PANELS[i].row);

function EngineControls({ scene, lang, go }: { scene: Scene; lang: Lang; go: (route: string) => void }) {
  const [opened, setOpened] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [debug, setDebug] = useState(false);
  const [interrupt, setInterrupt] = useState(false);
  const [timing, setTiming] = useState(() => scene.metrics());
  const [diagnostic, setDiagnostic] = useState<typeof scene.sheet.frame>();
  const es = lang === 'es';
  useEffect(() => {
    if (!opened) return;
    const timer = window.setInterval(() => {
      setTiming(scene.metrics());
      if (debug) setDiagnostic(scene.sheet.frame);
    }, 700);
    return () => window.clearInterval(timer);
  }, [debug, opened, scene]);

  useEffect(() => {
    if (!interrupt) return;
    const timer = window.setInterval(() => go(TARGETS[Math.floor(Math.random() * TARGETS.length)]), 300);
    return () => window.clearInterval(timer);
  }, [go, interrupt]);

  return (
    <details className="engine-controls" open={opened} onToggle={(event) => setOpened(event.currentTarget.open)}>
      <summary>{es ? 'Banco de pliegues' : 'Fold workbench'}</summary>
      <div className="engine-control-body">
        <div className="engine-presets" aria-label={es ? 'Configuraciones' : 'Configurations'}>
          {PRESETS.map(({ route, title }) => (
            <button key={route} type="button" className="hoja-control" onClick={() => go(route)}>{tx(title, lang)}</button>
          ))}
        </div>
        <div className="engine-faces" aria-label={es ? 'Caras' : 'Faces'}>
          {ALL_FACES.map((id) => (
            <button key={id} type="button" className="hoja-control" title={titleOf(id, lang)} onClick={() => go(facePath(id))}>{id}</button>
          ))}
        </div>
        <label className="engine-speed">
          <span>{es ? 'Velocidad' : 'Speed'} <output>{speed.toFixed(2)}×</output></span>
          <input type="range" min="0.08" max="1" step="0.01" value={speed}
            onChange={(event) => { const value = event.target.valueAsNumber; setSpeed(value); scene.setTimeScale(value); }} />
        </label>
        <div className="engine-presets">
          <button type="button" className="hoja-control" aria-pressed={debug}
            onClick={() => { scene.setDebug(!debug); setDebug(!debug); setDiagnostic(scene.sheet.frame); }}>
            {es ? 'Bisagras y capas' : 'Hinges and layers'}
          </button>
          <button type="button" className="hoja-control" aria-pressed={interrupt} onClick={() => setInterrupt(!interrupt)}>
            {es ? 'Interrumpir · 300 ms' : 'Interrupt · 300 ms'}
          </button>
          <button type="button" className="hoja-control" onClick={scene.resetMetrics}>{es ? 'Reiniciar medición' : 'Reset timing'}</button>
        </div>
        <output className="engine-timing">
          {timing.frames} {es ? 'fotogramas' : 'frames'} · DPR {timing.dpr}
          <br />rAF p50 {timing.frame.median.toFixed(1)} ms · p95 {timing.frame.p95.toFixed(1)} ms
          <br />{es ? 'Trabajo' : 'Work'} p50 {timing.work.median.toFixed(1)} ms · p95 {timing.work.p95.toFixed(1)} ms
          <br />{timing.visibleFaces} {es ? 'caras' : 'faces'} · {timing.inkMiB.toFixed(1)} MiB {es ? 'estimados' : 'estimated'}
        </output>
        {debug && diagnostic && (
          <div className="engine-timing engine-diagnostic">
            <p>{es ? 'Capas · de abajo arriba' : 'Plies · bottom to top'}<br />
              {[...diagnostic.panels].sort((a, b) => a.layer - b.layer).map(({ i }) => panelCode(i)).join(' ')}
            </p>
            <ul aria-label={es ? 'Ángulo / pliegues por bisagra' : 'Angle / fold count by hinge'}>
              {diagnostic.hinges.map(({ hinge, angle, wear }) => (
                <li key={hinge.id}>{panelCode(hinge.a)}–{panelCode(hinge.b)} {Math.round(angle * 180 / Math.PI)}° ×{wear.count}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </details>
  );
}

export default function EngineLab() {
  return <App lab objects={LAB_OBJECTS} Controls={EngineControls} />;
}
