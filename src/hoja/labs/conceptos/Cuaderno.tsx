import { useCallback, useEffect, useMemo, useState } from 'react';
import { RECTO_FACE_DEFS } from '../../faces/registry';
import type { Bi, Lang } from '../../i18n';
import { tx } from '../../i18n';
import { OBJECTS, objectByKind } from '../../objects/registry';
import type { ClusterId } from '../../objects/types';
import { PosterSheet } from '../../poster/faces';
import { POSTER } from '../../poster/landscape';
import type { RectoFaceId } from '../../sheet/ids';
import { FONT, INK, MM, PAPER, SHEET, TABLE, TINT } from '../../tokens';
import {
  CLUSTER_META,
  CLUSTER_ORDER,
  ExhibitModal,
  fitScale,
  GalleyDrawer,
  LiveObject,
  PAGE_OBJECTS,
  pageLabel,
  READING_ORDER,
  type StubTable,
} from './shared';

/** Short editorial bridge tying each page's content to its live bench instruments. */
const BENCH_NOTE: Record<RectoFaceId, Bi> = {
  A1: { es: 'La sala responde: interruptor de luz UV real y tablero de saludos.', en: 'The room responds: real UV light switch and split-flap greetings.' },
  B1: { es: 'Cómo orientarte aquí: óptica de distancia y descomposición en prismas.', en: 'How to orient yourself here: distance optics and spectral dispersion.' },
  A2: { es: 'Órbitas largas y crecimiento paciente: las dos becas que abren etapa.', en: 'Long orbits and patient growth: the two scholarships opening this chapter.' },
  B2: { es: 'Analítica y finanzas forenses: paradoja de Simpson y ley de Benford.', en: 'Analytics and forensic finance: Simpson’s paradox and Benford’s law.' },
  C1: { es: 'Econometría robusta y reducción de dimensiones en vivo.', en: 'Robust econometrics and dimensionality reduction, live.' },
  D1: { es: 'Optimización y paradojas de redes aplicadas a política económica.', en: 'Optimisation and network paradoxes applied to economic policy.' },
  C2: { es: 'Morfogénesis biológica y modos propios acústicos sobre placa.', en: 'Biological morphogenesis and acoustic eigenmodes on a plate.' },
  D2: { es: 'Autómatas celulares y geometría computacional construidos a mano.', en: 'Cellular automata and computational geometry built from scratch.' },
  A3: { es: 'Probabilidad contraintuitiva y paseos aleatorios bajo presión.', en: 'Counterintuitive probability and random walks under pressure.' },
  B3: { es: 'Aritmética de precios en base 13 y tiempo granular de negocio.', en: 'Base-13 pricing arithmetic and granular business time.' },
  C3: { es: 'Experimentos táctiles de aula: teorema central del límite y aguja de Buffon.', en: 'Hands-on classroom experiments: central limit theorem and Buffon’s needle.' },
  D3: { es: 'Rutas biológicas eficientes y campos magnéticos en movimiento.', en: 'Biological transit routing and magnetic fields in motion.' },
  A4: { es: 'Cómo cambia lo que ves según el marco y el idioma.', en: 'How framing and language reshape what you perceive.' },
  B4: { es: 'Láminas gemelas de geometría natural: botánica y espiral logarítmica.', en: 'Twin natural geometry specimen plates: botany and logarithmic spiral.' },
  C4: { es: 'Atractores caóticos y ondas armónicas de Fourier.', en: 'Chaotic attractors and Fourier harmonic waves.' },
  D4: { es: 'Dos escalas extremas para cerrar el cuaderno y abrir conversación.', en: 'Two extreme scales to close the notebook and open a conversation.' },
};

