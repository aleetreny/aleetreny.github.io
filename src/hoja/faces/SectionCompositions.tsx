import type { CSSProperties, ReactNode } from 'react';
import { cardsOnPlate, describeEntry, entriesForGroup, imageSource, photoOf } from '../content/model';
import type { Plate } from '../content/imposition';
import { bi, tx, type Lang } from '../i18n';
import { ExperimentGlyph, CabinetGlyph } from '../pictograms/Specimens';
import { EntryPhoto, ReadTitle } from './Furniture';
import type { FaceProps } from './types';

type Entry = ReturnType<typeof describeEntry>;
type SectionProps = FaceProps & { plate: Plate };
type CompositionProps = Pick<FaceProps, 'lang' | 'onRead'> & { entries: Entry[]; photo: ReactNode };

function Caption({ entry, onRead }: { entry: Entry; onRead: FaceProps['onRead'] }) {
  return <div className="hf-caption">
    <h3><ReadTitle slug={entry.slug} onRead={onRead}>{entry.title}</ReadTitle></h3>
    {entry.summary && <p>{entry.summary}</p>}
  </div>;
}

/** How many photographs fill the bottom row of each face. The row always
 *  spans the full measure in equal 4:3 frames, so it reads as one band. */
const PHOTO_ROW: Partial<Record<Plate['face'], number>> = { B2: 3, C1: 2, A3: 4, C3: 3, D3: 3, B4: 3 };
const isPhotograph = (url: string) => /\.(jpe?g|webp|heic)(\?|$)/i.test(url);

function PhotoRow({ face, entries, lang }: { face: Plate['face']; entries: Entry[]; lang: Lang }) {
  const wanted = PHOTO_ROW[face];
  if (!wanted) return null;
  const pictures = entries.flatMap((entry) => entry.blocks
    .filter((block) => block.type === 'image')
    .map((block) => ({ ...photoOf(block, lang), slug: entry.slug, title: entry.title }))
    .filter(({ url }) => isPhotograph(url))
    .slice(0, 1));
  const shown = pictures.slice(0, wanted);
  if (shown.length === 0) return null;
  return <div className="hf-photo-row" style={{ '--n': shown.length } as CSSProperties}>
    {shown.map((picture) => <figure key={picture.url}>
      <span className="hf-photo-frame">
        <img src={imageSource(picture.url, 'small')} alt={picture.alt || picture.caption || picture.title}
          loading="lazy" decoding="async" onError={(event) => { event.currentTarget.hidden = true; }} />
      </span>
      <figcaption>{picture.caption || picture.title}</figcaption>
    </figure>)}
  </div>;
}

