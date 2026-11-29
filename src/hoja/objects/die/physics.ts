// Rigid-body 3D physics for a real 16 mm cube tumbling inside a 52 × 36 mm
// calibration tray. Integrates quaternion orientation, linear/angular velocity,
// floor corner impulses, wall bounces, and gravitational settling onto a flat
// face. Pure TypeScript so vitest can verify every physical invariant.

import { mulberry32 } from '../../../lib/world/rng';
import type { Bi } from '../../i18n';
import type { RectoFaceId } from '../../sheet/ids';

export type Vec3 = [number, number, number];
/** Unit quaternion [w, x, y, z]. */
export type Quat = [number, number, number, number];

export type DieFaceKey = 'work' | 'math' | 'travel' | 'chaos' | 'project' | 'wild';

export type DieFaceDef = {
  key: DieFaceKey;
  index: 1 | 2 | 3 | 4 | 5 | 6;
  label: Bi;
  /** Outward face normal in cube local coordinates. */
  normal: Vec3;
  /** Local +X axis of face artwork (right when viewed looking at the face). */
  uAxis: Vec3;
  /** Local +Y axis of face artwork (down when viewed looking at the face). */
  vAxis: Vec3;
  /** Canonical flat quaternion placing this face on +Z with artwork upright. */
  restQuat: Quat;
  /** Primary recto face suggested (wildcard picks from WILD_FACES). */
  face?: RectoFaceId;
};

export const DIE_SIZE = 16; // mm
export const DIE_HALF = DIE_SIZE / 2; // 8 mm
export const TRAY_W = 52; // mm
export const TRAY_H = 36; // mm
export const TRAY_WALL = 2.4; // mm rim thickness

export const ARENA = {
  minX: TRAY_WALL + 0.4,
  maxX: TRAY_W - TRAY_WALL - 0.4,
  minY: TRAY_WALL + 0.4,
  maxY: TRAY_H - TRAY_WALL - 0.4,
} as const;

export const WILD_FACES: readonly RectoFaceId[] = ['A2', 'A3', 'B3', 'C1', 'C3', 'C4', 'D1'];

// Construct a quaternion rotating vector `from` → `to` and aligning u/v upright.
function quatFromBasis(ux: Vec3, vy: Vec3, nz: Vec3): Quat {
  // Rotation matrix columns are local x, y, z in world space.
  // For artwork upright on screen (world +X = right, world +Y = down, world +Z = up toward viewer):
  // We want R * uAxis = (1,0,0), R * vAxis = (0,1,0), R * normal = (0,0,1).
  // So the rows of R are uAxis, vAxis, normal.
  const m00 = ux[0], m01 = ux[1], m02 = ux[2];
  const m10 = vy[0], m11 = vy[1], m12 = vy[2];
  const m20 = nz[0], m21 = nz[1], m22 = nz[2];
  const tr = m00 + m11 + m22;
  let w: number, x: number, y: number, z: number;
  if (tr > 0) {
    const s = Math.sqrt(tr + 1) * 2;
    w = 0.25 * s;
    x = (m21 - m12) / s;
    y = (m02 - m20) / s;
    z = (m10 - m01) / s;
  } else if (m00 > m11 && m00 > m22) {
    const s = Math.sqrt(1 + m00 - m11 - m22) * 2;
    w = (m21 - m12) / s;
    x = 0.25 * s;
    y = (m01 + m10) / s;
    z = (m02 + m20) / s;
  } else if (m11 > m22) {
    const s = Math.sqrt(1 + m11 - m00 - m22) * 2;
    w = (m02 - m20) / s;
    x = (m01 + m10) / s;
    y = 0.25 * s;
    z = (m12 + m21) / s;
  } else {
    const s = Math.sqrt(1 + m22 - m00 - m11) * 2;
    w = (m10 - m01) / s;
    x = (m02 + m20) / s;
    y = (m12 + m21) / s;
    z = 0.25 * s;
  }
  return qNorm([w, x, y, z]);
}

function makeFace(
  key: DieFaceKey,
  index: 1 | 2 | 3 | 4 | 5 | 6,
  label: Bi,
  normal: Vec3,
  uAxis: Vec3,
  vAxis: Vec3,
  face?: RectoFaceId,
): DieFaceDef {
  return {
    key,
    index,
    label,
    normal,
    uAxis,
    vAxis,
    restQuat: quatFromBasis(uAxis, vAxis, normal),
    face,
  };
}

