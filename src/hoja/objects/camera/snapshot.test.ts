import { describe, expect, it } from 'vitest';
import type { TableSnapshot } from '../../table/types';
import {
  CAM_W,
  DEVELOP_MS,
  IMAGE_SIZE,
  developmentStages,
  printStackTransform,
  projectSnapshotToPrint,
} from './snapshot';

describe('instant camera snapshot projection & 8 s development', () => {
  it('builds a tasteful architectural fallback scene from an empty stub snapshot', () => {
    const stub: TableSnapshot = {
      faces: [],
      objects: [],
      view: { x: 0, y: 0, w: 841, h: 1189 },
      light: 'day',
    };
    const scene = projectSnapshotToPrint(stub, 0);
    expect(scene.isFallback).toBe(true);
    expect(scene.faces).toHaveLength(16);
    expect(scene.objects.length).toBeGreaterThanOrEqual(5);
    expect(scene.sheetBox.w).toBeGreaterThan(20);
    expect(scene.sheetBox.h).toBeLessThanOrEqual(IMAGE_SIZE);
  });

  it('projects real TableSnapshot face quads and objects into the 79 × 79 mm image frame', () => {
    const live: TableSnapshot = {
      faces: [
        {
          id: 'A1',
          quad: [
            { x: 0, y: 0 },
            { x: 210.25, y: 0 },
            { x: 210.25, y: 297.25 },
            { x: 0, y: 297.25 },
          ],
          title: 'Portada',
          shade: 0.95,
        },
      ],
      objects: [
        { kind: 'passport', rect: { x: 240, y: 20, w: 88, h: 125 }, label: 'Pasaporte' },
      ],
      view: { x: 0, y: 0, w: 400, h: 400 },
      light: 'uv',
    };
    const scene = projectSnapshotToPrint(live, 0);
    expect(scene.isFallback).toBe(false);
    expect(scene.light).toBe('uv');
    expect(scene.faces).toHaveLength(1);
    expect(scene.objects).toHaveLength(1);
    expect(scene.objects[0].x).toBeGreaterThan(0);
    expect(scene.objects[0].x + scene.objects[0].w).toBeLessThanOrEqual(IMAGE_SIZE);
  });

  it('develops smoothly over 8 s from opaque deep navy to crisp image', () => {
    const fresh = developmentStages(0, DEVELOP_MS);
    const mid = developmentStages(DEVELOP_MS * 0.45, DEVELOP_MS);
    const done = developmentStages(DEVELOP_MS, DEVELOP_MS);

    expect(fresh.navyVeilOpacity).toBeCloseTo(1, 3);
    expect(fresh.imageOpacity).toBeLessThan(0.15);

    expect(mid.navyVeilOpacity).toBeLessThan(0.5);
    expect(mid.blueWashOpacity).toBeGreaterThan(0.25);
    expect(mid.imageOpacity).toBeGreaterThan(0.4);

    expect(done.navyVeilOpacity).toBe(0);
    expect(done.blueWashOpacity).toBe(0);
    expect(done.imageOpacity).toBe(1);
  });

  it('ejects straight from the bottom slot and stacks beside the camera', () => {
    const start = printStackTransform(0, 0);
    const mid = printStackTransform(0.4, 0);
    const rest0 = printStackTransform(1, 0);
    const rest4 = printStackTransform(1, 4);

    expect(start.rotDeg).toBe(0);
    expect(mid.y).toBeGreaterThan(start.y);
    expect(rest0.x).toBeGreaterThan(CAM_W);
    expect(rest4.x).toBeGreaterThan(rest0.x);
  });
  it('preserves aspect, offset and painter order for a non-square view', () => {
    const scene = projectSnapshotToPrint({
      view: { x: -50, y: 80, w: 144, h: 72 },
      faces: [
        { id: 'B2', quad: [{ x: -50, y: 80 }, { x: 22, y: 80 }, { x: 22, y: 152 }, { x: -50, y: 152 }], title: '', shade: 0.8 },
        { id: 'A1', quad: [{ x: 22, y: 80 }, { x: 94, y: 80 }, { x: 94, y: 152 }, { x: 22, y: 152 }], title: '', shade: 1 },
      ],
      objects: [],
      light: 'day',
    });
    expect(scene.sheetBox).toEqual({ x: 3.5, y: 21.5, w: 72, h: 36 });
    expect(scene.scaleLabel).toBe('1:2');
    expect(scene.faces.map((face) => face.id)).toEqual(['B2', 'A1']);
    expect(scene.faces[0].points).toBe('3.50,21.50 39.50,21.50 39.50,57.50 3.50,57.50');
  });

});
