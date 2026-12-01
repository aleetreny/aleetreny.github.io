import { describe, expect, it } from 'vitest';
import { ALL_FACES } from '../sheet/ids';
import { SHEET } from '../tokens';
import { restAngle, wear } from '../physics/crease';
import { Camera, Projection } from './camera';
import { bounds, dot, sub, vec, type Rigid, type Vec3 } from './geometry';
import { focus, open, packet, Sheet, spread, type Configuration } from './sheet';

const configurations: Configuration[] = [
  packet, spread('A3'), spread('A2'), spread('A1'), spread('A0'), open('recto'), open('verso'),
  ...ALL_FACES.map(focus),
];
const distance = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const radius = (m: Rigid, axis: Vec3) =>
  (SHEET.faceW * Math.abs(dot(m.x, axis)) + SHEET.faceH * Math.abs(dot(m.y, axis)) +
    SHEET.thickness * Math.abs(dot(m.z, axis))) / 2;

function checkSeparation(sheet: Sheet) {
  const { panels } = sheet.frame;
  for (let i = 0; i < panels.length; i++) {
    for (let j = i + 1; j < panels.length; j++) {
      const a = panels[i];
      const b = panels[j];
      const delta = sub(a.centre, b.centre);
      // Only one coaxial fold can be active. The panel orientations share
      // an axis, and the other SAT axes coincide with these face normals.
      const axes = [a.matrix.x, a.matrix.y, a.matrix.z, b.matrix.x, b.matrix.y, b.matrix.z];
      if (!axes.some((axis) => Math.abs(dot(delta, axis)) >= radius(a.matrix, axis) + radius(b.matrix, axis) - 1e-6)) {
        throw new Error(`Panels ${i} and ${j} intersect for ${JSON.stringify(sheet.target)}`);
      }
    }
  }
}

function validateFrame(sheet: Sheet) {
  for (const { hinge, edgeA, edgeB } of sheet.frame.hinges) {
    if (distance(edgeA[0], edgeB[0]) > 1e-6 || distance(edgeA[1], edgeB[1]) > 1e-6) {
      throw new Error(`Crease ${hinge.id} split during ${JSON.stringify(sheet.target)} at ${JSON.stringify(sheet.movement)}`);
    }
  }
  for (const { top, bottom } of sheet.frame.panels) {
    if ([...top, ...bottom].some((p) => p.z < -1e-6)) throw new Error('Paper touched through the table');
  }
}