/** D1 keeps a single figure, shown whole: a plot, not a photograph. */
function Figure({ entries, lang }: { entries: Entry[]; lang: Lang }) {
  const entry = entries.find(({ blocks }) => blocks.some(({ type }) => type === 'image'))?.source;
  const image = entry?.blocks.find(({ type }) => type === 'image');
  if (!entry || !image) return null;
  const photo = photoOf(image, lang);
  return <div className="hf-section-photo">
    <EntryPhoto photo={{ ...photo, url: imageSource(photo.url, 'small'), alt: photo.alt || tx(entry.title, lang) }} lang={lang} />
  </div>;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Months since year 0 for "Nov 2025 → Sep 2026" (the English sidecar). */
function spanOf(entry: Entry) {
  const match = tx(entry.source.metadata.when, 'en').match(/(\w{3})\w* (\d{4})\s*(?:→|-|–)\s*(\w{3})\w* (\d{4})/);
  if (!match) return undefined;
  const month = (name: string, year: string) => Number(year) * 12 + Math.max(0, MONTHS.indexOf(name));
  return { start: month(match[1], match[2]), end: month(match[3], match[4]) + 1 };
}

/** Work as a time ruler: each job a bar as long as it lasted, side by side
 *  when two ran at once, the most recent at the top. */
function Work({ entries, photo, onRead }: CompositionProps) {
  const jobs = entries.flatMap((entry) => {
    const span = spanOf(entry);
    return span ? [{ entry, ...span }] : [];
  }).sort((a, b) => b.end - a.end);
  const top = Math.max(...jobs.map(({ end }) => end));
  const bottom = Math.min(...jobs.map(({ start }) => start));
  const lanes: number[] = [];
  const placed = jobs.map((job) => {
    let lane = lanes.findIndex((free) => free >= job.end);
    if (lane < 0) lane = lanes.length;
    lanes[lane] = job.start;
    return { ...job, lane };
  });
  const at = (month: number) => `${((top - month) / (top - bottom)) * 100}%`;
  const years = Array.from({ length: Math.floor((top - 1) / 12) - Math.ceil(bottom / 12) + 1 }, (_, i) => Math.ceil(bottom / 12) + i);
  const ticks = Array.from({ length: top - bottom + 1 }, (_, i) => bottom + i);
  return <>
    <div className="hf-ruler">
      <div className="hf-ruler-scale" aria-hidden="true">
        {ticks.map((month) => <i key={month} style={{ top: at(month) }} data-year={month % 12 === 0 ? '' : undefined} />)}
        {years.map((year) => <code key={year} style={{ top: at(year * 12) }}>{year}</code>)}
      </div>
      <ol className="hf-ruler-jobs">
        {placed.map(({ entry, start, end, lane }) => <li key={entry.slug} data-list-line
          style={{ '--from': at(end), '--to': at(start), '--lane': lane } as CSSProperties}>
          <i className="hf-ruler-bar" aria-hidden="true" />
          <div className="hf-ruler-label">
            <p className="hf-entry-meta">{entry.when} · <strong>{entry.where}</strong></p>
            <Caption entry={entry} onRead={onRead} />
          </div>
        </li>)}
      </ol>
    </div>
    {photo}
  </>;
}

const firstYear = 2020;
const years = Array.from({ length: 8 }, (_, i) => firstYear + i);
const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function datePosition(month: string, year: string) {
  return ((Number(year) - firstYear) * 12 + months.indexOf(month)) / 96 * 100;
}

function StudyBar({ entry }: { entry: Entry }) {
  const dates = tx(entry.source.metadata.when, 'en').match(/(\w{3}) (\d{4})\s*→\s*(\w{3}) (\d{4})/);
  if (!dates) return null;
  const start = datePosition(dates[1], dates[2]);
  const end = datePosition(dates[3], dates[4]);
  return <div className="hf-study-track" aria-hidden="true">
    <i style={{ '--study-start': `${start}%`, '--study-span': `${end - start}%` } as CSSProperties} />
  </div>;
}

function Studies({ entries, photo, onRead }: CompositionProps) {
  return <>
    <div className="hf-year-scale" aria-hidden="true">{years.map((year) => <code key={year}>{year}</code>)}</div>
    <ol className="hf-study-spans">
      {[...entries].reverse().map((entry) => <li data-list-line key={entry.slug}>
        <StudyBar entry={entry} />
        <div className="hf-study-label"><Caption entry={entry} onRead={onRead} />
          <p>{entry.when}<br />{entry.where}</p></div>
      </li>)}
    </ol>
    {photo}
  </>;
}

function Research({ entries, photo, onRead }: CompositionProps) {
  return <>
    {photo}
    <ol className="hf-bibliography">
      {entries.map((entry, index) => <li data-list-line key={entry.slug}>
        <code>[{index + 1}]</code>
        <Caption entry={entry} onRead={onRead} />
        <p className="hf-entry-meta">{entry.when}<br />{entry.where}</p>
      </li>)}
    </ol>
  </>;
}

function Lab({ entries, onRead }: CompositionProps) {
  return <ol className="hf-specimen-grid">
    {entries.map((entry, index) => <li data-list-line key={entry.slug}>
      <div className="hf-specimen-glyph">
        <ExperimentGlyph slug={entry.slug} />
        <code>{String(index + 1).padStart(2, '0')}</code>
      </div>
      <Caption entry={entry} onRead={onRead} />
      <p className="hf-entry-meta">{entry.where} · {entry.when}</p>
    </li>)}
  </ol>;
}

function Projects({ entries, onRead, lang }: CompositionProps) {
  return <table className="hf-parts">
    <thead>
      <tr><th scope="col">ID</th><th scope="col">{tx(bi('Repositorio', 'Repository'), lang)}</th>
        <th scope="col">{tx(bi('Área / año', 'Field / year'), lang)}</th></tr>
    </thead>
    <tbody>{entries.map((entry, index) => <tr data-list-line key={entry.slug}>
      <td><code>{String(index + 1).padStart(2, '0')}</code></td>
      <th scope="row"><Caption entry={entry} onRead={onRead} /></th>
      <td>{entry.where}<br />{entry.when}</td>
    </tr>)}</tbody>
  </table>;
}

// Results named in the corresponding dossier. A dash denotes an unspecified rank.
const results: Record<string, ReturnType<typeof bi>> = {
  'hackathon-de-cabify': bi('Finalista', 'Finalist'),
  'hack-malaga': bi('2.º', '2nd'),
  'hack-accenture': bi('Finalista', 'Finalist'),
  'hack-diputacion': bi('Finalista', 'Finalist'),
  'photo-prize': bi('2.º / 3.º', '2nd / 3rd'),
  'mvp-hidro': bi('2.º', '2nd'),
};

function Competitions({ entries, photo, onRead, lang }: CompositionProps) {
  return <>
    <table className="hf-results">
      <thead>
        <tr><th scope="col">{tx(bi('Año', 'Year'), lang)}</th>
          <th scope="col">{tx(bi('Prueba', 'Event'), lang)}</th><th scope="col">{tx(bi('Sede', 'Venue'), lang)}</th></tr>
      </thead>
      <tbody>{entries.map((entry) => <tr data-list-line key={entry.slug}>
        <td className="hf-year">{entry.when}</td>
        <th scope="row">
          <div className="hf-caption">
            <h3>
              <ReadTitle slug={entry.slug} onRead={onRead}>{entry.title}</ReadTitle>
              {results[entry.slug] && <span className="hf-place">{tx(results[entry.slug], lang)}</span>}
            </h3>
            {entry.summary && <p>{entry.summary}</p>}
          </div>
        </th>
        <td>{entry.where}</td>
      </tr>)}</tbody>
    </table>
    {photo}
  </>;
}

// The source gives spans for these placements, without a count of hours worked.
const volunteeringSpans: Record<string, ReturnType<typeof bi>> = {
  alda: bi('3 meses', '3 months'),
  eye2025: bi('1 semana', '1 week'),
  'small-vol': bi('2 semanas', '2 weeks'),
};

function Volunteering({ entries, photo, onRead, lang }: CompositionProps) {
  return <>
    <table className="hf-ledger">
      <thead>
        <tr><th scope="col">{tx(bi('Lugar / año', 'Place / year'), lang)}</th>
          <th scope="col">{tx(bi('Actividad', 'Activity'), lang)}</th><th scope="col">{tx(bi('Duración', 'Duration'), lang)}</th></tr>
      </thead>
      <tbody>{entries.map((entry) => <tr data-list-line key={entry.slug}>
        <td><strong>{entry.where}</strong><br />{entry.when}</td>
        <th scope="row"><Caption entry={entry} onRead={onRead} /></th>
        <td className="hf-ledger-time">{tx(volunteeringSpans[entry.slug], lang) || '—'}</td>
      </tr>)}</tbody>
    </table>
    {photo}
  </>;
}

function Mobility({ entries, photo, onRead, lang }: CompositionProps) {
  const routes = [...entries].reverse();
  return <>
    <figure className="hf-route">
      <svg viewBox="0 0 184 61" preserveAspectRatio="none" aria-hidden="true">
        <path d="M6 54H184" />
        {routes.map((entry, i) => {
          const x = (i + .5) * 46;
          return <g key={entry.slug}>
            <path d={`M6 54C6 ${5 + i * 3} ${x} ${2 + i * 3} ${x} 54`} />
            <circle cx={x} cy="54" r="1.5" />
          </g>;
        })}
        <circle cx="6" cy="54" r="2.4" />
      </svg>
      <figcaption>{tx(bi('Desde Málaga', 'From Málaga'), lang)}</figcaption>
    </figure>
    <ol className="hf-route-labels">
      {routes.map((entry) => <li key={entry.slug} data-list-line>
        <p className="hf-route-place">{entry.where.split(',')[0]}</p>
        <p className="hf-entry-meta">{entry.where.split(',')[1]?.trim()} · {entry.when}</p>
        <Caption entry={entry} onRead={onRead} />
      </li>)}
    </ol>
    {photo}
  </>;
}

function Cabinet({ entries, photo, onRead }: CompositionProps) {
  return <div className="hf-cabinet">
    <ol>{entries.map((entry) => <li data-list-line key={entry.slug}>
      <CabinetGlyph slug={entry.slug} /><Caption entry={entry} onRead={onRead} />
      {(entry.when || entry.where) && <p className="hf-entry-meta">{[entry.when, entry.where].filter(Boolean).join(' · ')}</p>}
    </li>)}</ol>
    {photo}
  </div>;
}

const compositions = {
  B2: Work, C1: Studies, D1: Research, C2: Lab, D2: Projects, A3: Competitions, C3: Volunteering, D3: Mobility, B4: Cabinet,
} as const;

export function SectionPlate({ plate, lang, onRead }: SectionProps) {
  const [card] = cardsOnPlate(plate);
  const entries = entriesForGroup(plate.group!).map((entry) => describeEntry(entry, lang));
  const Composition = compositions[plate.face as keyof typeof compositions];
  const photo = plate.face === 'D1'
    ? <Figure entries={entries} lang={lang} />
    : <PhotoRow face={plate.face} entries={entries} lang={lang} />;
  return <>
    <div className="hf-plate-body hf-section">
      <Composition entries={entries} photo={photo} lang={lang} onRead={onRead} />
      {card.intro && <p className="hf-drawer-note">{tx(card.intro, lang)}</p>}
      {card.footer && !Array.isArray(card.footer) && <p className="hf-drawer-note">{tx(card.footer, lang)}</p>}
      {card.footerLink && <p className="hf-drawer-note">
        <a href={card.footerLink[1]} target="_blank" rel="noreferrer" data-nodrag>{tx(card.footerLink[0], lang)} ↗</a>
      </p>}
    </div>
  </>;
}
