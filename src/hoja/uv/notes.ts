import { bi } from '../i18n';
import type { RectoFaceId } from '../sheet/ids';

/** Which recto faces hold an invisible-ink marginalia note. */
export const NOTE_FACES: readonly RectoFaceId[] = ['B2', 'C1', 'C3', 'A4', 'D3', 'C4'];

export const GALLEY_NOTE = bi('¿en serio te has leído todo esto?', 'you actually read all of that?');

export const GALLEY_STAMP_NOTE = bi('cero valor para RR. HH., buena foto igual', 'zero HR value, decent photo though');
