import { useState, type CSSProperties, type ReactNode } from 'react';
import { plateOf, type Plate } from '../content/imposition';
import {
  cardById, cardsOnPlate, describeEntry, entriesForGroup, entryBySlug, imageSource, marginalia, photoOf, type Card,
} from '../content/model';
import { AWARDS, ownerIdentity, PLAYHEAD, WAVE } from '../faces/Plates';
import {
  COMPETITION_RESULTS, isPhotograph, PHOTO_FIRST, PHOTO_ROW, RESEARCH_MARKS, sentenceCase, spanOf, volunteeringSpans,
} from '../faces/SectionCompositions';
import { bi, tx, type Bi, type Lang } from '../i18n';
import { Arrow, Podcast as PodcastMark, SECTION_MARKS } from '../pictograms';
import { CabinetGlyph, ExperimentGlyph } from '../pictograms/Specimens';
import { RECTO_FACES, type RectoFaceId } from '../sheet/ids';
import type { Light } from '../table/types';
import { INK, PAPER as SHEET_PAPER, SHEET, TINT } from '../tokens';
import { FACE_GRAFFITI, NOTE_FACES } from '../uv/recipes';
import { PhoneSplitFlap } from './PhoneSplitFlap';
import { PHONE_TOUR } from './tour';

type Entry = ReturnType<typeof describeEntry>;

export type PhoneFaceProps = {
  face: RectoFaceId;
  order: number;
  lang: Lang;
  light: Light;
  reduced: boolean;
  onRead: (face: RectoFaceId, slug: string) => void;
  onGo: (path: string) => void;
  onOpenIndex: () => void;
};

function Chevron() {
  return (
    <svg className="pm-chevron" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" fill="none">
      <path d="M6 3.5 10.5 8 6 12.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="square" />
    </svg>
  );
}

/** Pulls up to two witty night-shift quips from the desktop UV recipes so UV
 *  mode on phone carries the exact same self-roast voice without overlapping text. */
function uvQuipsFor(face: RectoFaceId, lang: Lang): string[] {
  const pieces = FACE_GRAFFITI[face] ?? [];
  const hand = pieces
    .filter((piece): piece is Extract<typeof piece, { kind: 'tag' }> =>
      piece.kind === 'tag' && piece.font !== 'stencil' && piece.font !== 'sign' && !piece.id.endsWith('-bay'))
    .map((piece) => tx(piece.text, lang).replace(/\n/g, ' ').replace(/^[←→↓]\s*|\s*[←→↓]$/g, '').trim())
    .filter((text) => text.length > 2 && text.length <= 36);
  const unique = [...new Set(hand)];
  return unique.slice(0, 2);
}

function UvMarginBlock({ face, lang, light }: { face: RectoFaceId; lang: Lang; light: Light }) {
  if (light !== 'uv') return null;
  const noteIdx = NOTE_FACES.indexOf(face);
  const note = noteIdx >= 0 ? marginalia[noteIdx] : undefined;
  const quips = uvQuipsFor(face, lang);
  if (!note && quips.length === 0) return null;
  return (
    <aside className="pm-uv-note" aria-label={tx(bi('Notas con tinta invisible', 'Invisible-ink notes'), lang)}>
      <span className="pm-uv-stamp">
        {tx(bi(`PUESTO ${face} · TINTA UV`, `BAY ${face} · UV INK`), lang)}
      </span>
      {note && <p className="pm-uv-hand">{tx(note.text, lang)}</p>}
      {quips.length > 0 && (
        <ul className="pm-uv-quips">
          {quips.map((quip) => <li key={quip}>{quip}</li>)}
        </ul>
      )}
    </aside>
  );
}

function PageHeader({
  plate, order, lang,
}: { plate: Plate; order: number; lang: Lang }) {
  const Symbol = SECTION_MARKS[plate.face];
  const [card] = plate.kind === 'section' ? cardsOnPlate(plate) : [];
  const subtitle = card && tx(card.subtitle, lang).trim();
  const cardTitle = card && tx(card.title, lang).trim();
  const plateTitle = tx(plate.title, lang).trim();
  return (
    <header className="pm-face-head">
      <div className="pm-face-meta">
        <span className="pm-face-key">
          <Symbol size={4.5} />
          <code>{plate.face}</code>
        </span>
        <span className="pm-face-folio" aria-label={`${order} / ${PHONE_TOUR.length}`}>
          <strong>{String(order).padStart(2, '0')}</strong>
          <small>/{PHONE_TOUR.length}</small>
        </span>
      </div>
      <h1>{plateTitle}</h1>
      {card && (
        <div className="pm-face-intro">
          {cardTitle && !cardTitle.toLowerCase().startsWith(plateTitle.toLowerCase()) && <h2>{cardTitle}</h2>}
          {subtitle && <p>{subtitle}</p>}
        </div>
      )}
    </header>
  );
}

