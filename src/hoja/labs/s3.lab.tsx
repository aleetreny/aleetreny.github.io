import { Profiler, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { bi, tx, type Lang } from '../i18n';
import { ObjectFrame } from '../objects/kit/ObjectFrame';
import { OBJECTS, type RegisteredObject } from '../objects/registry';
import { createStubTable } from '../table/stub';
import { FONT, INK, MM, PAPER, TABLE, TINT } from '../tokens';

export const title = 'Instrumentos de estadística · Statistics instruments';

const s3 = ['regression', 'pcalamp', 'randomwalk', 'montyhall', 'descent', 'coin'];
const motion = '(prefers-reduced-motion: reduce)';
const subscribeMotion = (notify: () => void) => {
  const media = matchMedia(motion);
  media.addEventListener('change', notify);
  return () => media.removeEventListener('change', notify);
};
const subscribeVisibility = (notify: () => void) => {
  document.addEventListener('visibilitychange', notify);
  return () => document.removeEventListener('visibilitychange', notify);
};

function Station({ object, index, zoom, lang, dims, table }: {
  object: RegisteredObject; index: number; zoom: number; lang: Lang; dims: boolean;
  table: ReturnType<typeof createStubTable>;
}) {
  const host = useRef<HTMLDivElement>(null);
  const meter = useRef<HTMLOutputElement>(null);
  const [onscreen, setOnscreen] = useState(false);
  const reduced = useSyncExternalStore(subscribeMotion, () => matchMedia(motion).matches);
  const visible = useSyncExternalStore(subscribeVisibility, () => !document.hidden);
  const scale = zoom / MM;
  const { w, h } = object.meta.size;

  useEffect(() => {
    if (!host.current) return;
    const observer = new IntersectionObserver(([entry]) => setOnscreen(entry.isIntersecting));
    observer.observe(host.current);
    return () => observer.disconnect();
  }, []);

  return (
    <section aria-label={tx(object.meta.name, lang)} style={{ padding: 12 * zoom, width: (w + 24) * zoom }}>
      <div ref={host} style={{ position: 'relative', width: w * zoom, height: (h + 14) * zoom }}>
        <div style={{ position: 'absolute', transformOrigin: 'top left', transform: `scale(${scale})` }}>
          <ObjectFrame meta={object.meta} index={index} lang={lang} showDims={dims}>
            <Profiler id={object.meta.kind} onRender={(_, phase, duration) => {
              const output = meter.current;
              if (!output) return;
              output.value = `${duration.toFixed(2)} ms`;
              if (phase !== 'mount') {
                const max = Math.max(Number(output.dataset.peak ?? 0), duration);
                output.dataset.peak = max.toFixed(3);
              }
            }}>
              <object.Component lang={lang} active={onscreen && visible} reducedMotion={reduced} pxPerMm={zoom} table={table} />
            </Profiler>
          </ObjectFrame>
        </div>
      </div>
      <div style={{ borderTop: `1px solid ${TINT.fieldLine}`, display: 'flex', justifyContent: 'space-between',
        paddingTop: 5, fontSize: 10, color: TINT.muted }}>
        <span>{tx(bi('Render por actualización', 'Render per update'), lang)}</span>
        <output ref={meter} data-frame-time aria-live="off" aria-label={tx(bi('Tiempo de renderizado', 'Render time'), lang)}>— ms</output>
      </div>
    </section>
  );
}

export default function S3Lab() {
  const params = useMemo(() => new URLSearchParams(location.hash.split('?')[1]), []);
  const startZoom = Number(params.get('zoom'));
  const [mode, setMode] = useState(startZoom === 4 || startZoom === 10 ? startZoom : 0);
  const [lang, setLang] = useState<Lang>(params.get('lang') === 'en' ? 'en' : 'es');
  const [dims, setDims] = useState(params.get('dims') !== '0');
  const [width, setWidth] = useState(() => window.innerWidth);
  const table = useMemo(() => createStubTable(), []);
  const kind = params.get('kind');
  const objects = s3.map((id) => OBJECTS.find((item) => item.meta.kind === id))
    .filter((item): item is RegisteredObject => Boolean(item) && (!kind || item?.meta.kind === kind));
  const gridWidth = kind ? (objects[0]?.meta.size.w ?? 148) + 24 : 427.25;
  const zoom = mode || Math.min(3.1, Math.max(1.2, (width - 32) / (width < 720 ? 172 : gridWidth)));
  const label = (es: string, en: string) => tx(bi(es, en), lang);

  useEffect(() => {
    const resize = () => setWidth(window.innerWidth);
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, []);

  const button = { font: 'inherit', color: INK.navy, border: `1px solid ${TINT.fieldLine}`, cursor: 'pointer', padding: '4px 9px' };

  return (
    <main lang={lang} style={{ fontFamily: FONT.code, minHeight: '100vh' }}>
      <header style={{ background: TABLE, position: 'sticky', left: 0, top: 0, zIndex: 2, borderBottom: `1px solid ${TINT.fieldLine}`,
        padding: '12px 16px', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
        <h1 style={{ margin: '0 auto 0 0', fontFamily: FONT.display, fontWeight: 600, lineHeight: 1, fontSize: 24 }}>
          {label('Instrumentos de estadística', 'Statistics instruments')}
        </h1>
        <div role="group" aria-label={label('Escala', 'Scale')} style={{ display: 'flex', gap: 4, fontSize: 11 }}>
          {[0, 4, 10].map((option) => <button key={option} type="button" style={{ ...button, background: option === mode ? INK.lime : PAPER }}
            aria-pressed={option === mode} onClick={() => setMode(option)}>{option ? `${option} px/mm` : label('Ajustar', 'Fit')}</button>)}
        </div>
        <button type="button" style={{ ...button, fontSize: 11, background: dims ? INK.lime : PAPER }} aria-pressed={dims}
          onClick={() => setDims(!dims)}>{label('Cotas', 'Dimensions')}</button>
        <button type="button" style={{ ...button, fontSize: 11, background: PAPER }} onClick={() => setLang(lang === 'es' ? 'en' : 'es')}
          lang={lang === 'es' ? 'en' : 'es'}>{lang === 'es' ? 'English' : 'Español'}</button>
      </header>
      <div style={{ overflowX: 'auto' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'start', width: Math.max(kind ? 0 : 172 * zoom, Math.min(width, gridWidth * zoom)),
          minWidth: kind ? gridWidth * zoom : undefined }}>
          {objects.map((object) => <Station key={object.meta.kind} object={object} index={s3.indexOf(object.meta.kind) + 1}
            zoom={zoom} lang={lang} dims={dims} table={table} />)}
        </div>
      </div>
    </main>
  );
}
