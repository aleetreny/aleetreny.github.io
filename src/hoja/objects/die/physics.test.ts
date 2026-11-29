import { describe, expect, it } from 'vitest';
import {
  ARENA,
  DIE_FACES,
  DIE_HALF,
  GRAVITY,
  INV_INERTIA,
  type DieBody,
  WILD_FACES,
  createRestBody,
  launchRoll,
  projectCube,
  qRotate,
  stepDie,
  suggestedFaceFor,
  topFaceOf,
} from './physics';
import { plateOf } from '../../content/imposition';
import { RECTO_FACES } from '../../sheet/ids';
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
  it('keeps unit orientation, contains all corners, and dissipates mechanical energy', () => {
    const energy = (b: DieBody) => GRAVITY * b.z +
      (b.vx ** 2 + b.vy ** 2 + b.vz ** 2 + (b.wx ** 2 + b.wy ** 2 + b.wz ** 2) / INV_INERTIA) / 2;
    for (let seed = 0; seed < 64; seed += 1) {
      let body = launchRoll(createRestBody(DIE_FACES[seed % 6].key), seed);
      while (!body.settled && body.elapsed < 3.3) {
        const next = stepDie(body, 1 / 60);
        expect(energy(next)).toBeLessThanOrEqual(energy(body) + 1e-8);
        expect(Math.hypot(...next.q)).toBeCloseTo(1, 12);
        for (const x of [-DIE_HALF, DIE_HALF]) {
          for (const y of [-DIE_HALF, DIE_HALF]) {
            for (const z of [-DIE_HALF, DIE_HALF]) {
              const [dx, dy, dz] = qRotate(next.q, [x, y, z]);
              expect(next.z + dz).toBeGreaterThanOrEqual(-1e-8);
              expect(next.x + dx).toBeGreaterThanOrEqual(ARENA.minX - 1e-8);
              expect(next.x + dx).toBeLessThanOrEqual(ARENA.maxX + 1e-8);
              expect(next.y + dy).toBeGreaterThanOrEqual(ARENA.minY - 1e-8);
              expect(next.y + dy).toBeLessThanOrEqual(ARENA.maxY + 1e-8);
            }
          }
        }
        body = next;
      }
      expect(body.settled).toBe(true);
    }
  });

  it('maps the landed faces to their printed recto plates', () => {
    expect(DIE_FACES.map((face) => plateOf(suggestedFaceFor(face, 12))?.group).slice(0, 5))
      .toEqual(['work', 'lab', 'experiencias-internacionales', 'random', 'repos']);
    for (const face of WILD_FACES) {
      expect(RECTO_FACES).toContain(face);
      expect(plateOf(face)).toBeDefined();
    }
  });

});
