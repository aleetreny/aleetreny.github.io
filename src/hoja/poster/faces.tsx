import { useEffect, useState, type CSSProperties } from 'react';
import type { FaceDef, FaceProps } from '../faces/types';
import { tx, type Lang } from '../i18n';
import { VERSO_FACES, type VersoFaceId } from '../sheet/ids';
import { SHEET, mm } from '../tokens';
import { imageSource } from '../content/model';
import {
  boxes, countryIndex, cropOf, MARK, overlaps, placeMarks, POSTER, POSTER_SLUGS, posterText, recentStamps, stampMarks, years,
  type Box, type PlaceMark,
} from './landscape';
import { preparePosterPlate } from './plate';
import { PosterGraffiti } from '../uv/Graffiti';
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

/** The whole poster in its own millimetres, or only what falls in `crop`. */
export function PosterArtwork({ lang, onRead, crop = { x: 0, y: 0, ...POSTER } }: { lang: Lang; onRead: Read; crop?: Box }) {
  const shows = (box: Box) => overlaps(box, crop);
  const index = countryIndex(lang);
  const countries = index.length;
  const columns = 3;
  const perColumn = Math.ceil(countries / columns);
  return <>
    {shows(boxes.title) && <header className="hp-title" style={place(boxes.title, crop)}>
      <p className="hp-kicker">{tx(posterText.kicker, lang)}</p>
      <h1>{tx(posterText.title, lang)}</h1>
      <p className="hp-subtitle">{tx(posterText.subtitle, lang)}</p>
    </header>}

    {shows(boxes.stats) && <dl className="hp-stats" style={place(boxes.stats, crop)}>
      <div><dt>{tx(posterText.stamps, lang)}</dt><dd>{stampMarks.length}</dd></div>
      <div><dt>{tx(posterText.countries, lang)}</dt><dd>{countries}</dd></div>
      <div><dt>{tx(posterText.years, lang)}</dt><dd>{years.replace(/^20(\d\d)–20(\d\d)$/, '’$1–’$2')}</dd></div>
    </dl>}

    {shows(boxes.europe) && <h2 className="hp-map-title" style={place({ ...boxes.europe, y: boxes.europe.y - 24, h: 22 }, crop)}>
      <span>{tx(posterText.europe, lang)}</span><code>{placeMarks.filter(({ europe }) => europe).length}</code>
    </h2>}
    {shows(boxes.world) && <h2 className="hp-map-title" style={place({ ...boxes.world, y: boxes.world.y - 24, h: 22 }, crop)}>
      <span>{tx(posterText.world, lang)}</span><code>{placeMarks.length}</code>
    </h2>}

    {placeMarks.map((mark) => <span key={mark.key} className="hp-mark-group">
      {mark.europe && shows(markBox(mark.europe, 40)) &&
        <Mark mark={mark} at={mark.europe} size={MARK.europe} crop={crop} lang={lang} onRead={onRead} kind="europe" />}
      {shows(markBox(mark.world, 40)) &&
        <Mark mark={mark} at={mark.world} size={MARK.world} crop={crop} lang={lang} onRead={onRead} kind="world" />}
    </span>)}

    {shows(boxes.recent) && <section className="hp-recent" style={place(boxes.recent, crop)}>
      <h2>{tx(posterText.recent, lang)} <code>{recentStamps.length}</code></h2>
      <ol>
        {recentStamps.map(({ slug, stamp }) => {
          const city = tx(stamp.city, lang) || tx(stamp.place, lang);
          return <li key={slug}>
            <button type="button" onClick={() => onRead(slug)} aria-label={`${city} · ${stamp.year}`}>
              <img alt="" src={imageSource(stamp.assetUrl, 'small')} loading="lazy" decoding="async" />
              <span><span>{city}</span><code>{stamp.year}</code></span>
            </button>
          </li>;
        })}
      </ol>
    </section>}

    {shows(boxes.index) && <section className="hp-index" style={place(boxes.index, crop)}>
      <h2>{tx(posterText.index, lang)} <code>{countries}</code></h2>
      <div className="hp-index-columns">
        {Array.from({ length: columns }, (_, c) => <ol key={c}>
          {index.slice(c * perColumn, (c + 1) * perColumn).map((line) => <li key={line.name} data-country={line.code}>
            <button type="button" onClick={() => onRead(line.slugs[0])}>
              <span>{line.name}</span><small>{line.count > 1 ? `×${line.count} · ` : ''}{line.years}</small>
            </button>
          </li>)}
        </ol>)}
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
