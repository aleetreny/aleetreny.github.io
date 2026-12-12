import {
  Suspense, lazy, useCallback, useEffect, useEffectEvent, useLayoutEffect, useRef, useState, useSyncExternalStore,
  type ComponentType, type CSSProperties,
} from 'react';
import { FACES } from '../faces/registry';
import { tx, type Lang } from '../i18n';
import { OBJECTS, preloadAllObjects, preloadObject, type RegisteredObject } from '../objects/registry';
import { warmPosterPlates } from '../poster/warmPlates';
import { cellOf, type FaceId } from '../sheet/ids';
import { ObjectLayer } from '../table/ObjectLayer';
import { Exhibit } from './Exhibit';
import { Locator } from './Locator';
import { Paper, type ArtProps } from './Paper';
import { Scene } from './scene';
import { COMPANIONS } from './companions';
import {
  facePath, initialLanguage, LANG_NAMES, locationOf, pathOf, readObject, readRoute, routeFace, titleOf, TOUR, type Route,
} from './routes';
import {
  loadCv, loadCvPrint, loadGalley, loadLoupe, prefetchCv, prefetchGalley, prefetchLoupe, prefetchPoster, prefetchUv,
  prefetchUvModule, runOnIdle,
} from './prefetch';
import { setUvActive } from './uvLazy';
import { cancelWipe, isCurtainMoving, runWipeTransition } from './flipTransition';
import './shell.css';

const Galley = lazy(() => loadGalley().then((m) => ({ default: m.Galley })));
const CvView = lazy(() => loadCv().then((m) => ({ default: m.CvView })));
const CvPrint = lazy(() => loadCvPrint().then((m) => ({ default: m.CvPrint })));

function faceForSlug(slug: string, preferred?: FaceId) {
  if (/^(stamp|photo|place|country):/.test(slug)) return 'E1';
  if (preferred && FACES[preferred].entries.includes(slug)) return preferred;
  return Object.values(FACES).find((face) => face.entries.includes(slug))?.id ?? preferred;
}

function subscribeResize(listener: () => void) {
  window.addEventListener('resize', listener);
  return () => window.removeEventListener('resize', listener);
}
const viewportWidth = () => window.innerWidth;

export type Workbench = boolean | 'f5';

function fromLocation(lab: Workbench) {
  return locationOf(lab ? new URLSearchParams(location.hash.split('?')[1]).get('at') ?? '/' : location.hash);
}

function toHash(path: string, lab: Workbench) {
  return lab ? `#/lab/${lab === true ? 'engine' : lab}?at=${encodeURIComponent(path)}` : `#${path}`;
}

