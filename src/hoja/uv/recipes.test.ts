import { describe, expect, it } from 'vitest';
import { marginalia } from '../content/model';
import { LANGS } from '../i18n';
import { RECTO_FACES } from '../sheet/ids';
import { POSTER } from '../poster/plateGeometry';
import { CALLOUTS } from '../poster/landscape';
import { DOODLES } from './doodles';
import { fixedPoints, onBox, resolve, targetsOf, type Piece } from './kinds';
import { FACE_GRAFFITI, GALLEY_NOTE, GALLEY_STAMP_NOTE, NOTE_FACES, NOTE_SPOTS } from './recipes';
import { POSTER_GRAFFITI } from './poster';
import { OBJECT_TAGS, OBJECT_WORKS } from './table';

const FACE = { w: 210, h: 297 };
const all = (): Piece[] => [...Object.values(FACE_GRAFFITI).flat(), ...POSTER_GRAFFITI];

describe('UV graffiti', () => {
  it('paints every recto page heavily, each mark with a reason', () => {
    for (const face of RECTO_FACES) {
      const pieces = FACE_GRAFFITI[face];
      expect(pieces.length, face).toBeGreaterThanOrEqual(7);
      for (const piece of pieces) expect(piece.why.trim().length, piece.id).toBeGreaterThan(3);
    }
  });

  it('draws on the printed page itself, not only around it', () => {
    for (const face of RECTO_FACES) {
      const bound = FACE_GRAFFITI[face].filter((piece) => targetsOf(piece).length > 0);
      expect(bound.length, face).toBeGreaterThanOrEqual(3);
    }
    const kinds = new Set(Object.values(FACE_GRAFFITI).flat().map(({ kind }) => kind));
    for (const kind of ['strike', 'under', 'gag', 'drips', 'loop', 'box', 'brackets', 'dim'] as const) expect(kinds, kind).toContain(kind);
  });

  it('keeps every id unique across sheet and poster', () => {
    const ids = all().map(({ id }) => id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('anchors every fixed mark on its paper', () => {
    const inside = (box: { w: number; h: number }, pieces: readonly Piece[]) => {
      for (const piece of pieces) {
        for (const [x, y] of fixedPoints(piece)) {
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

  it('targets printed things with selectors and text it can look for', () => {
    for (const piece of all()) {
      for (const target of targetsOf(piece)) {
        expect(target.sel.trim(), piece.id).not.toBe('');
        for (const lang of LANGS) {
          for (const text of [target.has, target.word]) {
            if (text === undefined) continue;
            expect(typeof text === 'string' ? text : text[lang], piece.id).not.toBe('');
          }
        }
      }
    }
  });

  it('jokes on every pinned card of the poster', () => {
    for (const { n } of CALLOUTS) {
      expect(POSTER_GRAFFITI.some(({ id }) => id.startsWith(`p-card-${n}-`)), `card ${n}`).toBe(true);
    }
  });

  it('writes every tag in both languages, short enough to be a tag', () => {
    const tags = all().filter((piece) => piece.kind === 'tag' || piece.kind === 'dim');
    for (const tag of tags) {
      for (const lang of LANGS) {
        expect(tag.text[lang].trim(), tag.id).not.toBe('');
        // A stencil can run along a margin; anything written by hand is short.
        const stencil = tag.kind === 'dim' || (tag.font ?? 'stencil') === 'stencil';
        expect(tag.text[lang].length, tag.id).toBeLessThanOrEqual(stencil ? 40 : 32);
      }
    }
    for (const [kind, text] of Object.entries({ ...OBJECT_TAGS, ...OBJECT_WORKS })) {
      for (const lang of LANGS) {
        expect(text[lang].trim(), kind).not.toBe('');
        expect(text[lang].length, kind).toBeLessThanOrEqual(24);
      }
    }
    for (const note of [GALLEY_NOTE, GALLEY_STAMP_NOTE]) for (const lang of LANGS) expect(note[lang]).not.toBe('');
  });

  it('writes in several hands, the original night shift’s among them', () => {
    const hands = new Set(all().flatMap((piece) => piece.kind === 'tag' ? [piece.font ?? 'stencil'] : []));
    expect(hands.size).toBeGreaterThanOrEqual(6);
    expect(hands).toContain('stencil');
    expect(hands).toContain('sign');
  });

  it('only draws doodles that exist', () => {
    for (const piece of all()) {
      if (piece.kind === 'doodle' || piece.kind === 'gag') expect(DOODLES[piece.doodle], piece.id).toBeDefined();
    }
  });

  it('places a mark on a measured box, turned with it', () => {
    const target = { sel: 'img' };
    const boxes = new Map([[JSON.stringify(target), { x: 10, y: 20, w: 40, h: 30 }]]);
    expect(resolve({ on: target, x: 0.5, y: 1, dy: 2 }, boxes)).toEqual([30, 52]);
    expect(resolve({ on: { sel: 'nope' } }, boxes)).toBeNull();
    const [x, y] = onBox({ x: 0, y: 0, w: 10, h: 10, turn: { deg: 90, cx: 5, cy: 5 } }, 1, 0.5);
    expect(x).toBeCloseTo(5);
    expect(y).toBeCloseTo(10);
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
