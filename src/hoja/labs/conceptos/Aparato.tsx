import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { RECTO_FACE_DEFS } from '../../faces/registry';
import type { Lang } from '../../i18n';
import { tx } from '../../i18n';
import { OBJECTS, objectByKind } from '../../objects/registry';
import { PosterSheet } from '../../poster/faces';
import { POSTER } from '../../poster/landscape';
import { RECTO_FACES, type RectoFaceId } from '../../sheet/ids';
import { knoll, PORTRAIT } from '../../table/layout';
import { FONT, INK, MM, PAPER, SHEET, TABLE, TINT } from '../../tokens';
import {
  CLUSTER_META,
  GalleyDrawer,
  LiveObject,
  PAGE_OBJECTS,
  PAGE_OF_OBJECT,
  pageLabel,
  READING_ORDER,
  type StubTable,
} from './shared';

const COLS = ['A', 'B', 'C', 'D'] as const;

type OpticalMode =
  | { kind: 'face'; face: RectoFaceId }
  | { kind: 'orbit' }
  | { kind: 'verso' }
  | { kind: 'object'; objectKind: string };

function faceRectMm(face: RectoFaceId) {
  const col = COLS.indexOf(face[0] as (typeof COLS)[number]);
  const row = Number(face[1]) - 1;
  return {
    x: col * SHEET.faceW,
    y: row * SHEET.faceH,
    w: SHEET.faceW,
    h: SHEET.faceH,
  };
}

