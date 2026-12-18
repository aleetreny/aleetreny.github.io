import { plateOf } from '../../content/imposition';
import {
  cardsOnPlate, describeEntry, entriesForGroup, entryBySlug, marginalia, type Card,
} from '../../content/model';
import { AWARDS } from '../../faces/awards';
import { bi, tx, type Bi, type Lang } from '../../i18n';
import type { RectoFaceId } from '../../sheet/ids';
import type { Light } from '../../table/types';
import { ChevronRight } from '../icons';
import { entryMonogram, entryThumbnail, isLogoThumb, type ProfileFilter } from '../navigation';

export type ProfileTabProps = {
  filter: ProfileFilter;
  lang: Lang;
  light: Light;
  onFilter: (filter: ProfileFilter) => void;
  onRead: (face: RectoFaceId, slug: string) => void;
};

const FILTERS: readonly { id: ProfileFilter; label: Bi }[] = [
  { id: 'all', label: bi('Todo', 'All') },
  { id: 'work', label: bi('Trabajo', 'Work') },
  { id: 'edu', label: bi('Estudios', 'Studies') },
  { id: 'scholarships', label: bi('Becas', 'Grants') },
  { id: 'mobility', label: bi('Movilidad', 'Mobility') },
];

const STUDY_FIRST_YEAR = 2020;
const STUDY_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function studyPos(month: string, year: string) {
  return ((Number(year) - STUDY_FIRST_YEAR) * 12 + Math.max(0, STUDY_MONTHS.indexOf(month))) / 96 * 100;
}

const cardAmount = (card: Card) => Number(tx(card.barCaption, 'en').replace(/[^\d]/g, '')) || 0;

