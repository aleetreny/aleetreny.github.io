import { describe, expect, it } from 'vitest';
import {
  ARENA,
  DIE_FACES,
  DIE_HALF,
  WILD_FACES,
  createRestBody,
  launchRoll,
  projectCube,
  qRotate,
  stepDie,
  suggestedFaceFor,
  topFaceOf,
} from './physics';
import { LIGHT } from '../../tokens';

describe('die rigid-body physics', () => {
  it('places every canonical face flat on +Z with upright basis', () => {
    for (const face of DIE_FACES) {
      const n = qRotate(face.restQuat, face.normal);
      const u = qRotate(face.restQuat, face.uAxis);
      const v = qRotate(face.restQuat, face.vAxis);
      expect(n[0]).toBeCloseTo(0, 5);
      expect(n[1]).toBeCloseTo(0, 5);
      expect(n[2]).toBeCloseTo(1, 5);
      expect(u[0]).toBeCloseTo(1, 5);
      expect(u[1]).toBeCloseTo(0, 5);
      expect(v[0]).toBeCloseTo(0, 5);
      expect(v[1]).toBeCloseTo(1, 5);
      expect(topFaceOf(face.restQuat).key).toBe(face.key);
    }
  });

  it('settles flat on a valid face within tray bounds across 40 deterministic rolls', () => {
    const landedKeys = new Set<string>();
    let body = createRestBody('work');

    for (let i = 1; i <= 40; i += 1) {
      body = launchRoll(body, i * 9719 + 41);
      expect(body.settled).toBe(false);

      let steps = 0;
      while (!body.settled && steps < 400) {
        body = stepDie(body, 1 / 60);
        steps += 1;
      }

      expect(body.settled).toBe(true);
      expect(body.z).toBeCloseTo(DIE_HALF, 3);
      expect(body.x).toBeGreaterThanOrEqual(ARENA.minX + DIE_HALF - 0.01);
      expect(body.x).toBeLessThanOrEqual(ARENA.maxX - DIE_HALF + 0.01);
      expect(body.y).toBeGreaterThanOrEqual(ARENA.minY + DIE_HALF - 0.01);
      expect(body.y).toBeLessThanOrEqual(ARENA.maxY - DIE_HALF + 0.01);

      const top = topFaceOf(body.q);
      const n = qRotate(body.q, top.normal);
      expect(n[2]).toBeCloseTo(1, 4);
      landedKeys.add(top.key);

      // Only one face should be visible when flat on the table
      const projected = projectCube(body, LIGHT);
      expect(projected).toHaveLength(1);
      expect(projected[0].def.key).toBe(top.key);
    }

    // Over 40 varied rolls, all 6 faces should be reachable
    expect(landedKeys.size).toBe(6);
  });

  it('shows foreshortened side faces mid-tumble and maps wildcard suggestions to valid recto faces', () => {
    let body = launchRoll(createRestBody('work'), 1337);
    let sawMultiFace = false;
    for (let i = 0; i < 40; i += 1) {
      body = stepDie(body, 1 / 60);
      if (projectCube(body, LIGHT).length >= 2) sawMultiFace = true;
    }
    expect(sawMultiFace).toBe(true);

    const wild = DIE_FACES.find((f) => f.key === 'wild')!;
    for (let s = 0; s < 20; s += 1) {
      expect(WILD_FACES).toContain(suggestedFaceFor(wild, s));
    }
  });
});
