import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { FaceDef, FaceProps } from '../faces/types';
import { bi, tx, type Lang } from '../i18n';
import { VERSO_FACES, type VersoFaceId } from '../sheet/ids';
import { INK, PAPER, SHEET, TINT, mm } from '../tokens';
import { photoSource, scraps, stamps, type Region } from './data';
import { maps, scaleLength, showCoordinate } from './geography';
import { clearOfCrease, faceAt, posterCell, type Box } from './geometry';
import {
  insetScales, insetTitles, labelType, mapTitle, markSize, northArrow, photoTiles,
  oceanText, printedNotes, scaleBox, showDegrees, stampTiles, symbolKey,
} from './layout';
import { isPictogram, Pictogram, pictograms, type PictogramKind } from './pictograms';
import { plate } from './plate';
import './poster.css';

const posterTitle = bi('Lo demás', 'The rest');
const noteIcons = ['coffee', 'bulb', 'circle', 'cross', 'bracket', 'die'] satisfies PictogramKind[];
const mapIcons = { europe: 'spiral', north: 'wave', south: 'leaf', gulf: 'star', east: 'arrow' } satisfies Record<Region, PictogramKind>;
// The original colors collapse to the two printing plates. Lime appears
// only on the actively targeted mark.
const blueInks = new Set(['violet', 'teal', 'green', 'blue', 'cyan', 'indigo', 'sapphire', 'plum', 'mint', 'magenta']);
const stampInk = (ink: string) => blueInks.has(ink) ? INK.blue : INK.navy;

type StampTile = (typeof stampTiles)[number];
type PhotoTile = (typeof photoTiles)[number];

function position({ x, y, w, h }: Box, origin: Pick<Box, 'x' | 'y'>): CSSProperties {
  return { left: mm(x - origin.x), top: mm(y - origin.y), width: mm(w), height: mm(h) };
}

function StampGlyph({ shape }: { shape: StampTile['stamp']['shape'] }) {
  return (
    <svg className="hp-glyph" viewBox="0 0 24 24" aria-hidden="true">
      <g fill="white" stroke="currentColor" strokeWidth="1.7">
        {shape === 'round' && <circle cx="12" cy="12" r="10" />}
        {shape === 'rect' && <rect x="1.7" y="4.2" width="20.6" height="15.6" />}
        {shape === 'oval' && <ellipse cx="12" cy="12" rx="10.4" ry="8.3" />}
        {shape === 'shield' && <path d="M3 3h18v10q0 5-9 9-9-4-9-9z" />}
      </g>
      <path d="M8 12h8M12 8v8" stroke="currentColor" strokeWidth="1.2" />
    </svg>
  );
}

function StampButton({ tile, cell, lang, onRead }: { tile: StampTile; cell: Box; lang: Lang; onRead: FaceProps['onRead'] }) {
  const { point, stamp, slug, name, label, anchor } = tile;
  const marker = { x: point[0] - markSize / 2, y: point[1] - markSize / 2, w: markSize, h: markSize };
  const leftOfMark = label.x + label.w <= point[0];
  const accessibleName = [tx(stamp.city, lang) || tx(stamp.place, lang), stamp.year].join(' · ');
  return (
    <button type="button" className="hp-stamp" data-nodrag data-poster-entry={slug}
      style={{ ...position(marker, cell), color: stampInk(stamp.ink) }}
      aria-label={accessibleName} onClick={() => onRead(slug)}>
      <StampGlyph shape={stamp.shape} />
      <span aria-hidden="true" className={`hp-stamp-label${leftOfMark ? ' hp-stamp-label-left' : ''}`} style={{ ...position(label, marker), fontSize: `calc(${labelType} * var(--pt))` }}>
        <span>{tx(name, lang)}{anchor.regional ? '†' : ''}</span>
        <span className="hp-stamp-year">{stamp.year}</span>
      </span>
    </button>
  );
}

function photoName(tile: PhotoTile, lang: Lang) {
  return tx(tile.photo.caption, lang) || `${lang === 'es' ? 'Fotografía' : 'Photograph'} ${String(tile.index + 1).padStart(2, '0')}`;
}

