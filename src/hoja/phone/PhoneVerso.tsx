import { Suspense, lazy, useEffect, useState } from 'react';
import { imageSource } from '../content/model';
import { bi, tx, type Lang } from '../i18n';
import {
  boxes, CALLOUTS, placeMarks, posterText, stampMarks, type StampMark,
} from '../poster/landscape';
import type { Drawing } from '../poster/worldDrawing';
import { loadWorldExplorer, prefetchWorldExplorer } from '../shell/prefetch';
import type { VersoSection } from '../shell/routeCore';
import type { Light } from '../table/types';
import { PHONE_TOUR } from './tour';

const WorldExplorer = lazy(() => loadWorldExplorer().then((m) => ({ default: m.WorldExplorer })));

export type PhoneVersoProps = {
  section?: VersoSection;
  order: number;
  lang: Lang;
  light: Light;
  onReadStamp: (slug: string) => void;
};

const placeName = (mark: StampMark, lang: Lang) => tx(mark.stamp.city, lang) || tx(mark.stamp.place, lang);
const shortPlace = (mark: StampMark, lang: Lang) =>
  placeName(mark, lang).split(',')[0].split(/\s+(?:y|and)\s+/i)[0].trim();

const GRID_COUNT = 6;

function VersoHeader({
  code, order, title, lede,
}: { code: 'R1' | 'R2'; order: number; title: string; lede?: string }) {
  return (
    <header className="pm-head-block">
      <p className="pm-folio">
        <code>{code}</code>
        <span aria-hidden="true">·</span>
        <code>{String(order).padStart(2, '0')}/{PHONE_TOUR.length}</code>
      </p>
      <h1>{title}</h1>
      {lede && <p className="pm-lede">{lede}</p>}
    </header>
  );
}

function VersoUv({ code, lang, light }: { code: 'R1' | 'R2'; lang: Lang; light: Light }) {
  if (light !== 'uv') return null;
  const copy = code === 'R1'
    ? bi('Cero valor para RR. HH., pero aquí es donde se ve quién soy.', 'Zero HR value, yet this is where you actually see who I am.')
    : bi('Coleccionando chinchetas como si hubiera premio al llegar a cien.', 'Collecting map pins like there is a prize for hitting a hundred.');
  return <p className="pm-uv-whisper">{tx(copy, lang)}</p>;
}

/* ------------------------------------------- R1 · Lo demás (Lede + 6-photo grid) */
function PostalesScreen({
  order, lang, light, onReadStamp,
}: Pick<PhoneVersoProps, 'order' | 'lang' | 'light' | 'onReadStamp'>) {
  const featured = CALLOUTS
    .slice(0, GRID_COUNT)
    .map(({ n }) => stampMarks.find((mark) => mark.n === n))
    .filter((mark): mark is StampMark => Boolean(mark));

  return (
    <article className="pm-page" data-verso="postales" lang={lang}>
      <VersoHeader
        code="R1"
        order={order}
        title={tx(posterText.title, lang)}
        lede={tx(posterText.lede, lang)}
      />

      <div className="pm-page-body pm-verso-body">
        <div className="pm-photo-grid">
          {featured.map((mark) => (
            <button
              key={mark.slug}
              type="button"
              className="pm-photo-tile"
              onClick={() => onReadStamp(mark.slug)}
            >
              <span className="pm-photo-crop">
                <img
                  src={imageSource(mark.stamp.assetUrl, 'small')}
                  alt={placeName(mark, lang)}
                  loading="lazy"
                  decoding="async"
                />
              </span>
              <span className="pm-photo-label">{shortPlace(mark, lang)}</span>
            </button>
          ))}
        </div>
        <p className="pm-footnote">
          {tx(bi(`Pulsa una foto para abrir su sello (${stampMarks.length} en total).`, `Tap a photo to open its stamp (${stampMarks.length} in total).`), lang)}
        </p>
      </div>

      <VersoUv code="R1" lang={lang} light={light} />
    </article>
  );
}

/* ------------------------------------------- R2 · El mundo (Clean vector world map) */
const worldBox = boxes.world;

function WorldScreen({
  order, lang, light, onReadStamp,
}: Pick<PhoneVersoProps, 'order' | 'lang' | 'light' | 'onReadStamp'>) {
  const [world, setWorld] = useState<Drawing | null>(null);
  const [exploring, setExploring] = useState(false);

  useEffect(() => {
    let live = true;
    void loadWorldExplorer().then(({ drawWorld }) => drawWorld()).then((drawing) => { if (live) setWorld(drawing); });
    return () => { live = false; };
  }, []);

  return (
    <article className="pm-page" data-verso="mapa" lang={lang}>
      <VersoHeader
        code="R2"
        order={order}
        title={tx(posterText.world, lang)}
        lede={tx(bi(
          `${placeMarks.length} lugares marcados en ${stampMarks.length} sellos.`,
          `${placeMarks.length} places pinned across ${stampMarks.length} stamps.`,
        ), lang)}
      />

      <div className="pm-page-body pm-verso-body">
        <button
          type="button"
          className="pm-world-frame"
          style={{ aspectRatio: `${worldBox.w} / ${worldBox.h}` }}
          onClick={() => setExploring(true)}
          aria-label={tx(bi('Abrir mapa del mundo a pantalla completa', 'Open full-screen world map'), lang)}
        >
          <svg
            className="pm-world-svg"
            viewBox={`${worldBox.x} ${worldBox.y} ${worldBox.w} ${worldBox.h}`}
            aria-hidden="true"
          >
            {world && (
              <>
                <path className="pm-world-grat" d={world.graticule} vectorEffect="non-scaling-stroke" />
                <path className="pm-world-land" d={world.land} vectorEffect="non-scaling-stroke" />
                <path className="pm-world-borders" d={world.borders} vectorEffect="non-scaling-stroke" />
              </>
            )}
            {placeMarks.map((mark) => {
              const recent = mark.stamps.some(({ year }) => year >= '2026');
              return (
                <circle
                  key={mark.key}
                  cx={mark.world.x}
                  cy={mark.world.y}
                  r={recent ? 3.8 : 2.9}
                  className={recent ? 'pm-world-pin pm-world-pin--recent' : 'pm-world-pin'}
                />
              );
            })}
          </svg>
        </button>

        <div className="pm-world-legend" aria-hidden="true">
          <span><i className="pm-legend-dot" /> {tx(bi('Visitado', 'Visited'), lang)}</span>
          <span><i className="pm-legend-dot pm-legend-dot--recent" /> 2026</span>
        </div>

        <button
          type="button"
          className="pm-btn pm-btn--primary"
          onPointerEnter={prefetchWorldExplorer}
          onClick={() => setExploring(true)}
        >
          <span>{tx(bi('Explorar el mapa', 'Explore the map'), lang)}</span>
          <span aria-hidden="true">⤢</span>
        </button>
      </div>

      <VersoUv code="R2" lang={lang} light={light} />

      {exploring && (
        <Suspense fallback={null}>
          <WorldExplorer
            lang={lang}
            onRead={(slug) => onReadStamp(slug)}
            onClose={() => setExploring(false)}
          />
        </Suspense>
      )}
    </article>
  );
}

export function PhoneVerso(props: PhoneVersoProps) {
  if (props.section === 'mapa') return <WorldScreen {...props} />;
  return <PostalesScreen {...props} />;
}
