import { useLayoutEffect, useRef, useState } from 'react';
import type { FaceState } from '../faces/types';
import { type Lang } from '../i18n';
import { VERSO_FACE_DEFS } from '../poster/faces';
import { posterCell } from '../poster/geometry';
import { stampTiles } from '../poster/layout';
import { VERSO_FACES, type VersoFaceId } from '../sheet/ids';
import { FONT, INK, MM, SHEET, TABLE, mm } from '../tokens';

export const title = 'Lo demás · Póster A0';

const cssMillimetre = 96 / 25.4;
const pad = 18;
type OpenEntry = { id: VersoFaceId; slug: string };

export default function PosterLab() {
  const viewport = useRef<HTMLDivElement>(null);
  const returnPosition = useRef<{ left: number; top: number } | null>(null);
  const [area, setArea] = useState({ w: 1400, h: 800 });
  const [lang, setLang] = useState<Lang>('es');
  const [actual, setActual] = useState(false);
  const [showFaces, setShowFaces] = useState(false);
  const [open, setOpen] = useState<OpenEntry | null>(null);
  const [target, setTarget] = useState<VersoFaceId | null>(null);
  const spanish = lang === 'es';
  const fit = Math.max(.04, Math.min((area.w - 2 * pad) / mm(SHEET.w), (area.h - 2 * pad) / mm(SHEET.h)));
  const scale = actual ? cssMillimetre / MM : fit;

  useLayoutEffect(() => {
    const node = viewport.current;
    if (!node) return;
    const observer = new ResizeObserver(([entry]) => setArea({ w: entry.contentRect.width, h: entry.contentRect.height }));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    const node = viewport.current;
    if (!node) return;
    if (open) {
      node.scrollTo(0, 0);
      return;
    }
    if (returnPosition.current) {
      node.scrollTo(returnPosition.current);
      returnPosition.current = null;
      return;
    }
    if (!actual || !target) {
      node.scrollTo(0, 0);
      return;
    }
    const { x, y, w, h } = posterCell(target);
    node.scrollTo(pad + mm(x + w / 2) * scale - node.clientWidth / 2, pad + mm(y + h / 2) * scale - node.clientHeight / 2);
  }, [scale, target, actual, open]);

  const width = mm(open ? SHEET.faceW : SHEET.w);
  const height = mm(open ? SHEET.faceH : SHEET.h);
  const readingScale = Math.min(1, (area.w - 2 * pad) / width, (area.h - 2 * pad) / height);
  const visibleScale = open ? readingScale : scale;

  function openEntry(entry: OpenEntry) {
    const node = viewport.current;
    if (node && !open) returnPosition.current = { left: node.scrollLeft, top: node.scrollTop };
    setOpen(entry);
  }

  function setZoom(value: boolean) {
    returnPosition.current = null;
    setOpen(null);
    setActual(value);
  }

  return (
    <main lang={lang} style={{ height: '100dvh', display: 'flex', flexDirection: 'column', background: TABLE }}>
      <header className="hp-lab-toolbar" style={{ padding: '8px 18px', display: 'flex', gap: '8px 14px', alignItems: 'center', flexWrap: 'wrap', borderBottom: '1px solid var(--tint-line)', background: 'white' }}>
        <strong style={{ font: `600 23px ${FONT.display}`, marginRight: 8 }}>{spanish ? 'Póster A0' : 'A0 poster'}</strong>
        <div role="group" aria-label={spanish ? 'Escala' : 'Scale'}>
          <button type="button" aria-pressed={!actual} onClick={() => setZoom(false)}>{spanish ? 'Ajustar' : 'Fit'}</button>
          <button type="button" aria-pressed={actual} onClick={() => setZoom(true)}>1:1 mm</button>
        </div>
        <button type="button" aria-pressed={showFaces} onClick={() => setShowFaces(!showFaces)}>{spanish ? 'Ver caras' : 'Show faces'}</button>
        <label>
          {spanish ? 'Cara' : 'Face'}{' '}
          <select value={target ?? ''} onChange={(event) => {
            setTarget(event.target.value as VersoFaceId);
            setZoom(true);
          }}>
            <option value="" disabled>—</option>
            {VERSO_FACES.map((id) => <option key={id}>{id}</option>)}
          </select>
        </label>
        <button type="button" onClick={() => {
          const tile = stampTiles[0];
          openEntry({ id: tile.face, slug: tile.slug });
        }}>{spanish ? 'Abrir un sello' : 'Open a stamp'}</button>
        <div role="group" aria-label={spanish ? 'Idioma' : 'Language'} style={{ marginLeft: 'auto' }}>
          <button type="button" lang="es" aria-pressed={spanish} onClick={() => setLang('es')}>ES</button>
          <button type="button" lang="en" aria-pressed={!spanish} onClick={() => setLang('en')}>EN</button>
        </div>
      </header>
      <div ref={viewport} style={{ flex: 1, overflow: 'auto' }}>
        <div style={{ width: width * visibleScale, height: height * visibleScale, position: 'relative', overflow: 'clip', boxShadow: '0 10px 26px #17295921', margin: `${pad}px auto` }}>
          <div data-poster-sheet style={{
            display: 'grid', width, height,
            gridTemplateColumns: `repeat(${open ? 1 : 4}, ${mm(SHEET.faceW)}px)`,
            gridTemplateRows: `repeat(${open ? 1 : 4}, ${mm(SHEET.faceH)}px)`,
            transformOrigin: 'top left', transform: `scale(${visibleScale})`,
          }}>
            {(open ? [open.id] : VERSO_FACES).map((id) => {
              const Face = VERSO_FACE_DEFS[id].Component;
              const state: FaceState = open ? 'reading' : 'rest';
              return (
                <div key={id} style={{ position: 'relative' }} data-poster-face={id}>
                  <Face id={id} lang={lang} light="day" state={state} reading={open?.slug ?? null}
                    onGo={(face) => { setTarget(face as VersoFaceId); setActual(true); }}
                    onRead={(slug) => {
                      if (slug) openEntry({ id, slug });
                      else {
                        setOpen(null);
                        requestAnimationFrame(() => {
                          const button = viewport.current?.querySelector<HTMLButtonElement>(`[data-poster-entry="${open?.slug}"]`);
                          button?.focus({ preventScroll: true });
                        });
                      }
                    }} />
                  {showFaces && !open && (
                    <span aria-hidden="true" style={{
                      position: 'absolute', inset: 0, border: `2px dashed ${INK.blue}`, pointerEvents: 'none',
                      font: `500 32px ${FONT.code}`, color: INK.blue, padding: '20px 28px',
                    }}>{id}</span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </main>
  );
}
