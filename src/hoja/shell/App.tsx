import {
  useCallback, useEffect, useEffectEvent, useLayoutEffect, useRef, useState, useSyncExternalStore, type ComponentType,
} from 'react';
import { CvPrint, printCv } from '../cv';
import { FACES } from '../faces/registry';
import { tx, type Lang } from '../i18n';
import { OBJECTS, type RegisteredObject } from '../objects/registry';
import { listBookmarks, type Bookmark } from '../physics';
import { cellOf, type FaceId, type Side } from '../sheet/ids';
import { ObjectLayer } from '../table/ObjectLayer';
import { Locator, relevantSide } from './Locator';
import { Paper, type ArtProps } from './Paper';
import { Phone } from './Phone';
import { Scene } from './scene';
import {
  faceLabel, facePath, initialLanguage, LANG_NAMES, pathOf, readRoute, routeFace, titleOf, TOUR, TOUR_LABELS, type Route,
} from './routes';
import './shell.css';

const PHONE = '(width < 720px)';
const REDUCED = '(prefers-reduced-motion: reduce)';

function faceForSlug(slug: string, preferred?: FaceId) {
  if (preferred && FACES[preferred].entries.includes(slug)) return preferred;
  return Object.values(FACES).find((face) => face.entries.includes(slug))?.id ?? preferred;
}

function changeView(update: () => void) {
  if (!matchMedia(REDUCED).matches || matchMedia(PHONE).matches || !document.startViewTransition) {
    update();
    return;
  }
  const transition = document.startViewTransition(async () => {
    update();
    await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
  });
  void transition.ready.catch(() => { /* A newer navigation can supersede the snapshot. */ });
}

function useMedia(query: string) {
  const subscribe = useCallback((listener: () => void) => {
    const matching = matchMedia(query);
    matching.addEventListener('change', listener);
    return () => matching.removeEventListener('change', listener);
  }, [query]);
  return useSyncExternalStore(subscribe, () => matchMedia(query).matches);
}

type Workbench = boolean | 'f5';

function fromLocation(lab: Workbench) {
  return pathOf(readRoute(lab ? new URLSearchParams(location.hash.split('?')[1]).get('at') ?? '/' : location.hash));
}

function toHash(path: string, lab: Workbench) {
  return lab ? `#/lab/${lab === true ? 'engine' : lab}?at=${encodeURIComponent(path)}` : `#${path}`;
}

function Desk({
  scene, art, reduced, onSelect, path,
}: { scene: Scene; art: ArtProps; reduced: boolean; onSelect: (face: FaceId) => void; path: string }) {
  const view = useRef<HTMLDivElement>(null);
  const select = useEffectEvent((face: FaceId) => onSelect(face));
  const reducedMotion = useEffectEvent(() => reduced);
  useLayoutEffect(() => scene.connect(view.current!, (face) => select(face), reducedMotion()), [scene]);
  return (
    <div ref={view} className="hoja-desk" aria-label={art.lang === 'es' ? 'Hoja y objetos sobre la mesa' : 'Sheet and objects on the table'}>
      <div className="hoja-scene-plate">
        <canvas data-hoja-shadow aria-hidden="true" />
        <ObjectLayer objects={scene.objects} activities={scene.activities} table={scene.table}
          lang={art.lang} marks={art.marks} reduced={reduced} />
        <Paper {...art} sheet={scene.sheet} />
        <canvas data-hoja-debug aria-hidden="true" />
      </div>
      {reduced && !document.startViewTransition && <div key={path} className="hoja-dissolve" aria-hidden="true" />}
    </div>
  );
}

function FolioIcon() {
  return (
    <svg className="hoja-brand-icon" aria-hidden="true" viewBox="0 0 30 34" fill="none">
      <path d="M3 1.5h17L27.5 9v23.5H3z M20 1.5V9h7.5" stroke="currentColor" strokeWidth="1.25" strokeLinejoin="round" />
      <path d="M9 15h13m-13 5h13m-13 5h6" stroke="currentColor" strokeWidth="1.1" />
    </svg>
  );
}

