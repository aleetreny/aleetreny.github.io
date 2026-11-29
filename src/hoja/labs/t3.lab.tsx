// Workstream T3 workbench (light and life): all six objects at three zooms
// (fit, 4 px/mm, 10 px/mm), with dimension lines on, live UV table response,
// and rendered stub splats via `splatPath`.
//
// URL query options: `#/lab/t3?zoom=fit|4|10&dims=1|0&light=day|uv&lang=es|en&kind=<kind>`

import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import type { Lang } from '../i18n';
import { ObjectFrame } from '../objects/kit/ObjectFrame';
import { splatPath } from '../objects/paintgun/splat';
import { OBJECTS } from '../objects/registry';
import { createStubTable } from '../table/stub';
import type { TableApi } from '../table/types';
import { FONT, INK, MM, PAPER, TABLE, TINT } from '../tokens';

export const title = 'T3 · Light and life (uvswitch, paintgun, telescope, garden, flower, arcade)';

type ZoomPreset = 'fit' | '4' | '10';

const ORDER = ['uvswitch', 'paintgun', 'telescope', 'garden', 'flower', 'arcade'] as const;

type Placement = {
  kind: (typeof ORDER)[number];
  x: number;
  y: number;
};

// Knolled on a 5 mm grid (10 mm+ margins for dimensions and labels).
const LAYOUT: readonly Placement[] = [
  { kind: 'uvswitch', x: 20, y: 20 },
  { kind: 'paintgun', x: 130, y: 20 },
  { kind: 'telescope', x: 300, y: 20 },
  { kind: 'garden', x: 20, y: 135 },
  { kind: 'flower', x: 195, y: 135 },
  { kind: 'arcade', x: 325, y: 135 },
];

const STAGE_W = 485;
const STAGE_H = 315;

function readParams(): URLSearchParams {
  const query = window.location.hash.split('?')[1] ?? '';
  return new URLSearchParams(query);
}