export function CuadernoConcept({
  lang,
  uv,
  table,
}: {
  lang: Lang;
  uv: boolean;
  table: StubTable;
}) {
  const [face, setFace] = useState<RectoFaceId>('A1');
  const [customBench, setCustomBench] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerCluster, setDrawerCluster] = useState<ClusterId>('S3');
  const [gatefold, setGatefold] = useState(false);
  const [reading, setReading] = useState<{ slug: string; face: RectoFaceId | 'E1' } | null>(null);
  const [exhibit, setExhibit] = useState<string | null>(null);
  const [view, setView] = useState({ w: window.innerWidth, h: window.innerHeight });

  useEffect(() => {
    const onResize = () => setView({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const goFace = useCallback((next: RectoFaceId) => {
    setFace(next);
    setCustomBench(null);
    setReading(null);
    setGatefold(false);
  }, []);

  const stepPage = useCallback((delta: number) => {
    setCustomBench(null);
    setReading(null);
    setGatefold(false);
    setFace((prev) => {
      const idx = READING_ORDER.indexOf(prev);
      return READING_ORDER[(idx + delta + READING_ORDER.length) % READING_ORDER.length];
    });
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || exhibit) return;
      if (e.key === ' ') {
        e.preventDefault();
        setReading(null);
        setGatefold((g) => !g);
      } else if (e.key === 'Escape') {
        if (reading) setReading(null);
        else if (gatefold) setGatefold(false);
        else if (drawerOpen) setDrawerOpen(false);
      } else if (!gatefold && !reading && e.key === 'ArrowRight') {
        e.preventDefault();
        stepPage(1);
      } else if (!gatefold && !reading && e.key === 'ArrowLeft') {
        e.preventDefault();
        stepPage(-1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drawerOpen, exhibit, gatefold, reading, stepPage]);

  const stageH = view.h - 52 - 54;
  const halfW = Math.max(360, view.w / 2);
  const faceW = SHEET.faceW * MM;
  const faceH = SHEET.faceH * MM;
  const fScale = Math.min((stageH - 54) / faceH, (halfW - 56) / faceW, 0.94);

  const posterW = POSTER.w * MM;
  const posterH = POSTER.h * MM;
  const pScale = Math.min((view.w - 64) / posterW, (stageH - 44) / posterH);

  const canonical = PAGE_OBJECTS[face];
  const benchKinds = customBench ? [customBench] : [...canonical];
  const FaceComp = RECTO_FACE_DEFS[face].Component;
  const faceIndex = READING_ORDER.indexOf(face);

  const drawerItems = useMemo(
    () => OBJECTS.filter((o) => o.meta.cluster === drawerCluster),
    [drawerCluster],
  );

  const bg = uv ? '#0c1739' : TABLE;
  const paperBg = uv ? '#101d47' : PAPER;
  const fg = uv ? '#ffffff' : INK.navy;
  const hairline = uv ? 'rgba(157,180,246,.22)' : TINT.line;
  const muted = uv ? 'rgba(255,255,255,.62)' : TINT.muted;
  const gridColor = uv ? 'rgba(157,180,246,.08)' : 'rgba(23,41,89,.055)';

  return (
    <div style={{ position: 'relative', height: '100%', background: bg, color: fg, overflow: 'hidden' }}>
      {/* Main spread or unfolded gatefold poster */}
      <div style={{ position: 'absolute', inset: 0, bottom: 54, overflow: 'hidden' }}>
        {!gatefold ? (
          <div style={{
            height: '100%',
            display: 'grid',
            gridTemplateColumns: view.w < 960 ? 'minmax(0, 1fr)' : 'minmax(0, 1fr) minmax(0, 1fr)',
          }}>
            {/* Left page: pure reading folio */}
            <section style={{
              position: 'relative',
              background: uv ? '#0d1940' : '#ffffff',
              borderRight: `1px solid ${hairline}`,
              boxShadow: uv ? 'inset -18px 0 30px rgba(0,0,0,.35)' : 'inset -18px 0 30px rgba(23,41,89,.05)',
              display: 'grid',
              placeItems: 'center',
              padding: '16px 24px',
              overflow: 'hidden',
            }}>
              <div style={{ display: 'grid', gap: 6, justifyItems: 'center' }}>
                <div style={{
                  width: faceW * fScale,
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  font: `11px ${FONT.code}`,
                  color: muted,
                }}>
                  <span>
                    <strong style={{ color: uv ? INK.lime : INK.blue }}>{String(faceIndex + 1).padStart(2, '0')}</strong>
                    {' · '}{face} · {pageLabel(face, lang)}
                  </span>
                  <span>{lang === 'es' ? 'Pulsa un título para leer' : 'Click a title to read'}</span>
                </div>
                <div style={{
                  width: faceW * fScale,
                  height: faceH * fScale,
                  overflow: 'hidden',
                  background: PAPER,
                  border: `1px solid ${hairline}`,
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
                      onGo={(target) => { if (target in RECTO_FACE_DEFS) goFace(target as RectoFaceId); }}
                      light={uv ? 'uv' : 'day'}
                    />
                  </div>
                </div>
              </div>
            </section>

            {/* Right page: live drafting bench (the 50% reclaimed from navigation!) */}
            {view.w >= 960 && (
              <section style={{
                position: 'relative',
                minWidth: 0,
                backgroundColor: bg,
                backgroundImage: `linear-gradient(${gridColor} 1px, transparent 1px), linear-gradient(90deg, ${gridColor} 1px, transparent 1px)`,
                backgroundSize: '24px 24px',
                display: 'grid',
                gridTemplateRows: 'auto 1fr auto',
                padding: '18px 26px 14px',
                overflow: 'hidden',
              }}>
                <header style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  gap: 16,
                  borderBottom: `1px solid ${hairline}`,
                  paddingBottom: 12,
                }}>
                  <div>
                    <div style={{ font: `600 10px ${FONT.code}`, letterSpacing: '.09em', textTransform: 'uppercase', color: uv ? INK.lime : INK.blue }}>
                      {customBench
                        ? (lang === 'es' ? 'Instrumento del cajón · en banco' : 'Drawer instrument · on bench')
                        : (lang === 'es' ? `Banco de pruebas · ${face}` : `Test bench · ${face}`)}
                    </div>
                    <p style={{ margin: '4px 0 0', font: `14px/1.35 ${FONT.text}`, color: muted, maxWidth: 460 }}>
                      {customBench
                        ? tx(objectByKind(customBench)!.meta.info.what, lang)
                        : tx(BENCH_NOTE[face], lang)}
                    </p>
                  </div>
                  {customBench && (
                    <button
                      type="button"
                      onClick={() => setCustomBench(null)}
                      style={{
                        flexShrink: 0,
                        padding: '5px 10px',
                        border: `1px solid ${uv ? INK.lime : INK.blue}`,
                        background: paperBg,
                        color: uv ? INK.lime : INK.blue,
                        font: `600 11px ${FONT.code}`,
                        cursor: 'pointer',
                      }}
                    >
                      {lang === 'es' ? `↺ Par de ${face}` : `↺ ${face} pair`}
                    </button>
                  )}
                </header>

                {/* Live, directly interactive instruments at big scale */}
                <div style={{
                  display: 'grid',
                  gridTemplateColumns: benchKinds.length === 1 ? 'minmax(0, 1fr)' : 'minmax(0, 1fr) minmax(0, 1fr)',
                  gap: 16,
                  alignItems: 'center',
                  padding: '14px 0',
                  minHeight: 0,
                  minWidth: 0,
                }}>
                  {benchKinds.map((kind) => {
                    const obj = objectByKind(kind);
                    if (!obj) return null;
                    const { meta } = obj;
                    const colW = benchKinds.length === 1 ? halfW - 88 : (halfW - 96) / 2;
                    const boxW = Math.max(120, Math.min(benchKinds.length === 1 ? 460 : 256, colW - 36));
                    const boxH = Math.min(drawerOpen ? stageH * 0.30 : stageH * 0.48, benchKinds.length === 1 ? 390 : 280);
                    const sc = fitScale(meta, boxW, boxH);
                    return (
                      <article
                        key={kind}
                        style={{
                          minWidth: 0,
                          overflow: 'hidden',
                          background: uv ? 'rgba(16, 29, 71, 0.82)' : 'rgba(255, 255, 255, 0.86)',
                          border: `1px solid ${hairline}`,
                          padding: '16px 14px 12px',
                          display: 'grid',
                          justifyItems: 'center',
                          gap: 12,
                          boxShadow: uv ? '0 14px 36px rgba(0,0,0,.35)' : '0 10px 28px rgba(23,41,89,.07)',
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

                        <div style={{ width: '100%', borderTop: `1px solid ${hairline}`, paddingTop: 10 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
                            <strong style={{ font: `600 21px/1 ${FONT.display}` }}>{tx(meta.name, lang)}</strong>
                            <code style={{ font: `10px ${FONT.code}`, color: muted }}>{meta.size.w}×{meta.size.h} mm</code>
                          </div>
                          <p style={{ margin: '4px 0 8px', font: `12px/1.4 ${FONT.text}`, color: muted }}>
                            {tx(meta.caption, lang)}
                          </p>
                          <div style={{ display: 'flex', gap: 8 }}>
                            {benchKinds.length > 1 && (
                              <button
                                type="button"
                                onClick={() => setCustomBench(kind)}
                                style={{
                                  border: `1px solid ${hairline}`,
                                  background: bg,
                                  color: fg,
                                  padding: '3px 8px',
                                  font: `600 10px ${FONT.code}`,
                                  cursor: 'pointer',
                                }}
                              >
                                {lang === 'es' ? 'Poner solo en banco' : 'Solo on bench'}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setExhibit(kind)}
                              style={{
                                border: `1px solid ${uv ? INK.lime : INK.blue}`,
                                background: 'transparent',
                                color: uv ? INK.lime : INK.blue,
                                padding: '3px 8px',
                                font: `600 10px ${FONT.code}`,
                                cursor: 'pointer',
                              }}
                            >
                              {lang === 'es' ? 'Ficha técnica' : 'Spec card'}
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>

                {/* Expandable 67-instrument specimen drawer right under the bench */}
                <div style={{
                  minWidth: 0,
                  overflow: 'hidden',
                  borderTop: `1px solid ${hairline}`,
                  background: paperBg,
                  margin: '0 -26px -14px',
                  padding: '10px 26px 12px',
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                    <button
                      type="button"
                      onClick={() => setDrawerOpen((o) => !o)}
                      style={{
                        border: 0,
                        background: 'transparent',
                        color: fg,
                        padding: 0,
                        font: `600 11px ${FONT.code}`,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                      }}
                    >
                      <span style={{ color: uv ? INK.lime : INK.blue }}>{drawerOpen ? '▾' : '▸'}</span>
                      <span>
                        {lang === 'es'
                          ? `Cajón de especímenes · cambiar entre los ${OBJECTS.length} objetos`
                          : `Specimen drawer · swap any of the ${OBJECTS.length} objects`}
                      </span>
                    </button>
                    {drawerOpen && (
                      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                        {CLUSTER_ORDER.map((cid) => (
                          <button
                            key={cid}
                            type="button"
                            onClick={() => setDrawerCluster(cid)}
                            style={{
                              padding: '2px 7px',
                              border: `1px solid ${drawerCluster === cid ? (uv ? INK.lime : INK.navy) : hairline}`,
                              background: drawerCluster === cid ? INK.lime : 'transparent',
                              color: drawerCluster === cid ? INK.navy : muted,
                              font: `600 10px ${FONT.code}`,
                              cursor: 'pointer',
                            }}
                          >
                            {tx(CLUSTER_META[cid].title, lang)}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {drawerOpen && (
                    <div style={{
                      marginTop: 10,
                      display: 'flex',
                      gap: 8,
                      overflowX: 'auto',
                      paddingBottom: 4,
                    }}>
                      {drawerItems.map(({ meta }) => {
                        const selected = benchKinds.includes(meta.kind);
                        const sc = fitScale(meta, 64, 52);
                        return (
                          <figure
                            key={meta.kind}
                            style={{
                              margin: 0,
                              position: 'relative',
                              flex: '0 0 112px',
                              padding: '8px 6px',
                              background: bg,
                              color: fg,
                              border: `1px solid ${selected ? INK.lime : hairline}`,
                              boxShadow: selected ? `inset 0 2px 0 ${INK.lime}` : 'none',
                              display: 'grid',
                              gridTemplateRows: '54px auto',
                              justifyItems: 'center',
                              gap: 4,
                            }}
                          >
                            <div style={{ width: meta.size.w * MM * sc, height: meta.size.h * MM * sc, position: 'relative', alignSelf: 'center' }}>
                              <div style={{ transform: `scale(${sc})`, transformOrigin: '0 0', position: 'absolute' }}>
                                <LiveObject kind={meta.kind} lang={lang} active={false} pxPerMm={sc * MM} table={table} />
                              </div>
                            </div>
                            <span style={{
                              font: `600 12px/1.05 ${FONT.display}`,
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                              maxWidth: '100%',
                            }}>
                              {tx(meta.name, lang)}
                            </span>
                            <button
                              type="button"
                              className="concept-hit"
                              aria-label={tx(meta.name, lang)}
                              onClick={() => setCustomBench(meta.kind)}
                            />
                          </figure>
                        );
                      })}
                    </div>
                  )}
                </div>
              </section>
            )}
          </div>
        ) : (
          <div style={{
            height: '100%',
            display: 'grid',
            placeItems: 'center',
            padding: 18,
            background: uv ? '#091330' : '#ebeef3',
          }}>
            <div style={{
              width: posterW * pScale,
              height: posterH * pScale,
              overflow: 'hidden',
              background: PAPER,
              border: `1px solid ${hairline}`,
              boxShadow: '0 24px 64px rgba(15, 28, 68, 0.25)',
            }}>
              <div style={{ width: posterW, height: posterH, transform: `scale(${pScale})`, transformOrigin: '0 0', color: INK.navy }}>
                <PosterSheet
                  lang={lang}
                  onRead={(slug) => setReading(slug ? { slug, face: 'E1' } : null)}
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Swiss folio spine */}
      <footer style={{
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 0,
        height: 54,
        background: paperBg,
        borderTop: `1px solid ${hairline}`,
        display: 'grid',
        gridTemplateColumns: 'auto 1fr auto',
        alignItems: 'center',
        gap: 12,
        padding: '0 16px',
        zIndex: 10,
      }}>
        <div style={{ display: 'flex', gap: 4 }}>
          <button
            type="button"
            onClick={() => stepPage(-1)}
            aria-label={lang === 'es' ? 'Anterior' : 'Previous'}
            style={{
              border: `1px solid ${hairline}`,
              background: bg,
              color: fg,
              padding: '5px 10px',
              font: `600 11px ${FONT.code}`,
              cursor: 'pointer',
            }}
          >
            ←
          </button>
          <button
            type="button"
            onClick={() => stepPage(1)}
            aria-label={lang === 'es' ? 'Siguiente' : 'Next'}
            style={{
              border: `1px solid ${hairline}`,
              background: bg,
              color: fg,
              padding: '5px 10px',
              font: `600 11px ${FONT.code}`,
              cursor: 'pointer',
            }}
          >
            →
          </button>
        </div>

        <div style={{
          display: 'flex',
          gap: 2,
          overflowX: 'auto',
          alignItems: 'center',
          justifyContent: 'center',
        }}>
          {READING_ORDER.map((id, i) => {
            const on = !gatefold && id === face;
            return (
              <button
                key={id}
                type="button"
                onClick={() => goFace(id)}
                title={`${id} · ${pageLabel(id, lang)}`}
                style={{
                  border: 0,
                  borderBottom: `2px solid ${on ? INK.lime : 'transparent'}`,
                  background: on ? (uv ? 'rgba(218,239,55,.16)' : TINT.selectedSoft) : 'transparent',
                  color: on ? (uv ? INK.lime : INK.navy) : muted,
                  padding: '6px 7px',
                  font: `${on ? 700 : 500} 11px ${FONT.code}`,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                }}
              >
                {String(i + 1).padStart(2, '0')}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => { setReading(null); setGatefold((g) => !g); }}
          style={{
            padding: '7px 12px',
            border: `1px solid ${gatefold ? INK.lime : (uv ? INK.lime : INK.navy)}`,
            background: gatefold ? INK.lime : (uv ? 'transparent' : INK.navy),
            color: gatefold ? INK.navy : (uv ? INK.lime : '#ffffff'),
            font: `600 11px ${FONT.code}`,
            cursor: 'pointer',
            whiteSpace: 'nowrap',
          }}
        >
          {gatefold
            ? (lang === 'es' ? '↺ Volver al cuaderno · espacio' : '↺ Back to notebook · space')
            : (lang === 'es' ? 'Desplegar «Lo demás» · espacio' : 'Unfold “Everything else” · space')}
        </button>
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
          onJumpFace={(targetFace) => goFace(targetFace)}
        />
      )}
    </div>
  );
}
