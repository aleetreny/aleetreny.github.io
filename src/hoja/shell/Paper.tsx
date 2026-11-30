import { memo, startTransition, useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { HINGES, PANELS } from '../engine/folding';
import { TABLE_VIEW } from '../engine/camera';
import { visibleFaces, type ProjectedFace } from '../engine/projection';
import type { Sheet } from '../engine/sheet';
import { FACES } from '../faces/registry';
import type { FaceProps } from '../faces/types';
import { CreaseMark } from '../physics';
import { ALL_FACES, cellOf, faceId, type FaceId } from '../sheet/ids';
import { InkMarks } from '../table/InkMarks';
import type { PlacedSplat } from '../table/services';
import { MM, SHEET } from '../tokens';
import { PopUpLayer } from './PaperPopUps';
import { PosterSheet } from '../poster/faces';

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

export function FaceArtwork({ id, lang, state, reading, selected, onRead, onGo, light, marks }: ArtProps & { id: FaceId }) {
  const { Component } = FACES[id];
  const focused = id === selected;
  return (
    <div className="hoja-artwork" data-paper-side={cellOf(id).side}
      data-face-state={focused ? state : 'rest'} data-entry-slug={focused ? reading ?? undefined : undefined}>
      <Component id={id} lang={lang} state={focused ? state : 'rest'} reading={focused ? reading : null}
        onRead={(slug) => onRead(id, slug)} onGo={onGo} light={light} />
      <InkMarks marks={marks} kind="face" id={id} />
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
  const listeners = new Set<() => void>();
  return {
    get: () => printed,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    reveal(faces: readonly ProjectedFace[]) {
      if (faces.every(({ id }) => printed.has(id))) return;
      printed = new Set([...printed, ...faces.map(({ id }) => id)]);
      listeners.forEach((listener) => listener());
    },
  };
}

export const paperPrints = new WeakMap<HTMLElement, ReturnType<typeof createPrints>>();

export function Paper({ sheet, ...props }: ArtProps & { sheet: Sheet }) {
  const [prints] = useState(() => createPrints(sheet));
  const printed = useSyncExternalStore(prints.subscribe, prints.get);
  const [warm, setWarm] = useState(false);
  useEffect(() => {
    // Give the first visible print a paint before typesetting the rest of the sheet.
    let next = requestAnimationFrame(() => {
      next = requestAnimationFrame(() => startTransition(() => setWarm(true)));
    });
    return () => cancelAnimationFrame(next);
  }, []);
  const attach = useCallback((node: HTMLDivElement | null) => {
    if (!node) return;
    paperPrints.set(node, prints);
    return () => { paperPrints.delete(node); };
  }, [prints]);
  return (
    <div className="hoja-paper-layer" ref={attach}>
      {ALL_FACES.map((id) => (
        <div key={id} className="hoja-paper-face" data-sheet-face={id} data-culled="" inert>
          {(printed.has(id) || warm)
            && <BoundArtwork id={id} {...artOn(id, props)} />}
          <CreasePrint sheet={sheet} id={id} />
          {CREASE_SIDES.map((side) => <div key={side} aria-hidden="true" className={`hoja-crease hoja-crease-${side}`} />)}
          <div aria-hidden="true" className="hoja-lambert" />
        </div>
      ))}
      <PopUpLayer />
      {/* Laid flat, the poster is one print over the whole back: labels and
          rows are never cut at a crease. Moving, the faces carry its crops. */}
      <div className="hoja-poster-overlay" data-poster-overlay hidden>
        {warm && <PosterSheet lang={props.lang} onRead={(slug) => props.onRead('E1', slug)} />}
      </div>
    </div>
  );
}
