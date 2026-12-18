import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { plateOf, type Plate } from '../content/imposition';
import {
  cardById, cardsOnPlate, describeEntry, entriesForGroup, entryBySlug, imageSource, marginalia, photoOf, type Card,
} from '../content/model';
import { AWARDS, ownerIdentity } from '../faces/awards';
import { COMPETITION_RESULTS, sentenceCase } from '../faces/sectionData';
import { bi, tx, type Bi, type Lang } from '../i18n';
import { CabinetGlyph } from '../pictograms/Specimens';
import type { RectoFaceId } from '../sheet/ids';
import type { Light } from '../table/types';
import { NOTE_FACES } from '../uv/notes';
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

const MAX_SHORT_SUBTITLE = 85;
const PREVIEW_LIMIT = 5;

function RowArrow() {
  return (
    <svg className="pm-row-arrow" viewBox="0 0 16 16" width="15" height="15" aria-hidden="true" fill="none">
      <path d="M3.5 8h9m-3.5-3.5L12.5 8 9 11.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="square" />
    </svg>
  );
}

function UvWhisper({ face, lang, light }: { face: RectoFaceId; lang: Lang; light: Light }) {
  if (light !== 'uv') return null;
  const noteIdx = NOTE_FACES.indexOf(face);
  const note = noteIdx >= 0 ? marginalia[noteIdx] : undefined;
  if (!note) return null;
  return (
    <p className="pm-uv-whisper" aria-label={tx(bi('Nota con tinta invisible', 'Invisible-ink note'), lang)}>
      {tx(note.text, lang)}
    </p>
  );
}

function ScreenHeader({
  face, order, title, lede,
}: { face: RectoFaceId; order: number; title: string; lede?: string }) {
  return (
    <header className="pm-head-block">
      <p className="pm-folio">
        <code>{face}</code>
        <span aria-hidden="true">·</span>
        <code>{String(order).padStart(2, '0')}/{PHONE_TOUR.length}</code>
      </p>
      <h1>{title}</h1>
      {lede && <p className="pm-lede">{lede}</p>}
    </header>
  );
}

/** Flat full-screen sheet listing every entry in a larger collection (Lab, Projects, Competitions)
 *  so the main tour screen stays calm and fixed-height while every dossier remains one tap away. */
