import { Suspense, lazy } from 'react';
import { plateOf } from '../content/imposition';
import { entriesOnPlate } from '../content/model';
import { POSTER_TITLE } from '../poster/meta';
import { loadPoster } from '../shell/prefetch';
import { RECTO_FACES, VERSO_FACES, type FaceId, type RectoFaceId, type VersoFaceId } from '../sheet/ids';
import { RectoFace } from './RectoFace';
import type { FaceDef, FaceProps } from './types';

const LazyPosterFace = lazy(() => loadPoster().then((m) => ({ default: m.PosterFace })));

function DeferredPosterFace(props: FaceProps) {
  return (
    <Suspense fallback={null}>
      <LazyPosterFace {...props} />
    </Suspense>
  );
}

export const RECTO_FACE_DEFS = Object.fromEntries(
  RECTO_FACES.map((id, index) => {
    const plate = plateOf(id)!;
    const entries = entriesOnPlate(plate);
    return [id, {
      id, title: plate.title, section: plate.group, entries,
      Component: (props: FaceProps) => <RectoFace {...props} plate={plate} entries={entries} order={index + 1} />,
    } satisfies FaceDef];
  }),
) as Record<RectoFaceId, FaceDef>;

const LAZY_VERSO_FACE_DEFS = Object.fromEntries(
  VERSO_FACES.map((id): [VersoFaceId, FaceDef] => [id, {
    id,
    title: POSTER_TITLE,
    // Poster stamps live in the lazy poster chunk; Galley fills E1's siblings on load.
    entries: [],
    Component: DeferredPosterFace,
  }]),
) as Record<VersoFaceId, FaceDef>;

/** All 32 faces. The verso poster loads on demand and warms after first paint. */
export const FACES: Record<FaceId, FaceDef> = { ...RECTO_FACE_DEFS, ...LAZY_VERSO_FACE_DEFS };
