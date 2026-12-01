import { useEffect, useState } from 'react';
import { imageSource } from '../content/model';
import { bi, tx, type Lang } from '../i18n';
import {
  boxes, CALLOUTS, chapters, placeMarks, posterText, stampMarks, type PlaceMark, type StampMark,
} from '../poster/landscape';
import { drawWorld, WorldExplorer, type Drawing } from '../poster/WorldExplorer';
import type { VersoSection } from '../shell/routes';
import type { Light } from '../table/types';
import { PHONE_TOUR } from './tour';

export type PhoneVersoProps = {
  section?: VersoSection;
  order: number;
  lang: Lang;
  light: Light;
  onReadStamp: (slug: string) => void;
  onGo: (path: string) => void;
};

const placeName = (mark: StampMark, lang: Lang) => tx(mark.stamp.city, lang) || tx(mark.stamp.place, lang);

function placeTitle(mark: PlaceMark, lang: Lang) {
  const name = tx(mark.name, lang);
  const country = tx(mark.stamps[0].place, lang);
  const years = [...new Set(mark.stamps.map(({ year }) => year))].sort().join(', ');
  return { name, country: name === country ? '' : country, years };
}

function Chevron() {
  return (
    <svg className="pm-chevron" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" fill="none">
      <path d="M6 3.5 10.5 8 6 12.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="square" />
    </svg>
  );
}

function GlobeIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8">
      <circle cx="12" cy="12" r="9" />
      <path d="M3.5 9h17M3.5 15h17M12 3a13 13 0 0 1 0 18M12 3a13 13 0 0 0 0 18" />
    </svg>
  );
}

function VersoHead({
  code, order, title, subtitle, lang,
}: { code: 'R1' | 'R2' | 'R3'; order: number; title: string; subtitle?: string; lang: Lang }) {
  return (
    <header className="pm-face-head">
      <div className="pm-face-meta">
        <span className="pm-face-key">
          <GlobeIcon />
          <code>{code} · {tx(bi('Reverso', 'Back'), lang)}</code>
        </span>
        <span className="pm-face-folio" aria-label={`${order} / ${PHONE_TOUR.length}`}>
          <strong>{String(order).padStart(2, '0')}</strong>
          <small>/{PHONE_TOUR.length}</small>
        </span>
      </div>
      <h1>{title}</h1>
      {subtitle && <div className="pm-face-intro"><p>{subtitle}</p></div>}
    </header>
  );
}

function VersoUvBlock({ code, lang, light }: { code: 'R1' | 'R2' | 'R3'; lang: Lang; light: Light }) {
  if (light !== 'uv') return null;
  const copy = {
    R1: bi('Cero valor para RR. HH., pero aquí es donde de verdad se ve quién soy.', 'Zero HR value, but this is where you actually see who I am.'),
    R2: bi('Coleccionando chinchetas como si hubiera premio al llegar a cien.', 'Collecting map pins like there is a prize for hitting a hundred.'),
    R3: bi('Sesenta sellos y todavía haciendo la maleta la noche antes.', 'Sixty stamps and still packing the night before.'),
  }[code];
  return (
    <aside className="pm-uv-note" aria-label={tx(bi('Nota con tinta invisible', 'Invisible-ink note'), lang)}>
      <span className="pm-uv-stamp">{tx(bi(`REVERSO ${code} · TINTA UV`, `VERSO ${code} · UV INK`), lang)}</span>
      <p className="pm-uv-hand">{tx(copy, lang)}</p>
    </aside>
  );
}

