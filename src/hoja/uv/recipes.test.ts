import { describe, expect, it } from 'vitest';
import { marginalia } from '../content/model';
import { LANGS } from '../i18n';
import { RECTO_FACES } from '../sheet/ids';
import { POSTER } from '../poster/plateGeometry';
import { CALLOUTS } from '../poster/landscape';
import { boxOverlap, fixedBounds } from './bounds';
import { DOODLES } from './doodles';
import { fixedPoints, onBox, resolve, targetsOf, type Piece } from './kinds';
import { FACE_GRAFFITI, GALLEY_NOTE, GALLEY_STAMP_NOTE, NOTE_FACES, NOTE_SPOTS } from './recipes';
import { POSTER_GRAFFITI } from './poster';
import { OBJECT_HANDS, OBJECT_TAGS, OBJECT_WORKS } from './table';
import { OBJECTS } from '../objects/registry';

const FACE = { w: 210.25, h: 297.25 };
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

  it('keeps every fixed mark bounding box (including text & drips) strictly inside its paper', () => {
    const checkPaper = (box: { w: number; h: number }, pieces: readonly Piece[], pad: number) => {
      for (const lang of LANGS) {
        for (const piece of pieces) {
          if (piece.kind === 'route' && piece.id.endsWith('-bay-frame')) continue;
          const rect = fixedBounds(piece, lang);
          if (!rect) continue;
          expect(rect.x, `${piece.id} (${lang}) left=${rect.x.toFixed(1)}`).toBeGreaterThanOrEqual(pad);
          expect(rect.y, `${piece.id} (${lang}) top=${rect.y.toFixed(1)}`).toBeGreaterThanOrEqual(pad);
          expect(rect.r, `${piece.id} (${lang}) right=${rect.r.toFixed(1)}`).toBeLessThanOrEqual(box.w - pad);
          expect(rect.b, `${piece.id} (${lang}) bottom=${rect.b.toFixed(1)}`).toBeLessThanOrEqual(box.h - pad);
        }
      }
    };
    for (const pieces of Object.values(FACE_GRAFFITI)) checkPaper(FACE, pieces, 0.5);
    checkPaper(POSTER, POSTER_GRAFFITI, 2);
  });

  it('prevents fixed tags and doodles from colliding with each other', () => {
    const checkCollisions = (pieces: readonly Piece[], tol: number) => {
      for (const lang of LANGS) {
        const placed = pieces
          .filter((piece) => piece.kind === 'tag' || piece.kind === 'doodle')
          .flatMap((piece) => {
            const rect = fixedBounds(piece, lang);
            return rect ? [{ piece, rect }] : [];
          });
        for (let i = 0; i < placed.length; i++) {
          for (let j = i + 1; j < placed.length; j++) {
            const { ox, oy } = boxOverlap(placed[i].rect, placed[j].rect);
            const hits = ox > tol && oy > tol;
            expect(hits, `${placed[i].piece.id} <-> ${placed[j].piece.id} (${lang}) overlap ${ox.toFixed(1)}×${oy.toFixed(1)}mm`).toBe(false);
          }
        }
      }
    };
    for (const pieces of Object.values(FACE_GRAFFITI)) checkCollisions(pieces, 2);
    checkCollisions(POSTER_GRAFFITI, 3);
  });

  it('keeps every poster card joke anchored inside a pinned card', () => {
    const pinned = new Set(CALLOUTS.map(({ n }) => n));
    for (const piece of POSTER_GRAFFITI) {
      const match = piece.id.match(/^p-card-(\d+)-/);
      if (!match) continue;
      expect(pinned.has(Number(match[1])), `orphaned card joke ${piece.id}`).toBe(true);
      if (piece.kind === 'gag') {
        for (const spot of piece.spots) {
          expect(spot.x, piece.id).toBeGreaterThanOrEqual(0.15);
          expect(spot.x, piece.id).toBeLessThanOrEqual(0.85);
          expect(spot.y, piece.id).toBeGreaterThanOrEqual(0.15);
          expect(spot.y, piece.id).toBeLessThanOrEqual(0.85);
          expect(spot.s, piece.id).toBeLessThanOrEqual(0.75);
        }
      }
      if ((piece.kind === 'tag' || piece.kind === 'doodle') && 'on' in piece.at) {
        const x = piece.at.x ?? 0.5;
        const y = piece.at.y ?? 0.5;
        expect(x, piece.id).toBeGreaterThanOrEqual(0.04);
        expect(x, piece.id).toBeLessThanOrEqual(0.96);
        expect(y, piece.id).toBeGreaterThanOrEqual(0.15);
        expect(y, piece.id).toBeLessThanOrEqual(0.92);
      }
    }
  });

  it('keeps table object tags short enough to stay clear of neighbors', () => {
    for (const [kind, text] of Object.entries(OBJECT_TAGS)) {
      for (const lang of LANGS) {
        expect([...text[lang]].length, `${kind} (${lang})`).toBeLessThanOrEqual(22);
      }
    }
    for (const [kind, text] of Object.entries(OBJECT_WORKS)) {
      for (const lang of LANGS) {
        expect([...text[lang]].length, `${kind} works (${lang})`).toBeLessThanOrEqual(22);
      }
    }
  });

  it('tags every registered table object and keeps no orphaned object keys', () => {
    const kinds = new Set(OBJECTS.map(({ meta }) => meta.kind));
    for (const kind of kinds) {
      expect(OBJECT_TAGS[kind], `missing UV tag for ${kind}`).toBeDefined();
    }
    for (const kind of Object.keys(OBJECT_TAGS)) expect(kinds.has(kind), `orphaned OBJECT_TAGS key ${kind}`).toBe(true);
    for (const kind of Object.keys(OBJECT_HANDS)) expect(kinds.has(kind), `orphaned OBJECT_HANDS key ${kind}`).toBe(true);
    for (const kind of Object.keys(OBJECT_WORKS)) expect(kinds.has(kind), `orphaned OBJECT_WORKS key ${kind}`).toBe(true);
  });

  it('anchors B2 marks to the lane chart and 2×2 job ledger instead of the retired ruler', () => {
    const b2 = FACE_GRAFFITI.B2;
    const selectors = b2.flatMap(targetsOf).map(({ sel }) => sel);
    expect(selectors.some((sel) => sel.includes('.hf-ruler'))).toBe(false);
    expect(selectors).toContain('.hf-lanes-total span');
    expect(selectors).toContain('.hf-lanes-axis');
    expect(selectors).toContain('.hf-lanes-track i');
    expect(selectors).toContain('.hf-jobgrid li');
  });
});
