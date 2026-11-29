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

export function qSlerp(a: Quat, b: Quat, t: number): Quat {
  let dot = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  const target: Quat = dot < 0 ? [-b[0], -b[1], -b[2], -b[3]] : b;
  dot = Math.abs(dot);
  if (dot > 0.9995) {
    return qNorm([
      a[0] + (target[0] - a[0]) * t,
      a[1] + (target[1] - a[1]) * t,
      a[2] + (target[2] - a[2]) * t,
      a[3] + (target[3] - a[3]) * t,
    ]);
  }
  const theta0 = Math.acos(Math.min(1, dot));
  const theta = theta0 * t;
  const sinTheta = Math.sin(theta);
  const sinTheta0 = Math.sin(theta0);
  const s0 = Math.cos(theta) - (dot * sinTheta) / sinTheta0;
  const s1 = sinTheta / sinTheta0;
  return qNorm([
    s0 * a[0] + s1 * target[0],
    s0 * a[1] + s1 * target[1],
    s0 * a[2] + s1 * target[2],
    s0 * a[3] + s1 * target[3],
  ]);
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
  // Isotropic random 3D tumble axis so all six faces are uniformly reachable.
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

const GRAVITY = 2100; // mm/s² — weighty desk-toy arc (~1.0–1.3 s total tumble)
const INV_INERTIA = 6 / (DIE_SIZE * DIE_SIZE); // 1 / (s² / 6) for unit mass cube

/** Step the rigid-body simulation by dt seconds (substepped internally). */
export function stepDie(body: DieBody, dtSec: number): DieBody {
  if (body.settled || dtSec <= 0) return body;

  const clampedDt = Math.min(dtSec, 0.05);
  const substeps = Math.max(1, Math.ceil(clampedDt / (1 / 240)));
  const h = clampedDt / substeps;

  let { x, y, z, vx, vy, vz, wx, wy, wz, elapsed, bounces } = body;
  let q: Quat = [...body.q];

  for (let s = 0; s < substeps; s += 1) {
    elapsed += h;

    // 1. Gravity & air damping
    vz -= GRAVITY * h;
    const airLin = Math.exp(-0.55 * h);
    const airAng = Math.exp(-0.65 * h);
    vx *= airLin;
    vy *= airLin;
    wx *= airAng;
    wy *= airAng;
    wz *= airAng;

    // 2. Integrate linear position & quaternion orientation
    x += vx * h;
    y += vy * h;
    z += vz * h;

    // World-frame quaternion kinematics: dq/dt = 0.5 * (0, wx, wy, wz) ⊗ q
    const dq: Quat = [
      0.5 * (-wx * q[1] - wy * q[2] - wz * q[3]),
      0.5 * (wx * q[0] + wy * q[3] - wz * q[2]),
      0.5 * (wy * q[0] + wz * q[1] - wx * q[3]),
      0.5 * (wz * q[0] + wx * q[2] - wy * q[1]),
    ];
    q = qNorm([q[0] + dq[0] * h, q[1] + dq[1] * h, q[2] + dq[2] * h, q[3] + dq[3] * h]);

    // 3. Rotate corners once for floor & wall contacts
    let minZ = Infinity;
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    const worldCorners: Vec3[] = [];
    for (const c of CUBE_CORNERS) {
      const rc = qRotate(q, c);
      const wxC = x + rc[0];
      const wyC = y + rc[1];
      const wzC = z + rc[2];
      worldCorners.push([rc[0], rc[1], rc[2]]);
      if (wzC < minZ) minZ = wzC;
      if (wxC < minX) minX = wxC;
      if (wxC > maxX) maxX = wxC;
      if (wyC < minY) minY = wyC;
      if (wyC > maxY) maxY = wyC;
    }

    // 4. Floor contact (z = 0) with corner impulse & Coulomb friction
    let onFloor = false;
    if (minZ <= 0.05) {
      onFloor = true;
      if (minZ < 0) z -= minZ;

      // Average lowest contact points relative to centre of mass
      let rx = 0, ry = 0, rz = 0, count = 0;
      for (const rc of worldCorners) {
        if (z + rc[2] <= 0.45) {
          rx += rc[0];
          ry += rc[1];
          rz += rc[2];
          count += 1;
        }
      }
      if (count > 0) {
        rx /= count;
        ry /= count;
        rz /= count;
        const r: Vec3 = [rx, ry, rz];
        const vRot = cross([wx, wy, wz], r);
        const vcx = vx + vRot[0];
        const vcy = vy + vRot[1];
        const vcz = vz + vRot[2];

        if (vcz < 0) {
          const e = vcz < -38 ? 0.42 : 0;
          const rCrossN = cross(r, [0, 0, 1]);
          const denom = 1 + INV_INERTIA * (rCrossN[0] ** 2 + rCrossN[1] ** 2 + rCrossN[2] ** 2);
          const jn = (-(1 + e) * vcz) / denom;
          if (jn > 0) {
            if (e > 0) bounces += 1;
            vz += jn;
            wx += INV_INERTIA * rCrossN[0] * jn;
            wy += INV_INERTIA * rCrossN[1] * jn;
            wz += INV_INERTIA * rCrossN[2] * jn;

            // Tangential friction impulse
            const vt = Math.hypot(vcx, vcy);
            if (vt > 1e-4) {
              const tx = -vcx / vt;
              const ty = -vcy / vt;
              const rCrossT = cross(r, [tx, ty, 0]);
              const denomT = 1 + INV_INERTIA * (rCrossT[0] ** 2 + rCrossT[1] ** 2 + rCrossT[2] ** 2);
              const jt = Math.min(0.45 * jn, vt / denomT);
              vx += tx * jt;
              vy += ty * jt;
              wx += INV_INERTIA * rCrossT[0] * jt;
              wy += INV_INERTIA * rCrossT[1] * jt;
              wz += INV_INERTIA * rCrossT[2] * jt;
            }
          }
        }
      }

      // Rolling / sliding drag on the tray floor
      const floorLin = Math.exp(-5.4 * h);
      const floorAng = Math.exp(-6.4 * h);
      vx *= floorLin;
      vy *= floorLin;
      wx *= floorAng;
      wy *= floorAng;
      wz *= Math.exp(-6.8 * h);

      // Gravitational restoring torque onto the nearest flat face so the cube
      // never balances unnaturally on a corner or edge.
      const face = topFaceOf(q);
      const topN = qRotate(q, face.normal);
      const torque = cross(topN, [0, 0, 1]);
      // Gentle torque while tumbling fast, decisive once slowing down
      const spin = Math.hypot(wx, wy, wz);
      const kRestore = spin < 11 ? 230 : 85;
      wx += torque[0] * kRestore * h;
      wy += torque[1] * kRestore * h;
      wz += torque[2] * kRestore * h;
    }

    // 5. Footprint wall bounces (x and y)
    const wallBounce = (penetration: number, nx: number, ny: number) => {
      x += nx * penetration;
      y += ny * penetration;
      const vn = vx * nx + vy * ny;
      if (vn < 0) {
        const j = -(1 + 0.56) * vn;
        vx += nx * j;
        vy += ny * j;
        // Contact offset induces realistic spin off the tray rim
        wz += (nx * vy - ny * vx) * 0.035;
        wx += -ny * j * 0.04;
        wy += nx * j * 0.04;
        bounces += 1;
      }
    };
    if (minX < ARENA.minX) wallBounce(ARENA.minX - minX, 1, 0);
    if (maxX > ARENA.maxX) wallBounce(maxX - ARENA.maxX, -1, 0);
    if (minY < ARENA.minY) wallBounce(ARENA.minY - minY, 0, 1);
    if (maxY > ARENA.maxY) wallBounce(maxY - ARENA.maxY, 0, -1);

    // 6. Settling check — once slow on the floor, smoothly lock flat onto the
    // exact face chosen by the physics, aligning yaw upright for legible print.
    const linSpeed = Math.hypot(vx, vy, vz);
    const angSpeed = Math.hypot(wx, wy, wz);
    const top = topFaceOf(q);

    if (onFloor && elapsed > 0.35 && linSpeed < 22 && angSpeed < 3.6) {
      // Gently align to the upright canonical flat quaternion of the winning face
      q = qSlerp(q, top.restQuat, Math.min(1, 18 * h));
      z += (DIE_HALF - z) * Math.min(1, 20 * h);
      vx *= Math.exp(-12 * h);
      vy *= Math.exp(-12 * h);
      wx *= Math.exp(-14 * h);
      wy *= Math.exp(-14 * h);
      wz *= Math.exp(-14 * h);

      const dotFinal = Math.abs(
        q[0] * top.restQuat[0] + q[1] * top.restQuat[1] + q[2] * top.restQuat[2] + q[3] * top.restQuat[3],
      );
      if (dotFinal > 0.9994 && linSpeed < 2.5 && angSpeed < 0.45 && Math.abs(z - DIE_HALF) < 0.1) {
        // Keep cube strictly inside arena at rest
        const restX = Math.min(ARENA.maxX - DIE_HALF, Math.max(ARENA.minX + DIE_HALF, x));
        const restY = Math.min(ARENA.maxY - DIE_HALF, Math.max(ARENA.minY + DIE_HALF, y));
        return {
          x: restX,
          y: restY,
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

    // Hard safety cap at 3.2 s so a freak edge balance always resolves flat
    if (elapsed > 3.2) {
      const restX = Math.min(ARENA.maxX - DIE_HALF, Math.max(ARENA.minX + DIE_HALF, x));
      const restY = Math.min(ARENA.maxY - DIE_HALF, Math.max(ARENA.minY + DIE_HALF, y));
      return {
        x: restX,
        y: restY,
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
  // Subtle altitude perspective lift: higher off the table = slightly larger
  const lift = 1 + Math.max(0, body.z - DIE_HALF) * 0.0065;
  const visible: ProjectedFace[] = [];

  for (const def of DIE_FACES) {
    const n = qRotate(body.q, def.normal);
    if (n[2] <= 0.015) continue;

    const u = qRotate(body.q, def.uAxis);
    const v = qRotate(body.q, def.vAxis);
    const cx = body.x + n[0] * DIE_HALF * lift;
    const cy = body.y + n[1] * DIE_HALF * lift;
    const cz = body.z + n[2] * DIE_HALF;

    const ux = u[0] * lift;
    const uy = u[1] * lift;
    const vx = v[0] * lift;
    const vy = v[1] * lift;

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