export function ProfileTab({ filter, lang, light, onFilter, onRead }: ProfileTabProps) {
  const workEntries = entriesForGroup('work').map((e) => describeEntry(e, lang));
  const eduEntries = entriesForGroup('edu').map((e) => describeEntry(e, lang));
  const mobilityEntries = [...entriesForGroup('experiencias-internacionales')]
    .reverse()
    .map((e) => describeEntry(e, lang));

  const scholarshipsPlate = plateOf('A2')!;
  const scholarshipCards = cardsOnPlate(scholarshipsPlate);
  const totalGrant = scholarshipCards.reduce((sum, card) => sum + cardAmount(card), 0);

  const langsPlate = plateOf('A4')!;
  const [langsCard] = cardsOnPlate(langsPlate);
  const canOpenLangs = Boolean(langsCard?.open && entryBySlug(langsCard.open));

  const money = (value: number) => new Intl.NumberFormat(lang === 'es' ? 'es-ES' : 'en-GB', {
    style: 'currency', currency: 'EUR', maximumFractionDigits: 0,
  }).format(value);

  const show = (section: Exclude<ProfileFilter, 'all'>) => filter === 'all' || filter === section;
  const focused = filter !== 'all';

  return (
    <div className="ma-stack">
      {/* Sticky segmented pills */}
      <div className="ma-pills-bar" role="tablist" aria-label={tx(bi('Secciones del perfil', 'Profile sections'), lang)}>
        {FILTERS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            className="ma-pill"
            aria-selected={filter === item.id}
            onClick={() => onFilter(item.id)}
          >
            {tx(item.label, lang)}
          </button>
        ))}
      </div>

      {/* Trabajo (B2) */}
      {show('work') && (
        <section className="ma-section">
          <div className="ma-section-head">
            <h2>{tx(bi('Experiencia laboral', 'Work experience'), lang)}</h2>
            <code className="ma-count">{workEntries.length}</code>
          </div>
          <div className="ma-card ma-list-card">
            {workEntries.map((entry, idx) => {
              const thumb = entryThumbnail(entry, lang);
              const isCurrent = idx === 0;
              return (
                <button
                  key={entry.slug}
                  type="button"
                  className="ma-list-row"
                  data-current={isCurrent ? '' : undefined}
                  onClick={() => onRead('B2', entry.slug)}
                >
                  <span className={`ma-row-thumb${isLogoThumb(entry.slug) ? ' ma-row-thumb--logo' : ''}`}>
                    {thumb ? (
                      <img src={thumb.url} alt={thumb.alt} loading="lazy" decoding="async" />
                    ) : (
                      <span>{entryMonogram(entry.title)}</span>
                    )}
                  </span>
                  <span className="ma-row-copy">
                    <span className="ma-row-title-line">
                      <strong>{entry.title}</strong>
                      {isCurrent && (
                        <span className="ma-inline-tag ma-inline-tag--lime">
                          {tx(bi('Ahora', 'Now'), lang)}
                        </span>
                      )}
                    </span>
                    <span className="ma-row-meta">{[entry.where, entry.when].filter(Boolean).join(' · ')}</span>
                    {entry.summary && <span className="ma-row-summary">{entry.summary}</span>}
                  </span>
                  <ChevronRight />
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Estudios (C1) */}
      {show('edu') && (
        <section className="ma-section">
          <div className="ma-section-head">
            <h2>{tx(bi('Formación académica', 'Education'), lang)}</h2>
            <code className="ma-count">2020–27</code>
          </div>
          <div className="ma-card ma-list-card">
            {eduEntries.map((entry) => {
              const thumb = entryThumbnail(entry, lang);
              const dates = tx(entry.source.metadata.when, 'en').match(/(\w{3}) (\d{4})\s*→\s*(\w{3}) (\d{4})/);
              const start = dates ? studyPos(dates[1], dates[2]) : 0;
              const span = dates ? Math.max(10, studyPos(dates[3], dates[4]) - start) : 25;
              const isNext = entry.slug === 'ucl';
              return (
                <button
                  key={entry.slug}
                  type="button"
                  className="ma-list-row ma-list-row--study"
                  data-current={isNext ? '' : undefined}
                  onClick={() => onRead('C1', entry.slug)}
                >
                  <span className="ma-row-thumb ma-row-thumb--tint">
                    {thumb ? (
                      <img src={thumb.url} alt={thumb.alt} loading="lazy" decoding="async" />
                    ) : (
                      <span>{entryMonogram(entry.title)}</span>
                    )}
                  </span>
                  <span className="ma-row-copy">
                    <span className="ma-row-title-line">
                      <strong>{entry.title}</strong>
                      {isNext && (
                        <span className="ma-inline-tag ma-inline-tag--blue">
                          {tx(bi('Siguiente', 'Next'), lang)}
                        </span>
                      )}
                    </span>
                    <span className="ma-row-meta">{[entry.where, entry.when].filter(Boolean).join(' · ')}</span>
                    {focused && entry.summary && <span className="ma-row-summary">{entry.summary}</span>}
                    <span className="ma-track" aria-hidden="true">
                      <i style={{ left: `${start}%`, width: `${span}%` }} data-accent={isNext ? '' : undefined} />
                    </span>
                  </span>
                  <ChevronRight />
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Becas (A2) */}
      {show('scholarships') && (
        <section className="ma-section">
          <div className="ma-section-head">
            <h2>{tx(bi('Becas de posgrado', 'Postgraduate scholarships'), lang)}</h2>
            <code className="ma-count">{money(totalGrant)}</code>
          </div>

          <div className="ma-card ma-grant-banner">
            <div className="ma-grant-total">
              <strong>{money(totalGrant)}</strong>
              <span>
                {tx(bi(
                  `${scholarshipCards.length} becas competitivas concedidas para estudiar en el extranjero`,
                  `${scholarshipCards.length} competitive scholarships awarded for graduate study abroad`,
                ), lang)}
              </span>
            </div>
          </div>

          <div className={focused ? 'ma-stack ma-stack--tight' : 'ma-grid-2'}>
            {scholarshipCards.map((card) => {
              const award = AWARDS[card.id];
              const amount = money(cardAmount(card));
              return (
                <article key={card.id} className="ma-card ma-grant-card">
                  <div className="ma-grant-head">
                    {award?.logo && (
                      <img className="ma-grant-logo" src={award.logo} alt={tx(card.title, lang)} />
                    )}
                    <code className="ma-grant-year">{award?.year ?? tx(card.note, lang)}</code>
                  </div>
                  <strong className="ma-grant-amount">{amount}</strong>
                  <h3 className="ma-grant-name">{tx(card.title, lang)}</h3>
                  <p className="ma-grant-prog">
                    {award ? tx(focused ? award.line : award.programme, lang) : tx(card.blurb, lang)}
                  </p>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Idiomas (A4) — shown in 'all' and 'edu' for rich balance */}
      {(filter === 'all' || filter === 'edu') && langsCard?.langs && (
        <section className="ma-section">
          <div className="ma-section-head">
            <h2>{tx(bi('Idiomas', 'Languages'), lang)}</h2>
            {canOpenLangs && (
              <button
                type="button"
                className="ma-link-btn"
                onClick={() => onRead('A4', langsCard.open!)}
              >
                {tx(bi('Detalle', 'Details'), lang)}
              </button>
            )}
          </div>
          <div className="ma-grid-3">
            {langsCard.langs.map(([code, level, marks], idx) => (
              <div key={idx} className="ma-card ma-lang-tile">
                <code className="ma-lang-code">{tx(code, lang)}</code>
                <strong className="ma-lang-level">{tx(level, lang)}</strong>
                <span className="ma-lang-bars" aria-hidden="true">
                  {Array.from({ length: 5 }, (_, i) => <i key={i} data-on={i < marks || undefined} />)}
                </span>
              </div>
            ))}
          </div>
          {langsCard.note && <p className="ma-caption-note">{tx(langsCard.note, lang)}</p>}
        </section>
      )}

      {/* Movilidad (D3) */}
      {show('mobility') && (
        <section className="ma-section">
          <div className="ma-section-head">
            <h2>{tx(bi('Movilidad internacional', 'International mobility'), lang)}</h2>
            <code className="ma-count">AGP → {mobilityEntries.length}</code>
          </div>

          <div className="ma-card ma-route-card" aria-hidden="true">
            <svg viewBox="0 0 360 46" fill="none">
              <path d="M10 38H350" className="ma-arc-base" />
              {mobilityEntries.map((entry, i) => {
                const x = 102 + i * 80;
                return (
                  <g key={entry.slug}>
                    <path d={`M10 38C10 ${6 + i * 2} ${x} ${4 + i * 2} ${x} 38`} className="ma-arc-line" />
                    <circle cx={x} cy={38} r="3" className="ma-arc-dot" />
                  </g>
                );
              })}
              <circle cx="10" cy="38" r="4" className="ma-arc-origin" />
            </svg>
            <div className="ma-route-meta">
              <code>AGP · MÁLAGA</code>
              <span>{tx(bi('4 estancias europeas', '4 European stays'), lang)}</span>
            </div>
          </div>

          <div className="ma-grid-2">
            {mobilityEntries.map((entry) => {
              const thumb = entryThumbnail(entry, lang);
              const [city, country] = entry.where.split(',');
              return (
                <button
                  key={entry.slug}
                  type="button"
                  className="ma-card ma-media-card"
                  onClick={() => onRead('D3', entry.slug)}
                >
                  <div className="ma-media-box">
                    {thumb ? (
                      <img src={thumb.url} alt={thumb.alt} loading="lazy" decoding="async" />
                    ) : (
                      <div className="ma-media-stamp">
                        <span>{entryMonogram(city?.trim() || entry.where)}</span>
                        <small>{country?.trim() || entry.title}</small>
                      </div>
                    )}
                    <span className="ma-pill-badge">{entry.when}</span>
                  </div>
                  <div className="ma-media-body">
                    <span className="ma-media-kicker">{country?.trim() || entry.title}</span>
                    <strong className="ma-media-title">{city?.trim() || entry.where}</strong>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {light === 'uv' && marginalia[1] && (
        <p className="ma-uv-note">
          <code>UV</code>
          <span>{tx(marginalia[1].text, lang)}</span>
        </p>
      )}
    </div>
  );
}
