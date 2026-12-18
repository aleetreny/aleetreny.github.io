import { useMemo, useState } from 'react';
import { plateOf } from '../../content/imposition';
import {
  cardsOnPlate, describeEntry, entriesForGroup, entryBySlug, marginalia,
} from '../../content/model';
import { COMPETITION_RESULTS, sentenceCase } from '../../faces/sectionData';
import { bi, tx, type Bi, type Lang } from '../../i18n';
import type { RectoFaceId } from '../../sheet/ids';
import type { Light } from '../../table/types';
import { ChevronRight, ClearIcon, SearchIcon } from '../icons';
import { entryMonogram, entryThumbnail, type WorkCategory } from '../navigation';

export type WorkTabProps = {
  category: WorkCategory;
  lang: Lang;
  light: Light;
  onCategory: (category: WorkCategory) => void;
  onRead: (face: RectoFaceId, slug: string) => void;
};

const CATS: readonly { id: WorkCategory; label: Bi; group: string }[] = [
  { id: 'projects', label: bi('Proyectos', 'Projects'), group: 'repos' },
  { id: 'competitions', label: bi('Premios', 'Awards'), group: 'hack' },
  { id: 'research', label: bi('Papers', 'Papers'), group: 'research' },
  { id: 'lab', label: bi('Lab', 'Lab'), group: 'lab' },
];

function shortInstitution(where: string) {
  if (/University College London/i.test(where)) return 'UCL';
  if (/Carlos III/i.test(where)) return 'UC3M';
  if (/Málaga/i.test(where)) return 'UMA';
  return where;
}

