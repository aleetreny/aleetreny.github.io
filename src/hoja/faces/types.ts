// The contract between the faces (what is printed) and the shell (what folds).
//
// A face is an ordinary React component laid out in world units on a box of
// SHEET.faceW × SHEET.faceH millimetres (× MM px). It never knows where it is
// in 3-D: the engine places it. It asks the shell for things through the
// callbacks below and nothing else.

import type { ComponentType } from 'react';
import type { Bi, Lang } from '../i18n';
import type { FaceId } from '../sheet/ids';
import type { Light } from '../table/types';

/** rest: one of many faces in view. focus: the face is in front, at A4.
 *  reading: the face has been reprinted as one entry's dossier. */
export type FaceState = 'rest' | 'focus' | 'reading';

export type FaceProps = {
  id: FaceId;
  lang: Lang;
  state: FaceState;
  /** The entry being read on this face, when state is 'reading'. */
  reading: string | null;
  /** Open an entry on this face (null closes it). The shell brings the face
   *  to the front first if it is not already there. */
  onRead: (slug: string | null) => void;
  /** Fold the sheet so another face is in front. */
  onGo: (target: FaceId) => void;
  light: Light;
};

export type FaceDef = {
  id: FaceId;
  /** Running head: what this face is called in the index and the locator. */
  title: Bi;
  /** The content section (group id) printed here, if any. */
  section?: string;
  /** Entry slugs that can be read on this face. */
  entries: string[];
  Component: ComponentType<FaceProps>;
};