/* ------------------------------------------- R1 · Lo demás (Film + Postcards) */
function PostalesChapter({
  order, lang, light, onReadStamp,
}: Pick<PhoneVersoProps, 'order' | 'lang' | 'light' | 'onReadStamp'>) {
  const pinned = CALLOUTS
    .map(({ n }) => stampMarks.find((mark) => mark.n === n))
    .filter((mark): mark is StampMark => Boolean(mark));

  return (
    <article className="pm-sheet" data-verso="postales" lang={lang}>
      <VersoHead
        code="R1"
        order={order}
        title={tx(posterText.title, lang)}
        subtitle={tx(posterText.lede, lang)}
        lang={lang}
      />
      <VersoUvBlock code="R1" lang={lang} light={light} />

      <div className="pm-sheet-body">
        <section className="pm-film-section" aria-label={tx(posterText.film, lang)}>
          <div className="pm-photos-head">
            <span>{tx(posterText.film, lang)} · {stampMarks.length}</span>
            <code>{tx(bi('Desliza →', 'Swipe →'), lang)}</code>
          </div>
          <p className="pm-film-note">{tx(posterText.filmNote, lang)}</p>
          <div className="pm-film-strip" data-phone-hscroll="">
            {stampMarks.map((mark) => {
              const opens = chapters.find(({ marks }) => marks[0] === mark);
              return (
                <button
                  key={mark.slug}
                  type="button"
                  className="pm-film-frame"
                  onClick={() => onReadStamp(mark.slug)}
                  aria-label={`${placeName(mark, lang)} · ${mark.stamp.year}`}
                >
                  <span className="pm-film-sprockets" aria-hidden="true" />
                  <span className="pm-film-top">
                    <code>{String(mark.n).padStart(2, '0')}</code>
                    {opens && <strong className="pm-film-year">{opens.year}</strong>}
                  </span>
                  <span className="pm-film-img">
                    <img
                      src={imageSource(mark.stamp.assetUrl, 'small')}
                      alt=""
                      loading="lazy"
                      decoding="async"
                    />
                  </span>
                  <span className="pm-film-label">{placeName(mark, lang)}</span>
                </button>
              );
            })}
          </div>
        </section>

        <section className="pm-postcards-section" aria-label={tx(bi('Postales destacadas', 'Featured postcards'), lang)}>
          <div className="pm-photos-head">
            <span>{tx(bi('Postales destacadas', 'Pinned memories'), lang)}</span>
            <code>{pinned.length} {tx(bi('recuerdos', 'cards'), lang)}</code>
          </div>
          <div className="pm-postcard-stack">
            {pinned.map((mark) => {
              const note = tx(mark.stamp.note, lang).trim();
              return (
                <button
                  key={mark.slug}
                  type="button"
                  className="pm-postcard"
                  onClick={() => onReadStamp(mark.slug)}
                >
                  <span className="pm-postcard-media">
                    <img
                      src={imageSource(mark.stamp.assetUrl, 'small')}
                      alt={placeName(mark, lang)}
                      loading="lazy"
                      decoding="async"
                    />
                    <code className="pm-postcard-num">#{String(mark.n).padStart(2, '0')}</code>
                  </span>
                  <span className="pm-postcard-body">
                    <span className="pm-postcard-head">
                      <strong>{placeName(mark, lang)}</strong>
                      <code>{mark.stamp.year}</code>
                    </span>
                    {note && <em className="pm-postcard-quote">«{note}»</em>}
                    <span className="pm-postcard-more">
                      {tx(bi('Abrir sello', 'Open stamp'), lang)} <Chevron />
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      </div>
    </article>
  );
}

/* ------------------------------------------- R2 · El mundo (Interactive Map) */
const worldBox = boxes.world;

function WorldChapter({
  order, lang, light, onReadStamp, onGo,
}: Pick<PhoneVersoProps, 'order' | 'lang' | 'light' | 'onReadStamp' | 'onGo'>) {
  const [world, setWorld] = useState<Drawing | null>(null);
  const [selectedKey, setSelectedKey] = useState<string>(() => {
    const featured = placeMarks.find((mark) => mark.stamps.some(({ year }) => year >= '2026')) ?? placeMarks[0];
    return featured?.key ?? '';
  });
  const [exploring, setExploring] = useState(false);

  useEffect(() => {
    let live = true;
    void drawWorld().then((drawing) => { if (live) setWorld(drawing); });
    return () => { live = false; };
  }, []);

  const selected = placeMarks.find((mark) => mark.key === selectedKey) ?? placeMarks[0];
  const selectedInfo = selected ? placeTitle(selected, lang) : null;
  const selectedStamp = selected?.stamps[selected.stamps.length - 1];

  return (
    <article className="pm-sheet" data-verso="mapa" lang={lang}>
      <VersoHead
        code="R2"
        order={order}
        title={tx(posterText.world, lang)}
        subtitle={tx(bi(
          `${placeMarks.length} lugares marcados en ${stampMarks.length} sellos. Pulsa un punto del mapa o ábrelo en grande para hacer zoom.`,
          `${placeMarks.length} places pinned across ${stampMarks.length} stamps. Tap any dot on the map or open it full screen to zoom.`,
        ), lang)}
        lang={lang}
      />
      <VersoUvBlock code="R2" lang={lang} light={light} />

      <div className="pm-sheet-body pm-world-body">
        <div className="pm-world-card">
          <div className="pm-world-stage" style={{ aspectRatio: `${worldBox.w} / ${worldBox.h}` }}>
            {world && (
              <svg className="pm-world-svg" viewBox={`${worldBox.x} ${worldBox.y} ${worldBox.w} ${worldBox.h}`} aria-hidden="true">
                <path className="pm-world-grat" d={world.graticule} vectorEffect="non-scaling-stroke" />
                <path className="pm-world-land" d={world.land} vectorEffect="non-scaling-stroke" />
                <path className="pm-world-borders" d={world.borders} vectorEffect="non-scaling-stroke" />
              </svg>
            )}
            {placeMarks.map((mark) => {
              const isSelected = mark.key === selected?.key;
              const recent = mark.stamps.some(({ year }) => year >= '2026');
              const left = `${((mark.world.x - worldBox.x) / worldBox.w) * 100}%`;
              const top = `${((mark.world.y - worldBox.y) / worldBox.h) * 100}%`;
              const info = placeTitle(mark, lang);
              return (
                <button
                  key={mark.key}
                  type="button"
                  className="pm-world-dot"
                  data-recent={recent ? '' : undefined}
                  aria-pressed={isSelected}
                  style={{ left, top }}
                  aria-label={`${info.name}${info.country ? `, ${info.country}` : ''} · ${info.years}`}
                  onClick={() => setSelectedKey(mark.key)}
                />
              );
            })}
          </div>
          <div className="pm-world-legend">
            <span><i className="pm-dot-swatch" /> {tx(bi('Visitado', 'Visited'), lang)}</span>
            <span><i className="pm-dot-swatch pm-dot-swatch--recent" /> 2026</span>
            <span><i className="pm-dot-swatch pm-dot-swatch--active" /> {tx(bi('Seleccionado', 'Selected'), lang)}</span>
          </div>
        </div>

        {selected && selectedInfo && (
          <button
            type="button"
            className="pm-world-inspector"
            onClick={() => onReadStamp(selected.slug)}
          >
            {selectedStamp?.assetUrl && (
              <img
                className="pm-world-thumb"
                src={imageSource(selectedStamp.assetUrl, 'small')}
                alt=""
                decoding="async"
              />
            )}
            <span className="pm-world-inspector-copy">
              <code>{selectedInfo.years}{selectedInfo.country ? ` · ${selectedInfo.country}` : ''}</code>
              <strong>{selectedInfo.name}</strong>
              <span className="pm-world-inspector-cta">{tx(bi('Ver sello y foto', 'View stamp & photo'), lang)}</span>
            </span>
            <Chevron />
          </button>
        )}

        <button
          type="button"
          className="pm-btn pm-btn--primary pm-btn--full"
          onClick={() => setExploring(true)}
        >
          <span>{tx(bi('Explorar mapa a pantalla completa ⤢', 'Explore full-screen map ⤢'), lang)}</span>
        </button>

        <section className="pm-years-summary" aria-label={tx(bi('Viajes por año', 'Trips by year'), lang)}>
          <div className="pm-photos-head">
            <span>{tx(bi('Año a año', 'Year by year'), lang)}</span>
            <code>{chapters.length} {tx(bi('años', 'years'), lang)}</code>
          </div>
          <div className="pm-year-chips">
            {chapters.map(({ year, marks }) => (
              <button
                key={year}
                type="button"
                className="pm-year-chip"
                onClick={() => onGo('/reverso/archivo')}
              >
                <strong>{year}</strong>
                <span>{marks.length} {tx(bi(marks.length === 1 ? 'sello' : 'sellos', marks.length === 1 ? 'stamp' : 'stamps'), lang)}</span>
              </button>
            ))}
          </div>
        </section>
      </div>

      {exploring && (
        <WorldExplorer
          lang={lang}
          onRead={(slug) => onReadStamp(slug)}
          onClose={() => setExploring(false)}
        />
      )}
    </article>
  );
}

/* ---------------------------------------- R3 · Los 60, en orden (+ Epilogue) */
function ArchiveChapter({
  order, lang, light, onReadStamp, onGo,
}: Pick<PhoneVersoProps, 'order' | 'lang' | 'light' | 'onReadStamp' | 'onGo'>) {
  const [yearFilter, setYearFilter] = useState<string>('all');
  const shownChapters = yearFilter === 'all' ? chapters : chapters.filter(({ year }) => year === yearFilter);

  return (
    <article className="pm-sheet" data-verso="archivo" lang={lang}>
      <VersoHead
        code="R3"
        order={order}
        title={tx(posterText.index, lang)}
        subtitle={tx(bi(
          'Los 60 sellos de pasaporte por orden cronológico, del primero al último. Pulsa cualquiera para ver su foto y su nota.',
          'All 60 passport stamps in chronological order, from the first to the latest. Tap any row to see its photo and note.',
        ), lang)}
        lang={lang}
      />
      <VersoUvBlock code="R3" lang={lang} light={light} />

      <div className="pm-sheet-body">
        <div className="pm-filter-strip" data-phone-hscroll="" role="group" aria-label={tx(bi('Filtrar por año', 'Filter by year'), lang)}>
          <button
            type="button"
            className="pm-filter-pill"
            aria-pressed={yearFilter === 'all'}
            onClick={() => setYearFilter('all')}
          >
            {tx(bi('Todos', 'All'), lang)} <code>{stampMarks.length}</code>
          </button>
          {chapters.map(({ year, marks }) => (
            <button
              key={year}
              type="button"
              className="pm-filter-pill"
              aria-pressed={yearFilter === year}
              onClick={() => setYearFilter(year)}
            >
              {year} <code>{marks.length}</code>
            </button>
          ))}
        </div>

        <div className="pm-archive-groups">
          {shownChapters.map(({ year, marks }) => (
            <section key={year} className="pm-archive-year">
              <h2 className="pm-archive-heading">
                <span>{year}</span>
                <code>{marks.length} {tx(bi(marks.length === 1 ? 'sello' : 'sellos', marks.length === 1 ? 'stamp' : 'stamps'), lang)}</code>
              </h2>
              <ol className="pm-archive-list">
                {marks.map((mark) => {
                  const country = tx(mark.stamp.place, lang);
                  const city = placeName(mark, lang);
                  return (
                    <li key={mark.slug}>
                      <button
                        type="button"
                        className="pm-stamp-row"
                        onClick={() => onReadStamp(mark.slug)}
                      >
                        <code className="pm-stamp-num">{String(mark.n).padStart(2, '0')}</code>
                        <img
                          className="pm-stamp-thumb"
                          src={imageSource(mark.stamp.assetUrl, 'small')}
                          alt=""
                          loading="lazy"
                          decoding="async"
                        />
                        <span className="pm-stamp-copy">
                          <strong>{city}</strong>
                          {country && country !== city && <span>{country}</span>}
                        </span>
                        <Chevron />
                      </button>
                    </li>
                  );
                })}
              </ol>
            </section>
          ))}
        </div>

        <footer className="pm-epilogue">
          <p className="pm-epilogue-kicker">{tx(bi('FIN DE LA HOJA · 19 / 19', 'END OF THE SHEET · 19 / 19'), lang)}</p>
          <h2>{tx(bi('Gracias por llegar hasta el final', 'Thanks for making it to the end'), lang)}</h2>
          <p>{tx(bi(
            'Si quieres charlar, tomar un café o ver el resumen en dos páginas, aquí tienes los accesos directos.',
            'If you fancy a chat, a coffee, or the two-page summary, here are the quick links.',
          ), lang)}</p>
          <div className="pm-epilogue-actions">
            <button type="button" className="pm-btn pm-btn--primary" onClick={() => onGo('/cv')}>
              {tx(bi('Ver CV (PDF)', 'Open CV (PDF)'), lang)}
            </button>
            <button type="button" className="pm-btn pm-btn--outline" onClick={() => onGo('/D4')}>
              {tx(bi('Contacto', 'Contact'), lang)}
            </button>
            <button type="button" className="pm-btn pm-btn--ghost" onClick={() => onGo('/')}>
              {tx(bi('Volver a la portada ↺', 'Back to cover ↺'), lang)}
            </button>
          </div>
        </footer>
      </div>
    </article>
  );
}

export function PhoneVerso(props: PhoneVersoProps) {
  if (props.section === 'mapa') return <WorldChapter {...props} />;
  if (props.section === 'archivo') return <ArchiveChapter {...props} />;
  return <PostalesChapter {...props} />;
}