function PhotoStrip({
  face, entries, lang, onRead,
}: { face: RectoFaceId; entries: Entry[]; lang: Lang; onRead: (slug: string) => void }) {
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
  return (
    <section className="pm-photos" aria-label={tx(bi('Fotografías', 'Photographs'), lang)}>
      <div className="pm-photos-head">
        <span>{tx(bi('Fotografías', 'Photographs'), lang)}</span>
        {shown.length > 1 && <code>{tx(bi('Desliza →', 'Swipe →'), lang)}</code>}
      </div>
      <div className="pm-photo-strip" data-phone-hscroll="">
        {shown.map((picture) => (
          <button
            key={picture.url}
            type="button"
            className="pm-photo-card"
            onClick={() => onRead(picture.slug)}
          >
            <span className="pm-photo-frame">
              <img
                src={imageSource(picture.url, 'small')}
                alt={picture.alt || picture.caption || picture.title}
                loading="lazy"
                decoding="async"
                onError={(event) => { event.currentTarget.hidden = true; }}
              />
            </span>
            <span className="pm-photo-cap">{picture.caption || picture.title}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

/* ---------------------------------------------------------------- A1 Cover */
function PhoneCover({
  lang, light, reduced, onGo, onOpenIndex,
}: Pick<PhoneFaceProps, 'lang' | 'light' | 'reduced' | 'onGo' | 'onOpenIndex'>) {
  const hero = cardById('hero')!;
  return (
    <div className="pm-cover">
      <div className="pm-cover-mast">
        <span>{tx(bi('Carta de presentación', 'Cover letter'), lang)}</span>
        <span className="pm-face-folio" aria-hidden="true">
          <strong>01</strong>
          <small>/{PHONE_TOUR.length}</small>
        </span>
      </div>
      <h1 className="pm-cover-name">{tx(hero.name, lang)}</h1>
      <p className="pm-cover-id">{ownerIdentity(hero, lang)}</p>
      {hero.intro && <p className="pm-cover-intro">{tx(hero.intro, lang)}</p>}

      <PhoneSplitFlap lang={lang} light={light} reduced={reduced} />

      <div className="pm-cover-actions">
        <button type="button" className="pm-btn pm-btn--primary" onClick={() => onGo('/B1')}>
          <span>{tx(bi('Empezar recorrido', 'Start the tour'), lang)}</span>
          <Arrow size={4.5} ink="#ffffff" />
        </button>
        <button type="button" className="pm-btn pm-btn--outline" onClick={onOpenIndex}>
          {tx(bi('Índice', 'Index'), lang)} <code>{PHONE_TOUR.length}</code>
        </button>
      </div>

      <UvMarginBlock face="A1" lang={lang} light={light} />

      <nav className="pm-fold-map" aria-label={tx(bi('Mapa de la hoja A0', 'A0 sheet map'), lang)}>
        <div className="pm-fold-map-head">
          <span>{tx(bi('La hoja · 16 paneles', 'The sheet · 16 panels'), lang)}</span>
          <code>{SHEET.w} × {SHEET.h} mm</code>
        </div>
        <ol className="pm-fold-grid">
          {RECTO_FACES.map((id) => (
            <li key={id}>
              <button
                type="button"
                aria-current={id === 'A1' ? 'page' : undefined}
                onClick={() => onGo(id === 'A1' ? '/' : `/${id}`)}
              >
                <code>{id}</code>
                <span>{tx(plateOf(id)?.title, lang)}</span>
              </button>
            </li>
          ))}
        </ol>
      </nav>
    </div>
  );
}

/* ----------------------------------------------------------- B1 Phone Guide */
const PHONE_GUIDE: { mark: ReactNode; title: Bi; text: Bi }[] = [
  {
    mark: (
      <>
        <rect x="14" y="6" width="24" height="36" rx="3" />
        <path d="M46 24h24m-6-6 6 6-6 6" stroke={INK.navy} />
        <rect x="78" y="6" width="24" height="36" rx="3" strokeDasharray="3 2" />
      </>
    ),
    title: bi('Desliza o pulsa →', 'Swipe or tap →'),
    text: bi(
      'Una página por pantalla: 16 caras del anverso y 3 capítulos de «Lo demás».',
      'One page per screen: 16 front pages and 3 chapters of “The rest”.',
    ),
  },
  {
    mark: (
      <>
        <rect x="16" y="6" width="32" height="36" rx="2" />
        <path d="M22 15h20M22 22h14" />
        <rect x="20" y="27" width="24" height="7" fill={INK.lime} stroke={INK.navy} />
        <path d="M54 24h16m-5-5 5 5-5 5" stroke={INK.navy} />
        <rect x="76" y="4" width="24" height="40" rx="2" stroke={INK.navy} />
      </>
    ),
    title: bi('Cada título se abre', 'Every title opens'),
    text: bi(
      'Pulsa cualquier entrada para leer su historia completa a pantalla completa.',
      'Tap any entry to read its full dossier in a full-screen sheet.',
    ),
  },
  {
    mark: (
      <>
        <rect x="18" y="8" width="18" height="14" />
        <rect x="42" y="8" width="18" height="14" fill={INK.lime} stroke={INK.navy} />
        <rect x="66" y="8" width="18" height="14" />
        <rect x="18" y="26" width="18" height="14" />
        <rect x="42" y="26" width="18" height="14" />
        <rect x="66" y="26" width="18" height="14" />
      </>
    ),
    title: bi('Salta desde el índice', 'Jump with the index'),
    text: bi(
      'Pulsa el nombre de la página abajo para ir directo a cualquier sección.',
      'Tap the page indicator at the bottom to jump straight to any section.',
    ),
  },
  {
    mark: (
      <>
        <rect x="38" y="8" width="38" height="32" rx="3" fill={INK.navy} />
        <path d="M46 21h22M46 27h16" stroke={INK.lime} strokeWidth="2" />
        <path d="M57 2v3M82 24h5M27 24h5M75 10l4-4M39 10l-4-4" stroke={INK.lime} />
      </>
    ),
    title: bi('Enciende la luz UV', 'Switch on the UV light'),
    text: bi(
      'Hay notas escritas en tinta invisible repartidas por toda la hoja. Pulsa UV arriba.',
      'Invisible-ink notes are hidden across the sheet. Tap UV at the top.',
    ),
  },
  {
    mark: (
      <>
        <rect x="24" y="6" width="28" height="36" />
        <rect x="58" y="6" width="28" height="36" />
        <path d="M30 15h16M30 21h12M64 15h16M64 21h12" />
        <path d="M94 14v18m-5-5 5 5 5-5" stroke={INK.navy} />
      </>
    ),
    title: bi('El CV, siempre a mano', 'The CV, always at hand'),
    text: bi(
      'Botón CV arriba a la derecha: dos páginas y el PDF listo para descargar.',
      'CV button top right: two pages and the PDF ready to download.',
    ),
  },
];

function PhoneGuide({ lang }: { lang: Lang }) {
  return (
    <div className="pm-guide">
      <blockquote className="pm-guide-quote">
        {tx(bi(
          'Este tablón es un recorrido por mi vida, tanto profesional como personal. Es un enfoque diferente a los textos de LinkedIn ultradepurados: aquí prima la transparencia :)',
          'This board is a journey through my life, both professional and personal. It takes a different approach to the ultra-polished LinkedIn posts: here, transparency comes first :)',
        ), lang)}
      </blockquote>
      <ol className="pm-guide-list">
        {PHONE_GUIDE.map((step, i) => (
          <li key={step.title.es} className="pm-guide-item">
            <svg className="pm-guide-svg" viewBox="0 0 114 48" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5">
              {step.mark}
            </svg>
            <div className="pm-guide-copy">
              <h3><code>{String(i + 1).padStart(2, '0')}</code> {tx(step.title, lang)}</h3>
              <p>{tx(step.text, lang)}</p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

/* --------------------------------------------------------- A2 Scholarships */
const cardAmount = (card: Card) => Number(tx(card.barCaption, 'en').replace(/[^\d]/g, '')) || 0;

function PhoneScholarships({ plate, lang, onRead }: { plate: Plate; lang: Lang; onRead: (slug: string) => void }) {
  const letters = cardsOnPlate(plate);
  const total = letters.reduce((sum, card) => sum + cardAmount(card), 0);
  const money = (value: number) => new Intl.NumberFormat(lang === 'es' ? 'es-ES' : 'en-GB', {
    style: 'currency', currency: 'EUR', maximumFractionDigits: 0,
  }).format(value);

  return (
    <div className="pm-scholarships">
      <div className="pm-total-banner">
        <span>{tx(bi(`${letters.length} becas de posgrado`, `${letters.length} postgraduate scholarships`), lang)}</span>
        <strong>{money(total)}</strong>
      </div>
      <div className="pm-card-stack">
        {letters.map((card) => {
          const award = AWARDS[card.id];
          const canOpen = Boolean(card.open && entryBySlug(card.open));
          return (
            <article key={card.id} className="pm-award-card">
              <div className="pm-award-top">
                {award && <img className="pm-award-logo" src={award.logo} alt={tx(card.title, lang)} />}
                <code className="pm-pill">{award?.year ?? tx(card.note, lang)}</code>
              </div>
              <p className="pm-award-amount">{money(cardAmount(card))}</p>
              <h3>
                {canOpen ? (
                  <button type="button" className="pm-title-btn" onClick={() => onRead(card.open!)}>
                    <span>{tx(card.title, lang)}</span>
                    <Chevron />
                  </button>
                ) : tx(card.title, lang)}
              </h3>
              <p className="pm-award-prog">{award ? tx(award.programme, lang) : tx(card.label, lang)}</p>
              <p className="pm-award-body">{award ? tx(award.line, lang) : tx(card.blurb, lang)}</p>
            </article>
          );
        })}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------ B2 Work Ruler */
function PhoneWork({ entries, lang, onRead, photo }: {
  entries: Entry[]; lang: Lang; onRead: (slug: string) => void; photo: ReactNode;
}) {
  const jobs = entries.flatMap((entry) => {
    const span = spanOf(entry);
    return span ? [{ entry, ...span }] : [];
  }).sort((a, b) => b.end - a.end);

  const lanes: number[] = [];
  const placed = jobs.map((job) => {
    let lane = lanes.findIndex((free) => free >= job.end);
    if (lane < 0) lane = lanes.length;
    lanes[lane] = job.start;
    const overlapsOther = jobs.some((other) => other !== job && other.start < job.end && job.start < other.end);
    const monthsCount = Math.max(1, job.end - job.start);
    return { ...job, lane, overlapsOther, monthsCount };
  });

  return (
    <>
      <ol className="pm-work-ruler">
        {placed.map(({ entry, lane, overlapsOther, monthsCount }) => (
          <li key={entry.slug} className="pm-work-item" data-lane={lane}>
            <div className="pm-work-rail" aria-hidden="true">
              <span className="pm-work-node" />
              <span className="pm-work-line" />
            </div>
            <button type="button" className="pm-entry-card pm-entry-card--work" onClick={() => onRead(entry.slug)}>
              <div className="pm-entry-top">
                <span className="pm-meta-line">{entry.when} · <strong>{entry.where}</strong></span>
                <span className="pm-work-badges">
                  <code className="pm-pill pm-pill--subtle">{monthsCount} {tx(bi('m', 'mo'), lang)}</code>
                  {overlapsOther && (
                    <code className="pm-pill pm-pill--accent">{tx(bi('En paralelo', 'Parallel'), lang)}</code>
                  )}
                </span>
              </div>
              <div className="pm-entry-title-row">
                <h3>{entry.title}</h3>
                <Chevron />
              </div>
              {entry.summary && <p className="pm-entry-summary">{entry.summary}</p>}
            </button>
          </li>
        ))}
      </ol>
      {photo}
    </>
  );
}

/* --------------------------------------------------------------- C1 Studies */
const STUDY_FIRST_YEAR = 2020;
const STUDY_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function studyPos(month: string, year: string) {
  return ((Number(year) - STUDY_FIRST_YEAR) * 12 + Math.max(0, STUDY_MONTHS.indexOf(month))) / 96 * 100;
}

function PhoneStudies({ entries, onRead, photo }: {
  entries: Entry[]; onRead: (slug: string) => void; photo: ReactNode;
}) {
  return (
    <>
      <div className="pm-year-legend" aria-hidden="true">
        <span>2020</span><span>2022</span><span>2024</span><span>2026</span><span>2027</span>
      </div>
      <ol className="pm-card-stack">
        {entries.map((entry) => {
          const dates = tx(entry.source.metadata.when, 'en').match(/(\w{3}) (\d{4})\s*→\s*(\w{3}) (\d{4})/);
          const start = dates ? studyPos(dates[1], dates[2]) : 0;
          const span = dates ? Math.max(8, studyPos(dates[3], dates[4]) - start) : 25;
          const current = entry.slug === 'ucl';
          return (
            <li key={entry.slug}>
              <button type="button" className="pm-entry-card" onClick={() => onRead(entry.slug)}>
                <div className="pm-study-bar" aria-hidden="true">
                  <span style={{ left: `${start}%`, width: `${span}%` }} data-current={current ? '' : undefined} />
                </div>
                <div className="pm-entry-top">
                  <span className="pm-meta-line">{entry.when}</span>
                  <code className="pm-pill pm-pill--subtle">{entry.where}</code>
                </div>
                <div className="pm-entry-title-row">
                  <h3>{entry.title}</h3>
                  <Chevron />
                </div>
                {entry.summary && <p className="pm-entry-summary">{entry.summary}</p>}
              </button>
            </li>
          );
        })}
      </ol>
      {photo}
    </>
  );
}

/* -------------------------------------------------------------- D1 Research */
function PhoneResearch({ entries, onRead }: { entries: Entry[]; onRead: (slug: string) => void }) {
  return (
    <ol className="pm-card-stack">
      {entries.map((entry, index) => {
        const path = RESEARCH_MARKS[entry.slug] ?? 'M4 4h16v16H4z';
        return (
          <li key={entry.slug}>
            <button type="button" className="pm-entry-card" onClick={() => onRead(entry.slug)}>
              <div className="pm-entry-top">
                <span className="pm-glyph-badge">
                  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d={path} />
                  </svg>
                  <code>[{index + 1}]</code>
                </span>
                <span className="pm-meta-line pm-meta-line--right">{entry.when} · {entry.where}</span>
              </div>
              <div className="pm-entry-title-row">
                <h3>{entry.title}</h3>
                <Chevron />
              </div>
              {entry.summary && <p className="pm-entry-summary">{entry.summary}</p>}
            </button>
          </li>
        );
      })}
    </ol>
  );
}

/* ------------------------------------------------------------- C2 Lab bench */
function PhoneLab({ entries, onRead }: { entries: Entry[]; onRead: (slug: string) => void }) {
  return (
    <ol className="pm-card-stack">
      {entries.map((entry, index) => (
        <li key={entry.slug}>
          <button type="button" className="pm-entry-card pm-entry-card--specimen" onClick={() => onRead(entry.slug)}>
            <div className="pm-specimen-icon" aria-hidden="true">
              <ExperimentGlyph slug={entry.slug} />
              <code>{String(index + 1).padStart(2, '0')}</code>
            </div>
            <div className="pm-specimen-body">
              <div className="pm-entry-title-row">
                <h3>{entry.title}</h3>
                <Chevron />
              </div>
              {entry.summary && <p className="pm-entry-summary">{entry.summary}</p>}
              <p className="pm-meta-line">{entry.where} · {entry.when}</p>
            </div>
          </button>
        </li>
      ))}
    </ol>
  );
}

/* -------------------------------------------------------------- D2 Projects */
function PhoneProjects({ entries, onRead }: { entries: Entry[]; onRead: (slug: string) => void }) {
  return (
    <ol className="pm-card-stack">
      {entries.map((entry, index) => (
        <li key={entry.slug}>
          <button type="button" className="pm-entry-card" onClick={() => onRead(entry.slug)}>
            <div className="pm-entry-top">
              <code className="pm-code-id">{String(index + 1).padStart(2, '0')}</code>
              <code className="pm-pill pm-pill--subtle">{sentenceCase(entry.where)} · {entry.when}</code>
            </div>
            <div className="pm-entry-title-row">
              <h3>{entry.title}</h3>
              <Chevron />
            </div>
            {entry.summary && <p className="pm-entry-summary">{entry.summary}</p>}
          </button>
        </li>
      ))}
    </ol>
  );
}

/* ---------------------------------------------------------- A3 Competitions */
function PhoneCompetitions({ entries, lang, onRead, photo }: {
  entries: Entry[]; lang: Lang; onRead: (slug: string) => void; photo: ReactNode;
}) {
  return (
    <>
      <ol className="pm-card-stack pm-card-stack--tight">
        {entries.map((entry) => {
          const result = COMPETITION_RESULTS[entry.slug];
          return (
            <li key={entry.slug}>
              <button type="button" className="pm-entry-card pm-entry-card--comp" onClick={() => onRead(entry.slug)}>
                <div className="pm-entry-top">
                  <span className="pm-meta-line">{entry.when} · {entry.where}</span>
                  {result && (
                    <span className="pm-rank" data-rank={result.rank}>
                      {tx(result.label, lang)}
                    </span>
                  )}
                </div>
                <div className="pm-entry-title-row">
                  <h3>{entry.title}</h3>
                  <Chevron />
                </div>
              </button>
            </li>
          );
        })}
      </ol>
      {photo}
    </>
  );
}

/* ------------------------------------------------------- B3 Entrepreneurship */
function PhoneFrulogy({ plate, lang, onRead }: { plate: Plate; lang: Lang; onRead: (slug: string) => void }) {
  const [card] = cardsOnPlate(plate);
  const entry = card.open ? entryBySlug(card.open) : undefined;
  const image = entry?.blocks.find(({ type }) => type === 'image');
  const original = image && photoOf(image, lang);
  const logoPhoto = original && { ...original, url: imageSource(original.url, 'small') };

  return (
    <div className="pm-frulogy">
      <div className="pm-spotlight-card">
        <button type="button" className="pm-title-btn pm-title-btn--hero" onClick={() => card.open && onRead(card.open)}>
          <span>{tx(card.title, lang)}</span>
          <Chevron />
        </button>
        <p className="pm-spotlight-blurb">{tx(card.blurb, lang)}</p>
        {card.open && (
          <button type="button" className="pm-btn pm-btn--primary pm-btn--full" onClick={() => onRead(card.open!)}>
            <span>{tx(bi('Leer la historia completa', 'Read the full story'), lang)}</span>
            <Arrow size={4.5} ink="#ffffff" />
          </button>
        )}
      </div>

      {card.grid && (
        <dl className="pm-metrics-grid">
          {card.grid.map(([value, label], i) => (
            <div key={i} className="pm-metric">
              <dd>{tx(value, lang)}</dd>
              <dt>{tx(label, lang)}</dt>
            </div>
          ))}
        </dl>
      )}

      {logoPhoto && (
        <div className="pm-two-photos">
          <figure>
            <span className="pm-photo-frame pm-photo-frame--logo">
              <img src={logoPhoto.url} alt={logoPhoto.alt || tx(card.title, lang)} decoding="async" />
            </span>
            <figcaption>{tx(card.title, lang)}</figcaption>
          </figure>
          <figure>
            <span className="pm-photo-frame">
              <img src={`${import.meta.env.BASE_URL}hoja/img/frulogy-avocado-s.jpg`} alt="" loading="lazy" decoding="async" />
            </span>
            <figcaption>{tx(bi('Aguacate hass', 'Hass avocado'), lang)}</figcaption>
          </figure>
        </div>
      )}
    </div>
  );
}

/* ---------------------------------------------------------- C3 Volunteering */
function PhoneVolunteering({ entries, lang, onRead, photo }: {
  entries: Entry[]; lang: Lang; onRead: (slug: string) => void; photo: ReactNode;
}) {
  return (
    <>
      <ol className="pm-card-stack">
        {entries.map((entry) => (
          <li key={entry.slug}>
            <button type="button" className="pm-entry-card" onClick={() => onRead(entry.slug)}>
              <div className="pm-entry-top">
                <span className="pm-meta-line"><strong>{entry.where}</strong> · {entry.when}</span>
                {volunteeringSpans[entry.slug] && (
                  <code className="pm-pill pm-pill--accent">{tx(volunteeringSpans[entry.slug], lang)}</code>
                )}
              </div>
              <div className="pm-entry-title-row">
                <h3>{entry.title}</h3>
                <Chevron />
              </div>
              {entry.summary && <p className="pm-entry-summary">{entry.summary}</p>}
            </button>
          </li>
        ))}
      </ol>
      {photo}
    </>
  );
}

/* -------------------------------------------------------------- D3 Mobility */
function PhoneMobility({ entries, lang, onRead, photo }: {
  entries: Entry[]; lang: Lang; onRead: (slug: string) => void; photo: ReactNode;
}) {
  const routes = [...entries].reverse();
  return (
    <>
      <figure className="pm-route-diagram">
        <svg viewBox="0 0 184 58" aria-hidden="true">
          <path d="M8 49H178" className="pm-route-base" />
          {routes.map((entry, i) => {
            const x = 36 + i * 44;
            return (
              <g key={entry.slug}>
                <path d={`M8 49C8 ${8 + i * 3} ${x} ${6 + i * 3} ${x} 49`} className="pm-route-arc" />
                <circle cx={x} cy="49" r="2.2" className="pm-route-dot" />
              </g>
            );
          })}
          <circle cx="8" cy="49" r="3" className="pm-route-origin" />
        </svg>
        <figcaption>
          <span>{tx(bi('Desde Málaga', 'From Málaga'), lang)}</span>
          <code>AGP → {routes.length} {tx(bi('destinos', 'stops'), lang)}</code>
        </figcaption>
      </figure>

      <ol className="pm-card-stack">
        {routes.map((entry) => {
          const [city, country] = entry.where.split(',');
          return (
            <li key={entry.slug}>
              <button type="button" className="pm-entry-card" onClick={() => onRead(entry.slug)}>
                <div className="pm-entry-top">
                  <span className="pm-route-city">{city}</span>
                  <code className="pm-pill pm-pill--subtle">{[country?.trim(), entry.when].filter(Boolean).join(' · ')}</code>
                </div>
                <div className="pm-entry-title-row">
                  <h3>{entry.title}</h3>
                  <Chevron />
                </div>
                {entry.summary && <p className="pm-entry-summary">{entry.summary}</p>}
              </button>
            </li>
          );
        })}
      </ol>
      {photo}
    </>
  );
}

/* ------------------------------------------------------------- A4 Languages */
function PhoneLanguages({ plate, lang, onRead }: { plate: Plate; lang: Lang; onRead: (slug: string) => void }) {
  const [card] = cardsOnPlate(plate);
  const canOpen = Boolean(card.open && entryBySlug(card.open));
  return (
    <div className="pm-languages">
      {canOpen ? (
        <button type="button" className="pm-title-btn pm-title-btn--sub" onClick={() => onRead(card.open!)}>
          <span>{tx(card.title, lang)}</span>
          <Chevron />
        </button>
      ) : <h2 className="pm-subhead">{tx(card.title, lang)}</h2>}

      <ul className="pm-lang-list">
        {card.langs?.map(([code, level, marks], idx) => (
          <li key={idx} className="pm-lang-row">
            <code className="pm-lang-code">{tx(code, lang)}</code>
            <div className="pm-lang-info">
              <strong>{tx(level, lang)}</strong>
              <span className="pm-lang-meter" aria-hidden="true">
                {Array.from({ length: 5 }, (_, i) => <i key={i} data-filled={i < marks || undefined} />)}
              </span>
            </div>
          </li>
        ))}
      </ul>

      {card.note && <p className="pm-note-card">{tx(card.note, lang)}</p>}
    </div>
  );
}

/* ------------------------------------------------------------- B4 Off the CV */
function PhoneCabinet({ entries, onRead, photo }: {
  entries: Entry[]; onRead: (slug: string) => void; photo: ReactNode;
}) {
  return (
    <>
      <ol className="pm-card-stack">
        {entries.map((entry) => (
          <li key={entry.slug}>
            <button type="button" className="pm-entry-card pm-entry-card--specimen" onClick={() => onRead(entry.slug)}>
              <div className="pm-cabinet-icon" aria-hidden="true">
                <CabinetGlyph slug={entry.slug} />
              </div>
              <div className="pm-specimen-body">
                <div className="pm-entry-title-row">
                  <h3>{entry.title}</h3>
                  <Chevron />
                </div>
                {entry.summary && <p className="pm-entry-summary">{entry.summary}</p>}
                {(entry.when || entry.where) && (
                  <p className="pm-meta-line">{[entry.when, entry.where].filter(Boolean).join(' · ')}</p>
                )}
              </div>
            </button>
          </li>
        ))}
      </ol>
      {photo}
    </>
  );
}

/* ---------------------------------------------------------------- C4 Podcast */
function PhonePodcast({ plate, lang, onRead }: { plate: Plate; lang: Lang; onRead: (slug: string) => void }) {
  const [card, spotify] = cardsOnPlate(plate);
  const entry = card.open ? entryBySlug(card.open) : undefined;
  const image = entry?.blocks.find(({ type }) => type === 'image');
  const original = image && photoOf(image, lang);
  const cover = original ? { ...original, url: imageSource(original.url, 'large') } : undefined;
  const track = spotify?.spotifyUrl?.replace(/^spotify:track:(\w+)$/, 'https://open.spotify.com/track/$1');
  const [listens, stars] = Array.isArray(card.footer) ? card.footer.map((value) => tx(value, lang)) : [];

  return (
    <div className="pm-podcast">
      <div className="pm-record-card">
        {cover && (
          <div className="pm-record-stage" aria-hidden="true">
            <span className="pm-vinyl"><i /></span>
            <img className="pm-record-art" src={cover.url} alt={cover.alt || tx(card.title, lang)} decoding="async" />
          </div>
        )}
        <p className="pm-record-kicker">{tx(bi('Filosofía · Tecnología', 'Philosophy · Technology'), lang)}</p>
        <button type="button" className="pm-title-btn pm-title-btn--hero" onClick={() => card.open && onRead(card.open)}>
          <span>{tx(card.title, lang).replace(/\n/g, ' ')}</span>
          <Chevron />
        </button>
        <p className="pm-spotlight-blurb">{tx(card.blurb, lang)}</p>
      </div>

      <div className="pm-wave" style={{ '--playhead': `${((PLAYHEAD * 2 - 0.55 + 1) / 175) * 100}%` } as CSSProperties}>
        <svg viewBox="-1 -3 175 26" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 11H173" stroke={TINT.line} strokeWidth=".35" />
          {WAVE.map((h, i) => (
            <rect key={i} x={i * 2} y={11 - h / 2} width=".95" height={h} fill={i < PLAYHEAD ? INK.blue : TINT.blueSoft} />
          ))}
        </svg>
        <i className="pm-playhead" aria-hidden="true" />
      </div>

      {listens && (
        <dl className="pm-metrics-grid">
          <div className="pm-metric">
            <dd>{listens.split('/')[0].trim()}</dd>
            <dt>{tx(bi('escuchas por episodio', 'listens per episode'), lang)}</dt>
          </div>
          <div className="pm-metric">
            <dd className="pm-stars">{stars}</dd>
            <dt>{tx(bi('la nota de quienes lo escucharon', 'what listeners gave it'), lang)}</dt>
          </div>
        </dl>
      )}

      <div className="pm-podcast-actions">
        {track && (
          <a className="pm-btn pm-btn--primary pm-btn--full" href={track} target="_blank" rel="noreferrer">
            <PodcastMark size={4.5} ink="#ffffff" />
            <span>{tx(bi('Escuchar en Spotify', 'Listen on Spotify'), lang)}</span>
            <Arrow size={4.2} ink="#ffffff" />
          </a>
        )}
        {card.open && (
          <button type="button" className="pm-btn pm-btn--outline pm-btn--full" onClick={() => onRead(card.open!)}>
            <span>{tx(bi('Leer historia del podcast', 'Read the podcast story'), lang)}</span>
            <Chevron />
          </button>
        )}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- D4 Contact */
function PhoneContact({ plate, lang }: { plate: Plate; lang: Lang }) {
  const [card] = cardsOnPlate(plate);
  const [copied, setCopied] = useState(false);
  const [[mailLabel, mail], ...others] = card.links ?? [];
  const mailText = mailLabel ? tx(mailLabel, lang) : '';

  const copyMail = () => {
    if (!mailText) return;
    void navigator.clipboard?.writeText(mailText).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }, () => undefined);
  };

  return (
    <div className="pm-contact">
      <div className="pm-envelope">
        <svg className="pm-envelope-flap" viewBox="0 0 100 32" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 0 50 24 100 0" />
        </svg>
        <div className="pm-envelope-top">
          <div>
            <p className="pm-envelope-to">{tx(bi('Para', 'To'), lang)}</p>
            <p className="pm-envelope-recipient">Alejandro Treny Ortega</p>
          </div>
          <svg className="pm-envelope-stamp" viewBox="0 0 76 92" aria-hidden="true">
            <defs>
              <mask id="pm-perforation">
                <rect width="76" height="92" fill="#fff" />
                {Array.from({ length: 11 }, (_, i) => 4 + i * 6.8).map((x) => (
                  <g key={x} fill="#000"><circle cx={x} cy="0" r="2.2" /><circle cx={x} cy="92" r="2.2" /></g>
                ))}
                {Array.from({ length: 13 }, (_, i) => 4 + i * 7).map((y) => (
                  <g key={y} fill="#000"><circle cx="0" cy={y} r="2.2" /><circle cx="76" cy={y} r="2.2" /></g>
                ))}
              </mask>
            </defs>
            <rect width="76" height="92" fill={SHEET_PAPER} mask="url(#pm-perforation)" />
            <rect x="6" y="6" width="64" height="80" fill={INK.lime} />
            <g transform="translate(1 4)">
              <path d="M14 66c10-2 18-8 24-16" fill="none" stroke={INK.navy} strokeWidth="1.2" strokeDasharray="2.4 2.4" />
              <g stroke={INK.navy} strokeWidth="1.4" strokeLinejoin="round" fill="none">
                <path d="M60 18 22 37l14 5z" fill={SHEET_PAPER} />
                <path d="M60 18 36 42l3 13 6-9z" fill={SHEET_PAPER} />
                <path d="M60 18 45 46l10 5z" fill={SHEET_PAPER} />
              </g>
            </g>
          </svg>
        </div>

        {mail && (
          <div className="pm-mail-block">
            <a className="pm-envelope-mail" href={mail} rel="noreferrer">{mailText}</a>
            <button type="button" className="pm-copy-btn" onClick={copyMail}>
              {copied ? tx(bi('¡Correo copiado!', 'Email copied!'), lang) : tx(bi('Copiar correo', 'Copy email'), lang)}
            </button>
          </div>
        )}

        <ul className="pm-contact-list">
          {others.map(([label, href]) => (
            <li key={href}>
              <a href={href} target="_blank" rel="noreferrer">
                <span>{tx(label, lang)}</span>
                <span aria-hidden="true">↗</span>
              </a>
            </li>
          ))}
        </ul>
      </div>

      {card.note && <p className="pm-note-card">{tx(card.note, lang)}</p>}

      <section className="pm-colophon">
        <h3>{tx(bi('Colofón', 'Colophon'), lang)}</h3>
        <dl>
          <div><dt>{tx(bi('Papel', 'Paper'), lang)}</dt><dd><span><code>A0</code> · 1 m² · {SHEET.grammage} g/m²</span></dd></div>
          <div><dt>{tx(bi('Impresión', 'Print'), lang)}</dt><dd>{tx(bi('Tres tintas, dos caras', 'Three inks, two sides'), lang)}</dd></div>
          <div><dt>{tx(bi('Tipos', 'Type'), lang)}</dt><dd>Barlow / Barlow Condensed / JetBrains Mono</dd></div>
          <div>
            <dt>{tx(bi('Pliegues', 'Folds'), lang)}</dt>
            <dd>
              <code>A0 → A1 → A2 → A3 → A4</code>
              <span>{tx(bi('Mitad inferior, mitad derecha, fila 2, columna B. Siempre por debajo.', 'Lower half, right half, row 2, column B. Each folds underneath.'), lang)}</span>
            </dd>
          </div>
        </dl>

        <div className="pm-ink-strip" aria-label={tx(bi('Tira de control de impresión', 'Print control strip'), lang)}>
          {([
            [bi('Marino', 'Navy'), INK.navy],
            [bi('Ultramar', 'Ultramarine'), INK.blue],
            [bi('Lima', 'Lime'), INK.lime],
            [bi('Sobreimpresión', 'Overprint'), null],
          ] as const).map(([label, ink], idx) => (
            <div key={idx} className="pm-ink-col">
              <span className="pm-ink-name">{tx(label, lang)}</span>
              <div className="pm-ink-swatches">
                {[100, 60, 30, 12].map((tint) => (
                  <span key={tint}>
                    <i style={{ backgroundColor: typeof ink === 'string' ? ink : INK.lime, opacity: tint / 100 }}>
                      {ink === null && <b />}
                    </i>
                    <code>{tint}</code>
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

/* ----------------------------------------------------------- Section Router */
function PhoneSection({
  plate, lang, onRead,
}: { plate: Plate; lang: Lang; onRead: (slug: string) => void }) {
  const [card] = cardsOnPlate(plate);
  const entries = entriesForGroup(plate.group!).map((entry) => describeEntry(entry, lang));
  const photo = <PhotoStrip face={plate.face} entries={entries} lang={lang} onRead={onRead} />;

  let body: ReactNode;
  switch (plate.face) {
    case 'B2': body = <PhoneWork entries={entries} lang={lang} onRead={onRead} photo={photo} />; break;
    case 'C1': body = <PhoneStudies entries={entries} onRead={onRead} photo={photo} />; break;
    case 'D1': body = <PhoneResearch entries={entries} onRead={onRead} />; break;
    case 'C2': body = <PhoneLab entries={entries} onRead={onRead} />; break;
    case 'D2': body = <PhoneProjects entries={entries} onRead={onRead} />; break;
    case 'A3': body = <PhoneCompetitions entries={entries} lang={lang} onRead={onRead} photo={photo} />; break;
    case 'C3': body = <PhoneVolunteering entries={entries} lang={lang} onRead={onRead} photo={photo} />; break;
    case 'D3': body = <PhoneMobility entries={entries} lang={lang} onRead={onRead} photo={photo} />; break;
    case 'B4': body = <PhoneCabinet entries={entries} onRead={onRead} photo={photo} />; break;
    default: body = null;
  }

  return (
    <div className="pm-section">
      {body}
      {card.intro && <p className="pm-drawer-note">{tx(card.intro, lang)}</p>}
      {card.footer && !Array.isArray(card.footer) && <p className="pm-drawer-note">{tx(card.footer, lang)}</p>}
      {card.footerLink && (
        <p className="pm-drawer-note">
          <a href={card.footerLink[1]} target="_blank" rel="noreferrer">
            {tx(card.footerLink[0], lang).replace(/\s*[→↗]\s*$/, '')} ↗
          </a>
        </p>
      )}
    </div>
  );
}

export function PhoneFace({
  face, order, lang, light, reduced, onRead, onGo, onOpenIndex,
}: PhoneFaceProps) {
  const plate = plateOf(face)!;
  const open = (slug: string) => onRead(face, slug);

  if (plate.kind === 'cover') {
    return (
      <article className="pm-sheet" data-face={face} lang={lang}>
        <PhoneCover lang={lang} light={light} reduced={reduced} onGo={onGo} onOpenIndex={onOpenIndex} />
      </article>
    );
  }

  return (
    <article className="pm-sheet" data-face={face} lang={lang}>
      <PageHeader plate={plate} order={order} lang={lang} />
      <UvMarginBlock face={face} lang={lang} light={light} />
      <div className="pm-sheet-body">
        {plate.kind === 'guide' && <PhoneGuide lang={lang} />}
        {plate.kind === 'scholarships' && <PhoneScholarships plate={plate} lang={lang} onRead={open} />}
        {plate.kind === 'section' && <PhoneSection plate={plate} lang={lang} onRead={open} />}
        {plate.kind === 'spotlight' && <PhoneFrulogy plate={plate} lang={lang} onRead={open} />}
        {plate.kind === 'languages' && <PhoneLanguages plate={plate} lang={lang} onRead={open} />}
        {plate.kind === 'podcast' && <PhonePodcast plate={plate} lang={lang} onRead={open} />}
        {plate.kind === 'contact' && <PhoneContact plate={plate} lang={lang} />}
      </div>
    </article>
  );
}
