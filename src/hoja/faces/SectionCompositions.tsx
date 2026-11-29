import type { CSSProperties, ReactNode } from 'react';
import { cardsOnPlate, describeEntry, entriesForGroup, entryBySlug, photoOf } from '../content/model';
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

const photoSlugs: Partial<Record<Plate['face'], string>> = { B2: 'accenture', A3: 'hack-malaga' };

function Figure({ face, entries, lang }: { face: Plate['face']; entries: Entry[]; lang: Lang }) {
  const featured = photoSlugs[face];
  const entry = featured ? entryBySlug(featured) : entries.find(
    ({ blocks }) => blocks.some(({ type }) => type === 'image'),
  )?.source;
  const image = entry?.blocks.find(({ type }) => type === 'image');
  if (!entry || !image) return null;
  const photo = photoOf(image, lang);
  return <div className="hf-section-photo">
    <EntryPhoto photo={{ ...photo, alt: photo.alt || tx(entry.title, lang) }} lang={lang} duotone />
  </div>;
}

function Work({ entries, photo, onRead }: CompositionProps) {
  return <>
    <ol className="hf-transit">
      {entries.map((entry, index) => <li data-list-line key={entry.slug} data-interchange={index > 0 && entry.where !== entries[index - 1].where || undefined}>
        <p className="hf-station-time">{entry.when}</p>
        <Caption entry={entry} onRead={onRead} />
        <p className="hf-station-city">{entry.where}</p>
      </li>)}
    </ol>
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
        <tr><th scope="col">{tx(bi('Resultado', 'Result'), lang)}</th>
          <th scope="col">{tx(bi('Prueba', 'Event'), lang)}</th><th scope="col">{tx(bi('Sede / año', 'Venue / year'), lang)}</th></tr>
      </thead>
      <tbody>{entries.map((entry) => <tr data-list-line key={entry.slug}>
        <td className="hf-place">{tx(results[entry.slug], lang) || '—'}</td>
        <th scope="row"><Caption entry={entry} onRead={onRead} /></th>
        <td>{entry.where} · {entry.when}</td>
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
  const photo = <Figure face={plate.face} entries={entries} lang={lang} />;
  return <>
    <div className="hf-intro" data-board-card={card.id}>
      <h3>{tx(card.title, lang)}</h3>
      <p>{tx(card.subtitle, lang).trim()}</p>
    </div>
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
