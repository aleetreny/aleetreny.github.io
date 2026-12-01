import { useEffect, useState, type CSSProperties } from 'react';
import type { FaceDef, FaceProps } from '../faces/types';
import { tx, type Lang } from '../i18n';
import { VERSO_FACES, type VersoFaceId } from '../sheet/ids';
import { SHEET, mm } from '../tokens';
import { imageAspect, imageSource } from '../content/model';
import {
  boxes, CALLOUT, CALLOUTS, chapters, cropOf, MARK, overlaps, placeMarks, POSTER, POSTER_SLUGS, posterText, stampMarks,
  type Box, type PlaceMark, type StampMark,
} from './landscape';
import { preparePosterPlate } from './plate';
import { PosterGraffiti } from '../uv/Graffiti';
import { WorldExplorer } from './WorldExplorer';
import './poster.css';

type Read = (slug: string | null) => void;

const place = ({ x, y, w, h }: Box, crop: Box): CSSProperties =>
  ({ left: mm(x - crop.x), top: mm(y - crop.y), width: mm(w), height: mm(h) });

const markBox = (at: { x: number; y: number }, size: number): Box =>
  ({ x: at.x - size / 2, y: at.y - size / 2, w: size, h: size });

function markLabel(mark: PlaceMark, lang: Lang) {
  const name = tx(mark.name, lang);
  const country = tx(mark.stamps[0].place, lang);
  const years = [...new Set(mark.stamps.map(({ year }) => year))].sort().join(', ');
  return [name === country ? name : `${name}, ${country}`, years].join(' · ');
}

function Mark({ mark, at, size, crop, lang, onRead, kind }: {
  mark: PlaceMark; at: { x: number; y: number }; size: number; crop: Box; lang: Lang; onRead: Read; kind: 'europe' | 'world';
}) {
  const label = markLabel(mark, lang);
  const recent = mark.stamps.some(({ year }) => year >= '2026');
  return <button type="button" className="hp-mark" data-kind={kind} data-country={mark.stamps[0].code}
    data-recent={recent ? '' : undefined}
    style={place(markBox(at, size), crop)} aria-label={label} onClick={() => onRead(mark.slug)}>
    <span className="hp-mark-label" aria-hidden="true">{label}</span>
  </button>;
}

const placeName = (mark: StampMark, lang: Lang) => tx(mark.stamp.city, lang) || tx(mark.stamp.place, lang);
const shortName = (mark: StampMark, lang: Lang) => placeName(mark, lang).split(/,| y | and /)[0].trim();

/** A memory pinned to its place on the Europe map: the photograph, whole,
 *  with what he said at the time, and a thread to the stamp's disc. */
function Callout({ mark, x, y, crop, lang, onRead }: {
  mark: StampMark; x: number; y: number; crop: Box; lang: Lang; onRead: Read;
}) {
  const aspect = imageAspect(mark.stamp.assetUrl);
  const photo = { w: Math.min(CALLOUT.w - 4, CALLOUT.photo * aspect), h: Math.min(CALLOUT.photo, (CALLOUT.w - 4) / aspect) };
  const card = { x: boxes.europe.x + x, y: boxes.europe.y + y, w: Math.max(photo.w + 4, 58), h: photo.h + 25 };
  const tilt = ((mark.n * 37) % 5 - 2) * 0.6;
  const note = tx(mark.stamp.note, lang).trim();
  return <button type="button" className="hp-callout" style={{ ...place(card, crop), rotate: `${tilt}deg` }}
    onClick={() => onRead(mark.slug)} aria-label={`${placeName(mark, lang)} · ${mark.stamp.year}`}>
    <img alt="" src={imageSource(mark.stamp.assetUrl, 'small')} loading="lazy" decoding="async"
      style={{ width: mm(photo.w), height: mm(photo.h) }} />
    <b><span>{shortName(mark, lang)}</span><code>{mark.stamp.year}</code></b>
    {note && <i>«{note}»</i>}
  </button>;
}

/** The threads from each card to its disc, drawn under both. */
function Leaders({ crop }: { crop: Box }) {
  const lines = CALLOUTS.flatMap(({ n, x, y }) => {
    const mark = stampMarks.find((m) => m.n === n);
    if (!mark?.europe) return [];
    const aspect = imageAspect(mark.stamp.assetUrl);
    const w = Math.max(Math.min(CALLOUT.w - 4, CALLOUT.photo * aspect) + 4, 58);
    const h = Math.min(CALLOUT.photo, (CALLOUT.w - 4) / aspect) + 25;
    const left = boxes.europe.x + x;
    const top = boxes.europe.y + y;
    const to = mark.europe;
    const from = { x: Math.max(left, Math.min(to.x, left + w)), y: Math.max(top, Math.min(to.y, top + h)) };
    return [{ n, from, to }];
  });
  const box = boxes.europe;
  if (!overlaps(box, crop)) return null;
  return <svg className="hp-leaders" style={place(box, crop)} viewBox={`${box.x} ${box.y} ${box.w} ${box.h}`} aria-hidden="true">
    {lines.map(({ n, from, to }) => <g key={n}>
      <path d={`M${from.x} ${from.y}L${to.x} ${to.y}`} />
      <circle cx={to.x} cy={to.y} r={MARK.europe * .82} />
    </g>)}
  </svg>;
}