function Desk({
  scene, art, reduced, cursorAuto, tablePick, onSelect, onStep, onPick,
}: {
  scene: Scene; art: ArtProps; reduced: boolean; cursorAuto: boolean; tablePick: boolean;
  onSelect: (face: FaceId) => void; onStep: (direction: 1 | -1) => void; onPick: (kind: string) => void;
}) {
  const view = useRef<HTMLDivElement>(null);
  const select = useEffectEvent((face: FaceId) => onSelect(face));
  const step = useEffectEvent((direction: 1 | -1) => onStep(direction));
  const reducedMotion = useEffectEvent(() => reduced);
  const busy = useCallback(() => scene.getPhase() === 'turnover' || isCurtainMoving(), [scene]);
  useLayoutEffect(() => scene.connect(view.current!, (face) => select(face), (direction) => step(direction), reducedMotion()), [scene]);
  return (
    <div ref={view} className="hoja-desk" aria-label={art.lang === 'es' ? 'Hoja y objetos sobre la mesa' : 'Sheet and objects on the table'}>
      <div className="hoja-scene-plate">
        <canvas data-hoja-shadow aria-hidden="true" />
        <ObjectLayer objects={scene.objects} activities={scene.activities} table={scene.table}
          lang={art.lang} reduced={reduced} tablePick={tablePick} busy={busy} onPick={onPick} />
        <Paper {...art} sheet={scene.sheet} cursorAuto={cursorAuto} />
        <canvas data-hoja-debug aria-hidden="true" />
      </div>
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

function Arrow({ back = false }: { back?: boolean }) {
  return <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none">
    <path d={back ? 'M19 12H5m6-6-6 6 6 6' : 'M5 12h14m-6-6 6 6-6 6'} stroke="currentColor" strokeWidth="1.75" strokeLinecap="square" />
  </svg>;
}

export type LabControls = ComponentType<{ scene: Scene; lang: Lang; go: (route: string) => void }>;
export type DesktopAppProps = {
  lab?: Workbench;
  objects?: readonly RegisteredObject[];
  Controls?: LabControls;
  reduced: boolean;
};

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
  if (route.kind === 'packet') return 'A4';
  return 'A0';
}

function isVersoRoute(route: Route) {
  return route.kind === 'verso' || route.kind === 'table'
    || (route.kind === 'face' && cellOf(route.face).side === 'verso');
}

function isRectoRoute(route: Route) {
  return route.kind === 'recto' || route.kind === 'packet' || route.kind === 'spread'
    || (route.kind === 'face' && cellOf(route.face).side === 'recto');
}

/** The folded packet is the cover: the tour's first stop. */
function tourIndex(route: Route) {
  if (route.kind === 'packet') return 0;
  return route.kind === 'face' ? TOUR.findIndex(({ face }) => face === route.face) : -1;
}

const GALLEY_TUCK_MS = 380;
const GALLEY_MAX = 600;

function DockLocation({ objects, lang, title, magnifying }: {
  objects: readonly RegisteredObject[]; lang: Lang; title: string; magnifying: boolean;
}) {
  // An object under the pointer is named in the dock, never over the table.
  const [hovered, setHovered] = useState<string | null>(null);
  const usingLoupe = useEffectEvent(() => magnifying);
  useEffect(() => {
    // Keep the desk clickable during a fast sweep. Only typeset a name
    // when the glass lingers, instead of relaying out the dock twice per tile.
    let timer: number | undefined;
    const hover = (event: Event) => {
      const kind = (event as CustomEvent<string | null>).detail;
      window.clearTimeout(timer);
      if (!kind || !usingLoupe()) return setHovered(kind);
      timer = window.setTimeout(() => setHovered(kind), 60);
    };
    window.addEventListener('hoja-object-hover', hover);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('hoja-object-hover', hover);
    };
  }, []);
  const hoveredMeta = hovered ? objects.find(({ meta }) => meta.kind === hovered)?.meta : undefined;
  if (!hoveredMeta) return title ? <strong>{title}</strong> : null;
  return <strong className="hoja-dock-object">
    {tx(hoveredMeta.name, lang)}<small>{lang === 'es' ? ' · pulsa para acercarlo' : ' · press to bring it close'}</small>
  </strong>;
}

