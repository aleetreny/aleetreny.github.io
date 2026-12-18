import { Suspense, lazy, memo, startTransition, useCallback, useEffect, useLayoutEffect, useState, useSyncExternalStore } from 'react';
import { HINGES, PANELS } from '../engine/folding';
import { TABLE_VIEW } from '../engine/camera';
import { visibleFaces, type ProjectedFace } from '../engine/projection';
import type { Sheet } from '../engine/sheet';
import { FACES } from '../faces/registry';
import type { FaceProps } from '../faces/types';
import { CreaseMark } from '../physics';
import { ALL_FACES, RECTO_FACES, cellOf, faceId, type FaceId } from '../sheet/ids';
import type { PlacedSplat } from '../table/services';
import { MM, SHEET } from '../tokens';
import { PopUpLayer } from './PaperPopUps';
import { isFlipping } from './flipTransition';
import { loadPoster } from './prefetch';

const LazyPosterSheet = lazy(() => loadPoster().then((m) => ({ default: m.PosterSheet })));

export const CREASE_SIDES = ['top', 'right', 'bottom', 'left'] as const;
const { faceW: W, faceH: H } = SHEET;
const marksOnFace = Object.fromEntries(ALL_FACES.map((id) => [id, new Map<(typeof CREASE_SIDES)[number], string>()]));
for (const hinge of HINGES) {
  for (const i of [hinge.a, hinge.b]) {
    const { col, row } = PANELS[i];
    for (const side of ['recto', 'verso'] as const) {
      const first = i === hinge.a;
      const edge = hinge.axis === 'x' ? (first ? 'bottom' : 'top')
        : first === (side === 'recto') ? 'right' : 'left';
      marksOnFace[faceId(side, col, row)].set(edge, hinge.id);
    }
  }
}

const edges = {
  top: [{ x: 0, y: 0.22 }, { x: W, y: 0.22 }],
  right: [{ x: W - 0.22, y: 0 }, { x: W - 0.22, y: H }],
  bottom: [{ x: 0, y: H - 0.22 }, { x: W, y: H - 0.22 }],
  left: [{ x: 0.22, y: 0 }, { x: 0.22, y: H }],
} as const;

export type ArtProps = Omit<FaceProps, 'id' | 'onRead'> & {
  selected?: FaceId;
  marks: readonly PlacedSplat[];
  onRead: (id: FaceId, slug: string | null) => void;
};

export function artOn(id: FaceId, art: ArtProps): ArtProps {
  return art.selected === id ? art : { ...art, selected: undefined, state: 'rest', reading: null };
}

export function FaceArtwork({ id, lang, state, reading, selected, onRead, onGo, light }: ArtProps & { id: FaceId }) {
  const { Component } = FACES[id];
  const focused = id === selected;
  const read = useCallback((slug: string | null) => onRead(id, slug), [id, onRead]);
  return (
    <div className="hoja-artwork" data-paper-side={cellOf(id).side}
      data-face-state={focused ? state : 'rest'} data-entry-slug={focused ? reading ?? undefined : undefined}>
      <Component id={id} lang={lang} state={focused ? state : 'rest'} reading={focused ? reading : null}
        onRead={read} onGo={onGo} light={light} />
    </div>
  );
}

export const BoundArtwork = memo(function BoundArtwork(props: ArtProps & { id: FaceId }) {
  return (
    <div className="hoja-bound-print">
      <FaceArtwork {...props} />
    </div>
  );
});

const CreasePrint = memo(function CreasePrint({ sheet, id }: { sheet: Sheet; id: FaceId }) {
  useSyncExternalStore(sheet.subscribeWear, sheet.getWearVersion);
  return <svg aria-hidden="true" className="hoja-crease-print" viewBox={`0 0 ${W * MM} ${H * MM}`}>
    {[...marksOnFace[id]].map(([edge, hinge]) => (
      <CreaseMark key={hinge} from={edges[edge][0]} to={edges[edge][1]} folds={sheet.foldsAt(hinge)} />
    ))}
  </svg>;
});

