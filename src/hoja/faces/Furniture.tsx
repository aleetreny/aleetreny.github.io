import type { ReactNode } from 'react';
import { tx, type Lang, bi } from '../i18n';
import { cardsOnPlate, entryBySlug } from '../content/model';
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

export function RunningFoot({ plate, lang }: { plate: Plate; lang: Lang }) {
  return <footer className="hf-foot">
    <span><code>{plate.face}</code> {tx(plate.title, lang)}</span>
    <span>Alejandro Treny Ortega</span>
  </footer>;
}

/** The folio, whole and inside the margin: this face's place in reading order. */
export function PlateNumber({ order }: { order: number }) {
  return <div className="hf-numeral" aria-hidden="true">
    <strong>{String(order).padStart(2, '0')}</strong><span>/16</span>
  </div>;
}

/** Plates with no board card of their own still get a heading in the same
 *  voice as the sections. */
const PLATE_INTROS: Partial<Record<Plate['face'], { title: ReturnType<typeof bi>; subtitle: ReturnType<typeof bi> }>> = {
  B1: {
    title: bi('Instrucciones de uso', 'Instructions for use'),
    subtitle: bi('Seis cosillas para no perderse por el papel.', 'Six little things so you don’t get lost in the paper.'),
  },
  A2: {
    title: bi('Becas para el máster', 'Master’s scholarships'),
    subtitle: bi('Dos fundaciones han apostado por mí para hacer el máster fuera.', 'Two foundations have backed me to do my master’s abroad.'),
  },
  B3: {
    title: bi('Mi propio proyecto', 'My own project'),
    subtitle: bi('Cuando ves un problema de cerca, toca intentar arreglarlo.', 'When you see a problem up close, you have to try and fix it.'),
  },
  A4: {
    title: bi('Cómo me comunico', 'How I get by'),
    subtitle: bi('Entre la familia y los viajes, algo se pega.', 'Between family and travelling, some of it rubs off.'),
  },
  C4: {
    title: bi('Mi podcast', 'My podcast'),
    subtitle: bi('Un verano entero hablando de filosofía y tecnología.', 'A whole summer talking philosophy and technology.'),
  },
  D4: {
    title: bi('Hablemos', 'Let’s talk'),
    subtitle: bi('Escríbeme, que contesto.', 'Drop me a line, I do reply.'),
  },
};

/** Running head: key, title and, on a section, the card's own introduction,
 *  all in one flow so nothing can sit on top of anything else. */
export function PlateHead({ plate, lang }: { plate: Plate; lang: Lang }) {
  const Symbol = SECTION_MARKS[plate.face];
  const [card] = plate.kind === 'section' ? cardsOnPlate(plate) : [];
  const own = PLATE_INTROS[plate.face];
  const heading = card ? tx(card.title, lang) : own && tx(own.title, lang);
  const subtitle = card ? tx(card.subtitle, lang).trim() : own && tx(own.subtitle, lang);
  return <header className="hf-head">
    <div className="hf-heading-key"><Symbol size={12} /><code>{plate.face}</code></div>
    <h2>{tx(plate.title, lang)}</h2>
    {heading && <div className="hf-intro" data-board-card={card?.id}>
      <h3>{heading}</h3>
      {subtitle && <p>{subtitle}</p>}
    </div>}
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

/** A photograph in its own colours, always whole: it is scaled into its
 *  frame, never cropped. */
export function EntryPhoto({ photo, lang }: {
  photo: { url: string; alt: string; caption: string }; lang: Lang;
}) {
  return <figure className="hf-photo">
    <img src={photo.url} alt={photo.alt || photo.caption} decoding="async" loading="lazy"
      onError={(event) => { event.currentTarget.hidden = true; }} />
    <span className="hf-image-fallback">{tx(unavailable, lang)}</span>
    {photo.caption && <figcaption>{photo.caption}</figcaption>}
  </figure>;
}