describe('the rigid sheet', () => {
  it('keeps the turnover and quarter turn on the same path in both directions', () => {
    const before = open('recto');
    const after = open('verso');
    const forward = new Sheet(new Camera(), before);
    const backward = new Sheet(new Camera(), after);
    forward.setTarget(after);
    backward.setTarget(before);

    for (let i = 0; i < 30; i++) {
      forward.step(0.015, true);
      backward.step(0.015, true);
    }
    for (const [i, panel] of forward.frame.panels.entries()) {
      expect(distance(panel.centre, backward.frame.panels[i].centre)).toBeLessThan(1e-8);
    }
    const at = forward.frame.panels[0].centre;
    forward.setTarget(before);
    expect(distance(at, forward.frame.panels[0].centre)).toBeLessThan(1e-8);
    for (let i = 0; i < 60; i++) forward.step(0.015, true);
    expect(forward.settled).toBe(true);
    expect(forward.spun).toBe(false);
    validateFrame(forward);
  });

  it('folds all sixteen 0.1 mm plies under A1 and leaves B1 at the bottom', () => {
    const sheet = new Sheet();
    const { panels, surfaces } = sheet.frame;
    const up = surfaces.find((face) => face.id === 'A1')!;
    const down = surfaces.find((face) => face.id === 'B1')!;
    expect(up.normal.z).toBe(1);
    expect(down.normal.z).toBe(-1);
    expect(up.quad[0].z).toBeCloseTo(1.6, 12);
    expect(down.quad[0].z).toBeCloseTo(0, 12);
    expect(new Set(panels.map(({ centre }) => Math.round(centre.z / SHEET.thickness + 0.5))).size).toBe(16);
    expect(sheet.faceQuads().map((face) => face.id)).toEqual(['A1']);
  });

  it('exposes the correct ISO footprints through the packet sequence', () => {
    const sheet = new Sheet();
    for (const [size, w, h, count] of [
      ['A3', 2, 1, 2], ['A2', 2, 2, 4], ['A1', 4, 2, 8], ['A0', 4, 4, 16],
    ] as const) {
      sheet.setTarget(spread(size));
      sheet.finish();
      expect(sheet.frame.bounds).toEqual({ x: 0, y: 0, w: w * SHEET.faceW, h: h * SHEET.faceH });
      expect(sheet.faceQuads()).toHaveLength(count);
    }
  });

  it('keeps every grid bond joined in sampled frames between all 39 configurations', () => {
    for (const from of configurations) {
      for (const to of configurations) {
        const sheet = new Sheet(new Camera(), from);
        sheet.setTarget(to);
        let frames = 0;
        do {
          validateFrame(sheet);
          checkSeparation(sheet);
          sheet.step(0.052);
          if (++frames > 100) throw new Error('Planner did not reach its destination');
        } while (!sheet.settled);
        validateFrame(sheet);
        checkSeparation(sheet);
      }
    }
  }, 20_000);

  it('changes roots without moving any corner', () => {
    const sheet = new Sheet();
    sheet.setTarget(open('recto'));
    sheet.step(0.13);
    const before = sheet.frame.panels.map((panel) => panel.top);
    for (const face of ALL_FACES) {
      sheet.reRoot(face);
      expect(sheet.tree).toHaveLength(15);
      for (const panel of sheet.frame.panels) {
        panel.top.forEach((p, i) => expect(distance(p, before[panel.i][i])).toBeLessThan(1e-6));
      }
    }
  });

  it('always puts the requested face upright and front-facing, with unique layer depths', () => {
    const sheet = new Sheet();
    for (const face of ALL_FACES) {
      sheet.setTarget(focus(face));
      sheet.finish();
      const [front, ...other] = sheet.faceQuads();
      expect(front.id).toBe(face);
      expect(other).toHaveLength(0);
      expect(front.quad[0].x).toBeLessThan(front.quad[1].x);
      expect(front.quad[0].y).toBeLessThan(front.quad[3].y);
      const normal = sheet.frame.surfaces.find(({ id }) => id === face)!.normal;
      expect(dot(normal, vec(0, 0, 1))).toBe(1);
      const depths = sheet.frame.panels.map(({ centre }) => centre.z).sort((a, b) => a - b);
      for (let i = 1; i < depths.length; i++) expect(depths[i] - depths[i - 1]).toBeCloseTo(SHEET.thickness, 10);
    }
  });

  it('retargets both a hinge and the turnover with the same position and velocity', () => {
    const sheet = new Sheet();
    for (const [from, to, interrupted] of [
      [packet, open('recto'), packet],
      [open('recto'), open('verso'), open('recto')],
      [packet, focus('B1'), packet],
    ] as const) {
      sheet.setTarget(from);
      sheet.finish();
      sheet.setTarget(to);
      sheet.step(0.12);
      const before = sheet.movement!;
      const panels = sheet.frame.panels;
      sheet.setTarget(interrupted);
      const after = sheet.movement!;
      expect(after.angle).toBe(before.angle);
      expect(after.velocity).toBe(before.velocity);
      expect(after.closing).toBe(!before.closing);
      for (const panel of sheet.frame.panels) expect(distance(panel.centre, panels[panel.i].centre)).toBeLessThan(1e-6);
      sheet.finish();
    }
  });

  it('recovers from repeated mid-flight direction changes', () => {
    const sheet = new Sheet();
    configurations.forEach((_, i) => {
      sheet.setTarget(configurations[(i * 17) % configurations.length]);
      for (let tick = 0; tick < 9; tick++) {
        sheet.step(1 / 60);
        validateFrame(sheet);
      }
    });
    sheet.setTarget(focus('F2'));
    sheet.finish();
    expect(sheet.faceQuads().map((face) => face.id)).toEqual(['F2']);
  });

  it('retains crease memory when opened and saturates its wear line with handling', () => {
    const sheet = new Sheet();
    for (let i = 0; i < 18; i++) {
      sheet.setTarget(spread('A3'));
      sheet.finish();
      sheet.setTarget(packet);
      sheet.finish();
    }
    sheet.setTarget(spread('A3'));
    sheet.finish();
    const edge = sheet.frame.hinges.find(({ hinge }) => hinge.id === '0:1')!;
    expect(edge.angle).toBe(0);
    expect(edge.wear.count).toBe(19);
    expect(edge.wear.rest).toBeGreaterThan(0);
    expect(edge.wear.intensity).toBe(wear(19));
    expect(edge.wear.intensity).toBeLessThan(1);
  });

  it('relaxes the open cross-crease and releases it continuously before refolding', () => {
    const sheet = new Sheet(new Camera(), open('recto'));
    const centreBend = () => Math.abs(sheet.frame.hinges.find(({ hinge }) => hinge.id === '4:8')!.angle);
    expect(centreBend()).toBeCloseTo(restAngle(1));
    sheet.setTarget(focus('D4'));
    expect(centreBend()).toBeCloseTo(restAngle(1));
    expect(sheet.movement).toBeUndefined();
    sheet.step(1 / 60);
    expect(centreBend()).toBeLessThan(restAngle(1));
    sheet.finish();
    expect(sheet.faceQuads().map(({ id }) => id)).toEqual(['D4']);
  });

  it('picks the printed side in its millimetres, including the mirrored poster', () => {
    const camera = new Camera();
    camera.resize({ w: 1440, h: 900 });
    camera.frame({ x: 0, y: 0, w: SHEET.w, h: SHEET.h }, { pitch: 0.1, lean: -0.1 });
    camera.finish();
    const sheet = new Sheet(camera, open('verso'));
    // The open poster lies landscape: find E1's millimetre (32, 70) on it.
    const [q0, q1, , q3] = sheet.frame.surfaces.find(({ id }) => id === 'E1')!.quad;
    const at = (k: 'x' | 'y' | 'z') => q0[k] + (q1[k] - q0[k]) * 32 / SHEET.faceW + (q3[k] - q0[k]) * 70 / SHEET.faceH;
    const a = camera.projection().project(vec(at('x'), at('y'), at('z')));
    const hit = sheet.pick(a.x, a.y);
    if (!('faceId' in hit)) throw new Error('Expected poster face');
    expect(hit.faceId).toBe('E1');
    expect(hit.u).toBeCloseTo(32, 10);
    expect(hit.v).toBeCloseTo(70, 10);
    expect(sheet.pick(-2000, -2000)).toHaveProperty('table');
  });
});