function Caliper({ lang }: { lang: Lang }) {
  return (
    <div className="hoja-caliper" aria-label={lang === 'es' ? 'Canto del paquete, dieciséis capas, 1,6 mm' : 'Packet edge, sixteen plies, 1.6 mm'}>
      <svg width="108" height="26" viewBox="0 0 108 26" aria-hidden="true">
        <path d="M4 4h89v16H4z" fill="var(--paper)" />
        {Array.from({ length: 16 }, (_, i) =>
          <path key={i} d={`M4 ${i + 4.5}h89`} stroke="currentColor" strokeOpacity={i % 2 ? 0.21 : 0.38} strokeWidth=".5" />)}
        <path d="M4 4h89v16H4z m93 0h7m-7 16h7m-3-16v16" fill="none" stroke="currentColor" strokeWidth=".65" />
      </svg>
      <span>{lang === 'es' ? '16 capas' : '16 plies'} · 1.6 mm</span>
    </div>
  );
}

type LabControls = ComponentType<{ scene: Scene; lang: Lang; go: (route: string) => void }>;
type Options = { lab?: Workbench; objects?: readonly RegisteredObject[]; Controls?: LabControls };

type DebugBridge = {
  go(route: string): void;
  sheet: Scene['sheet'];
  camera: Scene['camera'];
  table: Scene['table'];
  setTimeScale: Scene['setTimeScale'];
  phase: Scene['getPhase'];
  metrics: Scene['metrics'];
  resetMetrics: Scene['resetMetrics'];
};
declare global {
  interface Window { __hoja?: DebugBridge }
}

function formatOf(route: Route) {
  if (route.kind === 'spread') return route.size;
  if (route.kind === 'recto' || route.kind === 'verso' || route.kind === 'table') return 'A0';
  return 'A4';
}

function tourIndex(route: Route) {
  return route.kind === 'face' ? TOUR.findIndex(({ face }) => face === route.face) : -1;
}