export default function T3Lab() {
  const initial = useMemo(() => readParams(), []);
  const [active, setActive] = useState(() => initial.get('active') !== '0');
  const [zoomPreset, setZoomPreset] = useState<ZoomPreset>(() => {
    const z = initial.get('zoom');
    return z === '4' || z === '10' ? z : 'fit';
  });
  const [lang, setLang] = useState<Lang>(() => (initial.get('lang') === 'en' ? 'en' : 'es'));
  const [dims, setDims] = useState(() => initial.get('dims') !== '0');
  const [soloKind, setSoloKind] = useState<string>(() => initial.get('kind') ?? '');
  const [clearedCount, setClearedCount] = useState(0);
  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1440,
    h: typeof window !== 'undefined' ? window.innerHeight : 900,
  }));

  useEffect(() => {
    const onResize = () => setViewport({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const byKind = useMemo(() => {
    const map = new Map(OBJECTS.filter((o) => o.meta.cluster === 'T3').map((o) => [o.meta.kind, o]));
    return map;
  }, []);

  const placed = useMemo(() => {
    if (soloKind) {
      const item = byKind.get(soloKind);
      if (!item) return [];
      return [{ item, x: 20, y: 20, index: ORDER.indexOf(soloKind as (typeof ORDER)[number]) + 1 }];
    }
    return LAYOUT.map((slot, i) => {
      const item = byKind.get(slot.kind);
      return item ? { item, x: slot.x, y: slot.y, index: i + 1 } : null;
    }).filter((v): v is NonNullable<typeof v> => v !== null);
  }, [byKind, soloKind]);

  const stageW = useMemo(() => {
    if (!soloKind || placed.length === 0) return STAGE_W;
    return placed[0].item.meta.size.w + 46;
  }, [placed, soloKind]);

  const stageH = useMemo(() => {
    if (!soloKind || placed.length === 0) return STAGE_H;
    return placed[0].item.meta.size.h + 54;
  }, [placed, soloKind]);

  // Stub table augmented with real placed object footprints in snapshot().
  const { stub, table } = useMemo(() => {
    const created = createStubTable();
    if (initial.get('light') === 'uv') created.setLight('uv');

    const wrapped: TableApi = {
      get light() { return created.light; },
      setLight: (l) => created.setLight(l),
      splat: (at, ink, r) => created.splat(at, ink, r),
      get splats() { return created.splats; },
      snapshot: () => ({
        faces: [],
        objects: placed.map((p) => ({
          kind: p.item.meta.kind,
          rect: { x: p.x, y: p.y, w: p.item.meta.size.w, h: p.item.meta.size.h },
          label: p.item.meta.name.en,
        })),
        view: { x: 0, y: 0, w: stageW, h: stageH },
        light: created.light,
      }),
      suggest: (target) => created.suggest(target),
      emit: (ev) => created.emit(ev),
      on: (type, listener) => created.on(type, listener),
    };
    return { stub: created, table: wrapped };
  }, [initial, placed, stageH, stageW]);

  const light = useSyncExternalStore(stub.subscribe, () => stub.light);
  const splatCount = useSyncExternalStore(stub.subscribe, () => stub.splats.length);
  const visibleSplats = stub.splats.slice(clearedCount, splatCount);

  const isUv = light === 'uv';
  const reduced = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  const pxPerMm = useMemo(() => {
    if (zoomPreset === '4') return 4;
    if (zoomPreset === '10') return 10;
    const availW = Math.max(320, viewport.w - 32);
    const availH = Math.max(320, viewport.h - 72);
    return Math.max(1.1, Math.min(availW / stageW, availH / stageH));
  }, [stageH, stageW, viewport.h, viewport.w, zoomPreset]);

  const scale = pxPerMm / MM;

  const btnStyle = (activeBtn: boolean): React.CSSProperties => ({
    border: `1px solid ${isUv ? (activeBtn ? PAPER : TINT.blueSoft) : INK.navy}`,
    background: activeBtn ? (isUv ? TINT.blueSoft : INK.blue) : 'transparent',
    color: activeBtn ? (isUv ? INK.navy : PAPER) : (isUv ? PAPER : INK.navy),
    fontFamily: FONT.code,
    fontSize: 11,
    padding: '3px 8px',
    borderRadius: 3,
    cursor: 'pointer',
  });

  return (
    <div
      data-t3-lab
      className={isUv ? 't3-lab-uv' : undefined}
      style={{
        minHeight: '100vh',
        background: isUv
          ? '#0b0f24'
          : TABLE,
        color: isUv ? PAPER : INK.navy,
        transition: reduced ? 'none' : 'background 260ms ease',
      }}
    >
      {isUv && (
        <style>{`
          .t3-lab-uv figure figcaption { color: ${TINT.blueSoft} !important; }
          .t3-lab-uv figure figcaption span { color: ${INK.lime} !important; }
        `}</style>
      )}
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
          padding: '8px 16px',
          background: isUv ? 'rgba(11, 15, 36, 0.92)' : 'rgba(245, 246, 244, 0.94)',
          borderBottom: `1px solid ${isUv ? 'rgba(218, 239, 55, 0.35)' : TINT.line}`,
          fontFamily: FONT.code,
          fontSize: 11,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 12 }}>
          <strong style={{ fontFamily: FONT.display, fontSize: 20, fontWeight: 600, color: isUv ? INK.lime : INK.navy }}>
            T3 · {lang === 'es' ? 'Luz y vida' : 'Light & Life'}
          </strong>
          <span style={{ color: isUv ? TINT.blueSoft : TINT.muted }}>
            {pxPerMm.toFixed(2)} px/mm · 1:{(96 / 25.4 / pxPerMm).toFixed(2)}
          </span>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
          {(['fit', '4', '10'] as const).map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => setZoomPreset(preset)}
              style={btnStyle(zoomPreset === preset)}
            >
              {preset === 'fit' ? 'fit' : `${preset} px/mm`}
            </button>
          ))}

          <span style={{ opacity: 0.3 }}>|</span>

          <select
            aria-label="Filter object"
            value={soloKind}
            onChange={(e) => setSoloKind(e.target.value)}
            style={{
              fontFamily: FONT.code,
              fontSize: 11,
              padding: '3px 6px',
              borderRadius: 3,
              border: `1px solid ${isUv ? TINT.blueSoft : INK.navy}`,
              background: isUv ? INK.navy : PAPER,
              color: isUv ? PAPER : INK.navy,
            }}
          >
            <option value="">all 6 objects</option>
            {ORDER.map((k) => (
              <option key={k} value={k}>{k}</option>
            ))}
          </select>

          <button type="button" aria-pressed={active} onClick={() => setActive(!active)} style={btnStyle(false)}>
            {active ? (lang === 'es' ? 'Pausar' : 'Pause') : (lang === 'es' ? 'Reanudar' : 'Resume')}
          </button>
          <button type="button" onClick={() => setDims((v) => !v)} style={btnStyle(dims)}>
            dims {dims ? 'on' : 'off'}
          </button>
          <button type="button" onClick={() => setLang((l) => (l === 'es' ? 'en' : 'es'))} style={btnStyle(false)}>
            {lang.toUpperCase()}
          </button>
          <button
            type="button"
            onClick={() => table.setLight(isUv ? 'day' : 'uv')}
            style={btnStyle(isUv)}
          >
            light {light}
          </button>
          <button
            type="button"
            onClick={() => setClearedCount(stub.splats.length)}
            style={btnStyle(false)}
          >
            splats ({visibleSplats.length}) ×
          </button>
        </div>
      </header>

      <div
        style={{
          padding: 16,
          overflow: 'auto',
        }}
      >
        <div
          style={{
            position: 'relative',
            width: stageW * pxPerMm,
            height: stageH * pxPerMm,
            margin: zoomPreset === 'fit' ? '0 auto' : 0,
          }}
        >
          {/* World-unit stage scaled uniformly by camera zoom */}
          <div
            style={{
              position: 'relative',
              width: stageW * MM,
              height: stageH * MM,
              transform: `scale(${scale})`,
              transformOrigin: '0 0',
            }}
          >
            {/* Subtle 10 mm drafting table grid */}
            <svg
              aria-hidden="true"
              width={stageW * MM}
              height={stageH * MM}
              viewBox={`0 0 ${stageW} ${stageH}`}
              style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
            >
              <defs>
                <pattern id="t3-grid-10mm" width="10" height="10" patternUnits="userSpaceOnUse">
                  <path
                    d="M 10 0 L 0 0 0 10"
                    fill="none"
                    stroke={isUv ? TINT.blueSoft : TINT.line}
                    strokeOpacity={isUv ? 0.12 : 0.45}
                    strokeWidth={0.18}
                  />
                </pattern>
              </defs>
              <rect width={stageW} height={stageH} fill="url(#t3-grid-10mm)" />
              {/* Hidden UV table datum markings revealed when the switch is thrown */}
              {isUv && (
                <g opacity={0.75}>
                  <rect
                    x={6}
                    y={6}
                    width={stageW - 12}
                    height={stageH - 12}
                    fill="none"
                    stroke={INK.lime}
                    strokeWidth={0.3}
                    strokeDasharray="3 3"
                  />
                  <text
                    x={stageW - 10}
                    y={stageH - 9}
                    textAnchor="end"
                    fontFamily={FONT.code}
                    fontSize={3.2}
                    fill={INK.lime}
                  >
                    365 nm UV-A · TINTA INVISIBLE · WORKSTREAM T3
                  </text>
                </g>
              )}
            </svg>

            {/* The six T3 objects in their ObjectFrames */}
            {placed.map(({ item, x, y, index }) => (
              <div
                key={item.meta.kind}
                style={{
                  position: 'absolute',
                  left: x * MM,
                  top: y * MM,
                }}
              >
                <ObjectFrame meta={item.meta} index={index} lang={lang} showDims={dims}>
                  <item.Component lang={lang} active={active} pxPerMm={pxPerMm} reducedMotion={reduced} table={table} />
                </ObjectFrame>
              </div>
            ))}

            {/* Stub table splats overlay rendered via paintgun's exported splatPath(seed, r) */}
            {visibleSplats.length > 0 && (
              <svg
                aria-hidden="true"
                width={stageW * MM}
                height={stageH * MM}
                viewBox={`0 0 ${stageW} ${stageH}`}
                style={{
                  position: 'absolute',
                  inset: 0,
                  pointerEvents: 'none',
                  zIndex: 5,
                  overflow: 'visible',
                  mixBlendMode: isUv ? 'screen' : 'multiply',
                }}
              >
                {visibleSplats.map((s) => (
                  <g key={s.id} transform={`translate(${s.at.x} ${s.at.y})`}>
                    <path
                      d={splatPath(s.seed, s.r)}
                      fill={INK[s.ink]}
                      fillOpacity={s.ink === 'lime' ? 0.92 : 0.88}
                    />
                  </g>
                ))}
              </svg>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
