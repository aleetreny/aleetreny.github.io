import { describe, expect, it } from 'vitest';
import { anchors, notes, photos, scraps, stamps } from './data';
import { VERSO_FACE_DEFS } from './faces';
import { groundDistance, maps, regions, scaleLength } from './geography';
import { boxAt, clearOfCrease, contains, faceAt, overlaps, posterCell } from './geometry';
import { markSize, photoTiles, printedNotes, showDegrees, stampTiles } from './layout';
import { isPictogram } from './pictograms';
import { VERSO_FACES, backOf, cellOf } from '../sheet/ids';
import { SHEET } from '../tokens';

describe('A0 verso', () => {
  it('uses the recto panel row and reverses the recto column', () => {
    expect(backOf('A1')).toBe('H1');
    expect(backOf('D4')).toBe('E4');
    for (const [index, id] of VERSO_FACES.entries()) {
      const { col, row } = cellOf(id);
      const box = posterCell(id);
      expect(box).toEqual({
        x: (3 - col) * SHEET.faceW, y: row * SHEET.faceH, w: SHEET.faceW, h: SHEET.faceH,
      });
      expect(box.x).toBe((index % 4) * SHEET.faceW);
      expect(box.y).toBe(Math.floor(index / 4) * SHEET.faceH);
      expect(faceAt([box.x + box.w / 2, box.y + box.h / 2])).toBe(id);
    }
  });

  it('projects all 60 stamps from reviewed positions inside the appropriate map', () => {
    expect(stamps).toHaveLength(60);
    expect(Object.keys(anchors).sort()).toEqual(stamps.map(({ id }) => id).sort());
    expect(anchors['stamp-py']?.point).toEqual([9.12, 40.32]); // The fixture id still says PY, place is Sardinia.
    expect(anchors['stamp-uk']?.point).toEqual([-77.94, 25.82]); // Little Stirrup Cay.
    for (const { origin, anchor, stamp } of stampTiles) {
      const { point, region } = anchor;
      const [lon, lat] = point;
      expect(lon).toBeGreaterThanOrEqual(-180);
      expect(lon).toBeLessThanOrEqual(180);
      expect(lat).toBeGreaterThanOrEqual(-90);
      expect(lat).toBeLessThanOrEqual(90);
      expect(contains(maps[region].frame, boxAt(origin, 0)), stamp.id).toBe(true);
      const result = maps[region].projection.invert(origin);
      expect(result[0]).toBeCloseTo(lon, 7);
      expect(result[1]).toBeCloseTo(lat, 7);
    }
  });

  it('keeps all labels and marks apart, with at least 4 mm to every crease', () => {
    const boxes = stampTiles.flatMap(({ point, label, slug, face }) => {
      const glyph = boxAt(point, markSize);
      expect(contains(posterCell(face), label, 4), slug).toBe(true);
      return [{ box: glyph, slug }, { box: label, slug }];
    });
    for (const [i, a] of boxes.entries()) {
      expect(clearOfCrease(a.box), a.slug).toBe(true);
      for (const b of boxes.slice(i + 1)) {
        expect(overlaps(a.box, b.box), `${a.slug} vs ${b.slug}`).toBe(false);
      }
    }
    for (const { box } of [...photoTiles, ...printedNotes, ...showDegrees]) {
      expect(clearOfCrease(box)).toBe(true);
    }
    expect(showDegrees.some(({ axis }) => axis === 'lat')).toBe(true);
    expect(showDegrees.some(({ axis }) => axis === 'lon')).toBe(true);
  });

  it('preserves the photographs, marginalia and pictograms and publishes every reprint route once', () => {
    expect(photoTiles.map(({ photo }) => photo.id)).toEqual(photos.map(({ id }) => id));
    expect(photoTiles).toHaveLength(14);
    expect(printedNotes.map(({ note }) => note.id)).toEqual(notes.map(({ id }) => id));
    expect(printedNotes).toHaveLength(6);
    expect(scraps).toHaveLength(11);
    expect(scraps.every(({ kind }) => isPictogram(kind))).toBe(true);
    const routes = [...stampTiles, ...photoTiles];
    for (const id of VERSO_FACES) {
      expect(VERSO_FACE_DEFS[id].entries).toEqual(routes.filter(({ face }) => face === id).map(({ slug }) => slug));
    }
    expect(new Set(routes.map(({ slug }) => slug)).size).toBe(74);
  });

  it('calibrates each millimetre scale bar against ground distance at its reference point', () => {
    for (const region of regions) {
      const length = scaleLength(region);
      expect(length).toBeGreaterThan(0);
      expect(groundDistance(region, length)).toBeCloseTo(maps[region].km, 4);
    }
  });
});