// Note: standard right-handed cube coordinates where screen is +X right, +Y down, +Z toward viewer.
// Check det([uAxis; vAxis; normal]) = +1 for every face so restQuat is a proper rotation:
// (u × v) · n = +1.
export const DIE_FACES: readonly DieFaceDef[] = [
  makeFace('work', 1, { es: 'TRABAJO', en: 'WORK' }, [0, 0, 1], [1, 0, 0], [0, 1, 0], 'B2'),
  makeFace('math', 2, { es: 'MATE', en: 'MATH' }, [1, 0, 0], [0, 0, -1], [0, 1, 0], 'C2'),
  makeFace('travel', 3, { es: 'VIAJE', en: 'TRAVEL' }, [0, -1, 0], [1, 0, 0], [0, 0, 1], 'D3'),
  makeFace('chaos', 4, { es: 'CAOS', en: 'CHAOS' }, [0, 1, 0], [1, 0, 0], [0, 0, -1], 'B4'),
  makeFace('project', 5, { es: 'PROYECTO', en: 'PROJECT' }, [-1, 0, 0], [0, 0, 1], [0, 1, 0], 'D2'),
  makeFace('wild', 6, { es: 'AZAR', en: '?' }, [0, 0, -1], [-1, 0, 0], [0, 1, 0]),
];

// ------------------------------------------------------------ quaternion math

export function qNorm(q: Quat): Quat {
  const len = Math.hypot(q[0], q[1], q[2], q[3]) || 1;
  return [q[0] / len, q[1] / len, q[2] / len, q[3] / len];
}

export function qMul(a: Quat, b: Quat): Quat {
  return [
    a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3],
    a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2],
    a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1],
    a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0],
  ];
}

export function qRotate(q: Quat, v: Vec3): Vec3 {
  const [w, qx, qy, qz] = q;
  const [vx, vy, vz] = v;
  // t = 2 * cross(q.xyz, v)
  const tx = 2 * (qy * vz - qz * vy);
  const ty = 2 * (qz * vx - qx * vz);
  const tz = 2 * (qx * vy - qy * vx);
  return [
    vx + w * tx + (qy * tz - qz * ty),
    vy + w * ty + (qz * tx - qx * tz),
    vz + w * tz + (qx * ty - qy * tx),
  ];
}

function cross(a: Vec3, b: Vec3): Vec3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

const CUBE_CORNERS: readonly Vec3[] = [
  [-DIE_HALF, -DIE_HALF, -DIE_HALF],
  [DIE_HALF, -DIE_HALF, -DIE_HALF],
  [-DIE_HALF, DIE_HALF, -DIE_HALF],
  [DIE_HALF, DIE_HALF, -DIE_HALF],
  [-DIE_HALF, -DIE_HALF, DIE_HALF],
  [DIE_HALF, -DIE_HALF, DIE_HALF],
  [-DIE_HALF, DIE_HALF, DIE_HALF],
  [DIE_HALF, DIE_HALF, DIE_HALF],
];

// ------------------------------------------------------------ body state

export type DieBody = {
  /** Centre x, y in tray mm, z height above floor (resting z = DIE_HALF = 8). */
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  q: Quat;
  wx: number;
  wy: number;
  wz: number;
  settled: boolean;
  elapsed: number;
  bounces: number;
};

export function createRestBody(faceKey: DieFaceKey = 'work'): DieBody {
  const face = DIE_FACES.find((f) => f.key === faceKey) ?? DIE_FACES[0];
  return {
    x: TRAY_W / 2,
    y: TRAY_H / 2,
    z: DIE_HALF,
    vx: 0,
    vy: 0,
    vz: 0,
    q: [...face.restQuat],
    wx: 0,
    wy: 0,
    wz: 0,
    settled: true,
    elapsed: 0,
    bounces: 0,
  };
}

/** Which face currently points closest to +Z (straight up toward viewer). */
export function topFaceOf(q: Quat): DieFaceDef {
  let best = DIE_FACES[0];
  let bestDot = -Infinity;
  for (const face of DIE_FACES) {
    const n = qRotate(q, face.normal);
    if (n[2] > bestDot) {
      bestDot = n[2];
      best = face;
    }
  }
  return best;
}

/** Launch a new roll from the current body state using a deterministic seed. */
export function launchRoll(current: DieBody, seed: number): DieBody {
  const rand = mulberry32(seed);
  const angle = rand() * Math.PI * 2;
  const speed = 78 + rand() * 82; // mm/s horizontal throw
  // Sample a spherical tumble axis, then damp yaw for the shallow tray.
  const zAxis = rand() * 2 - 1;
  const phi = rand() * Math.PI * 2;
  const rAxis = Math.sqrt(Math.max(0, 1 - zAxis * zAxis));
  const spinMag = 16 + rand() * 12; // rad/s
  const wx = rAxis * Math.cos(phi) * spinMag;
  const wy = rAxis * Math.sin(phi) * spinMag;
  const wz = zAxis * spinMag * 0.7;
  return {
    x: current.x,
    y: current.y,
    z: Math.max(current.z, DIE_HALF + 0.5),
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    vz: 185 + rand() * 65, // mm/s upward impulse
    q: [...current.q],
    wx,
    wy,
    wz,
    settled: false,
    elapsed: 0,
    bounces: 0,
  };
}