export function WorkTab({ category, lang, light, onCategory, onRead }: WorkTabProps) {
  const [query, setQuery] = useState('');
  const cleanQuery = query.trim().toLowerCase();

  const counts = useMemo(
    () => ({
      projects: entriesForGroup('repos').length,
      competitions: entriesForGroup('hack').length,
      research: entriesForGroup('research').length,
      lab: entriesForGroup('lab').length,
    }),
    [],
  );

  const projects = useMemo(
    () => entriesForGroup('repos').map((e) => describeEntry(e, lang)),
    [lang],
  );
  const competitions = useMemo(
    () => entriesForGroup('hack').map((e) => describeEntry(e, lang)),
    [lang],
  );
  const papers = useMemo(
    () => entriesForGroup('research').map((e) => describeEntry(e, lang)),
    [lang],
  );
  const labs = useMemo(
    () => entriesForGroup('lab').map((e) => describeEntry(e, lang)),
    [lang],
  );

  const [frulogyCard] = cardsOnPlate(plateOf('B3')!);
  const frulogyEntry = frulogyCard?.open ? entryBySlug(frulogyCard.open) : undefined;
  const frulogyThumb = frulogyEntry ? entryThumbnail(describeEntry(frulogyEntry, lang), lang) : undefined;

  const filterList = <T extends { title: string; where: string; when: string; summary: string }>(items: T[]) => {
    if (!cleanQuery) return items;
    return items.filter((item) =>
      `${item.title} ${item.where} ${item.when} ${item.summary}`.toLowerCase().includes(cleanQuery),
    );
  };

  const shownProjects = filterList(projects);
  const shownCompetitions = filterList(competitions);
  const shownPapers = filterList(papers);
  const shownLabs = filterList(labs);

  const wins = competitions.filter((e) => COMPETITION_RESULTS[e.slug]?.rank === 1).length;
  const podiums = competitions.filter((e) => {
    const r = COMPETITION_RESULTS[e.slug]?.rank;
    return r === 2 || r === 3;
  }).length;
  const finalists = competitions.filter((e) => COMPETITION_RESULTS[e.slug]?.rank === 'final').length;

  return (
    <div className="ma-stack">
      {/* Category segmented pills */}
      <div className="ma-pills-bar" role="tablist" aria-label={tx(bi('Categorías de obra', 'Work categories'), lang)}>
        {CATS.map((cat) => (
          <button
            key={cat.id}
            type="button"
            role="tab"
            className="ma-pill"
            aria-selected={category === cat.id}
            onClick={() => {
              setQuery('');
              onCategory(cat.id);
            }}
          >
            <span>{tx(cat.label, lang)}</span>
            <code className="ma-pill-count">{counts[cat.id]}</code>
          </button>
        ))}
      </div>

      {/* Inline instant search */}
      <label className="ma-search">
        <SearchIcon />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={tx(bi('Filtrar por título, tema o ciudad…', 'Filter by title, topic or city…'), lang)}
          aria-label={tx(bi('Filtrar lista', 'Filter list'), lang)}
        />
        {query && (
          <button
            type="button"
            className="ma-search-clear"
            onClick={() => setQuery('')}
            aria-label={tx(bi('Borrar búsqueda', 'Clear search'), lang)}
          >
            <ClearIcon />
          </button>
        )}
      </label>

      {/* PROYECTOS (D2 + Frulogy B3) */}
      {category === 'projects' && (
        <>
          {!cleanQuery && frulogyCard && (
            <section className="ma-card ma-spotlight-card">
              <div className="ma-spotlight-top">
                {frulogyThumb && (
                  <img className="ma-spotlight-img ma-spotlight-img--logo" src={frulogyThumb.url} alt={frulogyThumb.alt} decoding="async" />
                )}
                <div className="ma-spotlight-head">
                  <span className="ma-inline-tag ma-inline-tag--lime">
                    {tx(bi('Emprendimiento', 'Entrepreneurship'), lang)}
                  </span>
                  <h2>{tx(frulogyCard.title, lang)}</h2>
                </div>
              </div>
              <p className="ma-spotlight-blurb">{tx(frulogyCard.blurb, lang)}</p>
              {frulogyCard.grid && (
                <dl className="ma-metrics-2x2">
                  {frulogyCard.grid.map(([val, label], i) => (
                    <div key={i} className="ma-metric-cell">
                      <dd>{tx(val, lang)}</dd>
                      <dt>{tx(label, lang)}</dt>
                    </div>
                  ))}
                </dl>
              )}
              {frulogyCard.open && (
                <button
                  type="button"
                  className="ma-btn ma-btn--primary"
                  onClick={() => onRead('B3', frulogyCard.open!)}
                >
                  <span>{tx(bi('Leer la historia de Frulogy', 'Read Frulogy’s story'), lang)}</span>
                  <ChevronRight size={15} />
                </button>
              )}
            </section>
          )}

          <section className="ma-section">
            <div className="ma-section-head">
              <h2>{tx(bi('Productos y código', 'Products & code'), lang)}</h2>
              <code className="ma-count">{shownProjects.length}</code>
            </div>
            {shownProjects.length > 0 ? (
              <div className="ma-grid-2">
                {shownProjects.map((entry) => {
                  const thumb = entryThumbnail(entry, lang);
                  return (
                    <button
                      key={entry.slug}
                      type="button"
                      className="ma-card ma-media-card"
                      onClick={() => onRead('D2', entry.slug)}
                    >
                      <div className="ma-media-box">
                        {thumb ? (
                          <img src={thumb.url} alt={thumb.alt} loading="lazy" decoding="async" />
                        ) : (
                          <div className="ma-media-stamp">
                            <span>{entryMonogram(entry.title)}</span>
                            <small>{sentenceCase(entry.where)}</small>
                          </div>
                        )}
                        <span className="ma-pill-badge">{entry.when}</span>
                      </div>
                      <div className="ma-media-body">
                        <span className="ma-media-kicker">{sentenceCase(entry.where)}</span>
                        <strong className="ma-media-title">{entry.title}</strong>
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="ma-card ma-empty">
                <p>{tx(bi('Ningún proyecto coincide con esa búsqueda.', 'No project matches that filter.'), lang)}</p>
                <button type="button" className="ma-btn ma-btn--secondary" onClick={() => setQuery('')}>
                  {tx(bi('Mostrar todos', 'Show all'), lang)}
                </button>
              </div>
            )}
          </section>
        </>
      )}

      {/* PREMIOS / COMPETICIONES (A3) */}
      {category === 'competitions' && (
        <>
          {!cleanQuery && (
            <div className="ma-grid-3">
              <div className="ma-card ma-stat-tile ma-stat-tile--lime">
                <strong>{wins}</strong>
                <span>{tx(bi('1.º puesto', '1st place'), lang)}</span>
              </div>
              <div className="ma-card ma-stat-tile">
                <strong>{podiums}</strong>
                <span>{tx(bi('Podios', 'Podiums'), lang)}</span>
              </div>
              <div className="ma-card ma-stat-tile">
                <strong>{finalists}</strong>
                <span>{tx(bi('Finalista', 'Finalist'), lang)}</span>
              </div>
            </div>
          )}

          <section className="ma-section">
            <div className="ma-section-head">
              <h2>{tx(bi('Hackathones y concursos', 'Hackathons & competitions'), lang)}</h2>
              <code className="ma-count">{shownCompetitions.length}</code>
            </div>
            {shownCompetitions.length > 0 ? (
              <div className="ma-card ma-list-card">
                {shownCompetitions.map((entry) => {
                  const thumb = entryThumbnail(entry, lang);
                  const result = COMPETITION_RESULTS[entry.slug];
                  const isWin = result?.rank === 1;
                  return (
                    <button
                      key={entry.slug}
                      type="button"
                      className="ma-list-row"
                      data-current={isWin ? '' : undefined}
                      onClick={() => onRead('A3', entry.slug)}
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
                        </span>
                        <span className="ma-row-meta">{[entry.where, entry.when].filter(Boolean).join(' · ')}</span>
                        {result && (
                          <span className={`ma-inline-tag ${isWin ? 'ma-inline-tag--lime' : 'ma-inline-tag--muted'}`}>
                            {tx(result.label, lang)}
                          </span>
                        )}
                      </span>
                      <ChevronRight />
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="ma-card ma-empty">
                <p>{tx(bi('Ninguna competición coincide con esa búsqueda.', 'No competition matches that filter.'), lang)}</p>
                <button type="button" className="ma-btn ma-btn--secondary" onClick={() => setQuery('')}>
                  {tx(bi('Mostrar todas', 'Show all'), lang)}
                </button>
              </div>
            )}
          </section>
        </>
      )}

      {/* PAPERS / INVESTIGACIÓN (D1) */}
      {category === 'research' && (
        <section className="ma-section">
          <div className="ma-section-head">
            <h2>{tx(bi('Investigación', 'Research'), lang)}</h2>
            <code className="ma-count">{shownPapers.length}</code>
          </div>
          {!cleanQuery && (
            <p className="ma-section-lede">
              {tx(bi('Dos TFG, un TFM y cinco artículos académicos.', 'Two BSc theses, one MSc thesis, and five papers.'), lang)}
            </p>
          )}
          {shownPapers.length > 0 ? (
            <div className="ma-card ma-list-card">
              {shownPapers.map((entry) => (
                <button
                  key={entry.slug}
                  type="button"
                  className="ma-list-row ma-list-row--paper"
                  onClick={() => onRead('D1', entry.slug)}
                >
                  <span className="ma-paper-badge">
                    <code>{shortInstitution(entry.where)}</code>
                    <span>{entry.when}</span>
                  </span>
                  <span className="ma-row-copy">
                    <strong>{entry.title}</strong>
                    {entry.summary && <span className="ma-row-summary">{entry.summary}</span>}
                  </span>
                  <ChevronRight />
                </button>
              ))}
            </div>
          ) : (
            <div className="ma-card ma-empty">
              <p>{tx(bi('Ningún artículo coincide con esa búsqueda.', 'No paper matches that filter.'), lang)}</p>
              <button type="button" className="ma-btn ma-btn--secondary" onClick={() => setQuery('')}>
                {tx(bi('Mostrar todos', 'Show all'), lang)}
              </button>
            </div>
          )}
        </section>
      )}

      {/* LABORATORIO (C2) */}
      {category === 'lab' && (
        <section className="ma-section">
          <div className="ma-section-head">
            <h2>{tx(bi('Experimentos con datos', 'Data experiments'), lang)}</h2>
            <code className="ma-count">{shownLabs.length}</code>
          </div>
          {!cleanQuery && (
            <p className="ma-section-lede">
              {tx(bi('Diez piezas cortas de matemáticas, simulación y modelado.', 'Ten short pieces of maths, simulation, and modelling.'), lang)}
            </p>
          )}
          {shownLabs.length > 0 ? (
            <div className="ma-grid-2">
              {shownLabs.map((entry) => (
                <button
                  key={entry.slug}
                  type="button"
                  className="ma-card ma-lab-tile"
                  onClick={() => onRead('C2', entry.slug)}
                >
                  <div className="ma-lab-top">
                    <span className="ma-inline-tag ma-inline-tag--muted">{entry.where}</span>
                    <ChevronRight size={14} />
                  </div>
                  <strong className="ma-lab-title">{entry.title}</strong>
                  {entry.summary && <p className="ma-lab-summary">{entry.summary}</p>}
                </button>
              ))}
            </div>
          ) : (
            <div className="ma-card ma-empty">
              <p>{tx(bi('Ningún experimento coincide con esa búsqueda.', 'No experiment matches that filter.'), lang)}</p>
              <button type="button" className="ma-btn ma-btn--secondary" onClick={() => setQuery('')}>
                {tx(bi('Mostrar todos', 'Show all'), lang)}
              </button>
            </div>
          )}
        </section>
      )}

      {light === 'uv' && marginalia[3] && (
        <p className="ma-uv-note">
          <code>UV</code>
          <span>{tx(marginalia[3].text, lang)}</span>
        </p>
      )}
    </div>
  );
}