function PhotoButton({ tile, cell, lang, onRead, filterId }: { tile: PhotoTile; cell: Box; lang: Lang; onRead: FaceProps['onRead']; filterId: string }) {
  const { box, photo, index, slug } = tile;
  const crop = photo.imageFrame;
  return (
    <button type="button" className="hp-tip-in" data-nodrag data-poster-entry={slug} style={position(box, cell)}
      aria-label={photoName(tile, lang)} onClick={() => onRead(slug)}>
      <span className="hp-tip-image">
        <img alt="" src={photoSource(photo.assetUrl, false)} decoding="async" loading="lazy"
          style={{ filter: `url(#${filterId})`, objectPosition: crop ? `${crop.x}% ${crop.y}%` : undefined, scale: crop?.scale }} />
      </span>
      <span className="hp-tip-corners" aria-hidden="true" />
      <span className="hp-tip-number">{String(index + 1).padStart(2, '0')}</span>
    </button>
  );
}

function Duotone({ id }: { id: string }) {
  // Navy in the shadows, ultramarine in the lower midtones, paper in the highlights.
  const channel = (shift: number) => [INK.navy, INK.navy, INK.blue, TINT.blueSoft, PAPER]
    .map((hex) => parseInt(hex.slice(1 + shift, 3 + shift), 16) / 255).join(' ');
  return (
    <svg className="hp-filter" width="0" height="0" aria-hidden="true">
      <filter id={id} colorInterpolationFilters="sRGB">
        <feColorMatrix type="saturate" values="0"/>
        <feComponentTransfer>
          <feFuncR type="table" tableValues={channel(0)} />
          <feFuncG type="table" tableValues={channel(2)} />
          <feFuncB type="table" tableValues={channel(4)} />
        </feComponentTransfer>
      </filter>
    </svg>
  );
}

function Scale({ region }: { region: Region }) {
  const length = scaleLength(region);
  const km = maps[region].km;
  return (
    <>
      <svg viewBox={`0 0 ${length} 3`} width={mm(length)} height={mm(3)} className="hp-scale-bar" aria-hidden="true">
        <rect x="0" y="0" width={length / 2} height="3" fill={INK.navy} />
        <rect x={length / 2} y=".13" width={length / 2 - .13} height="2.74" fill="white" stroke={INK.navy} strokeWidth=".26" />
      </svg>
      <div className="hp-scale-labels" style={{ width: mm(length) }}><span>0</span><span>{km} km</span></div>
    </>
  );
}

function FrameFurniture({ id, cell, lang }: { id: VersoFaceId; cell: Box; lang: Lang }) {
  const spanish = lang === 'es';
  const nominalScale = new Intl.NumberFormat(lang).format(Math.round(500_000_000 / scaleLength('europe') / 10000) * 10000);
  const headers: Record<string, ReactNode> = {
    E1: (
      <div className="hp-title">
        <span className="hp-kicker">{spanish ? 'Una hoja · Cara B' : 'One sheet · Side B'}</span>
        <h1>{tx(posterTitle, lang)}</h1>
        <p>{spanish ? 'Pasaporte y fotografías' : 'Passport and photographs'}</p>
      </div>
    ),
    F1: <h2 className="hp-notes-heading">{spanish ? 'Notas al margen' : 'Marginal notes'}</h2>,
    H1: (
      <div className="hp-block">
        <div className="hp-block-author">Alejandro Treny Ortega</div>
        <div><span>{spanish ? 'Hoja' : 'Sheet'}</span><span>Verso · 841 × 1189 mm</span></div>
        <div><span>{spanish ? 'Fechas' : 'Dates'}</span><span>2021–2026</span></div>
        <div><span>{spanish ? 'Escala en el centro' : 'Scale at center'}</span><span>1 : {nominalScale}</span></div>
        <div><span>{spanish ? 'Proyección' : 'Projection'}</span><span>{spanish ? 'Lambert conforme' : 'Lambert conformal'}</span></div>
        <div><span>{spanish ? 'Recuadros' : 'Insets'}</span><span>{spanish ? 'Azimutal equivalente' : 'Azimuthal equal-area'}</span></div>
      </div>
    ),
  };
  return (
    <>
      {cell.y === 0 && <span className="hp-colref">{id[0]}</span>}
      {cell.x === 0 && <span className="hp-rowref">{id[1]}</span>}
      {headers[id]}
      {id === 'E4' && <h2 className="hp-photo-heading">{spanish ? 'Hoja de contactos' : 'Contact sheet'}</h2>}
      {id === 'H4' && (
        <div className="hp-legend">
          <h2>{spanish ? 'Clave de lectura' : 'Reading key'}</h2>
          <div className="hp-legend-grid">
            {scraps.map(({ id, kind }) => isPictogram(kind) && (
              <div key={id}><Pictogram kind={kind} size={5} /><span>{tx(pictograms[kind].name, lang)}</span></div>
            ))}
          </div>
        </div>
      )}
      {id === 'H4' && <div className="hp-credit">Natural Earth · GeoNames</div>}
    </>
  );
}

