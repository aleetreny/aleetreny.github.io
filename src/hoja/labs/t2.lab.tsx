// Workstream T2 workbench: the six desk toys at three zooms (fit, 4 px/mm,
// 10 px/mm) with technical dimension drawings on and a live TableApi event log.
//
// URL params on #/lab/t2:
//   zoom=fit|4|10   kind=<object>   dims=1|0   lang=es|en   light=day|uv

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import type { Lang } from '../i18n';
import { ObjectFrame } from '../objects/kit/ObjectFrame';
import { OBJECTS } from '../objects/registry';
import { createStubTable } from '../table/stub';
import type { TableEvent } from '../table/types';
import { FONT, INK, MM, PAPER, TABLE, TINT } from '../tokens';

export const title = 'T2 · Desk toys';

type ZoomMode = 'fit' | '4' | '10';

type LoggedEvent = {
  id: number;
  at: string;
  event: TableEvent;
};

const T2_ORDER = ['die', 'calculator', 'hourglass', 'donotpress', 'dilemma', 'curiosity'] as const;

function readParams(): URLSearchParams {
  const query = window.location.hash.split('?')[1] ?? '';
  return new URLSearchParams(query);
}

function nowStamp(): string {
  const d = new Date();
  return `${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}.${String(d.getMilliseconds()).padStart(3, '0')}`;
}

