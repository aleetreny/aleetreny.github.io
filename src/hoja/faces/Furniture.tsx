import { useId, type ReactNode } from 'react';
import { tx, type Lang, bi } from '../i18n';
import { entryBySlug } from '../content/model';
import { cellOf, type RectoFaceId } from '../sheet/ids';
import { FACE_GRID, INK, SHEET } from '../tokens';
import { SECTION_MARKS } from '../pictograms';
import type { Plate } from '../content/imposition';
import type { Card } from '../content/model';
import type { FaceProps } from './types';

export function ReadTitle({ slug, children, onRead }: {
  slug: string | undefined; children: ReactNode; onRead: FaceProps['onRead'];
}) {
  return slug && entryBySlug(slug)
    ? <button className="hf-read-title" type="button" data-nodrag onClick={() => onRead(slug)}>
        <span data-read-title={slug}>{children}</span>
      </button>
    : <span>{children}</span>;
}

export function Locator({ face }: { face: RectoFaceId }) {
  const { col, row } = cellOf(face);
  return <svg className="hf-locator" viewBox="0 0 48 32" fill="none" aria-hidden="true">
    <path d="M.5.5h47v31H.5zM12 .5v31M24 .5v31M36 .5v31M.5 8h47m-47 8h47m-47 8h47"
      stroke="currentColor" />
    <rect x={12 * col} y={8 * row} width="12" height="8" fill="currentColor" />
  </svg>;
}

export function RunningFoot({ plate, lang }: { plate: Plate; lang: Lang }) {
  return <footer className="hf-foot">
    <span><code>{plate.face}</code> {tx(plate.title, lang)}</span>
    <Locator face={plate.face} />
  </footer>;
}

export function PlateNumber({ order }: { order: number }) {
  return <div className="hf-numeral" aria-hidden="true">{String(order).padStart(2, '0')}</div>;
}

export function PlateHead({ plate, lang }: { plate: Plate; lang: Lang }) {
  const Symbol = SECTION_MARKS[plate.face];
  return <header className="hf-head">
    <div className="hf-heading-key"><Symbol size={12} /><code>{plate.face}</code></div>
    <h2>{tx(plate.title, lang)}</h2>
  </header>;
}

const b = FACE_GRID.baseline;
const w = SHEET.faceW;
const h = SHEET.faceH;
const total = SHEET.w;
const row2 = h + b * 18;
const row3 = h * 2 + b * 18;
const row4 = h * 3 + b * 18;

/** Register all cuts to one A0 origin; the panel clips the same drawing at each crease. */
export function CreaseGraphics({ face }: { face: RectoFaceId }) {
  const { col, row } = cellOf(face);
  return <svg className="hf-register" viewBox={`${col * w} ${row * h} ${w} ${h}`} aria-hidden="true">
    <g fill="none" stroke={INK.blue} strokeWidth=".35">
      <path d={`M${w * 2 + FACE_GRID.margin.left} ${b * 18}H${total - FACE_GRID.margin.right}`} />
      <path d={`M0 ${row2}H${total}`} />
      <path d={`M0 ${row3}H${total}m-6 -2.25v4.5M6 ${row3 - 2.25}v4.5`} />
      <path d={`M0 ${row4}H${w * 3 - 6}l6 -4.5 6 4.5H${total}`} />
    </g>
    <g fill={INK.blue}>
      <path d={`M${w * 3 - 6} ${b * 18 - .7}h12v1.4h-12z`} />
      <rect x={w * 2 - 6} y={row2 - 1.1} width="12" height="2.2" />
      <path d={`M${w - 6} ${row3}l6 -3 6 3-6 3z`} />
      <path d={`M${w * 2 - 7} ${row4 - 1.5}h14v3h-14z`} />
    </g>
  </svg>;
}

export function ContactLinks({ card, lang }: { card: Card; lang: Lang }) {
  return <ul className="hf-contact-links">
    {card.links?.map(([label, href]) => <li key={href}>
      <a href={href} target={href.startsWith('mailto:') ? undefined : '_blank'} rel="noreferrer" data-nodrag>
        {tx(label, lang)}
      </a>
    </li>)}
  </ul>;
}

const unavailable = bi('Imagen no disponible', 'Image unavailable');

export function EntryPhoto({ photo, lang, duotone = false }: {
  photo: { url: string; alt: string; caption: string }; lang: Lang; duotone?: boolean;
}) {
  const filter = useId();
  return <figure className={duotone ? 'hf-photo hf-photo--ink' : 'hf-photo hf-photo--print'}>
    {duotone && <svg className="hf-filter" width="0" height="0" aria-hidden="true">
      <filter id={filter} colorInterpolationFilters="sRGB">
        <feColorMatrix type="saturate" values="0" />
        <feComponentTransfer>
          <feFuncR type="table" tableValues=".0902 .0471 1" />
          <feFuncG type="table" tableValues=".1608 .2902 1" />
          <feFuncB type="table" tableValues=".3490 .9176 1" />
        </feComponentTransfer>
      </filter>
    </svg>}
    <img src={photo.url} alt={photo.alt || photo.caption} decoding="async" loading="lazy"
      style={duotone ? { filter: `url("#${filter}")` } : undefined}
      onError={(event) => { event.currentTarget.hidden = true; }} />
    <span className="hf-image-fallback">{tx(unavailable, lang)}</span>
    {photo.caption && <figcaption>{photo.caption}</figcaption>}
  </figure>;
}