// The geometry and crease print stay attached to all 32 faces. Mount each
// artwork on first reveal, and keep it mounted so interactive state survives.
function createPrints(sheet: Sheet) {
  let printed = new Set(visibleFaces(sheet.frame.surfaces, TABLE_VIEW, undefined, 0.36).map(({ id }) => id));
  let poster = [...printed].some((id) => cellOf(id).side === 'verso');
  let warm = false;
  let version = 0;
  let snapshot = { printed, poster };
  const listeners = new Set<() => void>();
  const notify = () => {
    version++;
    snapshot = { printed, poster };
    listeners.forEach((listener) => listener());
  };
  return {
    get: () => snapshot,
    getVersion: () => version,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    markWarm() { warm = true; },
    reveal(faces: readonly ProjectedFace[]) {
      if (faces.every(({ id }) => printed.has(id) || (warm && cellOf(id).side === 'recto'))) return;
      printed = new Set([...printed, ...faces.map(({ id }) => id)]);
      notify();
    },
    revealPoster() {
      if (poster || warm) return;
      poster = true;
      notify();
    },
  };
}

export const paperPrints = new WeakMap<HTMLElement, ReturnType<typeof createPrints>>();
const PosterPrint = memo(function PosterPrint(props: { lang: ArtProps['lang']; onRead: (slug: string | null) => void }) {
  return (
    <Suspense fallback={null}>
      <LazyPosterSheet {...props} />
    </Suspense>
  );
});
const WARM_BATCH = 4;
const warmOrder = new Map<FaceId, number>(RECTO_FACES.map((id, i) => [id, i]));

export function Paper({ sheet, cursorAuto = false, ...props }: ArtProps & { sheet: Sheet; cursorAuto?: boolean }) {
  const [prints] = useState(() => createPrints(sheet));
  const { printed, poster } = useSyncExternalStore(prints.subscribe, prints.get);
  const [warmCount, setWarmCount] = useState(0);
  const warm = warmCount >= RECTO_FACES.length;
  const { onRead } = props;
  const readPoster = useCallback((slug: string | null) => onRead('E1', slug), [onRead]);
  useLayoutEffect(() => { if (warm) prints.markWarm(); }, [warm, prints]);
  useEffect(() => {
    if (warm) return;
    // Commit a few offscreen faces at a time. Scheduling the next batch
    // after this commit gives input and painting a chance to run between them.
    let idle = 0;
    let timer = 0;
    const step = warmCount < 4 ? 2 : WARM_BATCH;
    const trigger = () => {
      if (isFlipping() || !sheet.settled) {
        timer = window.setTimeout(trigger, 140);
        return;
      }
      startTransition(() => setWarmCount(warmCount + step));
    };
    const ric = window.requestIdleCallback as ((cb: () => void, opts?: { timeout: number }) => number) | undefined;
    const cic = window.cancelIdleCallback as ((handle: number) => void) | undefined;
    const schedule = () => {
      if (typeof ric === 'function') {
        idle = ric(trigger, { timeout: 650 });
      } else {
        timer = window.setTimeout(trigger, 160);
      }
    };
    // Let the opening cover arrival finish undisturbed before warming off-screen faces.
    let raf = 0;
    if (warmCount === 0 && !sheet.settled) {
      timer = window.setTimeout(schedule, 650);
    } else {
      raf = requestAnimationFrame(schedule);
    }
    return () => {
      if (raf) cancelAnimationFrame(raf);
      if (idle && typeof cic === 'function') cic(idle);
      if (timer) window.clearTimeout(timer);
    };
  }, [sheet, warm, warmCount]);
  const attach = useCallback((node: HTMLDivElement | null) => {
    if (!node) return;
    paperPrints.set(node, prints);
    return () => { paperPrints.delete(node); };
  }, [prints]);
  return (
    <div className="hoja-paper-layer" ref={attach} data-cursor-auto={cursorAuto ? '' : undefined}>
      {ALL_FACES.map((id) => (
        <div key={id} className="hoja-paper-face" data-sheet-face={id} data-culled="" inert>
          {(printed.has(id) || (warmOrder.get(id) ?? Infinity) < warmCount)
            && <BoundArtwork id={id} {...artOn(id, props)} />}
          <CreasePrint sheet={sheet} id={id} />
          {CREASE_SIDES.map((side) => <div key={side} aria-hidden="true" className={`hoja-crease hoja-crease-${side}`} />)}
          <div aria-hidden="true" className="hoja-lambert" />
        </div>
      ))}
      <PopUpLayer />
      {/* Whenever the verso lies flat (turning over, gliding, or at rest),
          one single print covers the back so labels are never cut at a crease
          and the turn composites one layer instead of sixteen crops. */}
      <div className="hoja-poster-overlay" data-poster-overlay data-culled="" inert>
        {(warmCount >= 4 || poster) && <PosterPrint lang={props.lang} onRead={readPoster} />}
        <div aria-hidden="true" className="hoja-lambert" />
      </div>
    </div>
  );
}
