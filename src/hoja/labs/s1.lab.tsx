import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { tx, type Lang } from '../i18n';
import { ObjectFrame } from '../objects/kit/ObjectFrame';
import { OBJECTS, type RegisteredObject } from '../objects/registry';
import { createStubTable } from '../table/stub';
import { FONT, INK, MM, PAPER, TABLE, TINT } from '../tokens';

export const title = 'S1 · Pattern instruments';

const positions: Record<string, [number, number]> = {
  petri: [0, 0], physarum: [110, 0], ferrofluid: [190, 0],
  chloroplast: [0, 135], dunes: [150, 120],
};
const order = ['petri', 'physarum', 'chloroplast', 'dunes', 'ferrofluid'];
const labelFont = { fontFamily: FONT.code, fontSize: 12 };

function Specimen({ object, lang, table, zoom, dims, reduced, position }: {
  object: RegisteredObject;
  lang: Lang;
  table: ReturnType<typeof createStubTable>;
  zoom: number;
  dims: boolean;
  reduced: boolean;
  position: [number, number];
}) {
  const specimen = useRef<HTMLDivElement>(null);
  const meter = useRef<HTMLOutputElement>(null);
  const [active, setActive] = useState(false);
  useEffect(() => {
    const node = specimen.current;
    if (!node) return;
    const observer = new IntersectionObserver(([entry]) => setActive(entry.isIntersecting));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!active) return;
    const update = () => {
      const value = specimen.current?.querySelector('canvas')?.dataset.frameMs;
      if (meter.current) meter.current.value = value ? `${value} ms` : '— ms';
    };
    update();
    const id = window.setInterval(update, 350);
    return () => window.clearInterval(id);
  }, [active]);

  return (
    <div ref={specimen} data-specimen={object.meta.kind} style={{ position: 'absolute', left: position[0] * MM, top: position[1] * MM }}>
      <ObjectFrame meta={object.meta} index={order.indexOf(object.meta.kind) + 1} lang={lang} showDims={dims}>
        <object.Component lang={lang} active={active} pxPerMm={zoom} reducedMotion={reduced} table={table} />
      </ObjectFrame>
      <output ref={meter} aria-live="off" aria-label={tx({ es: 'Tiempo del último lote de fotogramas', en: 'Last sampled frame time' }, lang)}
        style={{ ...labelFont, fontSize: 7, position: 'absolute', top: (object.meta.size.h + 14) * MM, left: 0, color: TINT.muted }}>— ms</output>
    </div>
  );
}

export default function S1Lab() {
  const params = useMemo(() => new URLSearchParams(window.location.hash.split('?')[1]), []);
  const [lang, setLang] = useState<Lang>(params.get('lang') === 'en' ? 'en' : 'es');
  const [mode, setMode] = useState(params.get('zoom') ?? 'fit');
  const [dims, setDims] = useState(params.get('dims') !== '0');
  const [size, setSize] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }));
  const media = useMemo(() => matchMedia('(prefers-reduced-motion: reduce)'), []);
  const [reduced, setReduced] = useState(media.matches);
  const table = useMemo(() => createStubTable(), []);
  const light = useSyncExternalStore(table.subscribe, () => table.light);
  const kind = params.get('kind');
  const specimens = OBJECTS.filter((object) => object.meta.cluster === 'S1' && (!kind || object.meta.kind === kind))
    .sort((a, b) => {
      const [ax, ay] = positions[a.meta.kind];
      const [bx, by] = positions[b.meta.kind];
      return ay - by || ax - bx;
    });
  const single = kind ? specimens[0] : undefined;
  const board = { w: single ? (kind === 'chloroplast' ? 136 : single.meta.size.w) + 32 : 292, h: single ? (kind === 'chloroplast' ? 70 : single.meta.size.h) + 55 : 226 };
  const fit = Math.max(0.65, Math.min(5, size.w / board.w, (size.h - 87) / board.h));
  const zoom = mode === '10' ? 10 : mode === '4' ? 4 : fit;
  const control = (selected: boolean) => ({
    ...labelFont,
    padding: '5px 9px',
    color: INK.navy,
    border: `1px solid ${selected ? INK.navy : TINT.fieldLine}`,
    background: selected ? INK.lime : PAPER,
    cursor: 'pointer',
  });

  useEffect(() => {
    const updateSize = () => setSize({ w: window.innerWidth, h: window.innerHeight });
    const updateMotion = () => setReduced(media.matches);
    window.addEventListener('resize', updateSize);
    media.addEventListener('change', updateMotion);
    return () => { window.removeEventListener('resize', updateSize); media.removeEventListener('change', updateMotion); };
  }, [media]);

  return (
    <main lang={lang} style={{ background: light === 'uv' ? TINT.paperSoft : TABLE, minHeight: '100vh' }}>
      <header style={{
        position: 'sticky', top: 0, left: 0, zIndex: 4, padding: '14px 22px', background: PAPER,
        borderBottom: `1px solid ${INK.navy}`, display: 'flex', alignItems: 'center', gap: '8px 22px', flexWrap: 'wrap',
      }}>
        <h1 style={{ fontFamily: FONT.display, fontSize: 26, lineHeight: 1, margin: 0 }}>
          {tx({ es: 'Instrumentos de patrones', en: 'Pattern instruments' }, lang)}
        </h1>
        <div role="group" aria-label={tx({ es: 'Escala', en: 'Scale' }, lang)} style={{ display: 'flex', gap: 4 }}>
          {['fit', '4', '10'].map((value) => (
            <button type="button" key={value} data-zoom={value} aria-pressed={mode === value} style={control(mode === value)} onClick={() => setMode(value)}>
              {value === 'fit' ? tx({ es: 'Ajustar', en: 'Fit' }, lang) : `${value} px/mm`}
            </button>
          ))}
        </div>
        <button type="button" aria-pressed={dims} style={control(dims)} onClick={() => setDims(!dims)}>
          {tx({ es: 'Cotas', en: 'Dimensions' }, lang)}
        </button>
        <button type="button" aria-pressed={light === 'uv'} style={control(light === 'uv')} onClick={() => table.setLight(light === 'uv' ? 'day' : 'uv')}>UV</button>
        <button type="button" aria-label={tx({ es: 'Cambiar a inglés', en: 'Switch to Spanish' }, lang)} style={control(false)} onClick={() => setLang(lang === 'es' ? 'en' : 'es')}>
          {lang === 'es' ? 'EN' : 'ES'}
        </button>
        {mode === 'fit' && <span style={{ ...labelFont, color: TINT.muted }}>{zoom.toFixed(2)} px/mm</span>}
      </header>
      <div style={{ width: board.w * zoom, height: board.h * zoom, maxWidth: 'none', marginInline: 'auto', position: 'relative', overflow: 'hidden' }}>
        <div style={{ position: 'absolute', left: 16 * zoom, top: 16 * zoom, transform: `scale(${zoom / MM})`, transformOrigin: '0 0' }}>
          {specimens.map((object) => (
            <Specimen key={object.meta.kind} object={object} lang={lang} zoom={zoom} table={table} dims={dims} reduced={reduced} position={single ? [0, 0] : positions[object.meta.kind]} />
          ))}
        </div>
      </div>
    </main>
  );
}
