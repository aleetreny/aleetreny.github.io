import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { tx, type Lang } from '../i18n';
import { ObjectFrame } from '../objects/kit/ObjectFrame';
import { OBJECTS, type RegisteredObject } from '../objects/registry';
import { createStubTable, useStubLight } from '../table/stub';
import { FONT, INK, MM, PAPER, TABLE, TINT } from '../tokens';

export const title = 'Instrumentos de campo / Field instruments';

const kinds = ['chladni', 'voronoi', 'blackhole', 'lorenz', 'life'];
const objects = kinds.flatMap((kind) => OBJECTS.filter((o) => o.meta.kind === kind));
const gapMm = 15;
const marginMm = 13;
const rowMm = objects.reduce((total, o) => total + o.meta.size.w, 0) + gapMm * (objects.length - 1) + 2 * marginMm;

type Mode = 'fit' | '4' | '10';
type StubTable = ReturnType<typeof createStubTable>;

function Meter({ kind, lang }: { kind: string; lang: Lang }) {
  const [metric, setMetric] = useState<{ p95: number; n: number }>();
  useLayoutEffect(() => {
    const samples: number[] = [];
    let pending: number | undefined;
    let count = 0;
    const observer = new PerformanceObserver((list) => {
      for (const entry of list.getEntriesByName(`hoja:s2:${kind}`)) {
        samples.push(entry.duration);
        count++;
      }
      if (samples.length > 120) samples.splice(0, samples.length - 120);
      if (!samples.length || pending !== undefined) return;
      pending = window.setTimeout(() => {
        const order = [...samples].sort((a, b) => a - b);
        setMetric({ p95: order[Math.ceil(order.length * 0.95) - 1], n: count });
        pending = undefined;
      }, 160);
    });
    observer.observe({ type: 'measure' });
    return () => { observer.disconnect(); window.clearTimeout(pending); };
  }, [kind]);
  return (
    <span data-meter={kind} title={tx({
      es: 'Percentil 95 de los últimos 120 redibujados. Tiempo de JavaScript.',
      en: '95th percentile of the last 120 redraws. JavaScript time.',
    }, lang)}>
      {metric ? `p95 ${metric.p95.toFixed(2)} ms · n ${metric.n}` : 'p95 — ms'}
    </span>
  );
}

function Instrument({ object, index, zoom, lang, reduced, table, dims }: {
  object: RegisteredObject; index: number; zoom: number; lang: Lang; reduced: boolean; table: StubTable; dims: boolean;
}) {
  const ref = useRef<HTMLElement>(null);
  const [active, setActive] = useState(false);
  const { meta, Component } = object;
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(([entry]) => setActive(entry.isIntersecting));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const width = meta.size.w * zoom;
  return (
    <section ref={ref} data-instrument={meta.kind} style={{ flex: 'none', width, color: INK.navy }}>
      <div style={{ width, height: (meta.size.h + 14) * zoom, position: 'relative' }}>
        <div style={{ position: 'absolute', transform: `scale(${zoom / MM})`, transformOrigin: '0 0' }}>
          <ObjectFrame meta={meta} index={index} lang={lang} showDims={dims}>
            <Component lang={lang} active={active} pxPerMm={zoom} reducedMotion={reduced} table={table} />
          </ObjectFrame>
        </div>
      </div>
      <div style={{
        padding: '5px 0', fontFamily: FONT.code, fontSize: 11, borderTop: `1px solid ${TINT.fieldLine}`,
      }}><Meter kind={meta.kind} lang={lang} /></div>
    </section>
  );
}

const control: CSSProperties = {
  background: PAPER, color: INK.navy, border: `1px solid ${INK.navy}`, font: `500 13px ${FONT.text}`,
  padding: '5px 10px', cursor: 'pointer',
};

export default function S2Lab() {
  const [query] = useState(() => new URLSearchParams(window.location.hash.split('?')[1]));
  const [table] = useState(() => {
    const room = createStubTable();
    if (query.get('light') === 'uv') room.setLight('uv');
    return room;
  });
  const [lang, setLang] = useState<Lang>(query.get('lang') === 'en' ? 'en' : 'es');
  const [mode, setMode] = useState<Mode>(query.get('zoom') === '10' ? '10' : query.get('zoom') === '4' ? '4' : 'fit');
  const [viewport, setViewport] = useState(() => document.documentElement.clientWidth);
  const [reduced, setReduced] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  const light = useStubLight(table);
  useEffect(() => {
    const mm = matchMedia('(prefers-reduced-motion: reduce)');
    const change = () => setReduced(mm.matches);
    const measure = () => setViewport(document.documentElement.clientWidth);
    mm.addEventListener('change', change);
    window.addEventListener('resize', measure);
    return () => {
      mm.removeEventListener('change', change);
      window.removeEventListener('resize', measure);
    };
  }, []);

  const shown = objects.filter((o) => !query.has('kind') || o.meta.kind === query.get('kind'));
  const zoom = mode === 'fit' ? Math.max(1.35, Math.min(3.25, (viewport - 14) / rowMm)) : Number(mode);
  return (
    <main lang={lang} style={{ minHeight: '100vh', background: light === 'uv' ? TINT.selectedSoft : TABLE }}>
      <header style={{
        position: 'sticky', top: 0, zIndex: 2, background: TABLE, borderBottom: `1px solid ${TINT.fieldLine}`,
        padding: '12px 20px', display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 12,
      }}>
        <h1 style={{ fontFamily: FONT.display, fontSize: 24, lineHeight: 1.1, margin: '0 12px 0 0' }}>
          {tx({ es: 'Instrumentos de campo', en: 'Field instruments' }, lang)}
        </h1>
        <div role="group" aria-label={tx({ es: 'Escala', en: 'Scale' }, lang)} style={{ display: 'flex', gap: 4 }}>
          {(['fit', '4', '10'] as const).map((value) => (
            <button type="button" key={value} aria-pressed={mode === value}
              style={{ ...control, background: mode === value ? INK.lime : PAPER }} onClick={() => setMode(value)}>
              {value === 'fit' ? tx({ es: 'Encajar', en: 'Fit' }, lang) : `${value} px/mm`}
            </button>
          ))}
        </div>
        <button type="button" aria-pressed={light === 'uv'} style={{ ...control, background: light === 'uv' ? INK.lime : PAPER }}
          onClick={() => table.setLight(light === 'uv' ? 'day' : 'uv')}>UV</button>
        <button type="button" style={control} aria-label={lang === 'es' ? 'Read in English' : 'Leer en español'}
          onClick={() => setLang(lang === 'es' ? 'en' : 'es')}>{lang === 'es' ? 'EN' : 'ES'}</button>
        <output style={{ fontFamily: FONT.code, fontSize: 11 }}>{zoom.toFixed(2)} px/mm</output>
      </header>
      <div style={{ padding: `${marginMm * zoom}px`, display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', gap: gapMm * zoom }}>
        {shown.map((object) => (
          <Instrument key={object.meta.kind} object={object} index={kinds.indexOf(object.meta.kind) + 1}
            zoom={zoom} lang={lang} reduced={reduced} table={table} dims={query.get('dims') !== '0'} />
        ))}
      </div>
    </main>
  );
}