export default function T2Lab() {
  const initial = useMemo(() => readParams(), []);
  const [zoomMode, setZoomMode] = useState<ZoomMode>(() => {
    const z = initial.get('zoom');
    return z === '4' || z === '10' ? z : 'fit';
  });
  const [kindFilter, setKindFilter] = useState<string>(() => initial.get('kind') ?? 'all');
  const [lang, setLang] = useState<Lang>(() => (initial.get('lang') === 'en' ? 'en' : 'es'));
  const [dims, setDims] = useState(() => initial.get('dims') !== '0');
  const [active, setActive] = useState(() => initial.get('active') !== '0');
  const [forceReduced, setForceReduced] = useState(() => initial.get('reduced') === '1');
  const [events, setEvents] = useState<LoggedEvent[]>([]);
  const eventSeqRef = useRef(0);

  const table = useMemo(() => {
    const created = createStubTable();
    if (initial.get('light') === 'uv') created.setLight('uv');
    return created;
  }, [initial]);

  const light = useSyncExternalStore(table.subscribe, () => table.light);

  useEffect(() => {
    const record = (event: TableEvent) => {
      eventSeqRef.current += 1;
      const id = eventSeqRef.current;
      setEvents((prev) => [{ id, at: nowStamp(), event }, ...prev].slice(0, 60));
    };
    const offs = [
      table.on('suggest', record),
      table.on('custom', record),
      table.on('light', record),
      table.on('shake', record),
      table.on('splat', record),
    ];
    return () => offs.forEach((off) => off());
  }, [table]);

  const toys = useMemo(() => {
    const t2 = OBJECTS.filter((o) => o.meta.cluster === 'T2');
    return [...t2].sort((a, b) => {
      const ia = T2_ORDER.indexOf(a.meta.kind as (typeof T2_ORDER)[number]);
      const ib = T2_ORDER.indexOf(b.meta.kind as (typeof T2_ORDER)[number]);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });
  }, []);

  const shown = kindFilter === 'all' ? toys : toys.filter((o) => o.meta.kind === kindFilter);

  const sysReduced = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const reduced = forceReduced || sysReduced;

  // pxPerMm for each zoom mode: `fit` frames all 6 cleanly on 1440 × 900 with event log
  const pxPerMm = zoomMode === '10' ? 10 : zoomMode === '4' ? 4 : kindFilter === 'all' ? 2.45 : 4;
  const cssScale = pxPerMm / MM;

  const btnStyle = (selected: boolean): React.CSSProperties => ({
    padding: '4px 9px',
    border: `1px solid ${selected ? INK.navy : TINT.fieldLine}`,
    borderRadius: 3,
    background: selected ? INK.lime : PAPER,
    color: INK.navy,
    fontFamily: FONT.code,
    fontSize: 11,
    cursor: 'pointer',
  });

  const isSingle = shown.length === 1;

  return (
    <div
      style={{
        minHeight: '100vh',
        background: light === 'uv' ? '#0b0f24' : TABLE,
        color: light === 'uv' ? PAPER : INK.navy,
        display: 'grid',
        gridTemplateRows: 'auto 1fr',
      }}
    >
      <header
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 10,
          display: 'flex',
          flexWrap: 'wrap',
          gap: 10,
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '10px 18px',
          background: 'rgba(245, 246, 244, 0.94)',
          borderBottom: `1px solid ${TINT.line}`,
          color: INK.navy,
          fontFamily: FONT.code,
          fontSize: 12,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <strong style={{ fontFamily: FONT.display, fontSize: 22, letterSpacing: '0.02em' }}>
            T2 · {lang === 'es' ? 'Objetos de escritorio' : 'Desk toys'} ({shown.length})
          </strong>
          <span style={{ color: TINT.muted }}>{pxPerMm.toFixed(2)} px/mm</span>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
          {(['fit', '4', '10'] as const).map((mode) => (
            <button key={mode} type="button" style={btnStyle(zoomMode === mode)} onClick={() => setZoomMode(mode)}>
              {mode === 'fit' ? 'fit' : `${mode} px/mm`}
            </button>
          ))}

          <span style={{ width: 8 }} />

          <button type="button" style={btnStyle(kindFilter === 'all')} onClick={() => setKindFilter('all')}>
            all
          </button>
          {toys.map((o) => (
            <button
              key={o.meta.kind}
              type="button"
              style={btnStyle(kindFilter === o.meta.kind)}
              onClick={() => setKindFilter(o.meta.kind)}
            >
              {o.meta.kind}
            </button>
          ))}

          <span style={{ width: 8 }} />

          <button type="button" style={btnStyle(dims)} onClick={() => setDims((v) => !v)}>
            dims {dims ? 'on' : 'off'}
          </button>
          <button type="button" style={btnStyle(lang === 'en')} onClick={() => setLang((l) => (l === 'es' ? 'en' : 'es'))}>
            {lang}
          </button>
          <button
            type="button"
            style={btnStyle(light === 'uv')}
            onClick={() => table.setLight(light === 'day' ? 'uv' : 'day')}
          >
            {light}
          </button>
          <button type="button" style={btnStyle(!active)} onClick={() => setActive((v) => !v)}>
            {active ? 'active' : 'paused'}
          </button>
          <button type="button" style={btnStyle(forceReduced)} onClick={() => setForceReduced((v) => !v)}>
            reduced {forceReduced ? 'on' : 'off'}
          </button>
        </div>
      </header>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: zoomMode === 'fit' && !isSingle ? '1fr 270px' : '1fr',
          alignItems: 'start',
        }}
      >
        {/* Knolled specimen table */}
        <main style={{ overflow: 'auto', padding: isSingle ? 28 : 16 }}>
          {(() => {
            const innerW = isSingle ? (shown[0].meta.size.w + 38) * MM : 370 * MM;
            const innerH = isSingle ? (shown[0].meta.size.h + 44) * MM : 330 * MM;
            return (
              <div
                style={{
                  width: innerW * cssScale,
                  height: zoomMode === 'fit' && !isSingle ? innerH * cssScale : innerH * cssScale,
                  position: 'relative',
                }}
              >
                <div
                  style={{
                    transform: `scale(${cssScale})`,
                    transformOrigin: '0 0',
                    padding: `${16 * MM}px ${18 * MM}px`,
                    width: innerW,
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      alignItems: 'flex-start',
                      gap: `${34 * MM}px ${28 * MM}px`,
                    }}
                  >
                    {shown.map((object, idx) => (
                      <div key={object.meta.kind} style={{ paddingBottom: 14 * MM }}>
                        <ObjectFrame meta={object.meta} index={idx + 1} lang={lang} showDims={dims}>
                          <object.Component
                            lang={lang}
                            active={active}
                            pxPerMm={pxPerMm}
                            reducedMotion={reduced}
                            table={table}
                          />
                        </ObjectFrame>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            );
          })()}
        </main>

        {/* Live TableApi event log */}
        <aside
          style={{
            borderLeft: zoomMode === 'fit' && !isSingle ? `1px solid ${TINT.line}` : undefined,
            borderTop: zoomMode !== 'fit' || isSingle ? `1px solid ${TINT.line}` : undefined,
            background: PAPER,
            color: INK.navy,
            padding: 14,
            minHeight: zoomMode === 'fit' && !isSingle ? 'calc(100vh - 52px)' : 140,
            fontFamily: FONT.code,
            fontSize: 11,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
            <strong style={{ fontFamily: FONT.display, fontSize: 16 }}>TableApi events ({events.length})</strong>
            <button type="button" style={btnStyle(false)} onClick={() => setEvents([])}>
              clear
            </button>
          </div>
          {events.length === 0 ? (
            <p style={{ margin: 0, color: TINT.muted, lineHeight: 1.45 }}>
              {lang === 'es'
                ? 'Interactúa con los objetos para ver eventos suggest y custom.'
                : 'Interact with objects to log emitted suggest and custom events.'}
            </p>
          ) : (
            <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 6 }}>
              {events.map((item) => (
                <li
                  key={item.id}
                  style={{
                    padding: '6px 8px',
                    background: item.event.type === 'suggest' ? TINT.limePale : TINT.paperSoft,
                    border: `1px solid ${TINT.line}`,
                    borderRadius: 3,
                    wordBreak: 'break-word',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', color: TINT.muted, fontSize: 10 }}>
                    <span style={{ color: INK.blue, fontWeight: 500 }}>{item.event.type}</span>
                    <span>{item.at}</span>
                  </div>
                  <div style={{ marginTop: 2, color: INK.navy }}>
                    {JSON.stringify(
                      item.event.type === 'suggest'
                        ? item.event.target
                        : item.event.type === 'custom'
                          ? { name: item.event.name, ...(item.event.detail !== undefined ? { detail: item.event.detail } : {}) }
                          : item.event,
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </aside>
      </div>
    </div>
  );
}