function MapFurniture({ id, cell, lang }: { id: VersoFaceId; cell: Box; lang: Lang }) {
  function at(box: Box, child: ReactNode, className: string, key?: string) {
    return clearOfCrease(box) && id === faceAt([box.x, box.y])
      ? <div className={`hp-position ${className}`} style={position(box, cell)} key={key}>{child}</div> : null;
  }
  const spanish = lang === 'es';
  return (
    <>
      {at(mapTitle, <><Pictogram kind="spiral" size={10} /><h2>{tx(maps.europe.title, lang)}</h2></>, 'hp-map-heading hp-map-heading-main')}
      {at(northArrow, <>
        <span>N</span>
        <svg aria-hidden="true" viewBox="0 0 24 31"><path d="M12 1l10 28-10-7L2 29z" fill="white" stroke="currentColor" /><path d="M12 1v21L2 29z" fill="currentColor" /></svg>
        <span>13°E</span>
      </>, 'hp-north')}
      {at(oceanText, spanish ? 'Océano Atlántico' : 'Atlantic Ocean', 'hp-ocean')}
      {at(scaleBox, <><Scale region="europe" /><div className="hp-scale-caption">52°N · 13°E</div></>, 'hp-scale')}
      {at(symbolKey, <>
        <div><span>{stamps.length}</span> {spanish ? 'sellos de pasaporte' : 'passport stamps'}</div>
        <div>† {spanish ? 'Referencia regional' : 'Regional reference point'}</div>
      </>, 'hp-symbol-key')}
      {showDegrees.map(({ box, axis, value }) => at(box, showCoordinate(value, axis, lang), 'hp-degree', `${axis}${value}`))}
      {insetTitles.map(({ region, box }) => at(box, <><Pictogram kind={mapIcons[region]} /><h2>{tx(maps[region].title, lang)}</h2></>, 'hp-map-heading', region))}
      {insetScales.map(({ region, box }) => at(box, <Scale region={region} />, 'hp-scale hp-scale-inset', region))}
      {printedNotes.map(({ note, box }, index) => at(box, <>
        <Pictogram kind={noteIcons[index]} />
        <p>{tx(note.text, lang)}</p>
      </>, 'hp-note', note.id))}
    </>
  );
}

function FullPhoto({ url, name, lang }: { url: string; name: string; lang: Lang }) {
  const [failed, setFailed] = useState(false);
  return (
    <figure className="hp-full-photo">
      {failed
        ? <p role="status">{lang === 'es' ? 'La fotografía no está disponible.' : 'The photograph is unavailable.'}</p>
        : <img alt={name} src={photoSource(url, true)} decoding="async" onError={() => setFailed(true)} />}
      <span className="hp-tip-corners" aria-hidden="true" />
    </figure>
  );
}

