// 3D crystallographic geometry of isometric Fluorite (CaF2, space group Fm-3m):
//   - Outer cubic habit {100}
//   - Exact {111} octahedral cleavage core (octahedron inscribed in cube)
//   - 8 tetrahedral corner cleavage caps that slide outward along <111> normals
//   - True CaF2 unit cell: 14 FCC Ca2+ ions + 8 tetrahedral F- ions + Ca-F bonds
//   - Orthographic 3D projection + Lambert shading from Una hoja's top-left LIGHT.

export type Vec3 = readonly [number, number, number];

export type PolyFace = {
  verts: Vec3[];
  normal: Vec3;
  kind: 'octa' | 'cap-outer' | 'cap-cleave';
};

export type LatticeSite = {
  pos: Vec3;
  ion: 'Ca' | 'F';
};

export type LatticeBond = readonly [number, number];

// Interplanar angle between {100} cube face and {111} cleavage plane: arccos(1/sqrt(3)) ≈ 54.7356°
export const CLEAVAGE_ANGLE_DEG = (Math.acos(1 / Math.sqrt(3)) * 180) / Math.PI;

export function rotateVec3(v: Vec3, yaw: number, pitch: number): Vec3 {
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const x1 = v[0] * cy + v[2] * sy;
  const z1 = -v[0] * sy + v[2] * cy;

  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const y2 = v[1] * cp - z1 * sp;
  const z2 = v[1] * sp + z1 * cp;
  return [x1, y2, z2];
}

export function normalize3(v: Vec3): Vec3 {
  const len = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / len, v[1] / len, v[2] / len];
}

export function faceNormal(verts: Vec3[]): Vec3 {
  const [a, b, c] = verts;
  const ab: Vec3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const ac: Vec3 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  return normalize3([
    ab[1] * ac[2] - ab[2] * ac[1],
    ab[2] * ac[0] - ab[0] * ac[2],
    ab[0] * ac[1] - ab[1] * ac[0],
  ]);
}

/** Build the 8 faces of the inscribed {111} regular octahedron (vertices at ±1 on axes)
 *  plus the 8 cleaved corner pyramids displaced outward by `cleave` [0..1]. */
export function buildFluoriteFaces(cleave: number): PolyFace[] {
  const shift = Math.max(0, Math.min(1, cleave)) * 0.56;
  const faces: PolyFace[] = [];

  // 8 octants: signs (sx, sy, sz) in {-1, +1}^3
  for (const sx of [-1, 1] as const) {
    for (const sy of [-1, 1] as const) {
      for (const sz of [-1, 1] as const) {
        const vx: Vec3 = [sx, 0, 0];
        const vy: Vec3 = [0, sy, 0];
        const vz: Vec3 = [0, 0, sz];
        const octVerts: Vec3[] = sx * sy * sz > 0 ? [vx, vy, vz] : [vx, vz, vy];
        faces.push({
          verts: octVerts,
          normal: normalize3([sx, sy, sz]),
          kind: 'octa',
        });
      }
    }
  }

  // When intact (cleave ≈ 0), return 6 pure seamless cubic {100} faces with zero inner cross seams!
  if (shift < 0.01) {
    const cubeFaces: Array<{ verts: Vec3[]; normal: Vec3 }> = [
      { verts: [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], normal: [0, 0, 1] },
      { verts: [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]], normal: [0, 0, -1] },
      { verts: [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]], normal: [1, 0, 0] },
      { verts: [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]], normal: [-1, 0, 0] },
      { verts: [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]], normal: [0, 1, 0] },
      { verts: [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]], normal: [0, -1, 0] },
    ];
    for (const cf of cubeFaces) {
      faces.push({ verts: cf.verts, normal: cf.normal, kind: 'cap-outer' });
    }
    return faces;
  }

  const orient = (vs: Vec3[], wanted: Vec3): Vec3[] => {
    const n = faceNormal(vs);
    const dot = n[0] * wanted[0] + n[1] * wanted[1] + n[2] * wanted[2];
    return dot >= 0 ? vs : [...vs].reverse();
  };

  if (shift < 0.54) {
    for (const sx of [-1, 1] as const) {
      for (const sy of [-1, 1] as const) {
        for (const sz of [-1, 1] as const) {
          const d = shift / Math.sqrt(3);
          const move = (p: Vec3): Vec3 => [p[0] + sx * d, p[1] + sy * d, p[2] + sz * d];
          const corner = move([sx, sy, sz]);
          const mx = move([sx, 0, 0]);
          const my = move([0, sy, 0]);
          const mz = move([0, 0, sz]);
          const exy = move([sx, sy, 0]);
          const exz = move([sx, 0, sz]);
          const eyz = move([0, sy, sz]);

          faces.push({ verts: orient([mx, exy, corner, exz], [sx, 0, 0]), normal: [sx, 0, 0], kind: 'cap-outer' });
          faces.push({ verts: orient([my, eyz, corner, exy], [0, sy, 0]), normal: [0, sy, 0], kind: 'cap-outer' });
          faces.push({ verts: orient([mz, exz, corner, eyz], [0, 0, sz]), normal: [0, 0, sz], kind: 'cap-outer' });
          faces.push({ verts: orient([mx, my, mz], [-sx, -sy, -sz]), normal: normalize3([-sx, -sy, -sz]), kind: 'cap-cleave' });
        }
      }
    }
  }
  return faces;
}

/** Build the authentic CaF2 fluorite unit cell: 14 FCC Ca2+ + 8 tetrahedral F- ions. */
export function buildCaf2UnitCell(): { sites: LatticeSite[]; bonds: LatticeBond[] } {
  const sites: LatticeSite[] = [];
  const scale = 0.66;

  // 8 corner Ca2+ ions
  for (const x of [-1, 1]) {
    for (const y of [-1, 1]) {
      for (const z of [-1, 1]) {
        sites.push({ pos: [x * scale, y * scale, z * scale], ion: 'Ca' });
      }
    }
  }
  // 6 face-centered Ca2+ ions
  const fcc: Vec3[] = [
    [scale, 0, 0], [-scale, 0, 0],
    [0, scale, 0], [0, -scale, 0],
    [0, 0, scale], [0, 0, -scale],
  ];
  for (const pos of fcc) sites.push({ pos, ion: 'Ca' });

  // 8 tetrahedral interstitial F- ions at (±0.5, ±0.5, ±0.5)
  const fStart = sites.length;
  for (const x of [-0.5, 0.5]) {
    for (const y of [-0.5, 0.5]) {
      for (const z of [-0.5, 0.5]) {
        sites.push({ pos: [x * scale, y * scale, z * scale], ion: 'F' });
      }
    }
  }

  // Exact nearest-neighbor Ca-F bonds (each F- coordinates to 4 Ca2+ at distance sqrt(3)/2 * scale)
  const bonds: LatticeBond[] = [];
  const maxDist = scale * Math.sqrt(3) * 0.52;
  for (let fi = fStart; fi < sites.length; fi += 1) {
    const fp = sites[fi].pos;
    for (let ci = 0; ci < fStart; ci += 1) {
      const cp = sites[ci].pos;
      const dist = Math.hypot(fp[0] - cp[0], fp[1] - cp[1], fp[2] - cp[2]);
      if (dist <= maxDist) bonds.push([ci, fi]);
    }
  }
  return { sites, bonds };
}
