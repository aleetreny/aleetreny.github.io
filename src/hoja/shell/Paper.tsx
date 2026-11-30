import { memo, useSyncExternalStore } from 'react';
import { HINGES, PANELS } from '../engine/folding';
import type { Sheet } from '../engine/sheet';
import { FACES } from '../faces/registry';
import type { FaceProps } from '../faces/types';
import { CreaseMark, DogEar, type Bookmark } from '../physics';
import { ALL_FACES, backOf, cellOf, faceId, type FaceId } from '../sheet/ids';
import { InkMarks } from '../table/InkMarks';
import type { PlacedSplat } from '../table/services';
import { MM, SHEET } from '../tokens';
import { PopUpLayer } from './PaperPopUps';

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
  onBookmark?: (id: FaceId, bookmark: Bookmark | null) => void;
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
  const { id, selected, onBookmark, lang, state } = props;
  const active = id === selected && state === 'focus';
  return (
    <div className="hoja-bound-print">
      <DogEar w={W} h={H} faceId={id} lang={lang} active={active}
        front={<FaceArtwork {...props} />}
        back={<FaceArtwork {...props} id={backOf(id)} selected={undefined} />}
        onBookmarkChange={(bookmark) => onBookmark?.(id, bookmark)} />
    </div>
  );
});

function CreasePrint({ sheet, id }: { sheet: Sheet; id: FaceId }) {
  useSyncExternalStore(sheet.subscribeWear, sheet.getWearVersion);
  return <svg aria-hidden="true" className="hoja-crease-print" viewBox={`0 0 ${W * MM} ${H * MM}`}>
    {[...marksOnFace[id]].map(([edge, hinge]) => (
      <CreaseMark key={hinge} from={edges[edge][0]} to={edges[edge][1]} folds={sheet.foldsAt(hinge)} />
    ))}
  </svg>;
}

export function Paper({ sheet, ...props }: ArtProps & { sheet: Sheet }) {
  return (
    <div className="hoja-paper-layer">
      {ALL_FACES.map((id) => (
        <div key={id} className="hoja-paper-face" data-sheet-face={id} data-culled="" inert>
          <BoundArtwork id={id} {...artOn(id, props)} />
          <CreasePrint sheet={sheet} id={id} />
          {CREASE_SIDES.map((side) => <div key={side} aria-hidden="true" className={`hoja-crease hoja-crease-${side}`} />)}
          <div aria-hidden="true" className="hoja-lambert" />
        </div>
      ))}
      <PopUpLayer />
    </div>
  );
}