export default function DesktopApp({ lab = false, objects = OBJECTS, Controls, reduced }: DesktopAppProps) {
  const [navigation, setNavigation] = useState(() => ({ path: fromLocation(lab), ending: false }));
  const [scene] = useState(() => new Scene(objects, readRoute(navigation.path), Boolean(lab)));
  const [lang, setLang] = useState(initialLanguage);
  const instantFlipRef = useRef(false);
  const [visited, setVisited] = useState(() => new Set<FaceId>(['A1', routeFace(readRoute(navigation.path)) ?? 'A1']));
  const [weightless, setWeightless] = useState(false);
  const [answer, setAnswer] = useState(false);
  const [cvPrintReady, setCvPrintReady] = useState(false);
  const width = useSyncExternalStore(subscribeResize, viewportWidth);
  const light = useSyncExternalStore(scene.table.subscribe, () => scene.table.light);
  const marks = useSyncExternalStore(scene.table.subscribe, () => scene.table.splats);
  const ready = useSyncExternalStore(scene.subscribeReady, scene.getReady);
  const { path, ending } = navigation;
  const route = readRoute(path);
  const selected = routeFace(route);
  const reading = route.kind === 'face' ? route.slug : null;
  const exhibit = readObject(path);
  const pageFace = route.kind === 'face' ? route.face : route.kind === 'packet' ? 'A1' : undefined;
  const companions = pageFace && cellOf(pageFace).side === 'recto' ? COMPANIONS[pageFace as keyof typeof COMPANIONS] : undefined;
  // In place on a page the card steps between its two companions; on the
  // table it steps through the whole collection.
  const exhibitSet = companions && route.kind !== 'table'
    ? objects.filter(({ meta }) => companions.includes(meta.kind))
    : objects;
  const active = selected;
  const side = route.kind === 'table' || route.kind === 'verso' || (selected && cellOf(selected).side === 'verso') ? 'verso' : 'recto';
  const stop = tourIndex(route);
  const lastStop = stop === TOUR.length - 1;
  const es = lang === 'es';
  // Opening or closing a dossier keeps the camera on the same face: the face
  // stays displayed (no flash back to rest, no replayed arrival).
  const sameFace = route.kind === 'face' && (ready === facePath(route.face) || ready.startsWith(`${facePath(route.face)}/`));
  const displayed = ready === pathOf(route) || sameFace || route.kind === 'cv';
  const tablePath = route.kind === 'table';
  const urlPath = useRef(path);
  const returnPath = useRef('/');
  const galleyWidth = Math.min(GALLEY_MAX, Math.round(width * 0.44));
  // The strip stays on screen a moment after the dossier closes, long enough
  // to slide back under its page. Kept in state while reading, derived from it.
  const open = reading && selected ? { slug: reading, face: selected } : null;
  const [kept, setKept] = useState<{ slug: string; face: FaceId } | null>(open);
  if (open && (kept?.slug !== open.slug || kept.face !== open.face)) setKept(open);
  const leaving = !open && kept !== null;
  useEffect(() => {
    if (!leaving) return undefined;
    const done = window.setTimeout(() => setKept(null), GALLEY_TUCK_MS);
    return () => window.clearTimeout(done);
  }, [leaving]);
  const galley = open ?? kept;
  // The verso can be blown up to the whole window: no chrome, no objects.
  const [immersive, setImmersive] = useState(false);
  // The back of the sheet: the poster alone, the table around it, or a stamp being read.
  const onVerso = route.kind === 'verso' || route.kind === 'table' || (route.kind === 'face' && cellOf(route.face).side === 'verso');
  if (immersive && !onVerso) setImmersive(false);
  const zoomed = immersive && onVerso;
  useLayoutEffect(() => { scene.setImmersive(zoomed); }, [scene, zoomed]);
  // The loupe exists only on the whole table: the back at rest, objects on
  // every side, nothing brought close, nothing being read.
  const [loupe, setLoupe] = useState(false);
  const loupeReady = (route.kind === 'verso' || route.kind === 'table' || route.kind === 'recto')
    && displayed && !exhibit && !zoomed;
  if (loupe && !loupeReady) setLoupe(false);
  const magnifying = loupe && loupeReady;
  // «Ver solo el póster» is offered on the whole back, nothing brought close.
  const posterOnly = ((route.kind === 'verso' && displayed) || (tablePath && !exhibit)) && !zoomed;
  const lensRef = useRef<HTMLDivElement>(null);
  const lensViewRef = useRef<HTMLDivElement>(null);
  const lensStageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const lens = lensRef.current;
    const lensView = lensViewRef.current;
    const lensStage = lensStageRef.current;
    const desk = lens?.closest('.hoja-app')?.querySelector<HTMLElement>(':scope > .hoja-desk');
    if (!magnifying || !lens || !lensView || !lensStage || !desk) return;
    let activeGlass: { stop: () => void } | undefined;
    let cancelled = false;
    void loadLoupe().then(({ Loupe }) => {
      if (cancelled) return;
      const glass = new Loupe(desk, lens, lensView, lensStage, scene.setLoupeState);
      activeGlass = glass;
      glass.start();
    });
    return () => {
      cancelled = true;
      activeGlass?.stop();
    };
  }, [magnifying, scene, light, lang]);

  // Warm lazy features on idle after first paint so UV, Galley, CV, Poster,
  // and Loupe open immediately without loading flashes. When landing directly
  // on a full-table route (/reverso, /mesa, /abierta), start object clusters
  // and poster plates immediately at t=0ms.
  const fullTableRoute = route.kind === 'verso' || route.kind === 'table' || route.kind === 'recto';
  useEffect(() => {
    if (!fullTableRoute) return;
    void preloadAllObjects();
    if (route.kind !== 'recto') {
      prefetchPoster();
      void warmPosterPlates(undefined, 'high');
    }
  }, [fullTableRoute, route.kind]);

  useEffect(() => {
    const cancel = runOnIdle(() => {
      prefetchGalley();
      prefetchPoster();
      prefetchCv();
      prefetchUvModule();
      setCvPrintReady(true);
    }, 1500);
    const onBeforePrint = () => {
      prefetchCv();
      setCvPrintReady(true);
    };
    window.addEventListener('beforeprint', onBeforePrint);
    return () => {
      cancel();
      window.removeEventListener('beforeprint', onBeforePrint);
    };
  }, []);

  useEffect(() => {
    if (loupeReady) prefetchLoupe();
  }, [loupeReady]);

  useEffect(() => {
    setUvActive(light === 'uv');
    if (light === 'uv') prefetchUv();
  }, [light]);

  const visit = useCallback((face: FaceId | undefined) => {
    if (face) setVisited((past) => past.has(face) ? past : new Set([...past, face]));
  }, []);

  const go = useCallback((value: string, showEnding = false, replace = false) => {
    const next = locationOf(value);
    const current = fromLocation(lab);
    if (next === current && !showEnding) {
      cancelWipe();
      scene.reframe();
      return;
    }
    const prevRoute = readRoute(current);
    const nextRoute = readRoute(next);
    if (nextRoute.kind === 'cv' && prevRoute.kind !== 'cv') {
      returnPath.current = current;
    }
    const commit = (instant = false) => {
      urlPath.current = next;
      if (replace) history.replaceState({ hojaEnding: showEnding }, '', toHash(next, lab));
      else history.pushState({ hojaEnding: showEnding }, '', toHash(next, lab));
      if (instant) instantFlipRef.current = true;
      setNavigation({ path: next, ending: showEnding });
      visit(routeFace(nextRoute));
    };
    const toVerso = isRectoRoute(prevRoute) && isVersoRoute(nextRoute);
    const toRecto = isVersoRoute(prevRoute) && isRectoRoute(nextRoute);
    if (nextRoute.kind === 'verso' || nextRoute.kind === 'table' || nextRoute.kind === 'recto') {
      void preloadAllObjects();
    }
    if (!lab && !reduced && !readObject(next) && (toVerso || toRecto)) {
      const needsAllObjects = nextRoute.kind === 'verso' || nextRoute.kind === 'table' || nextRoute.kind === 'recto';
      void runWipeTransition({
        toVerso,
        uv: scene.table.light === 'uv',
        targetPath: next,
        needsAllObjects,
        revealBatch: scene.revealBatch,
        onPause: (paused) => scene.setFlipPaused(paused),
        commit: () => commit(true),
      });
      return;
    }
    cancelWipe();
    commit(false);
  }, [lab, reduced, scene, visit]);

  useEffect(() => {
    const update = () => {
      const next = fromLocation(lab);
      if (next === urlPath.current) {
        cancelWipe();
        return;
      }
      const prevRoute = readRoute(urlPath.current);
      const parsed = readRoute(next);
      const showEnding = Boolean(history.state?.hojaEnding);
      const commit = (instant = false) => {
        urlPath.current = next;
        if (instant) instantFlipRef.current = true;
        setNavigation((current) => current.path === next ? current : { path: next, ending: showEnding });
        visit(routeFace(parsed));
      };
      const toVerso = isRectoRoute(prevRoute) && isVersoRoute(parsed);
      const toRecto = isVersoRoute(prevRoute) && isRectoRoute(parsed);
      if (!lab && !reduced && !readObject(next) && (toVerso || toRecto)) {
        const needsAllObjects = parsed.kind === 'verso' || parsed.kind === 'table' || parsed.kind === 'recto';
        void runWipeTransition({
          toVerso,
          uv: scene.table.light === 'uv',
          targetPath: next,
          needsAllObjects,
          revealBatch: scene.revealBatch,
          onPause: (paused) => scene.setFlipPaused(paused),
          commit: () => commit(true),
        });
        return;
      }
      cancelWipe();
      commit(false);
    };
    window.addEventListener('hashchange', update);
    window.addEventListener('popstate', update);
    return () => {
      cancelWipe();
      window.removeEventListener('hashchange', update);
      window.removeEventListener('popstate', update);
    };
  }, [lab, reduced, scene, visit]);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = 'Alejandro Treny Ortega';
    scene.setLang(lang);
    try { localStorage.setItem('una-hoja-lang', lang); } catch { /* Optional storage. */ }
  }, [lang, scene]);

  useLayoutEffect(() => {
    const instant = instantFlipRef.current;
    instantFlipRef.current = false;
    scene.configure(readRoute(path), ending, false, reduced, readObject(path), instant);
  }, [scene, path, ending, reduced]);

  // The cover can be turned while its arrival animation is still running.
  const warmTurn = route.kind === 'packet' || (displayed && (side === 'recto' || onVerso));
  useEffect(() => {
    if (warmTurn && !reduced) return scene.prepareTurn();
  }, [scene, warmTurn, reduced]);

  useEffect(() => {
    if (!companions) return;
    for (const kind of companions) preloadObject(kind);
  }, [companions]);

  useLayoutEffect(() => {
    scene.setReadingInset(reading ? galleyWidth + 24 : 0);
    scene.setExhibitInset(exhibit ? Math.min(340, Math.round(width * 0.26)) + 24 : 0);
  }, [scene, reading, exhibit, galleyWidth, width]);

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

  const turn = () => go(side === 'verso' ? '/abierta' : '/reverso');
  const pick = useCallback((kind: string) => go(`${pathOf(readRoute(fromLocation(lab)))}?o=${kind}`), [go, lab]);
  const chooseFace = (id: FaceId) => go(facePath(id));
  const closeCv = () => go(returnPath.current === '/cv' ? '/' : returnPath.current);
  const close = () => {
    if (route.kind === 'cv') closeCv();
    else if (route.kind === 'face' && route.slug) go(cellOf(route.face).side === 'verso' ? '/reverso' : facePath(route.face));
    else if (exhibit) go(pathOf(route));
    else if (route.kind === 'table') go('/reverso');
    else if (route.kind === 'face' && cellOf(route.face).side === 'verso') go('/reverso');
    else if (route.kind !== 'packet') go('/');
    else scene.reframe();
  };
  const objectStep = (by: number) => {
    const index = exhibitSet.findIndex(({ meta }) => meta.kind === exhibit);
    const count = exhibitSet.length;
    pick(exhibitSet[(Math.max(0, index) + by + count) % count].meta.kind);
  };
  const next = () => {
    if (exhibit) objectStep(1);
    else if (tablePath) pick(objects[0].meta.kind);
    else if (lastStop) go('/mesa', true);
    else if (stop >= 0) chooseFace(TOUR[stop + 1].face);
    // The back already shows the whole table: no turnover, no second framing.
    else if (route.kind === 'verso') go('/mesa');
    else chooseFace(TOUR[0].face);
  };
  const previous = () => {
    if (exhibit) objectStep(-1);
    else if (tablePath) chooseFace(TOUR[TOUR.length - 1].face);
    else if (stop > 0) chooseFace(TOUR[stop - 1].face);
    else if (route.kind !== 'packet') go('/');
  };
  const nextLabel = (() => {
    if (exhibit) {
      const index = exhibitSet.findIndex(({ meta }) => meta.kind === exhibit);
      return tx(exhibitSet[(index + 1) % exhibitSet.length].meta.name, lang);
    }
    if (tablePath) return es ? 'Acercar un objeto' : 'Bring one closer';
    if (lastStop || route.kind === 'verso') return es ? 'La mesa' : 'The table';
    const target = TOUR[stop >= 0 ? stop + 1 : 0];
    return target ? tx(target.label, lang).replace(/^\d+\s*·\s*/, '') : '';
  })();

  const keyboard = useEffectEvent((event: KeyboardEvent) => {
    if (event.defaultPrevented || event.altKey || event.metaKey || event.ctrlKey) return;
    const target = event.target instanceof Element ? event.target : null;
    const key = event.key.toLowerCase();
    if (key === 'escape' && scene.dismissInspection()) {
      event.preventDefault();
      return;
    }
    if (key === 'escape' && magnifying) {
      setLoupe(false);
      event.preventDefault();
      return;
    }
    if (key === 'escape' && immersive && !reading) {
      setImmersive(false);
      event.preventDefault();
      return;
    }
    if (target?.closest('input, textarea, select, [contenteditable], [data-object], [data-object-grab], .engine-controls')) return;
    const scrolling = target?.closest('[data-native-scroll]');
    if (key === 'escape') close();
    else if (route.kind === 'cv') return;
    else if (key === 'f') turn();
    else if (key === 'c') go('/cv');
    else if (key === '0') go('/mesa');
    else if (key === 'arrowleft' && !scrolling) previous();
    else if (key === 'arrowright' && !scrolling) next();
    else if (key === ' ' && !scrolling && !target?.closest('button, a, summary')) next();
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
  const onStep = (direction: 1 | -1) => {
    if (route.kind === 'cv' || reading) return;
    if (tablePath && !exhibit) return;
    if (direction > 0) next();
    else previous();
  };
  const readFrom = (slug: string | null) => {
    if (!selected) return;
    if (slug) onRead(selected, slug);
    else close();
  };
  const art: ArtProps = {
    lang, light, marks, selected: displayed ? active : undefined,
    state: !displayed || !active ? 'rest' : reading ? 'reading' : 'focus',
    reading: displayed ? reading : null,
    onRead, onGo,
  };
  const languages = (
    <div className="hoja-language" role="group" aria-label={es ? 'Idioma' : 'Language'}>
      {(['es', 'en'] as const).map((code) => (
        <button key={code} type="button" title={LANG_NAMES[code]} aria-label={LANG_NAMES[code]}
          lang={code} aria-pressed={code === lang} onClick={() => setLang(code)}>{code.toUpperCase()}</button>
      ))}
    </div>
  );
  const caption = tablePath
    ? {
      kicker: es ? 'Mesa' : 'Table',
      title: exhibit ? ''
        : (es ? `${objects.length} objetos · pulsa uno para acercarlo` : `${objects.length} objects · press one to bring it close`),
    }
    : stop >= 0 ? { kicker: es ? 'Recorrido' : 'Tour', title: tx(TOUR[stop].label, lang) }
      : route.kind === 'packet' ? { kicker: es ? 'Hola' : 'Hello', title: es ? 'Pulsa → para desplegar' : 'Press → to unfold' }
        : side === 'verso' ? { kicker: es ? 'Reverso' : 'Verso', title: es ? 'Sellos de pasaporte' : 'Passport stamps' }
          : { kicker: es ? 'Anverso' : 'Recto', title: selected ? titleOf(selected, lang) : '' };

  const warmVerso = useCallback(() => {
    prefetchPoster();
    void warmPosterPlates(undefined, 'high');
    void preloadAllObjects();
  }, []);
  const sideTabs = (
    <div className="hoja-side-tabs" role="group" aria-label={es ? 'Cara de la hoja' : 'Side of the sheet'}>
      <button type="button" aria-pressed={side === 'recto'} onClick={() => side !== 'recto' && turn()}>{es ? 'Anverso' : 'Front'}</button>
      <button type="button" aria-pressed={side === 'verso'} onPointerEnter={warmVerso} onFocus={warmVerso} onClick={() => side !== 'verso' && turn()}>{es ? 'Reverso' : 'Back'}</button>
    </div>
  );

  const cursorAuto = route.kind === 'face' || route.kind === 'cv' || zoomed || magnifying || (onVerso && !displayed);
  const uvHintOff = light === 'uv' && (
    Boolean(reading) || Boolean(exhibit) || zoomed || posterOnly || loupeReady
    || route.kind === 'recto' || route.kind === 'verso' || route.kind === 'table'
  );

  return (
    <main className="hoja-app" data-light={light} data-route={route.kind} data-weightless={weightless ? '' : undefined}
      data-cv={route.kind === 'cv' ? '' : undefined} data-uv-hint-off={uvHintOff ? '' : undefined}
      data-reading={reading ? '' : undefined} data-exhibit={exhibit ? '' : undefined} data-hoja-format={formatOf(route)}
      data-immersive={zoomed ? '' : undefined} data-loupe={magnifying ? '' : undefined}>
      {(cvPrintReady || route.kind === 'cv') && (
        <Suspense fallback={null}>
          <CvPrint lang={lang} />
        </Suspense>
      )}
      <Desk scene={scene} art={art} reduced={reduced} cursorAuto={cursorAuto} tablePick={tablePath && !exhibit} onStep={onStep} onPick={pick}
        onSelect={(face) => route.kind === 'packet' ? next()
          // Touching the poster does what «Ver solo el póster» does.
          : cellOf(face).side === 'verso' ? posterOnly && !magnifying && setImmersive(true)
          : face !== selected && chooseFace(face)} />
      <div className="hoja-wipe-curtain" aria-hidden="true" />

      <header className="hoja-corner hoja-corner-tl">
        <a href={toHash('/', lab)} className="hoja-brand" onClick={(event) => { event.preventDefault(); go('/'); }}
          title={es ? 'Plegar y volver al principio' : 'Fold up and start again'}>
          <FolioIcon />
          <span><strong>Alejandro Treny Ortega</strong></span>
        </a>
      </header>

      <nav className="hoja-corner hoja-corner-tr" aria-label={es ? 'Acciones' : 'Actions'}>
        <button type="button" className="hoja-control hoja-cv" aria-current={route.kind === 'cv' ? 'page' : undefined}
          onPointerEnter={prefetchCv} onFocus={prefetchCv} onClick={() => go('/cv')}>
          CV <small>PDF</small>
        </button>
        <button type="button" className="hoja-control hoja-uv" aria-pressed={light === 'uv'}
          title={es ? 'Luz ultravioleta: tinta invisible' : 'Ultraviolet light: invisible ink'}
          aria-label={es ? 'Luz ultravioleta' : 'Ultraviolet light'}
          onPointerEnter={prefetchUv} onFocus={prefetchUv}
          onClick={() => { prefetchUv(); scene.table.setLight(light === 'day' ? 'uv' : 'day'); }}>UV</button>
        {languages}
      </nav>

      {!reading && !exhibit && (
        <nav className="hoja-dock" aria-label={es ? 'Recorrido' : 'Tour'}>
          <button type="button" className="hoja-dock-back" onClick={previous}
            disabled={route.kind === 'packet'} aria-label={es ? 'Anterior' : 'Previous'}>
            <Arrow back />
          </button>
          <div className="hoja-dock-where" aria-live="polite">
            <p>
              <span>{stop >= 0 ? `${String(stop + 1).padStart(2, '0')} / ${TOUR.length}` : caption.kicker}</span>
              <DockLocation objects={objects} lang={lang} magnifying={magnifying} title={caption.title ? stop >= 0 ? tx(TOUR[stop].label, lang) : caption.title : ''} />
            </p>
            {!tablePath && (
              <ol className="hoja-ticks" aria-label={es ? 'Paradas del recorrido' : 'Tour stops'}>
                {TOUR.map((item, i) => (
                  <li key={item.id}>
                    <button type="button" aria-current={i === stop ? 'step' : undefined} data-done={visited.has(item.face) ? '' : undefined}
                      title={`${String(i + 1).padStart(2, '0')} · ${tx(item.label, lang)}`} aria-label={tx(item.label, lang)}
                      onClick={() => chooseFace(item.face)} />
                  </li>
                ))}
              </ol>
            )}
          </div>
          <button type="button" className="hoja-dock-next" onClick={next}
            onPointerEnter={lastStop ? warmVerso : undefined} onFocus={lastStop ? warmVerso : undefined}
            aria-label={`${es ? 'Siguiente' : 'Next'}: ${nextLabel}`}>
            <span className="hoja-dock-next-text">
              <small>{route.kind === 'packet' ? (es ? 'Desplegar' : 'Unfold') : (es ? 'Siguiente' : 'Next')}</small>
              <span>{nextLabel}</span>
            </span>
            <span className="hoja-dock-next-arrow"><Arrow /></span>
          </button>
        </nav>
      )}

      {!exhibit && (
        <aside className="hoja-index">
          {sideTabs}
          <Locator lang={lang} current={active} side={side} visited={visited} go={chooseFace} />
        </aside>
      )}

      <aside className="hoja-hud" aria-label={es ? 'Medidas y escala' : 'Measurements and scale'}>
        <output className="hoja-answer" aria-live="polite">
          {answer && <span title={es ? 'La respuesta de la calculadora' : 'The calculator’s answer'}>→ 42</span>}
        </output>
        <div className="hoja-format">
          <strong data-hoja-format-label>{formatOf(route)}</strong>
          <span data-hoja-face-code="">{side === 'verso' ? (es ? 'Reverso' : 'Verso') : (es ? 'Anverso' : 'Recto')}</span>
        </div>
        <div className="hoja-hud-scale">
          <span data-hoja-scale>1 : —</span>
          <span className="hoja-scale-mark"><i data-hoja-ruler /><span data-hoja-ruler-label /></span>
        </div>
      </aside>

      {(posterOnly || loupeReady) && <div className="hoja-back-tools" data-no-delay={route.kind === 'verso' ? '' : undefined}>
        {posterOnly && <button type="button" className="hoja-zoom" onClick={() => setImmersive(true)}
          title={es ? 'Quita todo lo demás y deja solo el póster, más grande' : 'Clears everything else and shows only the poster, larger'}>
          <span aria-hidden="true">⤢</span> {es ? 'Ver solo el póster' : 'Show only the poster'}
        </button>}
        {loupeReady && <button type="button" className="hoja-loupe" aria-pressed={magnifying}
          onPointerEnter={prefetchLoupe} onFocus={prefetchLoupe} onClick={() => setLoupe(!magnifying)}
          aria-label={es ? 'Lupa: amplía lo que hay bajo el puntero' : 'Loupe: magnifies whatever is under the pointer'}
          title={magnifying ? (es ? 'Quitar la lupa (Esc)' : 'Put the loupe away (Esc)') : (es ? 'Lupa: pásala por encima de lo que quieras ver grande' : 'Loupe: pass it over whatever you want to see large')}>
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
            <circle cx="10" cy="10" r="6.5" /><path d="M15 15l6 6" />
          </svg>
          {es ? 'Lupa' : 'Loupe'}
        </button>}
      </div>}
      <div ref={lensRef} className="hoja-lens" hidden inert aria-hidden="true">
        <div className="hoja-lens-clip"><div ref={lensViewRef} className="hoja-lens-view"><div ref={lensStageRef} className="hoja-lens-stage" /></div></div>
      </div>
      {zoomed && !galley && <button type="button" className="hoja-immersive-exit" onClick={() => setImmersive(false)}
        aria-label={es ? 'Salir de la vista ampliada' : 'Leave the full view'}>
        {es ? 'Salir' : 'Exit'} <span aria-hidden="true">✕</span>
      </button>}

      {galley && (
        <div className="hoja-galley-port" data-leaving={leaving ? '' : undefined}
          style={{ '--galley-width': `${galleyWidth}px` } as CSSProperties}>
          <Suspense fallback={null}>
            <Galley slug={galley.slug} siblings={FACES[galley.face].entries} face={galley.face} lang={lang} onRead={readFrom} />
          </Suspense>
        </div>
      )}
      {exhibit && <Exhibit objects={exhibitSet} kind={exhibit} lang={lang} go={pick} close={() => go(pathOf(route))} />}
      {route.kind === 'cv' && (
        <Suspense fallback={null}>
          <CvView lang={lang} close={closeCv} />
        </Suspense>
      )}
      {Controls && <Controls scene={scene} lang={lang} go={go} />}
    </main>
  );
}
