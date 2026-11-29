import { FACES } from '../faces/registry';
import type { FaceProps } from '../faces/types';
import { ALL_FACES, cellOf, type FaceId } from '../sheet/ids';
import { InkMarks } from '../table/InkMarks';
import type { PlacedSplat } from '../table/services';

export const CREASE_SIDES = ['top', 'right', 'bottom', 'left'] as const;

export type ArtProps = Omit<FaceProps, 'id' | 'onRead'> & {
  selected?: FaceId;
  marks: readonly PlacedSplat[];
  onRead: (id: FaceId, slug: string | null) => void;
};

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

export function Paper(props: ArtProps) {
  return (
    <div className="hoja-paper-layer">
      {ALL_FACES.map((id) => (
        <div key={id} className="hoja-paper-face" data-sheet-face={id} data-culled="" inert>
          <FaceArtwork id={id} {...props} />
          {CREASE_SIDES.map((side) => <div key={side} aria-hidden="true" className={`hoja-crease hoja-crease-${side}`} />)}
          <div aria-hidden="true" className="hoja-lambert" />
        </div>
      ))}
    </div>
  );
}