/** The whole poster in its own millimetres, or only what falls in `crop`. */
export function PosterArtwork({ lang, onRead, crop = { x: 0, y: 0, ...POSTER } }: { lang: Lang; onRead: Read; crop?: Box }) {
  const shows = (box: Box) => overlaps(box, crop);
  const [exploring, setExploring] = useState(false);
  const film = { cols: 20, gap: 1.6, pad: 6, top: 22 };
  const frameW = (boxes.film.w - 2 * film.pad - (film.cols - 1) * film.gap) / film.cols;
  const frameH = frameW * 0.75;
  const rowStep = frameH + 11;
  return <>
    {shows(boxes.title) && <header className="hp-title" style={place(boxes.title, crop)}>
      <h1>{tx(posterText.title, lang)}</h1>
      <p className="hp-lede">{tx(posterText.lede, lang)}</p>
    </header>}

    {shows(boxes.world) && <h2 className="hp-map-title" style={place({ ...boxes.world, y: boxes.world.y - 22, h: 20 }, crop)}>
      <span>{tx(posterText.world, lang)}</span>
    </h2>}

    {shows(boxes.world) && <button type="button" className="hp-world-open" style={place(boxes.world, crop)}
      onClick={() => setExploring(true)} aria-label={tx(posterText.explore, lang)}>
      <span>{tx(posterText.explore, lang)} ⤢</span>
    </button>}
    {exploring && <WorldExplorer lang={lang} onRead={(slug) => onRead(slug)} onClose={() => setExploring(false)} />}

    <Leaders crop={crop} />

    {placeMarks.map((mark) => <span key={mark.key} className="hp-mark-group">
      {mark.europe && shows(markBox(mark.europe, 40)) &&
        <Mark mark={mark} at={mark.europe} size={MARK.europe} crop={crop} lang={lang} onRead={onRead} kind="europe" />}
      {shows(markBox(mark.world, 40)) &&
        <Mark mark={mark} at={mark.world} size={MARK.world} crop={crop} lang={lang} onRead={onRead} kind="world" />}
    </span>)}

    {CALLOUTS.map(({ n, x, y }) => {
      const mark = stampMarks.find((m) => m.n === n);
      if (!mark || !shows({ x: boxes.europe.x + x, y: boxes.europe.y + y, w: CALLOUT.w, h: CALLOUT.photo + 25 })) return null;
      return <Callout key={n} mark={mark} x={x} y={y} crop={crop} lang={lang} onRead={onRead} />;
    })}

    {shows(boxes.film) && <section className="hp-film" style={place(boxes.film, crop)}>
      <h2>{tx(posterText.film, lang)} <code>{tx(posterText.filmNote, lang)}</code></h2>
      <ol style={{ height: mm(boxes.film.h - film.top) }}>
        {stampMarks.map((mark, i) => {
          const row = Math.floor(i / film.cols);
          const col = i % film.cols;
          const opens = chapters.find(({ marks }) => marks[0] === mark);
          return <li key={mark.slug} style={{ left: mm(film.pad + col * (frameW + film.gap)), top: mm(9 + row * rowStep), width: mm(frameW), height: mm(frameH) }}>
            {opens && <code>{opens.year}</code>}
            <button type="button" onClick={() => onRead(mark.slug)} aria-label={`${placeName(mark, lang)} · ${mark.stamp.year}`}>
              <img alt="" src={imageSource(mark.stamp.assetUrl, 'small')} loading="lazy" decoding="async" />
            </button>
          </li>;
        })}
      </ol>
    </section>}

    {shows(boxes.index) && <section className="hp-index" style={place(boxes.index, crop)}>
      <h2>{tx(posterText.index, lang)}</h2>
      <div className="hp-index-columns">
        {chapters.map(({ year, marks }) => <section key={year}>
          <h3>{year}</h3>
          <ol>{marks.map((mark) => <li key={mark.slug}>
            <button type="button" onClick={() => onRead(mark.slug)}>
              <code>{String(mark.n).padStart(2, '0')}</code><span>{placeName(mark, lang)}</span>
            </button>
          </li>)}</ol>
        </section>)}
      </div>
    </section>}

    <PosterGraffiti lang={lang} crop={crop} />
  </>;
}

/** A verso face: its crop of the landscape poster, turned a quarter so that
 *  it reads upright once the sheet has been turned over and laid landscape. */
function PosterFace({ id, lang, onRead }: FaceProps) {
  const crop = cropOf(id as VersoFaceId);
  useEffect(() => { void preparePosterPlate().catch(() => undefined); }, []);
  return <section className="hp-face" lang={lang} aria-label={`${tx(posterText.title, lang)} · ${id}`}>
    <div className="hp-crop" style={{
      width: mm(crop.w), height: mm(crop.h),
      transform: `translateX(${mm(SHEET.faceW)}px) rotate(90deg)`,
      backgroundPosition: `${-mm(crop.x)}px ${-mm(crop.y)}px`,
      backgroundSize: `${mm(POSTER.w)}px ${mm(POSTER.h)}px`,
    }}>
      <PosterArtwork lang={lang} onRead={onRead} crop={crop} />
    </div>
  </section>;
}

/** The poster on one page, for the phone. */
export function PosterSheet({ lang, onRead }: { lang: Lang; onRead: Read }) {
  const [, setReady] = useState(false);
  useEffect(() => { void preparePosterPlate().then(() => setReady(true), () => undefined); }, []);
  return <div className="hp-sheet" style={{ width: mm(POSTER.w), height: mm(POSTER.h) }}>
    <PosterArtwork lang={lang} onRead={onRead} />
  </div>;
}

export const VERSO_FACE_DEFS = Object.fromEntries(
  VERSO_FACES.map((id): [VersoFaceId, FaceDef] => [id, {
    id,
    title: posterText.title,
    // Every poster entry is read against the whole poster; E1 owns the list.
    entries: id === 'E1' ? POSTER_SLUGS : [],
    Component: PosterFace,
  }]),
) as Record<VersoFaceId, FaceDef>;