it('keeps the same table point under the cursor after a spring zoom', () => {
  const camera = new Camera();
  camera.resize({ w: 1440, h: 900 });
  camera.frame({ x: 0, y: 0, w: SHEET.w, h: SHEET.h }, { pitch: 0.17, lean: -0.07 });
  camera.finish();
  const at = { x: 376, y: 228 };
  const before = camera.projection().table(at);
  camera.zoomAt(at, 1.8);
  camera.finish();
  expect(camera.projection().table(at).x).toBeCloseTo(before.x, 9);
  expect(camera.projection().table(at).y).toBeCloseTo(before.y, 9);
  expect(new Projection(at, vec(), 1).table(at)).toEqual({ x: 0, y: 0 });
});

it('constrains a swinging sheet to the chrome insets without resetting the camera spring', () => {
  const camera = new Camera();
  camera.resize({ w: 1280, h: 800 }, { top: 94, right: 202, bottom: 88, left: 202 });
  camera.frame({ x: 0, y: 0, w: SHEET.faceW, h: SHEET.faceH }, { pitch: 0.16, lean: -0.18 });
  camera.finish();
  camera.logScale.velocity = 0.15;
  const sheet = new Sheet(camera);
  sheet.setTarget(open('recto'));
  sheet.step(0.3);
  const positions = sheet.frame.panels.flatMap(({ top, bottom }) => [...top, ...bottom]);
  camera.keepInView(positions, 5);
  const box = bounds(positions.map((p) => camera.projection().project(p)));
  expect(box.x).toBeGreaterThanOrEqual(206.99);
  expect(box.y).toBeGreaterThanOrEqual(98.99);
  expect(box.x + box.w).toBeLessThanOrEqual(1073.01);
  expect(box.y + box.h).toBeLessThanOrEqual(707.01);
  expect(camera.logScale.velocity).toBe(0.15);
});
