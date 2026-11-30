import type { CSSProperties, ReactNode } from 'react';
import { cardsOnPlate, describeEntry, entriesForGroup, imageSource, photoOf } from '../content/model';
import type { Plate } from '../content/imposition';
import { bi, tx, type Lang } from '../i18n';
import { ExperimentGlyph, CabinetGlyph } from '../pictograms/Specimens';
import { ReadTitle } from './Furniture';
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
/** Entries whose photographs read best small, first; others follow. The
 *  telescope's night sky, for one, is a black square at band size. */
const PHOTO_FIRST: Partial<Record<Plate['face'], string[]>> = { B4: ['garden', 'genome', 'racket'] };
const isPhotograph = (url: string) => /\.(jpe?g|webp|heic)(\?|$)/i.test(url);

function PhotoRow({ face, entries, lang }: { face: Plate['face']; entries: Entry[]; lang: Lang }) {
  const wanted = PHOTO_ROW[face];
  if (!wanted) return null;
  const first = PHOTO_FIRST[face] ?? [];
  const ordered = [...entries].sort((a, b) => {
    const rank = (slug: string) => (first.includes(slug) ? first.indexOf(slug) : first.length);
    return rank(a.slug) - rank(b.slug);
  });
  const pictures = ordered.flatMap((entry) => entry.blocks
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

/** One drawn mark per research work, in the lab's line style. */
const RESEARCH_MARKS: Record<string, string> = {
  // An optimiser's path that cuts the corner of the loss landscape.
  'investigacion-atajos': 'M3 21V3h18 M3 21 21 3 M7 21q2-9 14-14',
  // A spiral galaxy and the arrow of a rotation.
  'investigacion-galaxias': 'M12 12m-2 0a2 2 0 1 0 4 0a4 4 0 1 0-8 0a6 6 0 1 0 12 0a8 8 0 1 0-16 0 M19 3l2 3-3.5.5',
  // Two point clouds of the same papers, from two embedding models.
  'investigacion-articulo': 'M4 6h.1M7 4h.1M6 9h.1M9 7h.1M15 15h.1M18 13h.1M17 18h.1M20 16h.1 M10 10l4 4m0-3v3h-3',
  // A map of science: fields as nodes, citations as edges.
  'mapping-science': 'M5 6m-2 0a2 2 0 1 0 4 0a2 2 0 1 0-4 0 M18 5m-2 0a2 2 0 1 0 4 0a2 2 0 1 0-4 0 M12 13m-2 0a2 2 0 1 0 4 0a2 2 0 1 0-4 0 M6 19m-2 0a2 2 0 1 0 4 0a2 2 0 1 0-4 0 M19 19m-2 0a2 2 0 1 0 4 0a2 2 0 1 0-4 0 M7 7l3.5 4.5M16.5 6.5 13.5 11.5M10.5 14.5 7.5 17.5M13.5 14.5l4 3',
  // Wages under a poverty line.
  'investigacion-ade': 'M4 21V13M9 21V9M14 21V15M19 21V7 M2 12h20',
  // A public building and a processor.
  'investigacion-economia': 'M3 9 12 3l9 6 M5 9v10M9.5 9v10M14.5 9v10M19 9v10 M3 21h18',
};

function ResearchGlyph({ slug }: { slug: string }) {
  const path = RESEARCH_MARKS[slug] ?? 'M4 4h16v16H4z';
  return <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
    <path d={path} />
  </svg>;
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

function Research({ entries, onRead }: CompositionProps) {
  return <>
    <ol className="hf-bibliography">
      {entries.map((entry, index) => <li data-list-line key={entry.slug}>
        <div className="hf-specimen-glyph"><ResearchGlyph slug={entry.slug} /><code>[{index + 1}]</code></div>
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

// One spelling per field, whatever the dossier says.
const FIELDS: Record<string, string> = {
  ml: 'Machine learning', 'machine learning': 'Machine learning',
  'computer vision': 'Computer vision', 'computer visión': 'Computer vision',
};
const sentenceCase = (text: string) => {
  const known = FIELDS[text.trim().toLowerCase()];
  if (known) return known;
  return text === text.toUpperCase() ? text.charAt(0) + text.slice(1).toLowerCase() : text;
};

function Projects({ entries, onRead, lang }: CompositionProps) {
  return <table className="hf-parts">
    <thead>
      <tr><th scope="col">ID</th><th scope="col">{tx(bi('Repositorio', 'Repository'), lang)}</th>
        <th scope="col">{tx(bi('Área / año', 'Field / year'), lang)}</th></tr>
    </thead>
    <tbody>{entries.map((entry, index) => <tr data-list-line key={entry.slug}>
      <td><code>{String(index + 1).padStart(2, '0')}</code></td>
      <th scope="row"><Caption entry={entry} onRead={onRead} /></th>
      <td>{sentenceCase(entry.where)}<br />{entry.when}</td>
    </tr>)}</tbody>
  </table>;
}

// Results named in the corresponding dossier. A dash denotes an unspecified rank.
// Placings as each dossier tells them. `rank` 1 is a win; no entry means the
// dossier names no placing.
type Result = { label: ReturnType<typeof bi>; rank: 1 | 2 | 3 | 'final' | 'other' };
const results: Record<string, Result> = {
  'le-chonk-mistral-vibe-hackathon': { label: bi('1.º · +70 equipos', '1st · 70+ teams'), rank: 1 },
  'g-research-quant-challenge': { label: bi('1.º · +50 equipos', '1st · 50+ teams'), rank: 1 },
  'google-deepmind-hackathon': { label: bi('1.º', '1st'), rank: 1 },
  'nvidia-and-spacex-hackathon': { label: bi('Finalista · +150 equipos', 'Finalist · 150+ teams'), rank: 'final' },
  'fc-barcelona-more-than-a-hack': { label: bi('23.º de +760', '23rd of 760+'), rank: 'other' },
  'hackathon-de-cabify': { label: bi('Finalista', 'Finalist'), rank: 'final' },
  'hack-malaga': { label: bi('2.º', '2nd'), rank: 2 },
  'hack-accenture': { label: bi('Finalista', 'Finalist'), rank: 'final' },
  'hack-diputacion': { label: bi('Finalista', 'Finalist'), rank: 'final' },
  'photo-prize': { label: bi('2.º y 3.º', '2nd and 3rd'), rank: 2 },
  'mvp-hidro': { label: bi('2.º', '2nd'), rank: 2 },
};

/** The honours, counted from the placings above. */
function Honours({ lang }: { lang: Lang }) {
  const values = Object.values(results);
  const count = (rank: Result['rank']) => values.filter((result) => result.rank === rank).length;
  const rows: [number, ReturnType<typeof bi>][] = [
    [count(1), bi('primeros premios', 'first prizes')],
    [count(2), bi('segundos puestos', 'second places')],
    [count('final'), bi('finales', 'finals')],
  ];
  return <dl className="hf-honours" data-list-line>
    {rows.map(([n, label]) => <div key={label.en}><dd>{n}</dd><dt>{tx(label, lang)}</dt></div>)}
  </dl>;
}

function Competitions({ entries, photo, onRead, lang }: CompositionProps) {
  return <>
    <Honours lang={lang} />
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
              {results[entry.slug] && <span className="hf-place" data-rank={results[entry.slug].rank}>{tx(results[entry.slug].label, lang)}</span>}
            </h3>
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
  'jornadas-de-economia-industrial': bi('3 días', '3 days'),
  'startup-summit': bi('3 días', '3 days'),
  tedx: bi('3 días', '3 days'),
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
  const photo = <PhotoRow face={plate.face} entries={entries} lang={lang} />;
  return <>
    <div className="hf-plate-body hf-section">
      <Composition entries={entries} photo={photo} lang={lang} onRead={onRead} />
      {card.intro && <p className="hf-drawer-note">{tx(card.intro, lang)}</p>}
      {card.footer && !Array.isArray(card.footer) && <p className="hf-drawer-note">{tx(card.footer, lang)}</p>}
      {card.footerLink && <p className="hf-drawer-note">
        <a href={card.footerLink[1]} target="_blank" rel="noreferrer" data-nodrag>{tx(card.footerLink[0], lang).replace(/\s*[→↗]\s*$/, '')} ↗</a>
      </p>}
    </div>
  </>;
}