export function AparatoConcept({
  lang,
  uv,
  table,
}: {
  lang: Lang;
  uv: boolean;
  table: StubTable;
}) {
  const [mode, setMode] = useState<OpticalMode>({ kind: 'face', face: 'A1' });
  const [lastFace, setLastFace] = useState<RectoFaceId>('A1');
  const [xrayPin, setXrayPin] = useState(false);
  const [shiftHeld, setShiftHeld] = useState(false);
  const [reading, setReading] = useState<{ slug: string; face: RectoFaceId | 'E1' } | null>(null);
  const [view, setView] = useState({ w: window.innerWidth, h: window.innerHeight });

  const stageRef = useRef<HTMLDivElement>(null);
  const xrayLayerRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const coordRef = useRef<HTMLSpanElement>(null);

  const xrayOn = (xrayPin || shiftHeld) && (mode.kind === 'face' || mode.kind === 'orbit');

  useEffect(() => {
    const onResize = () => setView({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const placements = useMemo(() => knoll(OBJECTS.map((o) => o.meta), PORTRAIT, true), []);
  const placementByKind = useMemo(
    () => Object.fromEntries(placements.map((p) => [p.meta.kind, p])),
    [placements],
  );

  // Bounding box of the whole plane (sheet + 67 knolled objects) in mm.
  const worldBounds = useMemo(() => {
    let minX = 0, minY = 0, maxX: number = SHEET.w, maxY: number = SHEET.h;
    for (const p of placements) {
      minX = Math.min(minX, p.rect.x);
      minY = Math.min(minY, p.rect.y);
      maxX = Math.max(maxX, p.rect.x + p.rect.w);
      maxY = Math.max(maxY, p.rect.y + p.rect.h);
    }
    return { x: minX - 30, y: minY - 30, w: maxX - minX + 60, h: maxY - minY + 60 };
  }, [placements]);

  const goFace = useCallback((f: RectoFaceId) => {
    setLastFace(f);
    setReading(null);
    setMode({ kind: 'face', face: f });
  }, []);

  const stepGrid = useCallback((dc: number, dr: number) => {
    setReading(null);
    setMode((prev) => {
      const f = prev.kind === 'face' ? prev.face : lastFace;
      const col = (COLS.indexOf(f[0] as (typeof COLS)[number]) + dc + 4) % 4;
      const row = (Number(f[1]) - 1 + dr + 4) % 4;
      const next = `${COLS[col]}${row + 1}` as RectoFaceId;
      setLastFace(next);
      return { kind: 'face', face: next };
    });
  }, [lastFace]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Shift') setShiftHeld(true);
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'x' || e.key === 'X') {
        e.preventDefault();
        setXrayPin((v) => !v);
      } else if (e.key === ' ') {
        e.preventDefault();
        setReading(null);
        setMode((m) => (m.kind === 'orbit' ? { kind: 'face', face: lastFace } : { kind: 'orbit' }));
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        setReading(null);
        setMode((m) => (m.kind === 'verso' ? { kind: 'face', face: lastFace } : { kind: 'verso' }));
      } else if (e.key === 'Escape') {
        if (reading) setReading(null);
        else if (xrayPin) setXrayPin(false);
        else if (mode.kind !== 'face') setMode({ kind: 'face', face: lastFace });
      } else if (mode.kind === 'face' && !reading) {
        if (e.key === 'ArrowRight') { e.preventDefault(); stepGrid(1, 0); }
        else if (e.key === 'ArrowLeft') { e.preventDefault(); stepGrid(-1, 0); }
        else if (e.key === 'ArrowDown') { e.preventDefault(); stepGrid(0, 1); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); stepGrid(0, -1); }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Shift') setShiftHeld(false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [lastFace, mode.kind, reading, stepGrid, xrayPin]);

  const stageW = view.w;
  const stageH = view.h - 52 - 54;

  // Optical camera target in mm (center cx, cy) and zoom (pxPerMm).
  const camera = useMemo(() => {
    if (mode.kind === 'face') {
      const r = faceRectMm(mode.face);
      const ppm = Math.min((stageH - 64) / r.h, (stageW - 140) / r.w, 3.3);
      return { cx: r.x + r.w / 2, cy: r.y + r.h / 2, ppm, mag: '4×' };
    }
    if (mode.kind === 'object') {
      const p = placementByKind[mode.objectKind];
      if (p) {
        const ppm = Math.min((stageH * 0.66) / p.meta.size.h, (stageW * 0.48) / p.meta.size.w, 8.2);
        return {
          cx: p.rect.x + p.meta.size.w / 2 + 34 / (ppm / 4),
          cy: p.rect.y + p.meta.size.h / 2,
          ppm,
          mag: '8×',
        };
      }
    }
    // Orbit: fit the entire 4×4 sheet + all 67 knolled objects in one continuous view.
    const ppm = Math.min((stageW - 48) / worldBounds.w, (stageH - 44) / worldBounds.h);
    return {
      cx: worldBounds.x + worldBounds.w / 2,
      cy: worldBounds.y + worldBounds.h / 2,
      ppm,
      mag: '1×',
    };
  }, [mode, placementByKind, stageH, stageW, worldBounds]);

  // Convert screen pointer to sheet world-px (0..SHEET.w*MM) for the zero-latency X-ray portal.
  const onPointerMove = useCallback((e: ReactPointerEvent<HTMLDivElement>) => {
    const stage = stageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const worldXmm = camera.cx + (sx - stageW / 2) / camera.ppm;
    const worldYmm = camera.cy + (sy - stageH / 2) / camera.ppm;

    if (coordRef.current) {
      coordRef.current.textContent = `${Math.round(worldXmm)} mm, ${Math.round(worldYmm)} mm`;
    }
    if (xrayLayerRef.current && xrayOn) {
      const rPx = (118 / camera.ppm) * MM;
      xrayLayerRef.current.style.clipPath = `circle(${rPx}px at ${worldXmm * MM}px ${worldYmm * MM}px)`;
    }
    if (ringRef.current && xrayOn) {
      ringRef.current.style.transform = `translate(${sx - 118}px, ${sy - 118}px)`;
      ringRef.current.style.opacity = '1';
    }
  }, [camera, stageH, stageW, xrayOn]);

  const onPointerLeave = useCallback(() => {
    if (ringRef.current) ringRef.current.style.opacity = '0';
    if (xrayLayerRef.current) xrayLayerRef.current.style.clipPath = 'circle(0px at 0px 0px)';
  }, []);

  const scale = camera.ppm / MM;
  const txPx = stageW / 2 - camera.cx * camera.ppm;
  const tyPx = stageH / 2 - camera.cy * camera.ppm;

  const activeFace = mode.kind === 'face' ? mode.face : lastFace;
  const companions = PAGE_OBJECTS[activeFace];
  const inspectedObj = mode.kind === 'object' ? objectByKind(mode.objectKind) : undefined;

  const posterW = POSTER.w * MM;
  const posterH = POSTER.h * MM;
  const versoScale = Math.min((stageW - 64) / posterW, (stageH - 44) / posterH);

  const bg = uv ? '#0c1739' : TABLE;
  const panelBg = uv ? '#101d47' : PAPER;
  const fg = uv ? '#ffffff' : INK.navy;
  const hairline = uv ? 'rgba(157,180,246,.22)' : TINT.line;
  const muted = uv ? 'rgba(255,255,255,.62)' : TINT.muted;

  return (
    <div style={{ position: 'relative', height: '100%', background: bg, color: fg, overflow: 'hidden' }}>
      <div
        ref={stageRef}
        onPointerMove={onPointerMove}
        onPointerLeave={onPointerLeave}
        style={{
          position: 'absolute',
          inset: 0,
          bottom: 54,
          overflow: 'hidden',
          cursor: xrayOn ? 'none' : 'default',
        }}
      >
        {mode.kind !== 'verso' ? (
          <>
            {/* Continuous spatial plane: 4×4 sheet + all 67 knolled objects */}
            <div style={{
              position: 'absolute',
              left: 0,
              top: 0,
              transformOrigin: '0 0',
              transform: `translate3d(${txPx}px, ${tyPx}px, 0) scale(${scale})`,
              transition: 'transform 560ms cubic-bezier(.22, .88, .26, 1)',
              willChange: 'transform',
            }}>
              {/* Central A0 sheet (4 × 4 pages) */}
              <div style={{
                position: 'relative',
                width: SHEET.w * MM,
                height: SHEET.h * MM,
                background: PAPER,
                boxShadow: uv ? '0 32px 120px rgba(0,0,0,.6)' : '0 24px 90px rgba(23,41,89,.16)',
                outline: `2px solid ${uv ? 'rgba(157,180,246,.35)' : TINT.line}`,
              }}>
                {RECTO_FACES.map((id) => {
                  const r = faceRectMm(id);
                  const Comp = RECTO_FACE_DEFS[id].Component;
                  const isFocused = mode.kind === 'face' && mode.face === id;
                  return (
                    <div
                      key={id}
                      onClick={(e) => {
                        if (xrayOn) {
                          e.stopPropagation();
                          setXrayPin(false);
                          setMode({ kind: 'verso' });
                          return;
                        }
                        if (!isFocused) {
                          e.stopPropagation();
                          goFace(id);
                        }
                      }}
                      style={{
                        position: 'absolute',
                        left: r.x * MM,
                        top: r.y * MM,
                        width: r.w * MM,
                        height: r.h * MM,
                        overflow: 'hidden',
                        outline: `1px solid ${isFocused ? INK.lime : 'rgba(23,41,89,.12)'}`,
                        cursor: isFocused ? (xrayOn ? 'none' : 'default') : 'pointer',
                        color: INK.navy,
                      }}
                    >
                      <div style={{ pointerEvents: isFocused && !xrayOn ? 'auto' : 'none', width: '100%', height: '100%' }}>
                        <Comp
                          id={id}
                          lang={lang}
                          state={isFocused ? (reading ? 'reading' : 'focus') : 'table'}
                          reading={isFocused ? (reading?.slug ?? null) : null}
                          onRead={(slug) => setReading(slug ? { slug, face: id } : null)}
                          onGo={(target) => { if (target in RECTO_FACE_DEFS) goFace(target as RectoFaceId); }}
                          light={uv ? 'uv' : 'day'}
                        />
                      </div>
                      {mode.kind === 'orbit' && (
                        <div style={{
                          position: 'absolute',
                          top: 16,
                          left: 16,
                          padding: '8px 14px',
                          background: id === lastFace ? INK.lime : 'rgba(23,41,89,.86)',
                          color: id === lastFace ? INK.navy : '#ffffff',
                          font: `700 28px/1 ${FONT.code}`,
                          pointerEvents: 'none',
                        }}>
                          {id}
                        </div>
                      )}
                    </div>
                  );
                })}

                {/* X-Ray / Dimensional Aperture layer: literally looks THROUGH the
                    sheet onto the reverse side («Lo demás» poster, rotated 90°). */}
                {xrayOn && (
                  <div
                    ref={xrayLayerRef}
                    style={{
                      position: 'absolute',
                      inset: 0,
                      zIndex: 6,
                      pointerEvents: 'none',
                      clipPath: 'circle(0px at 0px 0px)',
                      background: PAPER,
                      overflow: 'hidden',
                    }}
                  >
                    <div style={{
                      width: posterW,
                      height: posterH,
                      transformOrigin: '0 0',
                      transform: `translateX(${SHEET.w * MM}px) rotate(90deg)`,
                      color: INK.navy,
                    }}>
                      <PosterSheet lang={lang} onRead={() => {}} />
                    </div>
                  </div>
                )}
              </div>

              {/* All 67 real objects knolled around the central sheet on the same plane */}
              {placements.map((p) => {
                const isInspected = mode.kind === 'object' && mode.objectKind === p.meta.kind;
                const isCompanion = mode.kind === 'face' && companions.includes(p.meta.kind);
                return (
                  <div
                    key={p.meta.kind}
                    onClick={(e) => {
                      if (isInspected) return;
                      e.stopPropagation();
                      setReading(null);
                      setMode({ kind: 'object', objectKind: p.meta.kind });
                    }}
                    style={{
                      position: 'absolute',
                      left: p.rect.x * MM,
                      top: p.rect.y * MM,
                      width: p.meta.size.w * MM,
                      height: p.meta.size.h * MM,
                      cursor: isInspected ? 'default' : 'pointer',
                      outline: isInspected
                        ? `4px solid ${INK.lime}`
                        : isCompanion
                          ? `3px solid ${INK.lime}`
                          : 'none',
                      outlineOffset: 8,
                    }}
                  >
                    <LiveObject
                      kind={p.meta.kind}
                      lang={lang}
                      active={isInspected}
                      interactive={isInspected}
                      pxPerMm={isInspected ? camera.ppm : 1.5}
                      table={table}
                    />
                    <div style={{
                      position: 'absolute',
                      left: 0,
                      right: 0,
                      top: p.meta.size.h * MM + 12,
                      textAlign: 'center',
                      font: `600 22px/1 ${FONT.display}`,
                      color: isInspected || isCompanion ? (uv ? INK.lime : INK.blue) : muted,
                      whiteSpace: 'nowrap',
                      pointerEvents: 'none',
                    }}>
                      {tx(p.meta.name, lang)}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Companion quick-glide bar tucked cleanly at bottom-left, never obscuring peeking pages */}
            {mode.kind === 'face' && !reading && (
              <div style={{
                position: 'absolute',
                bottom: 14,
                left: 18,
                zIndex: 12,
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                background: panelBg,
                border: `1px solid ${hairline}`,
                padding: '5px 8px',
                boxShadow: '0 8px 24px rgba(15, 28, 68, 0.14)',
              }}>
                <span style={{ font: `600 10px ${FONT.code}`, color: muted, padding: '0 4px' }}>
                  {lang === 'es' ? `Deslizar a objeto de ${mode.face}:` : `Glide to ${mode.face} object:`}
                </span>
                {companions.map((kind) => {
                  const meta = objectByKind(kind)?.meta;
                  if (!meta) return null;
                  return (
                    <button
                      key={kind}
                      type="button"
                      onClick={() => setMode({ kind: 'object', objectKind: kind })}
                      style={{
                        padding: '4px 9px',
                        background: bg,
                        color: fg,
                        border: `1px solid ${hairline}`,
                        borderLeft: `3px solid ${INK.lime}`,
                        font: `600 13px/1 ${FONT.display}`,
                        cursor: 'pointer',
                      }}
                    >
                      {tx(meta.name, lang)} →
                    </button>
                  );
                })}
              </div>
            )}

            {/* Floating spec card when optical lens is zoomed onto one of the 67 objects (8×) */}
            {mode.kind === 'object' && inspectedObj && (
              <aside style={{
                position: 'absolute',
                right: 24,
                top: '50%',
                transform: 'translateY(-50%)',
                width: 288,
                zIndex: 14,
                background: panelBg,
                color: fg,
                border: `1px solid ${hairline}`,
                borderTop: `3px solid ${INK.lime}`,
                padding: '18px 20px',
                boxShadow: '0 20px 54px rgba(10, 20, 50, 0.22)',
              }}>
                <div style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  font: `600 10px ${FONT.code}`,
                  color: uv ? INK.lime : INK.blue,
                  marginBottom: 8,
                  textTransform: 'uppercase',
                }}>
                  <span>{tx(CLUSTER_META[inspectedObj.meta.cluster].title, lang)}</span>
                  <span>{inspectedObj.meta.size.w}×{inspectedObj.meta.size.h} mm</span>
                </div>
                <h2 style={{ margin: '0 0 8px', font: `600 30px/1 ${FONT.display}` }}>
                  {tx(inspectedObj.meta.name, lang)}
                </h2>
                <p style={{ margin: '0 0 8px', font: `14px/1.45 ${FONT.text}` }}>
                  {tx(inspectedObj.meta.info.what, lang)}
                </p>
                <p style={{ margin: '0 0 14px', font: `13px/1.45 ${FONT.text}`, color: muted }}>
                  {tx(inspectedObj.meta.info.how, lang)}
                </p>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    onClick={() => goFace(PAGE_OF_OBJECT[inspectedObj.meta.kind] ?? lastFace)}
                    style={{
                      padding: '6px 10px',
                      border: `1px solid ${uv ? INK.lime : INK.blue}`,
                      background: 'transparent',
                      color: uv ? INK.lime : INK.blue,
                      font: `600 11px ${FONT.code}`,
                      cursor: 'pointer',
                    }}
                  >
                    {lang === 'es'
                      ? `← Volver a ${PAGE_OF_OBJECT[inspectedObj.meta.kind] ?? lastFace}`
                      : `← Back to ${PAGE_OF_OBJECT[inspectedObj.meta.kind] ?? lastFace}`}
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode({ kind: 'orbit' })}
                    style={{
                      padding: '6px 10px',
                      border: `1px solid ${hairline}`,
                      background: bg,
                      color: fg,
                      font: `600 11px ${FONT.code}`,
                      cursor: 'pointer',
                    }}
                  >
                    1× {lang === 'es' ? 'Ver todo' : 'Orbit'}
                  </button>
                </div>
              </aside>
            )}

            {/* Physical cursor reticle for the X-ray / dimensional portal */}
            {xrayOn && (
              <div
                ref={ringRef}
                style={{
                  position: 'absolute',
                  left: 0,
                  top: 0,
                  width: 236,
                  height: 236,
                  borderRadius: '50%',
                  border: `2px solid ${INK.lime}`,
                  boxShadow: `0 0 0 1px ${INK.navy}, 0 0 28px rgba(218, 239, 55, 0.35)`,
                  pointerEvents: 'none',
                  zIndex: 20,
                  opacity: 0,
                  display: 'grid',
                  alignItems: 'end',
                  justifyItems: 'center',
                  paddingBottom: 10,
                }}
              >
                <span style={{
                  padding: '2px 7px',
                  background: INK.navy,
                  color: INK.lime,
                  font: `600 9px ${FONT.code}`,
                  letterSpacing: '.06em',
                  textTransform: 'uppercase',
                }}>
                  {lang === 'es' ? 'REVERSO · CLIC PARA ATRAVESAR' : 'VERSO · CLICK TO PASS THROUGH'}
                </span>
              </div>
            )}
          </>
        ) : (
          /* Flipped central plate: «Lo demás» full interactive poster */
          <div style={{
            height: '100%',
            display: 'grid',
            placeItems: 'center',
            padding: 18,
          }}>
            <div style={{
              width: posterW * versoScale,
              height: posterH * versoScale,
              overflow: 'hidden',
              background: PAPER,
              border: `1px solid ${hairline}`,
              boxShadow: '0 24px 70px rgba(15, 28, 68, 0.25)',
            }}>
              <div style={{ width: posterW, height: posterH, transform: `scale(${versoScale})`, transformOrigin: '0 0', color: INK.navy }}>
                <PosterSheet
                  lang={lang}
                  onRead={(slug) => setReading(slug ? { slug, face: 'E1' } : null)}
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Precision Optical Control Bar */}
      <footer style={{
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 0,
        height: 54,
        background: panelBg,
        borderTop: `1px solid ${hairline}`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '0 18px',
        gap: 12,
        zIndex: 15,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <code style={{
            padding: '4px 8px',
            background: INK.lime,
            color: INK.navy,
            font: `700 11px ${FONT.code}`,
          }}>
            {mode.kind === 'verso' ? 'VERSO' : camera.mag}
          </code>
          <span style={{ font: `11px ${FONT.code}` }}>
            <strong>{activeFace}</strong>
            <span style={{ color: muted }}>{' · '}{pageLabel(activeFace, lang)}</span>
          </span>
          <span ref={coordRef} style={{ font: `10px ${FONT.code}`, color: muted, minWidth: 110 }}>
            0 mm, 0 mm
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => setMode(mode.kind === 'orbit' ? { kind: 'face', face: lastFace } : { kind: 'orbit' })}
            style={{
              padding: '6px 11px',
              border: `1px solid ${mode.kind === 'orbit' ? INK.lime : hairline}`,
              background: mode.kind === 'orbit' ? INK.lime : bg,
              color: mode.kind === 'orbit' ? INK.navy : fg,
              font: `600 11px ${FONT.code}`,
              cursor: 'pointer',
            }}
          >
            {mode.kind === 'orbit'
              ? (lang === 'es' ? `4× Volver a ${lastFace}` : `4× Back to ${lastFace}`)
              : (lang === 'es' ? '1× Mesa completa · espacio' : '1× Whole table · space')}
          </button>

          <button
            type="button"
            onClick={() => setXrayPin((v) => !v)}
            style={{
              padding: '6px 11px',
              border: `1px solid ${xrayOn ? INK.lime : (uv ? INK.lime : INK.blue)}`,
              background: xrayOn ? INK.lime : 'transparent',
              color: xrayOn ? INK.navy : (uv ? INK.lime : INK.blue),
              font: `600 11px ${FONT.code}`,
              cursor: 'pointer',
            }}
          >
            {lang === 'es' ? '◎ Lente Rayos-X · X / Shift' : '◎ X-Ray Lens · X / Shift'}
          </button>

          <button
            type="button"
            onClick={() => { setReading(null); setMode((m) => (m.kind === 'verso' ? { kind: 'face', face: lastFace } : { kind: 'verso' })); }}
            style={{
              padding: '6px 11px',
              border: `1px solid ${mode.kind === 'verso' ? INK.lime : hairline}`,
              background: mode.kind === 'verso' ? INK.lime : bg,
              color: mode.kind === 'verso' ? INK.navy : fg,
              font: `600 11px ${FONT.code}`,
              cursor: 'pointer',
            }}
          >
            {mode.kind === 'verso'
              ? (lang === 'es' ? '↺ Volver al anverso · F' : '↺ Back to front · F')
              : (lang === 'es' ? '↻ Voltear a «Lo demás» · F' : '↻ Flip to “Everything else” · F')}
          </button>
        </div>

        {/* Compact 4×4 optical reticle selector */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 14px)', gap: 2 }}>
            {READING_ORDER.map((id) => {
              const on = mode.kind === 'face' && mode.face === id;
              return (
                <button
                  key={id}
                  type="button"
                  title={`${id} · ${pageLabel(id, lang)}`}
                  onClick={() => goFace(id)}
                  style={{
                    width: 14,
                    height: 11,
                    padding: 0,
                    border: 0,
                    background: on ? INK.lime : (uv ? 'rgba(157,180,246,.32)' : TINT.fieldLine),
                    cursor: 'pointer',
                  }}
                />
              );
            })}
          </div>
        </div>
      </footer>

      {reading && (
        <GalleyDrawer
          slug={reading.slug}
          face={reading.face}
          lang={lang}
          onRead={(slug) => setReading(slug ? { slug, face: reading.face } : null)}
        />
      )}
    </div>
  );
}