export default function App({ lab = false, objects = OBJECTS, Controls }: Options = {}) {
  const [navigation, setNavigation] = useState(() => ({ path: fromLocation(lab), ending: false }));
  const [scene] = useState(() => new Scene(objects, readRoute(navigation.path), Boolean(lab)));
  const [lang, setLang] = useState(initialLanguage);
  const [sideChoice, setSideChoice] = useState<{ path: string; side: Side }>();
  const [visited, setVisited] = useState(() => new Set<FaceId>(['A1', routeFace(readRoute(navigation.path)) ?? 'A1']));
  const [mobileFace, setMobileFace] = useState<FaceId>();
  const [bookmarks, setBookmarks] = useState(() => new Map(listBookmarks().map((mark) => [mark.faceId, mark])));
  const [weightless, setWeightless] = useState(false);
  const [answer, setAnswer] = useState(false);
  const phone = useMedia(PHONE);
  const reduced = useMedia(REDUCED);
  const light = useSyncExternalStore(scene.table.subscribe, () => scene.table.light);
  const marks = useSyncExternalStore(scene.table.subscribe, () => scene.table.splats);
  const ready = useSyncExternalStore(scene.subscribeReady, scene.getReady);
  const { path, ending } = navigation;
  const route = readRoute(path);
  const selected = routeFace(route);
  const reading = route.kind === 'face' ? route.slug : null;
  const active = reading ? selected : phone ? mobileFace ?? selected : selected;
  const back = route.kind === 'table' || route.kind === 'verso' ? 'verso' : 'recto';
  const side = sideChoice?.path === path ? sideChoice.side : relevantSide(active, back);
  const stop = tourIndex(route);
  const lastStop = stop === TOUR.length - 1;
  const es = lang === 'es';
  const displayed = phone || ready === path;
  const tablePath = route.kind === 'table';
  const mobileDetail = useRef<HTMLDetailsElement>(null);
  const mobileIndex = useRef<HTMLDetailsElement>(null);
  const urlPath = useRef(path);

  const onBookmark = useCallback((face: FaceId, mark: Bookmark | null) => {
    setBookmarks((previous) => {
      const next = new Map(previous);
      if (mark) next.set(face, mark);
      else next.delete(face);
      return next;
    });
  }, []);
  const visit = useCallback((face: FaceId | undefined) => {
    if (face) setVisited((past) => past.has(face) ? past : new Set([...past, face]));
  }, []);
  const onMobileFace = useCallback((face: FaceId | undefined) => {
    setMobileFace(face);
    visit(face);
  }, [visit]);

  const go = useCallback((value: string, showEnding = false) => {
    const route = readRoute(value);
    const next = pathOf(route);
    if (next === fromLocation(lab) && !showEnding) {
      scene.reframe();
      return;
    }
    urlPath.current = next;
    history.pushState({ hojaEnding: showEnding }, '', toHash(next, lab));
    changeView(() => {
      setNavigation({ path: next, ending: showEnding });
      visit(routeFace(route));
    });
    if (mobileDetail.current) mobileDetail.current.open = false;
    if (mobileIndex.current) mobileIndex.current.open = false;
  }, [lab, scene, visit]);

  useEffect(() => {
    const update = () => {
      const next = fromLocation(lab);
      if (next === urlPath.current) return;
      urlPath.current = next;
      const ending = Boolean(history.state?.hojaEnding);
      changeView(() => {
        setNavigation((current) => current.path === next ? current : { path: next, ending });
        visit(routeFace(readRoute(next)));
      });
    };
    window.addEventListener('hashchange', update);
    window.addEventListener('popstate', update);
    return () => {
      window.removeEventListener('hashchange', update);
      window.removeEventListener('popstate', update);
    };
  }, [lab, visit]);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = lang === 'es' ? 'Alejandro Treny Ortega · Una hoja' : 'Alejandro Treny Ortega · One sheet';
    scene.setLang(lang);
    try { localStorage.setItem('una-hoja-lang', lang); } catch { /* Optional storage. */ }
  }, [lang, scene]);

  useLayoutEffect(() => {
    scene.configure(readRoute(path), ending, phone, reduced);
  }, [scene, path, ending, phone, reduced]);

  useEffect(() => {
    scene.setGravity(weightless);
  }, [scene, weightless, reduced]);

  useEffect(() => scene.table.on('custom', ({ name }) => {
    if (name === 'gravity-off' || name === 'gravity-on') setWeightless(name === 'gravity-off');
    if (name === 'answer-42') setAnswer(true);
  }), [scene]);

  useEffect(() => scene.table.on('suggest', ({ target }) => {
    const face = target.slug ? faceForSlug(target.slug, target.face) : target.face;
    if (face) go(facePath(face, target.slug));
  }), [go, scene]);

  useEffect(() => {
    const bridge: DebugBridge = {
      go, sheet: scene.sheet, camera: scene.camera, table: scene.table,
      setTimeScale: scene.setTimeScale, metrics: scene.metrics, resetMetrics: scene.resetMetrics,
      phase: scene.getPhase,
    };
    window.__hoja = bridge;
    return () => { if (window.__hoja === bridge) delete window.__hoja; };
  }, [go, scene]);

  const turn = () => go(back === 'verso' || (selected && cellOf(selected).side === 'verso') ? '/abierta' : '/reverso');
  const unfold = () => {
    if (route.kind === 'packet') go('/pliego/A3');
    else if (route.kind === 'spread' && route.size !== 'A0') {
      const next = { A3: 'A2', A2: 'A1', A1: 'A0' }[route.size];
      go(next === 'A0' ? '/abierta' : `/pliego/${next}`);
    } else go('/abierta');
  };
  const close = () => {
    if (route.kind === 'face' && route.slug) go(facePath(route.face));
    else if (route.kind === 'table') go('/reverso');
    else if (route.kind === 'face' && cellOf(route.face).side === 'verso') go('/reverso');
    else if (route.kind === 'face' || route.kind === 'cv') go('/abierta');
    else if (route.kind === 'spread') {
      if (route.size === 'A3') go('/');
      else go(`/pliego/${{ A2: 'A3', A1: 'A2', A0: 'A1' }[route.size]}`);
    } else if (route.kind !== 'packet') go('/');
    else scene.reframe();
  };
  const chooseFace = (id: FaceId) => go(facePath(id));
  const next = () => {
    if (tablePath) {
      go('/');
    } else if (lastStop) {
      go('/mesa', true);
    } else {
      chooseFace(TOUR[stop + 1].face);
    }
  };
  const previous = () => {
    if (tablePath) chooseFace(TOUR[TOUR.length - 1].face);
    else if (stop > 0) chooseFace(TOUR[stop - 1].face);
    else if (route.kind !== 'packet') go('/');
  };

  const keyboard = useEffectEvent((event: KeyboardEvent) => {
    if (event.defaultPrevented || event.altKey || event.metaKey || event.ctrlKey) return;
    const target = event.target instanceof Element ? event.target : null;
    const key = event.key.toLowerCase();
    if (key === 'escape' && scene.dismissInspection()) {
      event.preventDefault();
      return;
    }
    if (target?.closest('input, textarea, select, [contenteditable], [data-object], [data-object-grab], .engine-controls')) return;
    if (key === 'escape') close();
    else if (key === 'f') turn();
    else if (key === 'c') go('/cv');
    else if (key === '0') go('/mesa');
    else if (key === 'arrowleft' && !target?.closest('[data-native-scroll]')) previous();
    else if (key === 'arrowright' && !target?.closest('[data-native-scroll]')) next();
    else if (key === ' ' && !target?.closest('button, a, summary, [data-native-scroll]')) next();
    else return;
    event.preventDefault();
  });
  useEffect(() => {
    const keydown = (event: KeyboardEvent) => keyboard(event);
    window.addEventListener('keydown', keydown);
    return () => window.removeEventListener('keydown', keydown);
  }, []);

  const onRead = useCallback((id: FaceId, slug: string | null) =>
    go(facePath(slug ? faceForSlug(slug, id) ?? id : id, slug)), [go]);
  const onGo = useCallback((id: FaceId) => go(facePath(id)), [go]);
  const art: ArtProps = {
    lang, light, marks, selected: displayed ? active : undefined,
    state: !displayed || !active ? 'rest' : reading ? 'reading' : 'focus',
    reading: displayed ? reading : null,
    onRead, onGo, onBookmark,
  };
  const actions = (
    <>
      {reading && <button type="button" className="hoja-control hoja-close" onClick={close}>{es ? '← Cerrar lectura' : '← Close reading'}</button>}
      <button type="button" className="hoja-control" onClick={unfold}>{es ? 'Abrir' : 'Open'}</button>
      <button type="button" className="hoja-control" onClick={turn}>{es ? 'Dar la vuelta' : 'Turn over'}</button>
      {route.kind === 'cv' ? (
        <button type="button" className="hoja-control hoja-cv"
          onClick={() => { void printCv(lang); }}>{es ? 'Imprimir' : 'Print'}</button>
      ) : (
        <button type="button" className="hoja-control hoja-cv" onClick={() => go('/cv')}>{es ? 'Plegar en CV' : 'Fold to CV'}</button>
      )}
      <button type="button" className="hoja-control" aria-current={tablePath ? 'page' : undefined} onClick={() => go('/mesa')}>
        {es ? 'Mesa' : 'Table'}
      </button>
      {(scene.objects.length > 0 || tablePath) && (
        <button type="button" className="hoja-control" onClick={scene.tidy}>{es ? 'Ordenar' : 'Tidy'}</button>
      )}
      <button type="button" className="hoja-control hoja-uv" aria-pressed={light === 'uv'}
        aria-label={es ? 'Luz ultravioleta' : 'Ultraviolet light'}
        onClick={() => scene.table.setLight(light === 'day' ? 'uv' : 'day')}>UV</button>
    </>
  );
  const locator = (
    <Locator lang={lang} current={active} side={side} setSide={(side) => setSideChoice({ path, side })}
      visited={visited} bookmarks={bookmarks} go={chooseFace} />
  );

  return (
    <main className="hoja-app" data-light={light} data-route={route.kind} data-weightless={weightless ? '' : undefined}
      data-reading={reading ? '' : undefined} data-hoja-format={formatOf(route)}>
      <CvPrint lang={lang} />
      {phone
        ? <Phone scene={scene} art={art} route={route} reduced={reduced} ending={ending} lang={lang}
            onActive={onMobileFace} close={close} foldCv={() => go('/cv')} />
        : <Desk scene={scene} art={art} reduced={reduced} path={path}
            onSelect={(face) => route.kind === 'packet' ? unfold() : face !== selected && chooseFace(face)} />}
      <header className="hoja-head" inert={phone && !!reading}>
        <a href={toHash('/', lab)} className="hoja-brand" onClick={(event) => { event.preventDefault(); go('/'); }}>
          <FolioIcon />
          <span><strong>Una hoja</strong><small>Alejandro Treny Ortega</small></span>
        </a>
        {!phone && <nav className="hoja-actions" aria-label={es ? 'Acciones de la hoja' : 'Sheet actions'}>{actions}</nav>}
        <div className="hoja-language" role="group" aria-label={es ? 'Idioma' : 'Language'}>
          {(['es', 'en'] as const).map((code) => (
            <button key={code} type="button" title={LANG_NAMES[code]} aria-label={LANG_NAMES[code]}
              lang={code} aria-pressed={code === lang} onClick={() => setLang(code)}>{code.toUpperCase()}</button>
          ))}
        </div>
        {phone && (
          <details className="hoja-phone-menu" ref={mobileDetail}>
            <summary className="hoja-control" aria-label={es ? 'Acciones de la hoja' : 'Sheet actions'}>
              <svg viewBox="0 0 18 18" width="18" height="18" fill="none" aria-hidden="true">
                <path d="M2 4h14M2 9h14M2 14h14" stroke="currentColor" strokeWidth="1.25" />
              </svg>
            </summary>
            <nav aria-label={es ? 'Acciones de la hoja' : 'Sheet actions'}>{actions}</nav>
          </details>
        )}
      </header>

      <aside className="hoja-index" inert={phone && !!reading}>
        {phone ? <details ref={mobileIndex}><summary>{es ? 'Índice' : 'Index'}</summary>{locator}</details> : locator}
      </aside>

      <footer className="hoja-footer" inert={phone && !!reading}>
        <nav className="hoja-tour" aria-label={es ? 'Recorrido' : 'Tour'}>
          <div className="hoja-tour-label" data-current-stop={stop >= 0 ? '' : undefined}>
            <span>{tablePath ? (es ? 'Mesa' : 'Table') : (es ? 'Recorrido' : 'Tour')}</span>
            {stop >= 0 && <strong aria-live="polite">{tx(TOUR[stop].label, lang)}</strong>}
          </div>
          <div className="hoja-tour-actions">
            <button type="button" className="hoja-control" aria-label={tx(TOUR_LABELS.backLabel, lang)}
              disabled={route.kind === 'packet'} onClick={previous}>←</button>
            <button type="button" className="hoja-control hoja-primary" onClick={next}>
              {tablePath ? (es ? 'Volver al inicio' : 'Back to start')
                : route.kind === 'packet' ? (es ? 'Empezar →' : 'Start →')
                : tx(lastStop ? TOUR_LABELS.finishLabel : TOUR_LABELS.nextLabel, lang)}
            </button>
            {!tablePath && <button type="button" className="hoja-control hoja-skip" onClick={() => go('/mesa')}>{tx(TOUR_LABELS.skipLabel, lang)}</button>}
          </div>
        </nav>
      </footer>
      <aside className="hoja-hud" aria-label={es ? 'Medidas y escala' : 'Measurements and scale'}>
        <output className="hoja-answer" aria-live="polite">
          {answer && <span title={es ? 'La respuesta de la calculadora' : 'The calculator’s answer'}>→ 42</span>}
        </output>
        {!phone && route.kind === 'packet' && <Caliper lang={lang} />}
        <div className="hoja-format">
          <strong>{phone && active ? active : formatOf(route)}</strong>
          <span data-hoja-face-code={phone ? undefined : ''}>{active && !phone ? faceLabel(active, lang)
            : phone && active ? titleOf(active, lang) : back === 'verso' ? (es ? 'Reverso' : 'Verso') : (es ? 'Anverso' : 'Recto')}</span>
        </div>
        {!phone && (
          <>
            <div className="hoja-hud-coordinates" data-hoja-coordinates>X —   Y — mm</div>
            <div className="hoja-hud-scale">
              <span data-hoja-scale>1 : —</span>
              <span className="hoja-scale-mark"><i data-hoja-ruler /><span data-hoja-ruler-label /></span>
            </div>
          </>
        )}
      </aside>
      {Controls && <Controls scene={scene} lang={lang} go={go} />}
    </main>
  );
}