export const GRAVITY = 2100; // mm/s² — weighty desk-toy arc (~1.0–1.3 s total tumble)
export const INV_INERTIA = 6 / (DIE_SIZE * DIE_SIZE); // 1 / (s² / 6) for unit mass cube

/** Step the rigid-body simulation by dt seconds (substepped internally). */
export function stepDie(body: DieBody, dtSec: number): DieBody {
  if (body.settled || dtSec <= 0) return body;

  const clampedDt = Math.min(dtSec, 0.05);
  const substeps = Math.max(1, Math.ceil(clampedDt / (1 / 240)));
  const h = clampedDt / substeps;

  let { x, y, z, vx, vy, vz, wx, wy, wz, elapsed, bounces } = body;
  let q: Quat = [...body.q];
  const kineticEnergy = () => 0.5 * (vx * vx + vy * vy + vz * vz + (wx * wx + wy * wy + wz * wz) / INV_INERTIA);


  for (let s = 0; s < substeps; s += 1) {
    elapsed += h;

    const energyBefore = GRAVITY * z + kineticEnergy();
    const previousPose = { x, y, z, q };

    const airLin = Math.exp(-0.55 * h);
    const airAng = Math.exp(-0.65 * h);
    vx *= airLin;
    vy *= airLin;
    wx *= airAng;
    wy *= airAng;
    wz *= airAng;

    x += vx * h;
    y += vy * h;
    z += (vz - 0.5 * GRAVITY * h) * h;
    vz -= GRAVITY * h;

    // Exact orientation update for angular velocity held over this substep.
    const spin = Math.hypot(wx, wy, wz);
    if (spin > 0) {
      const halfAngle = spin * h / 2;
      const axisScale = Math.sin(halfAngle) / spin;
      q = qNorm(qMul([Math.cos(halfAngle), wx * axisScale, wy * axisScale, wz * axisScale], q));
    }

    const corners = CUBE_CORNERS.map((corner) => qRotate(q, corner));

    // Resolve each plane using its deepest corner(s), the cube's scalar
    // inertia, and contact velocity (including rotation). Recompute the
    // tangential velocity after the normal impulse before applying friction.
    const contact = (axis: 0 | 1 | 2, sign: 1 | -1, plane: number, restitution: number) => {
      const centre = [x, y, z][axis];
      const depths = corners.map((corner) => sign * (centre + corner[axis] - plane));
      const depth = Math.min(...depths);
      if (depth > 0.01) return false;

      const n: Vec3 = [0, 0, 0];
      n[axis] = sign;
      const r: Vec3 = [0, 0, 0];
      let count = 0;
      corners.forEach((corner, i) => {
        if (depths[i] > depth + 0.04) return;
        r[0] += corner[0];
        r[1] += corner[1];
        r[2] += corner[2];
        count++;
      });
      r[0] /= count;
      r[1] /= count;
      r[2] /= count;

      const correction = Math.max(0, -depth);
      x += n[0] * correction;
      y += n[1] * correction;
      z += n[2] * correction;

      const velocityAtContact = (): Vec3 => {
        const [rx, ry, rz] = cross([wx, wy, wz], r);
        return [vx + rx, vy + ry, vz + rz];
      };
      const response = (direction: Vec3, strength: number) => {
        const torque = cross(r, direction);
        const effectiveMass = 1 + INV_INERTIA * (torque[0] ** 2 + torque[1] ** 2 + torque[2] ** 2);
        const impulse = strength / effectiveMass;
        vx += direction[0] * impulse;
        vy += direction[1] * impulse;
        vz += direction[2] * impulse;
        wx += torque[0] * impulse * INV_INERTIA;
        wy += torque[1] * impulse * INV_INERTIA;
        wz += torque[2] * impulse * INV_INERTIA;
        return impulse;
      };
      const speedIntoPlane = sign * velocityAtContact()[axis];
      if (speedIntoPlane < 0) {
        const e = speedIntoPlane < -38 ? restitution : 0;
        const normalImpulse = response(n, -(1 + e) * speedIntoPlane);
        if (e > 0) bounces++;
        const tangent = velocityAtContact();
        tangent[axis] = 0;
        const speed = Math.hypot(...tangent);
        if (speed > 0) {
          const direction: Vec3 = [-tangent[0] / speed, -tangent[1] / speed, -tangent[2] / speed];
          const torque = cross(r, direction);
          const effectiveMass = 1 + INV_INERTIA * (torque[0] ** 2 + torque[1] ** 2 + torque[2] ** 2);
          response(direction, Math.min(speed, 0.45 * normalImpulse * effectiveMass));
        }
      }
      return true;
    };

    const onFloor = contact(2, 1, 0, 0.42);
    contact(0, 1, ARENA.minX, 0.56);
    contact(0, -1, ARENA.maxX, 0.56);
    contact(1, 1, ARENA.minY, 0.56);
    contact(1, -1, ARENA.maxY, 0.56);

    if (onFloor) {
      const floorLin = Math.exp(-5.4 * h);
      const floorAng = Math.exp(-6.4 * h);
      vx *= floorLin;
      vy *= floorLin;
      wx *= floorAng;
      wy *= floorAng;
      wz *= floorAng;
    }

    // Correcting discrete penetration can lift the centre. Take that
    // potential energy from the remaining kinetic energy, never from the tray.
    if (GRAVITY * z > energyBefore) ({ x, y, z, q } = previousPose);
    const kinetic = kineticEnergy();
    const budget = Math.max(0, energyBefore - GRAVITY * z);
    if (kinetic > budget) {
      const scale = Math.sqrt(budget / kinetic);
      vx *= scale;
      vy *= scale;
      vz *= scale;
      wx *= scale;
      wy *= scale;
      wz *= scale;
    }

    const slow = Math.hypot(vx, vy, vz) < 16 && Math.hypot(wx, wy, wz) < 2.2;
    const top = topFaceOf(q);
    const nearlyFlat = qRotate(q, top.normal)[2] > 0.96;
    if ((onFloor && elapsed > 0.35 && slow && nearlyFlat) || elapsed >= 3.2) {
      return {
        x: Math.min(ARENA.maxX - DIE_HALF, Math.max(ARENA.minX + DIE_HALF, x)),
        y: Math.min(ARENA.maxY - DIE_HALF, Math.max(ARENA.minY + DIE_HALF, y)),
        z: DIE_HALF,
        vx: 0,
        vy: 0,
        vz: 0,
        q: [...top.restQuat],
        wx: 0,
        wy: 0,
        wz: 0,
        settled: true,
        elapsed,
        bounces,
      };
    }
  }

  return { x, y, z, vx, vy, vz, q, wx, wy, wz, settled: false, elapsed, bounces };
}

