// The showroom: every registered object, knolled on a strip of table, at a
// zoom you choose. `#/lab/objects?cluster=S1` shows one cluster;
// `&kind=coin` one object; `&zoom=3` sets CSS px per mm; `&dims=1` forces
// the dimension drawings on; `&light=uv` starts in UV; `&lang=en`.

import { useMemo, useState, useSyncExternalStore } from 'react';
import { ObjectFrame } from '../objects/kit/ObjectFrame';
import { OBJECTS } from '../objects/registry';
import { createStubTable } from '../table/stub';
import { MM, TABLE_GRID } from '../tokens';
import type { Lang } from '../i18n';

export const title = 'Every object on the table';

function params(): URLSearchParams {
  const query = window.location.hash.split('?')[1] ?? '';
  return new URLSearchParams(query);
}

export default function ObjectsLab() {
  const initial = useMemo(() => params(), []);
  const [zoom, setZoom] = useState(() => Number(initial.get('zoom')) || 2.4);
  const [lang, setLang] = useState<Lang>(() => (initial.get('lang') === 'en' ? 'en' : 'es'));
  const [dims, setDims] = useState(() => initial.get('dims') === '1');
  const table = useMemo(() => {
    const created = createStubTable();
    if (initial.get('light') === 'uv') created.setLight('uv');
    return created;
  }, [initial]);
  const light = useSyncExternalStore(table.subscribe, () => table.light);
  const cluster = initial.get('cluster');
  const kind = initial.get('kind');
  const shown = OBJECTS.filter((o) => (!cluster || o.meta.cluster === cluster) && (!kind || o.meta.kind === kind));
  const reduced = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const scale = zoom / MM;

  return (
    <div style={{ minHeight: '100vh', background: light === 'uv' ? '#0b0f24' : 'var(--table)' }}>
      <header
        style={{
          position: 'sticky', top: 0, zIndex: 2, display: 'flex', gap: 16, alignItems: 'center',
          padding: '10px 16px', background: 'rgba(245,246,244,.92)', fontFamily: 'var(--font-code)', fontSize: 12,
        }}
      >
        <strong style={{ fontFamily: 'var(--font-display)', fontSize: 20 }}>Objetos · {shown.length}</strong>
        <label>
          px/mm {zoom.toFixed(1)}{' '}
          <input type="range" min={0.6} max={8} step={0.1} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} />
        </label>
        <button type="button" onClick={() => setLang(lang === 'es' ? 'en' : 'es')}>{lang}</button>
        <button type="button" onClick={() => setDims(!dims)}>cotas {dims ? 'on' : 'off'}</button>
        <button type="button" onClick={() => table.setLight(light === 'day' ? 'uv' : 'day')}>luz {light}</button>
      </header>
      <div style={{ transform: `scale(${scale})`, transformOrigin: '0 0', padding: 20 * MM }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', gap: `${TABLE_GRID.gap * 3 * MM}px ${TABLE_GRID.gap * 2 * MM}px`, width: 1100 * MM }}>
          {shown.map((object, i) => (
            <div key={object.meta.kind} style={{ paddingBottom: 14 * MM }}>
              <ObjectFrame meta={object.meta} index={i + 1} lang={lang} showDims={dims}>
                <object.Component lang={lang} active pxPerMm={zoom} reducedMotion={reduced} table={table} />
              </ObjectFrame>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