function Reprint({ props, stamp, photo }: { props: FaceProps; stamp?: StampTile; photo?: PhotoTile }) {
  const heading = useId();
  const closeButton = useRef<HTMLButtonElement>(null);
  const { lang, onRead } = props;
  const spanish = lang === 'es';
  const item = stamp?.stamp;
  const name = item ? tx(item.place, lang) : photo ? photoName(photo, lang) : '';
  const url = item?.assetUrl ?? photo?.photo.assetUrl;
  const note = tx(item?.note, lang);
  useEffect(() => { closeButton.current?.focus({ preventScroll: true }); }, [props.reading]);
  return (
    <article className="hp-reprint" aria-labelledby={heading}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && !event.defaultPrevented) {
          event.stopPropagation();
          onRead(null);
        }
      }}>
      <header>
        <span>{props.id} / {item ? (spanish ? 'Pasaporte' : 'Passport') : (spanish ? 'Hoja de contactos' : 'Contact sheet')}</span>
        <button ref={closeButton} type="button" data-nodrag onClick={() => onRead(null)}>
          <span aria-hidden="true">← </span>{spanish ? 'Volver al póster' : 'Back to poster'}
        </button>
      </header>
      <div className="hp-reprint-heading">
        <h2 id={heading}>{name}</h2>
        {item && <span className="hp-reprint-glyph" style={{ color: stampInk(item.ink) }}><StampGlyph shape={item.shape} /></span>}
      </div>
      {item && (
        <div className="hp-reprint-meta">
          <span>{[tx(item.city, lang), item.year].filter(Boolean).join(' · ')}</span>
          <span><b>{item.code}</b> / {spanish ? 'Pág.' : 'P.'} {item.page}</span>
        </div>
      )}
      {url && <FullPhoto key={url} url={url} name={item ? (tx(item.city, lang) || name) : name} lang={lang} />}
      {note && <p className="hp-reprint-note">{note}</p>}
    </article>
  );
}

const contentByFace = Object.fromEntries(VERSO_FACES.map((id) => [id, {
  stamps: stampTiles.filter((tile) => tile.face === id),
  photos: photoTiles.filter((tile) => tile.face === id),
}]));

function PosterFace(props: FaceProps) {
  const { id: faceId, state, reading, lang, onRead } = props;
  const id = faceId as VersoFaceId;
  const cell = posterCell(id);
  const { stamps: faceStamps, photos: facePhotos } = contentByFace[id];
  const stamp = state === 'reading' ? faceStamps.find((tile) => tile.slug === reading) : undefined;
  const photo = state === 'reading' ? facePhotos.find((tile) => tile.slug === reading) : undefined;
  const filterId = useId();
  const face = useRef<HTMLElement>(null);
  const previousReading = useRef<string | null>(null);
  useEffect(() => {
    if (state === 'reading' && reading) {
      previousReading.current = reading;
    } else if (previousReading.current) {
      [...(face.current?.querySelectorAll<HTMLButtonElement>('[data-poster-entry]') ?? [])]
        .find((button) => button.dataset.posterEntry === previousReading.current)?.focus({ preventScroll: true });
      previousReading.current = null;
    }
  }, [state, reading]);

  return (
    <section ref={face} className="hp-face" lang={lang} aria-label={`${tx(posterTitle, lang)} · ${id}`}
      style={{
        width: mm(cell.w), height: mm(cell.h),
        ...(!stamp && !photo && {
          backgroundImage: plate, backgroundSize: `${mm(SHEET.w)}px ${mm(SHEET.h)}px`,
          backgroundPosition: `${-mm(cell.x)}px ${-mm(cell.y)}px`,
        }),
      }}>
      {stamp || photo
        ? <Reprint props={props} stamp={stamp} photo={photo} />
        : <>
          <FrameFurniture id={id} cell={cell} lang={lang} />
          <MapFurniture id={id} cell={cell} lang={lang} />
          {faceStamps.map((tile) => <StampButton key={tile.slug} {...{ tile, cell, lang, onRead }} />)}
          {facePhotos.length > 0 && <Duotone id={filterId} />}
          {facePhotos.map((tile) => <PhotoButton key={tile.slug} {...{ tile, cell, lang, onRead, filterId }} />)}
        </>}
    </section>
  );
}

export const VERSO_FACE_DEFS = Object.fromEntries(
  VERSO_FACES.map((id): [VersoFaceId, FaceDef] => [id, {
    id,
    title: posterTitle,
    entries: [...contentByFace[id].stamps, ...contentByFace[id].photos].map(({ slug }) => slug),
    Component: PosterFace,
  }]),
) as Record<VersoFaceId, FaceDef>;
