// Workstream T1 workbench: the five real-scale paper objects (passport, A7 pad
// & spike, cloth-bound book, C6 scholarship envelope, instant camera) at three
// exact zooms (fit, 4 px/mm, 10 px/mm), with dimension lines on and a UV toggle.
//
// URL params:
//   #/lab/t1?zoom=fit|4|10&kind=passport|notepad|book|scholarship|camera&dims=1|0&light=day|uv&lang=es|en

import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import type { Lang } from '../i18n';
import { ObjectFrame } from '../objects/kit/ObjectFrame';
import { OBJECTS } from '../objects/registry';
import { createStubTable } from '../table/stub';
import { FONT, INK, MM, PAPER, TABLE, TINT } from '../tokens';

export const title = 'T1 · Paper things (passport, pad, book, scholarship, camera)';

type ZoomPreset = 'fit' | '4' | '10';

const T1_ORDER = ['passport', 'notepad', 'book', 'scholarship', 'camera'] as const;

function readParams(): URLSearchParams {
  const query = window.location.hash.split('?')[1] ?? '';
  return new URLSearchParams(query);
}

function parseZoom(raw: string | null): ZoomPreset {
  if (raw === '4' || raw === '10') return raw;
  return 'fit';
}

export default function T1Lab() {
  const initial = useMemo(() => readParams(), []);
  const [zoomPreset, setZoomPreset] = useState<ZoomPreset>(() => parseZoom(initial.get('zoom')));
  const [soloKind, setSoloKind] = useState<string | null>(() => initial.get('kind'));
  const [active, setActive] = useState(() => initial.get('active') !== '0');
  const [dims, setDims] = useState<boolean>(() => initial.get('dims') !== '0');
  const [lang, setLang] = useState<Lang>(() => (initial.get('lang') === 'en' ? 'en' : 'es'));
  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1440,
    h: typeof window !== 'undefined' ? window.innerHeight : 900,
  }));

  useEffect(() => {
    const onResize = () => setViewport({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const table = useMemo(() => {
    const created = createStubTable();
    if (initial.get('light') === 'uv') created.setLight('uv');
    return created;
  }, [initial]);

  const light = useSyncExternalStore(table.subscribe, () => table.light);
  const uv = light === 'uv';

  const t1Objects = useMemo(() => {
    const byKind = new Map(
      OBJECTS.filter((o) => o.meta.cluster === 'T1').map((o) => [o.meta.kind, o]),
    );
    return T1_ORDER.map((k) => byKind.get(k)).filter((o): o is NonNullable<typeof o> => Boolean(o));
  }, []);

  const shown = soloKind ? t1Objects.filter((o) => o.meta.kind === soloKind) : t1Objects;
  const reduced = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Compute exact px/mm for the chosen zoom preset.
  // In 'fit', frame the knolled sheet cleanly inside the viewport (header = 54px).
  const pxPerMm = useMemo(() => {
    if (zoomPreset === '4') return 4;
    if (zoomPreset === '10') return 10;
    const availW = Math.max(320, viewport.w - 48);
    const availH = Math.max(240, viewport.h - 86);
    if (soloKind && shown[0]) {
      const obj = shown[0].meta.size;
      // Leave generous space around a solo object so opening spreads/letters/prints fits cleanly.
      const padW = obj.w + (soloKind === 'camera' ? 145 : 120);
      const padH = obj.h + (soloKind === 'scholarship' ? 140 : 100);
      return Math.min(4.0, Math.max(1.2, Math.min(availW / padW, availH / padH)));
    }
    // 5-object table layout spans ~540 mm wide × 375 mm tall (2 neat rows).
    return Math.min(2.6, Math.max(0.8, Math.min(availW / 540, availH / 385)));
  }, [shown, soloKind, viewport.h, viewport.w, zoomPreset]);

  const scale = pxPerMm / MM;
  const stageWidth = soloKind ? 380 : 530;
  const stageHeight = soloKind ? (shown[0]?.meta.size.h ?? 105) + 165 : 390;

  const chipStyle = (activeChip: boolean): React.CSSProperties => ({
    border: `1px solid ${activeChip ? INK.navy : uv ? 'rgba(157,180,246,0.35)' : TINT.fieldLine}`,
    background: activeChip ? TINT.selectedSoft : uv ? '#111a40' : PAPER,
    color: activeChip ? INK.navy : uv ? TINT.paperSoft : INK.navy,
    borderRadius: 4,
    padding: '4px 10px',
    fontFamily: FONT.code,
    fontSize: 12,
    cursor: 'pointer',
  });

  return (
    <div
      data-t1-lab
      data-light={light}
      style={{
        minHeight: '100vh',
        background: uv ? '#090e24' : TABLE,
        color: uv ? TINT.paperSoft : INK.navy,
        transition: reduced ? undefined : 'background 220ms ease',
      }}
    >
      <header
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 40,
          display: 'flex',
          flexWrap: 'wrap',
          gap: 12,
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '10px 18px',
          background: uv ? 'rgba(9, 14, 36, 0.94)' : 'rgba(245, 246, 244, 0.94)',
          borderBottom: `1px solid ${uv ? 'rgba(157,180,246,0.2)' : TINT.line}`,
          fontFamily: FONT.code,
          fontSize: 12,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
          <strong style={{ fontFamily: FONT.display, fontWeight: 700, fontSize: 20, letterSpacing: '0.01em' }}>
            T1 · {lang === 'es' ? 'Cosas de papel' : 'Paper things'}
          </strong>
          <div style={{ display: 'flex', gap: 6 }} role="group" aria-label="Zoom">
            {(['fit', '4', '10'] as const).map((preset) => (
              <button
                key={preset}
                type="button"
                data-zoom-btn={preset}
                onClick={() => setZoomPreset(preset)}
                style={chipStyle(zoomPreset === preset)}
              >
                {preset === 'fit' ? 'fit' : `${preset} px/mm`}
              </button>
            ))}
          </div>
          <span style={{ color: uv ? TINT.blueSoft : TINT.muted }}>
            {pxPerMm.toFixed(2)} px/mm
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', gap: 4 }} role="group" aria-label="Object filter">
            <button type="button" onClick={() => setSoloKind(null)} style={chipStyle(soloKind === null)}>
              {lang === 'es' ? 'Todos (5)' : 'All (5)'}
            </button>
            {t1Objects.map((o) => (
              <button
                key={o.meta.kind}
                type="button"
                data-kind-btn={o.meta.kind}
                onClick={() => setSoloKind(o.meta.kind)}
                style={chipStyle(soloKind === o.meta.kind)}
              >
                {o.meta.kind}
              </button>
            ))}
          </div>

          <button type="button" data-dims-toggle onClick={() => setDims((v) => !v)} style={chipStyle(dims)}>
            {lang === 'es' ? 'cotas' : 'dims'} {dims ? 'on' : 'off'}
          </button>
          <button
            type="button"
            data-uv-toggle
            onClick={() => table.setLight(uv ? 'day' : 'uv')}
            style={chipStyle(uv)}
          >
            {uv ? 'UV on' : 'UV off'}
          </button>
          <button type="button" aria-pressed={active} onClick={() => setActive(!active)} style={chipStyle(false)}>
            {active ? (lang === 'es' ? 'Pausar' : 'Pause') : (lang === 'es' ? 'Reanudar' : 'Resume')}
          </button>
          <button type="button" onClick={() => setLang(lang === 'es' ? 'en' : 'es')} style={chipStyle(false)}>
            {lang.toUpperCase()}
          </button>
        </div>
      </header>

      {/* Scaled world stage */}
      <div
        style={{
          overflow: 'auto',
          padding: 16,
        }}
      >
        <div style={{ position: 'relative', width: stageWidth * pxPerMm, height: stageHeight * pxPerMm }}>
          <div
            style={{
              position: 'absolute',
              transform: `scale(${scale})`,
              transformOrigin: '0 0',
              padding: `${26 * MM}px ${28 * MM}px`,
              width: stageWidth * MM,
            }}
          >
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'flex-start',
                columnGap: 52 * MM,
                rowGap: 48 * MM,
              }}
            >
              {shown.map((object) => {
                const index = t1Objects.findIndex((item) => item.meta.kind === object.meta.kind) + 1;
                return (
                  <div
                    key={object.meta.kind}
                    data-t1-slot={object.meta.kind}
                    style={{ paddingBottom: 16 * MM }}
                  >
                    <ObjectFrame meta={object.meta} index={index} lang={lang} showDims={dims}>
                      <object.Component
                        lang={lang}
                        active={active}
                        pxPerMm={pxPerMm}
                        reducedMotion={reduced}
                        table={table}
                      />
                    </ObjectFrame>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
