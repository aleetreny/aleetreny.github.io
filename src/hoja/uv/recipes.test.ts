import { describe, expect, it } from 'vitest';
import { marginalia } from '../content/model';
import { LANGS } from '../i18n';
import { RECTO_FACES } from '../sheet/ids';
import { POSTER } from '../poster/plateGeometry';
import { DOODLES } from './doodles';
import {
  FACE_GRAFFITI, GALLEY_NOTE, GALLEY_STAMP_NOTE, NOTE_FACES, NOTE_SPOTS, OBJECT_TAGS, POSTER_GRAFFITI, type Piece,
} from './recipes';

const FACE = { w: 210, h: 297 };

function points(piece: Piece) {
  return piece.kind === 'arrow' ? [piece.from, piece.to] : [piece.at];
}

describe('UV graffiti', () => {
  it('paints every recto page with at least two reasoned marks', () => {
    for (const face of RECTO_FACES) {
      const pieces = FACE_GRAFFITI[face];
      expect(pieces.length, face).toBeGreaterThanOrEqual(2);
      for (const piece of pieces) expect(piece.why.trim().length, piece.id).toBeGreaterThan(3);
    }
  });

  it('keeps every id unique across sheet and poster', () => {
    const ids = [...Object.values(FACE_GRAFFITI).flat(), ...POSTER_GRAFFITI].map(({ id }) => id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('anchors every mark on its paper', () => {
    const inside = (box: { w: number; h: number }, pieces: readonly Piece[]) => {
      for (const piece of pieces) {
        for (const [x, y] of points(piece)) {
          expect(x, piece.id).toBeGreaterThanOrEqual(0);
          expect(x, piece.id).toBeLessThanOrEqual(box.w);
          expect(y, piece.id).toBeGreaterThanOrEqual(0);
          expect(y, piece.id).toBeLessThanOrEqual(box.h);
        }
      }
    };
    for (const pieces of Object.values(FACE_GRAFFITI)) inside(FACE, pieces);
    inside(POSTER, POSTER_GRAFFITI);
  });

  it('writes every tag in both languages, short enough to be a tag', () => {
    const tags = [...Object.values(FACE_GRAFFITI).flat(), ...POSTER_GRAFFITI].filter((piece) => piece.kind === 'tag');
    for (const tag of tags) {
      for (const lang of LANGS) {
        expect(tag.text[lang].trim(), tag.id).not.toBe('');
        // A stencil can run along a margin; anything sprayed or written is short.
        expect(tag.text[lang].length, tag.id).toBeLessThanOrEqual(tag.font === 'stencil' ? 40 : 24);
      }
    }
    for (const [kind, text] of Object.entries(OBJECT_TAGS)) {
      for (const lang of LANGS) {
        expect(text[lang].trim(), kind).not.toBe('');
        expect(text[lang].length, kind).toBeLessThanOrEqual(24);
      }
    }
    for (const note of [GALLEY_NOTE, GALLEY_STAMP_NOTE]) for (const lang of LANGS) expect(note[lang]).not.toBe('');
  });

  it('writes in several hands on every page, not one font everywhere', () => {
    const hands = new Set(Object.values(FACE_GRAFFITI).flat().flatMap((piece) => piece.kind === 'tag' ? [piece.font ?? 'hand'] : []));
    expect(hands.size).toBeGreaterThanOrEqual(5);
  });

  it('only draws doodles that exist', () => {
    for (const piece of [...Object.values(FACE_GRAFFITI).flat(), ...POSTER_GRAFFITI]) {
      if (piece.kind === 'doodle') expect(DOODLES[piece.doodle], piece.id).toBeDefined();
    }
  });

  it('gives every invisible-ink note a place inside its page', () => {
    for (const face of NOTE_FACES.slice(0, marginalia.length)) {
      const spot = NOTE_SPOTS[face];
      expect(spot, face).toBeDefined();
      expect(spot!.x).toBeGreaterThanOrEqual(10);
      expect(spot!.x + spot!.w).toBeLessThanOrEqual(200);
      expect(spot!.y).toBeGreaterThanOrEqual(26);
    }
  });
});