/** Pick the suggested RectoFaceId for the landed face (deterministic for wild). */
export function suggestedFaceFor(face: DieFaceDef, seed: number): RectoFaceId {
  if (face.face) return face.face;
  const rand = mulberry32(seed ^ 0x51a7);
  return WILD_FACES[Math.floor(rand() * WILD_FACES.length)];
}

/** Project the visible cube faces in painter's order with exact 2D SVG affine
 *  matrices for foreshortened face artwork. */
export type ProjectedFace = {
  def: DieFaceDef;
  /** Four corners in tray mm: [top-left, top-right, bottom-right, bottom-left]. */
  corners: Array<[number, number]>;
  /** Average world Z (for painter's order). */
  depth: number;
  /** Lambert illumination dot(normal, LIGHT). */
  light: number;
  /** SVG matrix(a b c d e f) mapping local face coords [-8..8]² → tray mm. */
  matrix: string;
};

export function projectCube(body: DieBody, light: { x: number; y: number; z: number }): ProjectedFace[] {
  const visible: ProjectedFace[] = [];

  for (const def of DIE_FACES) {
    const n = qRotate(body.q, def.normal);
    if (n[2] <= 0.015) continue;

    const u = qRotate(body.q, def.uAxis);
    const v = qRotate(body.q, def.vAxis);
    const cx = body.x + n[0] * DIE_HALF;
    const cy = body.y + n[1] * DIE_HALF;
    const cz = body.z + n[2] * DIE_HALF;

    const ux = u[0];
    const uy = u[1];
    const vx = v[0];
    const vy = v[1];

    const corners: Array<[number, number]> = [
      [cx - ux * DIE_HALF - vx * DIE_HALF, cy - uy * DIE_HALF - vy * DIE_HALF],
      [cx + ux * DIE_HALF - vx * DIE_HALF, cy + uy * DIE_HALF - vy * DIE_HALF],
      [cx + ux * DIE_HALF + vx * DIE_HALF, cy + uy * DIE_HALF + vy * DIE_HALF],
      [cx - ux * DIE_HALF + vx * DIE_HALF, cy - uy * DIE_HALF + vy * DIE_HALF],
    ];

    const lDot = n[0] * light.x + n[1] * light.y + n[2] * light.z;
    const matrix = `matrix(${ux.toFixed(4)} ${uy.toFixed(4)} ${vx.toFixed(4)} ${vy.toFixed(4)} ${cx.toFixed(3)} ${cy.toFixed(3)})`;
    visible.push({ def, corners, depth: cz, light: lDot, matrix });
  }

  visible.sort((a, b) => a.depth - b.depth);
  return visible;
}
