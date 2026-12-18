import { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { imageSource } from '../../content/model';
import { bi, tx, type Bi, type Lang } from '../../i18n';
import {
  boxes, CALLOUTS, cardCity, COUNTRY_COUNT, placeMarks, posterText, tierList,
} from '../../poster/landscape';
import type { Drawing } from '../../poster/worldDrawing';
import { loadWorldExplorer, prefetchWorldExplorer } from '../../shell/prefetch';
import type { Light } from '../../table/types';
import { ClearIcon, ExpandIcon, SearchIcon } from '../icons';
import type { TravelView } from '../navigation';

const WorldExplorer = lazy(() => loadWorldExplorer().then((m) => ({ default: m.WorldExplorer })));
const worldBox = boxes.world;

export type TravelTabProps = {
  view: TravelView;
  lang: Lang;
  light: Light;
  onView: (view: TravelView) => void;
  onReadStamp: (slug: string) => void;
};

const VIEWS: readonly { id: TravelView; label: Bi }[] = [
  { id: 'postcards', label: bi('Postales', 'Postcards') },
  { id: 'tiers', label: bi('Tier list', 'Tier list') },
  { id: 'cities', label: bi('Ciudades', 'Cities') },
];

export function TravelTab({ view, lang, light, onView, onReadStamp }: TravelTabProps) {
  const [world, setWorld] = useState<Drawing | null>(null);
  const [exploring, setExploring] = useState(false);
  const [cityQuery, setCityQuery] = useState('');

  useEffect(() => {
    let live = true;
    void loadWorldExplorer()
      .then(({ drawWorld }) => drawWorld())
      .then((drawing) => { if (live) setWorld(drawing); });
    return () => { live = false; };
  }, []);

  const featured = useMemo(
    () => CALLOUTS.flatMap(({ n }) => {
      const found = cardCity(n);
      return found ? [found] : [];
    }),
    [],
  );

  const [leadPostcard, ...gridPostcards] = featured;

  const filteredCities = useMemo(() => {
    const q = cityQuery.trim().toLowerCase();
    if (!q) return placeMarks;
    return placeMarks.filter((mark) =>
      `${tx(mark.name, lang)} ${tx(mark.country, lang)} ${mark.code}`.toLowerCase().includes(q),
    );
  }, [cityQuery, lang]);

  return (
    <div className="ma-stack">
      {/* Interactive world map hero card */}
      <section className="ma-card ma-world-card">
        <div className="ma-world-card-head">
          <div>
            <h2>{tx(posterText.title, lang)}</h2>
            <p className="ma-world-sub">
              {tx(bi(
                `${placeMarks.length} ciudades en ${COUNTRY_COUNT} países`,
                `${placeMarks.length} cities in ${COUNTRY_COUNT} countries`,
              ), lang)}
            </p>
          </div>
          <code className="ma-count">{COUNTRY_COUNT}</code>
        </div>

        <button
          type="button"
          className="ma-world-canvas"
          style={{ aspectRatio: `${worldBox.w} / ${worldBox.h}` }}
          onPointerEnter={prefetchWorldExplorer}
          onClick={() => setExploring(true)}
          aria-label={tx(bi('Abrir mapa del mundo interactivo', 'Open interactive world map'), lang)}
        >
          <svg
            className="ma-world-svg"
            viewBox={`${worldBox.x} ${worldBox.y} ${worldBox.w} ${worldBox.h}`}
            aria-hidden="true"
          >
            {world && (
              <>
                <path className="ma-world-grat" d={world.graticule} vectorEffect="non-scaling-stroke" />
                <path className="ma-world-land" d={world.land} vectorEffect="non-scaling-stroke" />
                <path className="ma-world-borders" d={world.borders} vectorEffect="non-scaling-stroke" />
              </>
            )}
            {placeMarks.map((mark) => (
              <circle key={mark.key} cx={mark.world.x} cy={mark.world.y} r={3.2} className="ma-world-pin" />
            ))}
          </svg>
        </button>

        <button
          type="button"
          className="ma-btn ma-btn--primary"
          onPointerEnter={prefetchWorldExplorer}
          onClick={() => setExploring(true)}
        >
          <ExpandIcon />
          <span>{tx(bi('Explorar mapa interactivo', 'Explore interactive map'), lang)}</span>
        </button>
      </section>

      {/* View segmented switcher */}
      <div className="ma-pills-bar" role="tablist" aria-label={tx(bi('Vistas de viajes', 'Travel views'), lang)}>
        {VIEWS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            className="ma-pill"
            aria-selected={view === item.id}
            onClick={() => onView(item.id)}
          >
            <span>{tx(item.label, lang)}</span>
            {item.id === 'cities' && <code className="ma-pill-count">{placeMarks.length}</code>}
          </button>
        ))}
      </div>

      {/* POSTALES (1 wide lead + 8 in symmetric 4x2 grid = 9, zero orphans) */}
      {view === 'postcards' && (
        <section className="ma-stack ma-stack--tight">
          <blockquote className="ma-card ma-quote-card">
            {tx(posterText.lede, lang)}
          </blockquote>

          {leadPostcard && (
            <button
              type="button"
              className="ma-card ma-postcard-lead"
              onClick={() => onReadStamp(leadPostcard.city.slug)}
            >
              <div className="ma-postcard-lead-img">
                <img
                  src={imageSource(leadPostcard.city.photo, 'small')}
                  alt={tx(leadPostcard.city.name, lang)}
                  decoding="async"
                />
                <span className="ma-pill-badge">{leadPostcard.city.code}</span>
              </div>
              <div className="ma-postcard-lead-copy">
                <strong>{tx(leadPostcard.city.name, lang)}</strong>
                <span>{tx(leadPostcard.city.country, lang)}</span>
              </div>
            </button>
          )}

          <div className="ma-grid-2">
            {gridPostcards.map(({ city }) => (
              <button
                key={city.slug}
                type="button"
                className="ma-card ma-media-card"
                onClick={() => onReadStamp(city.slug)}
              >
                <div className="ma-media-box ma-media-box--photo">
                  <img
                    src={imageSource(city.photo, 'small')}
                    alt={tx(city.name, lang)}
                    loading="lazy"
                    decoding="async"
                  />
                  <span className="ma-pill-badge">{city.code}</span>
                </div>
                <div className="ma-media-body">
                  <span className="ma-media-kicker">{tx(city.country, lang)}</span>
                  <strong className="ma-media-title">{tx(city.name, lang)}</strong>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* TIER LIST DE PAÍSES (S - D) */}
      {view === 'tiers' && (
        <section className="ma-stack ma-stack--tight">
          <p className="ma-section-lede">
            {tx(bi(
              'Mi ranking personal de países visitados (España juega en casa). Pulsa un país para ver sus fotos.',
              'My personal ranking of visited countries (Spain is home). Tap a country to open its photos.',
            ), lang)}
          </p>
          {tierList.map((group) => (
            <div key={group.tier} className="ma-card ma-tier-card" data-tier={group.tier}>
              <div className="ma-tier-head">
                <span className="ma-tier-letter">{group.tier}</span>
                <div className="ma-tier-meta">
                  <strong>{tx(group.label, lang)}</strong>
                  <code>{group.countries.length}</code>
                </div>
              </div>
              <div className="ma-tier-chips">
                {group.countries.map((country) => (
                  country.slug ? (
                    <button
                      key={country.code}
                      type="button"
                      className="ma-country-chip"
                      onClick={() => onReadStamp(country.slug!)}
                    >
                      <code>{country.code}</code>
                      <span>{tx(country.name, lang)}</span>
                      {country.cities.length > 1 && <small>{country.cities.length}</small>}
                    </button>
                  ) : (
                    <span key={country.code} className="ma-country-chip ma-country-chip--plain">
                      <code>{country.code}</code>
                      <span>{tx(country.name, lang)}</span>
                    </span>
                  )
                ))}
              </div>
            </div>
          ))}
        </section>
      )}

      {/* TODAS LAS CIUDADES (3-col symmetric contact sheet + instant search) */}
      {view === 'cities' && (
        <section className="ma-stack ma-stack--tight">
          <label className="ma-search">
            <SearchIcon />
            <input
              type="search"
              value={cityQuery}
              onChange={(e) => setCityQuery(e.target.value)}
              placeholder={tx(bi('Buscar ciudad o país…', 'Search city or country…'), lang)}
              aria-label={tx(bi('Buscar ciudad', 'Search city'), lang)}
            />
            {cityQuery && (
              <button
                type="button"
                className="ma-search-clear"
                onClick={() => setCityQuery('')}
                aria-label={tx(bi('Borrar búsqueda', 'Clear search'), lang)}
              >
                <ClearIcon />
              </button>
            )}
          </label>

          {filteredCities.length > 0 ? (
            <div className="ma-grid-3 ma-city-grid">
              {filteredCities.map((mark) => (
                <button
                  key={mark.slug}
                  type="button"
                  className="ma-city-tile"
                  onClick={() => onReadStamp(mark.slug)}
                >
                  <span className="ma-city-crop">
                    <img
                      src={imageSource(mark.photo, 'small')}
                      alt={tx(mark.name, lang)}
                      loading="lazy"
                      decoding="async"
                    />
                  </span>
                  <span className="ma-city-name">{tx(mark.name, lang)}</span>
                </button>
              ))}
            </div>
          ) : (
            <div className="ma-card ma-empty">
              <p>{tx(bi('No hay ninguna ciudad con ese nombre.', 'No city matches that query.'), lang)}</p>
              <button type="button" className="ma-btn ma-btn--secondary" onClick={() => setCityQuery('')}>
                {tx(bi('Ver todas', 'Show all'), lang)}
              </button>
            </div>
          )}
        </section>
      )}

      {light === 'uv' && (
        <p className="ma-uv-note">
          <code>UV</code>
          <span>
            {tx(bi(
              'Cero valor para RR. HH., pero aquí es donde se ve quién soy.',
              'Zero HR value, yet this is where you actually see who I am.',
            ), lang)}
          </span>
        </p>
      )}

      {exploring && (
        <Suspense fallback={null}>
          <WorldExplorer
            lang={lang}
            onRead={(slug) => onReadStamp(slug)}
            onClose={() => setExploring(false)}
          />
        </Suspense>
      )}
    </div>
  );
}
