import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RECTO_FACE_DEFS } from '../../faces/registry';
import type { Lang } from '../../i18n';
import { tx } from '../../i18n';
import { OBJECTS, objectByKind, preloadObject } from '../../objects/registry';
import type { ClusterId } from '../../objects/types';
import { PosterSheet } from '../../poster/faces';
import { POSTER } from '../../poster/landscape';
import type { RectoFaceId } from '../../sheet/ids';
import { FONT, INK, MM, PAPER, SHEET, TABLE, TINT } from '../../tokens';
import {
  ExhibitModal,
  fitScale,
  GalleyDrawer,
  LiveObject,
  MiniTesseract,
  objectsByCluster,
  PAGE_OBJECTS,
  PAGE_OF_OBJECT,
  pageLabel,
  READING_ORDER,
  type StubTable,
} from './shared';

type Dim = 'dossier' | 'lab' | 'poster';

const DIMS: { id: Dim; key: string; es: string; en: string }[] = [
  { id: 'dossier', key: '1', es: 'Expediente', en: 'Dossier' },
  { id: 'lab', key: '2', es: 'Laboratorio · 67', en: 'Lab · 67' },
  { id: 'poster', key: '3', es: 'Lo demás', en: 'Everything else' },
];

export function FrecuenciasConcept({
  lang,
  uv,
  table,
}: {
  lang: Lang;
  uv: boolean;
  table: StubTable;
}) {
  const [dim, setDim] = useState<Dim>('dossier');
  const [face, setFace] = useState<RectoFaceId>('A1');
  const [reading, setReading] = useState<{ slug: string; face: RectoFaceId | 'E1' } | null>(null);
  const [exhibit, setExhibit] = useState<string | null>(null);
  const [clusterFilter, setClusterFilter] = useState<ClusterId | 'all'>('all');
  const [hoveredObj, setHoveredObj] = useState<string | null>(null);
  const [view, setView] = useState({ w: window.innerWidth, h: window.innerHeight });
  const stageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onResize = () => setView({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    if (dim === 'lab') {
      OBJECTS.forEach((o) => preloadObject(o.meta.kind));
    }
  }, [dim]);

  const switchDim = useCallback((next: Dim) => {
    if (next === dim) return;
    setReading(null);
    setDim(next);
    const el = stageRef.current;
    if (el) {
      el.getAnimations().forEach((a) => a.cancel());
      el.animate(
        [
          { clipPath: 'circle(0% at 50% 96%)', opacity: 0.35, filter: 'saturate(1.6)' },
          { clipPath: 'circle(135% at 50% 96%)', opacity: 1, filter: 'saturate(1)' },
        ],
        { duration: 480, easing: 'cubic-bezier(.16, .9, .24, 1)' },
      );
    }
  }, [dim]);

  const stepPage = useCallback((delta: number) => {
    setReading(null);
    setFace((prev) => {
      const idx = READING_ORDER.indexOf(prev);
      return READING_ORDER[(idx + delta + READING_ORDER.length) % READING_ORDER.length];
    });
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (exhibit) return;
      if (e.key === '1') { e.preventDefault(); switchDim('dossier'); }
      else if (e.key === '2') { e.preventDefault(); switchDim('lab'); }
      else if (e.key === '3') { e.preventDefault(); switchDim('poster'); }
      else if (dim === 'dossier' && !reading && (e.key === 'ArrowRight' || e.key === 'ArrowDown')) {
        e.preventDefault();
        stepPage(1);
      } else if (dim === 'dossier' && !reading && (e.key === 'ArrowLeft' || e.key === 'ArrowUp')) {
        e.preventDefault();
        stepPage(-1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dim, exhibit, reading, stepPage, switchDim]);

  const stageH = view.h - 52;
  const compact = view.w < 1040;
  const faceW = SHEET.faceW * MM;
  const faceH = SHEET.faceH * MM;
  const availW = compact ? view.w - 48 : view.w - 208 - 310 - 64;
  const fScale = Math.min((stageH - 116) / faceH, Math.max(280, availW) / faceW, 0.92);

  const posterW = POSTER.w * MM;
  const posterH = POSTER.h * MM;
  const pScale = Math.min((view.w - 64) / posterW, (stageH - 112) / posterH);

  const companions = PAGE_OBJECTS[face];
  const clusters = useMemo(() => objectsByCluster(), []);
  const FaceComp = RECTO_FACE_DEFS[face].Component;
  const faceIndex = READING_ORDER.indexOf(face);

  const bg = uv ? '#0c1739' : TABLE;
  const panelBg = uv ? '#101d47' : PAPER;
  const fg = uv ? '#ffffff' : INK.navy;
  const hairline = uv ? 'rgba(157,180,246,.22)' : TINT.line;
  const muted = uv ? 'rgba(255,255,255,.62)' : TINT.muted;

  return (
    <div style={{ position: 'relative', height: '100%', background: bg, color: fg, overflow: 'hidden' }}>
      <div ref={stageRef} style={{ position: 'absolute', inset: 0, bottom: 58, overflow: dim === 'lab' ? 'auto' : 'hidden' }}>
        {dim === 'dossier' && (
          <div style={{
            height: '100%',
            display: 'grid',
            gridTemplateColumns: compact ? '1fr' : '204px 1fr 296px',
          }}>
            {!compact && (
              <nav
                aria-label={lang === 'es' ? 'Secciones' : 'Sections'}
                style={{
                  borderRight: `1px solid ${hairline}`,
                  background: panelBg,
                  padding: '14px 0',
                  overflowY: 'auto',
                  display: 'flex',
                  flexDirection: 'column',
                }}
              >
                <div style={{
                  padding: '0 16px 10px',
                  font: `600 10px ${FONT.code}`,
                  letterSpacing: '.08em',
                  textTransform: 'uppercase',
                  color: muted,
                  borderBottom: `1px solid ${hairline}`,
                  marginBottom: 6,
                }}>
                  {lang === 'es' ? 'Coordenadas · 01–16' : 'Coordinates · 01–16'}
                </div>
                {READING_ORDER.map((id, i) => {
                  const active = id === face;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => { setReading(null); setFace(id); }}
                      style={{
                        display: 'grid',
                        gridTemplateColumns: '26px 1fr',
                        alignItems: 'baseline',
                        gap: 8,
                        padding: '6px 14px',
                        border: 0,
                        borderLeft: `3px solid ${active ? INK.lime : 'transparent'}`,
                        background: active ? (uv ? 'rgba(218,239,55,.12)' : TINT.selectedSoft) : 'transparent',
                        color: active ? (uv ? INK.lime : INK.navy) : fg,
                        textAlign: 'left',
                        cursor: 'pointer',
                        font: `${active ? 600 : 400} 13px/1.25 ${FONT.text}`,
                      }}
                    >
                      <code style={{ font: `10px ${FONT.code}`, color: active ? (uv ? INK.lime : INK.blue) : muted }}>
                        {String(i + 1).padStart(2, '0')}
                      </code>
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {pageLabel(id, lang)}
                      </span>
                    </button>
                  );
                })}
              </nav>
            )}

            <section style={{
              position: 'relative',
              display: 'grid',
              placeItems: 'center',
              padding: '16px 24px',
            }}>
              <div style={{ display: 'grid', gap: 8, justifyItems: 'center' }}>
                <div style={{
                  width: faceW * fScale,
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  font: `11px ${FONT.code}`,
                  color: muted,
                }}>
                  <span>
                    <strong style={{ color: uv ? INK.lime : INK.blue }}>{face}</strong>
                    {' · '}{String(faceIndex + 1).padStart(2, '0')}/16 · {pageLabel(face, lang)}
                  </span>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      type="button"
                      onClick={() => stepPage(-1)}
                      aria-label={lang === 'es' ? 'Página anterior' : 'Previous page'}
                      style={{
                        border: `1px solid ${hairline}`,
                        background: panelBg,
                        color: fg,
                        padding: '2px 8px',
                        font: `11px ${FONT.code}`,
                        cursor: 'pointer',
                      }}
                    >
                      ←
                    </button>
                    <button
                      type="button"
                      onClick={() => stepPage(1)}
                      aria-label={lang === 'es' ? 'Página siguiente' : 'Next page'}
                      style={{
                        border: `1px solid ${hairline}`,
                        background: panelBg,
                        color: fg,
                        padding: '2px 8px',
                        font: `11px ${FONT.code}`,
                        cursor: 'pointer',
                      }}
                    >
                      →
                    </button>
                  </div>
                </div>

                <div style={{
                  width: faceW * fScale,
                  height: faceH * fScale,
                  overflow: 'hidden',
                  background: PAPER,
                  border: `1px solid ${hairline}`,
                  boxShadow: uv ? '0 20px 60px rgba(0,0,0,.55)' : '0 16px 44px rgba(23,41,89,.12)',
                }}>
                  <div style={{
                    width: faceW,
                    height: faceH,
                    transform: `scale(${fScale})`,
                    transformOrigin: '0 0',
                    color: INK.navy,
                  }}>
                    <FaceComp
                      id={face}
                      lang={lang}
                      state={reading ? 'reading' : 'focus'}
                      reading={reading?.slug ?? null}
                      onRead={(slug) => setReading(slug ? { slug, face } : null)}
                      onGo={(target) => { if (target in RECTO_FACE_DEFS) { setReading(null); setFace(target as RectoFaceId); } }}
                      light={uv ? 'uv' : 'day'}
                    />
                  </div>
                </div>
              </div>
            </section>

            {!compact && (
              <aside style={{
                borderLeft: `1px solid ${hairline}`,
                background: uv ? 'rgba(16, 29, 71, 0.72)' : 'rgba(255, 255, 255, 0.65)',
                padding: '16px 18px',
                display: 'grid',
                gridTemplateRows: 'auto 1fr auto',
                gap: 14,
                overflowY: 'auto',
              }}>
                <div style={{
                  borderBottom: `1px solid ${hairline}`,
                  paddingBottom: 10,
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'baseline',
                }}>
                  <span style={{ font: `600 10px ${FONT.code}`, letterSpacing: '.08em', textTransform: 'uppercase', color: muted }}>
                    {lang === 'es' ? `Instrumentos en ${face}` : `Instruments at ${face}`}
                  </span>
                  <code style={{ font: `10px ${FONT.code}`, color: uv ? INK.lime : INK.blue }}>LIVE</code>
                </div>

                <div style={{ display: 'grid', gap: 18, alignContent: 'start' }}>
                  {companions.map((kind) => {
                    const obj = objectByKind(kind);
                    if (!obj) return null;
                    const { meta } = obj;
                    const sc = fitScale(meta, 232, 168);
                    return (
                      <div
                        key={kind}
                        style={{
                          background: uv ? '#0e1a42' : TABLE,
                          border: `1px solid ${hairline}`,
                          padding: '14px 12px 12px',
                          display: 'grid',
                          justifyItems: 'center',
                          gap: 10,
                        }}
                      >
                        <div style={{
                          width: meta.size.w * MM * sc,
                          height: meta.size.h * MM * sc,
                          position: 'relative',
                        }}>
                          <div style={{ transform: `scale(${sc})`, transformOrigin: '0 0', position: 'absolute' }}>
                            <LiveObject kind={kind} lang={lang} active interactive pxPerMm={sc * MM} table={table} />
                          </div>
                        </div>
                        <div style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
                          <div>
                            <strong style={{ display: 'block', font: `600 17px/1.05 ${FONT.display}` }}>
                              {tx(meta.name, lang)}
                            </strong>
                            <span style={{ font: `11px/1.3 ${FONT.text}`, color: muted }}>
                              {tx(meta.caption, lang)}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setExhibit(kind)}
                            style={{
                              flexShrink: 0,
                              border: `1px solid ${hairline}`,
                              background: panelBg,
                              color: uv ? INK.lime : INK.blue,
                              padding: '3px 7px',
                              font: `600 10px ${FONT.code}`,
                              cursor: 'pointer',
                            }}
                          >
                            {lang === 'es' ? 'Ampliar' : 'Inspect'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => switchDim('lab')}
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    border: `1px solid ${uv ? INK.lime : INK.navy}`,
                    background: uv ? 'rgba(218,239,55,.1)' : INK.navy,
                    color: uv ? INK.lime : '#ffffff',
                    font: `600 11px ${FONT.code}`,
                    cursor: 'pointer',
                    textAlign: 'left',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <span>{lang === 'es' ? 'Sintonizar los 67 objetos' : 'Tune to all 67 objects'}</span>
                  <span style={{ color: INK.lime }}>2 →</span>
                </button>
              </aside>
            )}
          </div>
        )}

        {dim === 'lab' && (
          <div style={{ maxWidth: 1320, margin: '0 auto', padding: '24px 28px 60px' }}>
            <header style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'flex-end',
              gap: 16,
              borderBottom: `1px solid ${hairline}`,
              paddingBottom: 18,
              marginBottom: 24,
            }}>
              <div>
                <div style={{ font: `600 10px ${FONT.code}`, letterSpacing: '.1em', textTransform: 'uppercase', color: uv ? INK.lime : INK.blue, marginBottom: 4 }}>
                  {lang === 'es' ? `Dimensión 02 · Sintonizado desde ${face}` : `Dimension 02 · Tuned from ${face}`}
                </div>
                <h1 style={{ margin: 0, font: `600 40px/0.95 ${FONT.display}` }}>
                  {lang === 'es' ? 'El laboratorio completo · 67 instrumentos' : 'The full lab · 67 instruments'}
                </h1>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                <button
                  type="button"
                  onClick={() => setClusterFilter('all')}
                  style={{
                    padding: '5px 10px',
                    border: `1px solid ${clusterFilter === 'all' ? (uv ? INK.lime : INK.navy) : hairline}`,
                    background: clusterFilter === 'all' ? INK.lime : panelBg,
                    color: clusterFilter === 'all' ? INK.navy : fg,
                    font: `600 11px ${FONT.code}`,
                    cursor: 'pointer',
                  }}
                >
                  {lang === 'es' ? 'Todos (67)' : 'All (67)'}
                </button>
                {clusters.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setClusterFilter(c.id)}
                    style={{
                      padding: '5px 10px',
                      border: `1px solid ${clusterFilter === c.id ? (uv ? INK.lime : INK.navy) : hairline}`,
                      background: clusterFilter === c.id ? INK.lime : panelBg,
                      color: clusterFilter === c.id ? INK.navy : fg,
                      font: `600 11px ${FONT.code}`,
                      cursor: 'pointer',
                    }}
                  >
                    {tx(c.meta.title, lang)} ({c.items.length})
                  </button>
                ))}
              </div>
            </header>

            <section style={{
              marginBottom: 28,
              padding: 18,
              background: panelBg,
              border: `1px solid ${hairline}`,
              borderLeft: `4px solid ${INK.lime}`,
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 10 }}>
                <div>
                  <code style={{ font: `600 11px ${FONT.code}`, color: uv ? INK.lime : INK.blue }}>
                    {face} · {pageLabel(face, lang)}
                  </code>
                  <p style={{ margin: '2px 0 0', font: `13px ${FONT.text}`, color: muted }}>
                    {lang === 'es'
                      ? 'Caes justo sobre los instrumentos de la página que estabas leyendo — directamente tocables.'
                      : 'You land directly on the instruments paired with the page you were reading — live and playable.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => switchDim('dossier')}
                  style={{
                    padding: '6px 12px',
                    border: `1px solid ${uv ? INK.lime : INK.blue}`,
                    background: 'transparent',
                    color: uv ? INK.lime : INK.blue,
                    font: `600 11px ${FONT.code}`,
                    cursor: 'pointer',
                  }}
                >
                  {lang === 'es' ? `← Volver a ${face}` : `← Back to ${face}`}
                </button>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 16 }}>
                {companions.map((kind) => {
                  const obj = objectByKind(kind);
                  if (!obj) return null;
                  const { meta } = obj;
                  const sc = fitScale(meta, 220, 150);
                  return (
                    <div
                      key={kind}
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'auto 1fr',
                        alignItems: 'center',
                        gap: 18,
                        padding: 14,
                        background: bg,
                        border: `1px solid ${hairline}`,
                      }}
                    >
                      <div style={{ width: meta.size.w * MM * sc, height: meta.size.h * MM * sc, position: 'relative' }}>
                        <div style={{ transform: `scale(${sc})`, transformOrigin: '0 0', position: 'absolute' }}>
                          <LiveObject kind={kind} lang={lang} active interactive pxPerMm={sc * MM} table={table} />
                        </div>
                      </div>
                      <div>
                        <strong style={{ display: 'block', font: `600 22px/1 ${FONT.display}` }}>{tx(meta.name, lang)}</strong>
                        <p style={{ margin: '6px 0 10px', font: `13px/1.4 ${FONT.text}`, color: muted }}>{tx(meta.info.what, lang)}</p>
                        <button
                          type="button"
                          onClick={() => setExhibit(kind)}
                          style={{
                            border: `1px solid ${hairline}`,
                            background: panelBg,
                            color: fg,
                            padding: '4px 10px',
                            font: `600 11px ${FONT.code}`,
                            cursor: 'pointer',
                          }}
                        >
                          {lang === 'es' ? 'Abrir ficha completa' : 'Open full exhibit'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {clusters
              .filter((c) => clusterFilter === 'all' || c.id === clusterFilter)
              .map((cluster) => (
                <section key={cluster.id} style={{ marginBottom: 32 }}>
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, marginBottom: 12 }}>
                    <h2 style={{ margin: 0, font: `600 26px/1 ${FONT.display}` }}>{tx(cluster.meta.title, lang)}</h2>
                    <span style={{ font: `13px ${FONT.text}`, color: muted }}>{tx(cluster.meta.subtitle, lang)}</span>
                  </div>
                  <div style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(176px, 1fr))',
                    gap: 12,
                  }}>
                    {cluster.items.map(({ meta }) => {
                      const sc = fitScale(meta, 144, 114);
                      const linked = PAGE_OF_OBJECT[meta.kind];
                      const isCurrent = companions.includes(meta.kind);
                      const isHot = hoveredObj === meta.kind;
                      return (
                        <figure
                          key={meta.kind}
                          onMouseEnter={() => setHoveredObj(meta.kind)}
                          onMouseLeave={() => setHoveredObj((prev) => (prev === meta.kind ? null : prev))}
                          style={{
                            margin: 0,
                            padding: '14px 12px 12px',
                            background: panelBg,
                            color: fg,
                            border: `1px solid ${isCurrent ? INK.lime : isHot ? INK.blue : hairline}`,
                            boxShadow: isCurrent ? `inset 0 3px 0 ${INK.lime}` : 'none',
                            display: 'grid',
                            gridTemplateRows: '120px auto auto',
                            justifyItems: 'center',
                            gap: 8,
                            textAlign: 'center',
                            position: 'relative',
                          }}
                        >
                          {linked && (
                            <span style={{
                              position: 'absolute',
                              top: 6,
                              right: 6,
                              padding: '1px 5px',
                              font: `600 9px ${FONT.code}`,
                              background: isCurrent ? INK.lime : (uv ? 'rgba(157,180,246,.16)' : TINT.paperSoft),
                              color: isCurrent ? INK.navy : (uv ? '#9db4f6' : INK.blue),
                              zIndex: 1,
                              pointerEvents: 'none',
                            }}>
                              {linked}
                            </span>
                          )}
                          <div style={{
                            width: meta.size.w * MM * sc,
                            height: meta.size.h * MM * sc,
                            position: 'relative',
                            alignSelf: 'center',
                          }}>
                            <div style={{ transform: `scale(${sc})`, transformOrigin: '0 0', position: 'absolute' }}>
                              <LiveObject kind={meta.kind} lang={lang} active={isHot || isCurrent} pxPerMm={sc * MM} table={table} />
                            </div>
                          </div>
                          <strong style={{ font: `600 16px/1.05 ${FONT.display}` }}>{tx(meta.name, lang)}</strong>
                          <span style={{ font: `10px ${FONT.code}`, color: muted }}>
                            {meta.size.w}×{meta.size.h} mm
                          </span>
                          <button
                            type="button"
                            className="concept-hit"
                            aria-label={tx(meta.name, lang)}
                            onClick={() => setExhibit(meta.kind)}
                          />
                        </figure>
                      );
                    })}
                  </div>
                </section>
              ))}
          </div>
        )}

        {dim === 'poster' && (
          <div style={{
            height: '100%',
            display: 'grid',
            placeItems: 'center',
            padding: 20,
          }}>
            <div style={{
              width: posterW * pScale,
              height: posterH * pScale,
              overflow: 'hidden',
              background: PAPER,
              border: `1px solid ${hairline}`,
              boxShadow: uv ? '0 24px 70px rgba(0,0,0,.6)' : '0 20px 60px rgba(23,41,89,.18)',
            }}>
              <div style={{
                width: posterW,
                height: posterH,
                transform: `scale(${pScale})`,
                transformOrigin: '0 0',
                color: INK.navy,
              }}>
                <PosterSheet
                  lang={lang}
                  onRead={(slug) => setReading(slug ? { slug, face: 'E1' } : null)}
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Physical Dimension Tuner — zero wasted space, always one click or key (1/2/3) */}
      <footer style={{
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 0,
        height: 58,
        background: panelBg,
        borderTop: `1px solid ${hairline}`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '0 20px',
        gap: 16,
        zIndex: 10,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <MiniTesseract face={face} uv={uv} size={38} />
          <div style={{ font: `11px/1.25 ${FONT.code}` }}>
            <strong style={{ color: uv ? INK.lime : INK.blue }}>{face}</strong>
            <span style={{ color: muted }}>{' · '}{pageLabel(face, lang)}</span>
          </div>
        </div>

        <div
          role="tablist"
          aria-label={lang === 'es' ? 'Selector de dimensión' : 'Dimension tuner'}
          style={{
            display: 'inline-flex',
            border: `1px solid ${hairline}`,
            background: bg,
            padding: 3,
            gap: 3,
          }}
        >
          {DIMS.map((d) => {
            const on = dim === d.id;
            return (
              <button
                key={d.id}
                role="tab"
                aria-selected={on}
                type="button"
                onClick={() => switchDim(d.id)}
                style={{
                  border: 0,
                  padding: '7px 14px',
                  background: on ? INK.lime : 'transparent',
                  color: on ? INK.navy : fg,
                  font: `600 12px ${FONT.code}`,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <span style={{ opacity: on ? 0.7 : 0.45 }}>{d.key}</span>
                <span>{lang === 'es' ? d.es : d.en}</span>
              </button>
            );
          })}
        </div>

        {!compact && (
          <span style={{ font: `10px ${FONT.code}`, color: muted }}>
            {lang === 'es' ? 'Teclas 1 / 2 / 3 · ← → página' : 'Keys 1 / 2 / 3 · ← → page'}
          </span>
        )}
      </footer>

      {reading && (
        <GalleyDrawer
          slug={reading.slug}
          face={reading.face}
          lang={lang}
          onRead={(slug) => setReading(slug ? { slug, face: reading.face } : null)}
        />
      )}

      {exhibit && (
        <ExhibitModal
          kind={exhibit}
          lang={lang}
          table={table}
          uv={uv}
          onClose={() => setExhibit(null)}
          onJumpFace={(targetFace) => {
            setFace(targetFace);
            switchDim('dossier');
          }}
        />
      )}
    </div>
  );
}