function SectionDrawer({
  open, title, entries, lang, light, onRead, onClose, renderMeta, renderBadge,
}: {
  open: boolean;
  title: string;
  entries: Entry[];
  lang: Lang;
  light: Light;
  onRead: (slug: string) => void;
  onClose: () => void;
  renderMeta: (entry: Entry) => string;
  renderBadge?: (entry: Entry) => ReactNode;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return undefined;
    closeRef.current?.focus({ preventScroll: true });
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <div className="pm-overlay" data-light={light} role="dialog" aria-modal="true" aria-label={title}>
      <header className="pm-overlay-head">
        <div className="pm-overlay-title">
          <code>{title.toUpperCase()} · {entries.length}</code>
        </div>
        <button
          ref={closeRef}
          type="button"
          className="pm-close-btn"
          onClick={onClose}
          aria-label={tx(bi('Cerrar lista', 'Close list'), lang)}
        >
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
            <path d="M3 3l10 10M13 3 3 13" stroke="currentColor" strokeWidth="1.75" />
          </svg>
        </button>
      </header>
      <div className="pm-overlay-body" data-native-scroll="">
        <ol className="pm-list pm-list--flush">
          {entries.map((entry) => {
            const meta = renderMeta(entry);
            return (
              <li key={entry.slug}>
                <button
                  type="button"
                  className="pm-row"
                  onClick={() => { onClose(); onRead(entry.slug); }}
                >
                  <span className="pm-row-main">
                    <span className="pm-row-title">{entry.title}</span>
                    {meta && <span className="pm-row-meta">{meta}</span>}
                  </span>
                  {renderBadge?.(entry)}
                  <RowArrow />
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    </div>,
    document.body,
  );
}

/* ---------------------------------------------------------------- A1 Cover */
function PhoneCover({
  lang, light, reduced, onGo, onOpenIndex,
}: Pick<PhoneFaceProps, 'lang' | 'light' | 'reduced' | 'onGo' | 'onOpenIndex'>) {
  const hero = cardById('hero')!;
  const stackedName = tx(hero.name, lang).trim().split(/\s+/).join('\n');
  const portraitBase = `${import.meta.env.BASE_URL}hoja/img/cover-portrait`;
  return (
    <div className="pm-cover">
      <div className="pm-cover-top">
        <p className="pm-folio">
          <code>A1</code>
          <span aria-hidden="true">·</span>
          <code>01/{PHONE_TOUR.length}</code>
          <span className="pm-cover-mast">{tx(bi('Carta de presentación', 'Cover letter'), lang)}</span>
        </p>
        <div className="pm-cover-hero">
          <h1 className="pm-cover-name">{stackedName}</h1>
          <img
            className="pm-cover-photo"
            src={`${portraitBase}-s.webp`}
            width={640}
            height={640}
            alt={tx(bi('Alejandro Treny Ortega en la playa', 'Alejandro Treny Ortega at the beach'), lang)}
            fetchPriority="high"
            decoding="async"
          />
        </div>
        <p className="pm-cover-id">{ownerIdentity(hero, lang)}</p>
      </div>

      <PhoneSplitFlap lang={lang} light={light} reduced={reduced} />

      <div className="pm-cover-actions">
        <button type="button" className="pm-btn pm-btn--primary" onClick={() => onGo('/B1')}>
          {tx(bi('Empezar recorrido', 'Start the tour'), lang)}
          <RowArrow />
        </button>
        <button type="button" className="pm-btn pm-btn--secondary" onClick={onOpenIndex}>
          {tx(bi('Índice', 'Index'), lang)}
        </button>
      </div>

      <UvWhisper face="A1" lang={lang} light={light} />
    </div>
  );
}

/* ----------------------------------------------------------- B1 Guide */
const GUIDE_STEPS: readonly { title: Bi; text: Bi }[] = [
  {
    title: bi('Pasa página', 'Turn the page'),
    text: bi('Usa las flechas abajo o desliza a los lados.', 'Use the arrows below or swipe sideways.'),
  },
  {
    title: bi('Pulsa cualquier título', 'Tap any title'),
    text: bi('Cada entrada abre su historia completa.', 'Every entry opens its full dossier.'),
  },
  {
    title: bi('Índice, CV y UV', 'Index, CV & UV'),
    text: bi('Salta desde el pie; el CV y la tinta UV, arriba.', 'Jump from the footer; CV and UV ink up top.'),
  },
];

function PhoneGuide({ lang }: { lang: Lang }) {
  return (
    <div className="pm-guide">
      <blockquote className="pm-quote">
        {tx(bi(
          'Este tablón es un recorrido por mi vida, profesional y personal. Aquí prima la transparencia sobre los textos de LinkedIn ultradepurados :)',
          'A journey through my professional and personal life. Transparency comes first here over ultra-polished LinkedIn posts :)',
        ), lang)}
      </blockquote>
      <ol className="pm-list">
        {GUIDE_STEPS.map((step, i) => (
          <li key={step.title.es} className="pm-static-row">
            <code className="pm-row-num">{String(i + 1).padStart(2, '0')}</code>
            <span className="pm-row-main">
              <strong className="pm-row-title">{tx(step.title, lang)}</strong>
              <span className="pm-row-meta">{tx(step.text, lang)}</span>
            </span>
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
      <div className="pm-hero-stat">
        <strong>{money(total)}</strong>
        <span>{tx(bi(`${letters.length} becas de posgrado`, `${letters.length} postgraduate scholarships`), lang)}</span>
      </div>
      <ol className="pm-list">
        {letters.map((card) => {
          const award = AWARDS[card.id];
          const canOpen = Boolean(card.open && entryBySlug(card.open));
          const amount = money(cardAmount(card));
          const meta = [award?.year ?? tx(card.note, lang), award ? tx(award.programme, lang) : tx(card.label, lang)]
            .filter(Boolean).join(' · ');

          if (canOpen) {
            return (
              <li key={card.id}>
                <button type="button" className="pm-row" onClick={() => onRead(card.open!)}>
                  <span className="pm-row-main">
                    <span className="pm-row-title">{tx(card.title, lang)}</span>
                    <span className="pm-row-meta">{meta}</span>
                  </span>
                  <strong className="pm-row-figure">{amount}</strong>
                  <RowArrow />
                </button>
              </li>
            );
          }
          return (
            <li key={card.id} className="pm-static-row pm-static-row--spread">
              <span className="pm-row-main">
                <strong className="pm-row-title">{tx(card.title, lang)}</strong>
                <span className="pm-row-meta">{meta}</span>
              </span>
              <strong className="pm-row-figure">{amount}</strong>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/* ------------------------------------------------------------ B2 Work */
function PhoneWork({ entries, onRead }: { entries: Entry[]; onRead: (slug: string) => void }) {
  return (
    <ol className="pm-list">
      {entries.map((entry, idx) => (
        <li key={entry.slug}>
          <button
            type="button"
            className="pm-row"
            data-current={idx === 0 ? '' : undefined}
            onClick={() => onRead(entry.slug)}
          >
            <span className="pm-row-main">
              <span className="pm-row-title">{entry.title}</span>
              <span className="pm-row-meta">{[entry.when, entry.where].filter(Boolean).join(' · ')}</span>
            </span>
            <RowArrow />
          </button>
        </li>
      ))}
    </ol>
  );
}

/* --------------------------------------------------------------- C1 Studies */
const STUDY_FIRST_YEAR = 2020;
const STUDY_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function studyPos(month: string, year: string) {
  return ((Number(year) - STUDY_FIRST_YEAR) * 12 + Math.max(0, STUDY_MONTHS.indexOf(month))) / 96 * 100;
}

function PhoneStudies({ entries, onRead }: { entries: Entry[]; onRead: (slug: string) => void }) {
  return (
    <ol className="pm-list">
      {entries.map((entry) => {
        const dates = tx(entry.source.metadata.when, 'en').match(/(\w{3}) (\d{4})\s*→\s*(\w{3}) (\d{4})/);
        const start = dates ? studyPos(dates[1], dates[2]) : 0;
        const span = dates ? Math.max(8, studyPos(dates[3], dates[4]) - start) : 25;
        const current = entry.slug === 'ucl';
        return (
          <li key={entry.slug}>
            <button
              type="button"
              className="pm-row pm-row--study"
              data-current={current ? '' : undefined}
              onClick={() => onRead(entry.slug)}
            >
              <span className="pm-row-main">
                <span className="pm-row-title">{entry.title}</span>
                <span className="pm-row-meta">{[entry.when, entry.where].filter(Boolean).join(' · ')}</span>
                <span className="pm-study-track" aria-hidden="true">
                  <i style={{ left: `${start}%`, width: `${span}%` }} data-current={current ? '' : undefined} />
                </span>
              </span>
              <RowArrow />
            </button>
          </li>
        );
      })}
    </ol>
  );
}

/* -------------------------------------------------------------- D1 Research */
function PhoneResearch({ entries, onRead }: { entries: Entry[]; onRead: (slug: string) => void }) {
  return (
    <ol className="pm-list pm-list--compact">
      {entries.map((entry, idx) => (
        <li key={entry.slug}>
          <button type="button" className="pm-row pm-row--compact" onClick={() => onRead(entry.slug)}>
            <code className="pm-row-num">{String(idx + 1).padStart(2, '0')}</code>
            <span className="pm-row-main">
              <span className="pm-row-title">{entry.title}</span>
            </span>
            <code className="pm-row-code">{entry.when}</code>
            <RowArrow />
          </button>
        </li>
      ))}
    </ol>
  );
}

/* --------------------------------------------------------- C2 / D2 / A3 Curated Lists */
function PhoneCuratedList({
  entries, title, moreLabel, lang, light, onRead, renderMeta, renderBadge,
}: {
  entries: Entry[];
  title: string;
  moreLabel: string;
  lang: Lang;
  light: Light;
  onRead: (slug: string) => void;
  renderMeta: (entry: Entry) => string;
  renderBadge?: (entry: Entry) => ReactNode;
}) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const shown = entries.slice(0, PREVIEW_LIMIT);
  const hasMore = entries.length > PREVIEW_LIMIT;

  return (
    <>
      <ol className="pm-list pm-list--compact">
        {shown.map((entry) => {
          const meta = renderMeta(entry);
          return (
            <li key={entry.slug}>
              <button type="button" className="pm-row pm-row--compact" onClick={() => onRead(entry.slug)}>
                <span className="pm-row-main">
                  <span className="pm-row-title">{entry.title}</span>
                  {meta && <span className="pm-row-meta">{meta}</span>}
                </span>
                {renderBadge?.(entry)}
                <RowArrow />
              </button>
            </li>
          );
        })}
      </ol>

      {hasMore && (
        <button type="button" className="pm-more-link" onClick={() => setDrawerOpen(true)}>
          <span>{moreLabel}</span>
          <RowArrow />
        </button>
      )}

      <SectionDrawer
        open={drawerOpen}
        title={title}
        entries={entries}
        lang={lang}
        light={light}
        onRead={onRead}
        onClose={() => setDrawerOpen(false)}
        renderMeta={renderMeta}
        renderBadge={renderBadge}
      />
    </>
  );
}

/* ------------------------------------------------------- B3 Entrepreneurship */
function PhoneFrulogy({ plate, lang, onRead }: { plate: Plate; lang: Lang; onRead: (slug: string) => void }) {
  const [card] = cardsOnPlate(plate);
  return (
    <div className="pm-spotlight">
      <p className="pm-spotlight-name">{tx(card.title, lang)}</p>
      <p className="pm-spotlight-blurb">{tx(card.blurb, lang)}</p>

      {card.grid && (
        <dl className="pm-metrics">
          {card.grid.map(([value, label], i) => (
            <div key={i} className="pm-metric">
              <dd>{tx(value, lang)}</dd>
              <dt>{tx(label, lang)}</dt>
            </div>
          ))}
        </dl>
      )}

      {card.open && (
        <button type="button" className="pm-btn pm-btn--primary" onClick={() => onRead(card.open!)}>
          {tx(bi('Leer la historia completa', 'Read the full story'), lang)}
          <RowArrow />
        </button>
      )}
    </div>
  );
}

/* ---------------------------------------------------------- C3 Volunteering */
function PhoneVolunteering({ entries, onRead }: { entries: Entry[]; onRead: (slug: string) => void }) {
  return (
    <ol className="pm-list pm-list--compact">
      {entries.map((entry) => {
        const city = entry.where.split(',')[0].trim();
        return (
          <li key={entry.slug}>
            <button type="button" className="pm-row pm-row--compact" onClick={() => onRead(entry.slug)}>
              <span className="pm-row-main">
                <span className="pm-row-title">{entry.title}</span>
                <span className="pm-row-meta">{[city, entry.when].filter(Boolean).join(' · ')}</span>
              </span>
              <RowArrow />
            </button>
          </li>
        );
      })}
    </ol>
  );
}

/* -------------------------------------------------------------- D3 Mobility */
function PhoneMobility({ entries, lang, onRead }: { entries: Entry[]; lang: Lang; onRead: (slug: string) => void }) {
  const routes = [...entries].reverse();
  return (
    <div className="pm-mobility">
      <div className="pm-route-strip" aria-hidden="true">
        <svg viewBox="0 0 360 44" fill="none">
          <path d="M6 38H354" className="pm-route-base" />
          {routes.map((entry, i) => {
            const x = 98 + i * 84;
            return (
              <g key={entry.slug}>
                <path d={`M6 38C6 ${6 + i * 2} ${x} ${4 + i * 2} ${x} 38`} className="pm-route-arc" />
                <circle cx={x} cy="38" r="2.8" className="pm-route-dot" />
              </g>
            );
          })}
          <circle cx="6" cy="38" r="3.8" className="pm-route-origin" />
        </svg>
        <p className="pm-route-caption">
          <code>AGP → {routes.length}</code>
          <span>{tx(bi('Desde Málaga', 'From Málaga'), lang)}</span>
        </p>
      </div>

      <ol className="pm-list">
        {routes.map((entry) => {
          const [city, country] = entry.where.split(',');
          return (
            <li key={entry.slug}>
              <button type="button" className="pm-row" onClick={() => onRead(entry.slug)}>
                <span className="pm-row-main">
                  <span className="pm-row-title">{city?.trim() || entry.where}</span>
                  <span className="pm-row-meta">{[country?.trim(), entry.title, entry.when].filter(Boolean).join(' · ')}</span>
                </span>
                <RowArrow />
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/* ------------------------------------------------------------- A4 Languages */
function PhoneLanguages({ plate, lang, onRead }: { plate: Plate; lang: Lang; onRead: (slug: string) => void }) {
  const [card] = cardsOnPlate(plate);
  const canOpen = Boolean(card.open && entryBySlug(card.open));
  return (
    <div className="pm-languages">
      <ol className="pm-list">
        {card.langs?.map(([code, level, marks], idx) => (
          <li key={idx} className="pm-static-row pm-lang-row">
            <code className="pm-lang-code">{tx(code, lang)}</code>
            <span className="pm-row-main">
              <strong className="pm-row-title">{tx(level, lang)}</strong>
            </span>
            <span className="pm-lang-meter" aria-hidden="true">
              {Array.from({ length: 5 }, (_, i) => <i key={i} data-filled={i < marks || undefined} />)}
            </span>
          </li>
        ))}
      </ol>
      {card.note && <p className="pm-footnote">{tx(card.note, lang)}</p>}
      {canOpen && (
        <button type="button" className="pm-more-link" onClick={() => onRead(card.open!)}>
          <span>{tx(card.title, lang)}</span>
          <RowArrow />
        </button>
      )}
    </div>
  );
}

/* ------------------------------------------------------------- B4 Off the CV */
function PhoneCabinet({ entries, onRead }: { entries: Entry[]; onRead: (slug: string) => void }) {
  return (
    <ol className="pm-list">
      {entries.map((entry) => (
        <li key={entry.slug}>
          <button type="button" className="pm-row" onClick={() => onRead(entry.slug)}>
            <span className="pm-glyph" aria-hidden="true">
              <CabinetGlyph slug={entry.slug} />
            </span>
            <span className="pm-row-main">
              <span className="pm-row-title">{entry.title}</span>
            </span>
            <RowArrow />
          </button>
        </li>
      ))}
    </ol>
  );
}

/* ---------------------------------------------------------------- C4 Podcast */
function PhonePodcast({ plate, lang, onRead }: { plate: Plate; lang: Lang; onRead: (slug: string) => void }) {
  const [card, spotify] = cardsOnPlate(plate);
  const entry = card.open ? entryBySlug(card.open) : undefined;
  const image = entry?.blocks.find(({ type }) => type === 'image');
  const original = image && photoOf(image, lang);
  const cover = original ? { ...original, url: imageSource(original.url, 'small') } : undefined;
  const track = spotify?.spotifyUrl?.replace(/^spotify:track:(\w+)$/, 'https://open.spotify.com/track/$1');
  const [listens, stars] = Array.isArray(card.footer) ? card.footer.map((value) => tx(value, lang)) : [];

  return (
    <div className="pm-podcast">
      <div className="pm-podcast-head">
        {cover && (
          <img className="pm-podcast-art" src={cover.url} alt={cover.alt || tx(card.title, lang)} decoding="async" />
        )}
        <div className="pm-podcast-copy">
          <p className="pm-kicker">{tx(bi('Filosofía · Tecnología', 'Philosophy · Technology'), lang)}</p>
          <h2>{tx(card.title, lang).replace(/\n/g, ' ')}</h2>
        </div>
      </div>

      <p className="pm-spotlight-blurb">{tx(card.blurb, lang)}</p>

      {listens && (
        <dl className="pm-metrics pm-metrics--two">
          <div className="pm-metric">
            <dd>{listens.split('/')[0].trim()}</dd>
            <dt>{tx(bi('escuchas / episodio', 'listens / episode'), lang)}</dt>
          </div>
          <div className="pm-metric">
            <dd className="pm-stars">{stars}</dd>
            <dt>{tx(bi('valoración', 'rating'), lang)}</dt>
          </div>
        </dl>
      )}

      <div className="pm-action-stack">
        {track && (
          <a className="pm-btn pm-btn--primary" href={track} target="_blank" rel="noreferrer">
            <span>{tx(bi('Escuchar en Spotify', 'Listen on Spotify'), lang)}</span>
            <span aria-hidden="true">↗</span>
          </a>
        )}
        {card.open && (
          <button type="button" className="pm-btn pm-btn--secondary" onClick={() => onRead(card.open!)}>
            <span>{tx(bi('Leer la historia', 'Read the story'), lang)}</span>
            <RowArrow />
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
      {mail && (
        <div className="pm-mail-row">
          <a className="pm-mail-link" href={mail} rel="noreferrer">{mailText}</a>
          <button
            type="button"
            className="pm-copy-btn"
            data-copied={copied ? '' : undefined}
            onClick={copyMail}
          >
            {copied ? tx(bi('Copiado', 'Copied'), lang) : tx(bi('Copiar', 'Copy'), lang)}
          </button>
        </div>
      )}

      <ul className="pm-list">
        {others.map(([label, href]) => (
          <li key={href}>
            <a className="pm-row" href={href} target="_blank" rel="noreferrer">
              <span className="pm-row-main">
                <span className="pm-row-title">{tx(label, lang)}</span>
              </span>
              <span className="pm-ext-arrow" aria-hidden="true">↗</span>
            </a>
          </li>
        ))}
      </ul>

      <p className="pm-colophon-line">
        <code>A0 · 1 m² · 3 {tx(bi('tintas', 'inks'), lang)} · Barlow</code>
      </p>
    </div>
  );
}

/* ----------------------------------------------------------- Section Router */
function PhoneSection({
  plate, lang, light, onRead,
}: { plate: Plate; lang: Lang; light: Light; onRead: (slug: string) => void }) {
  const entries = entriesForGroup(plate.group!).map((entry) => describeEntry(entry, lang));
  const title = tx(plate.title, lang);

  switch (plate.face) {
    case 'B2': return <PhoneWork entries={entries} onRead={onRead} />;
    case 'C1': return <PhoneStudies entries={entries} onRead={onRead} />;
    case 'D1': return <PhoneResearch entries={entries} onRead={onRead} />;
    case 'C2':
      return (
        <PhoneCuratedList
          entries={entries}
          title={title}
          moreLabel={tx(bi(`Los ${entries.length} experimentos`, `All ${entries.length} experiments`), lang)}
          lang={lang}
          light={light}
          onRead={onRead}
          renderMeta={(entry) => entry.where}
        />
      );
    case 'D2':
      return (
        <PhoneCuratedList
          entries={entries}
          title={title}
          moreLabel={tx(bi(`Los ${entries.length} proyectos`, `All ${entries.length} projects`), lang)}
          lang={lang}
          light={light}
          onRead={onRead}
          renderMeta={(entry) => `${sentenceCase(entry.where)} · ${entry.when}`}
        />
      );
    case 'A3':
      return (
        <PhoneCuratedList
          entries={entries}
          title={title}
          moreLabel={tx(bi(`Las ${entries.length} competiciones`, `All ${entries.length} competitions`), lang)}
          lang={lang}
          light={light}
          onRead={onRead}
          renderMeta={(entry) => `${entry.when} · ${entry.where}`}
          renderBadge={(entry) => {
            const result = COMPETITION_RESULTS[entry.slug];
            if (!result) return null;
            return (
              <span className="pm-rank" data-win={result.rank === 1 ? '' : undefined}>
                {tx(result.label, lang).split('·')[0].trim()}
              </span>
            );
          }}
        />
      );
    case 'C3': return <PhoneVolunteering entries={entries} onRead={onRead} />;
    case 'D3': return <PhoneMobility entries={entries} lang={lang} onRead={onRead} />;
    case 'B4': return <PhoneCabinet entries={entries} onRead={onRead} />;
    default: return null;
  }
}

function shortLedeFor(plate: Plate, lang: Lang): string | undefined {
  if (plate.kind === 'contact') {
    const [card] = cardsOnPlate(plate);
    return card?.note ? tx(card.note, lang).trim() : undefined;
  }
  if (plate.kind !== 'section') return undefined;
  const [card] = cardsOnPlate(plate);
  const raw = card ? tx(card.subtitle, lang).trim() : '';
  return raw && raw.length <= MAX_SHORT_SUBTITLE ? raw : undefined;
}

export function PhoneFace({
  face, order, lang, light, reduced, onRead, onGo, onOpenIndex,
}: PhoneFaceProps) {
  const plate = plateOf(face)!;
  const open = (slug: string) => onRead(face, slug);

  if (plate.kind === 'cover') {
    return (
      <article className="pm-page" data-face={face} lang={lang}>
        <PhoneCover lang={lang} light={light} reduced={reduced} onGo={onGo} onOpenIndex={onOpenIndex} />
      </article>
    );
  }

  return (
    <article className="pm-page" data-face={face} lang={lang}>
      <ScreenHeader
        face={face}
        order={order}
        title={tx(plate.title, lang)}
        lede={shortLedeFor(plate, lang)}
      />
      <div className="pm-page-body">
        {plate.kind === 'guide' && <PhoneGuide lang={lang} />}
        {plate.kind === 'scholarships' && <PhoneScholarships plate={plate} lang={lang} onRead={open} />}
        {plate.kind === 'section' && <PhoneSection plate={plate} lang={lang} light={light} onRead={open} />}
        {plate.kind === 'spotlight' && <PhoneFrulogy plate={plate} lang={lang} onRead={open} />}
        {plate.kind === 'languages' && <PhoneLanguages plate={plate} lang={lang} onRead={open} />}
        {plate.kind === 'podcast' && <PhonePodcast plate={plate} lang={lang} onRead={open} />}
        {plate.kind === 'contact' && <PhoneContact plate={plate} lang={lang} />}
      </div>
      <UvWhisper face={face} lang={lang} light={light} />
    </article>
  );
}
