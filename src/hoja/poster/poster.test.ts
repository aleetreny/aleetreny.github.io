import { describe, expect, it } from 'vitest';
import { LANDSCAPE, open, Sheet } from '../engine';
import { VERSO_FACES, type VersoFaceId } from '../sheet/ids';
import { SHEET } from '../tokens';
import { anchors, stamps } from './data';
import { VERSO_FACE_DEFS } from './faces';
import {
  boxes, CALLOUTS, cardCity, chapters, cropOf, europeProjection, MARK, overlaps, POSTER, POSTER_SLUGS, stampMarks,
  placeMarks, tierList, worldProjection, type Box,
} from './landscape';

const inside = (inner: Box, outer: Box) => inner.x >= outer.x - 1e-9 && inner.y >= outer.y - 1e-9
  && inner.x + inner.w <= outer.x + outer.w + 1e-9 && inner.y + inner.h <= outer.y + outer.h + 1e-9;
const dot = (at: { x: number; y: number }, size: number) => ({ x: at.x - size / 2, y: at.y - size / 2, w: size, h: size });

describe('the landscape verso', () => {
  it('tiles the poster with the sixteen verso crops exactly once', () => {
    const crops = VERSO_FACES.map(cropOf);
    expect(crops.reduce((sum, { w, h }) => sum + w * h, 0)).toBeCloseTo(POSTER.w * POSTER.h, 6);
    crops.forEach((a, i) => {
      expect(inside(a, { x: 0, y: 0, ...POSTER })).toBe(true);
      crops.slice(i + 1).forEach((b) => expect(overlaps(a, b)).toBe(false));
    });
  });

  it('matches each crop to where its face lies once the sheet is turned and laid landscape', () => {
    const sheet = new Sheet(undefined, open('verso'));
    sheet.finish();
    for (const id of VERSO_FACES) {
      const { quad } = sheet.frame.surfaces.find((surface) => surface.id === id)!;
      const xs = quad.map(({ x }) => x);
      const ys = quad.map(({ y }) => y);
      const crop = cropOf(id as VersoFaceId);
      // Within a tenth of a millimetre: the open sheet keeps a little of the
      // bend its middle crease remembers.
      expect(Math.min(...xs) - LANDSCAPE.x).toBeCloseTo(crop.x, 1);
      expect(Math.min(...ys) - LANDSCAPE.y).toBeCloseTo(crop.y, 1);
      // The face's own x axis points up the poster and its y axis along it:
      // that is the quarter turn the crop is given inside the face.
      expect(quad[1].y - quad[0].y).toBeCloseTo(-SHEET.faceW, 1);
      expect(quad[3].x - quad[0].x).toBeCloseTo(SHEET.faceH, 1);
    }
  });

  it('keeps the blocks apart and inside the paper', () => {
    const list = Object.values(boxes);
    list.forEach((a, i) => {
      expect(inside(a, { x: 20, y: 20, w: POSTER.w - 40, h: POSTER.h - 40 })).toBe(true);
      list.slice(i + 1).forEach((b) => expect(overlaps(a, b)).toBe(false));
    });
  });

  it('marks all 60 stamps on the world map and the European ones on Europe, at their true positions', () => {
    expect(stamps).toHaveLength(60);
    expect(stampMarks).toHaveLength(60);
    for (const mark of stampMarks) {
      const { point, region } = anchors[mark.stamp.id]!;
      expect(inside(dot(mark.world, MARK.world), boxes.world), mark.slug).toBe(true);
      const back = worldProjection.invert([mark.world.x, mark.world.y]);
      expect(back[0]).toBeCloseTo(point[0], 6);
      expect(back[1]).toBeCloseTo(point[1], 6);
      expect(Boolean(mark.europe)).toBe(region === 'europe');
      if (mark.europe) {
        expect(inside(dot(mark.europe, MARK.europe), boxes.europe), mark.slug).toBe(true);
        const there = europeProjection.invert([mark.europe.x, mark.europe.y]);
        expect(there[0]).toBeCloseTo(point[0], 6);
        expect(there[1]).toBeCloseTo(point[1], 6);
      }
    }
  });

  it('lists every stamp once, oldest first, in the chapters', () => {
    const listed = chapters.flatMap(({ marks }) => marks);
    expect(listed).toHaveLength(60);
    expect(listed.map(({ n }) => n)).toEqual(listed.map((_, i) => i + 1));
    expect(chapters.map(({ year }) => year)).toEqual([...chapters.map(({ year }) => year)].sort());
    expect(new Set(POSTER_SLUGS).size).toBe(POSTER_SLUGS.length);
    expect(VERSO_FACE_DEFS.E1.entries).toEqual(POSTER_SLUGS);
  });

  it('pins each memory inside the Europe map to the European city that keeps its photograph', () => {
    for (const { n, x, y } of CALLOUTS) {
      expect(cardCity(n)?.city.europe, `stamp ${n}`).toBeDefined();
      expect(x >= 0 && y >= 0 && x + 88 <= boxes.europe.w && y + 88 <= boxes.europe.h, `stamp ${n}`).toBe(true);
    }
  });
});

describe('cities on the maps', () => {
  it('gives every city one photograph with local copies, and each city once', async () => {
    const { placeMarks } = await import('./landscape');
    const { CITIES } = await import('./cities');
    const images = (await import('../content/snapshot/images.json')).default as Record<string, { small?: string }>;
    expect(placeMarks).toHaveLength(CITIES.length);
    expect(new Set(placeMarks.map(({ slug }) => slug)).size).toBe(placeMarks.length);
    for (const mark of placeMarks) expect(images[mark.photo]?.small, mark.slug).toBeTruthy();
  });

  it('opens each tier-list country as one article with all of its cities', () => {
    const countries = tierList.flatMap(({ countries }) => countries);
    expect(countries.some(({ code }) => code === 'ES')).toBe(false);
    for (const country of countries) {
      const cities = placeMarks.filter(({ code }) => code === country.code);
      expect(country.cities.map(({ slug }) => slug), country.code).toEqual(cities.map(({ slug }) => slug));
      expect(country.slug, country.code).toBe(cities.length ? `country:${country.code}` : undefined);
    }
    expect(countries.find(({ code }) => code === 'MA')?.slug).toBeUndefined();
  });
});
