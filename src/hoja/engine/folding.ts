import { cellOf, type FaceId, type Side } from '../sheet/ids';
import { SHEET } from '../tokens';
import { bounds, compose, inverse, point, rotate, translation, unpoint, vec, type Rigid, type Vec3 } from './geometry';

const { cols, rows, faceW: W, faceH: H, thickness: T } = SHEET;
export const panelAt = (col: number, row: number) => row * cols + col;
export const panelOf = (id: FaceId) => {
  const { col, row } = cellOf(id);
  return panelAt(col, row);
};
export const PANELS = Array.from({ length: cols * rows }, (_, i) => ({
  i, col: i % cols, row: Math.floor(i / cols), flat: translation(vec(i % cols * W, Math.floor(i / cols) * H)),
}));

type Axis = 'x' | 'y';
export type Hinge = {
  id: string;
  a: number;
  b: number;
  axis: Axis;
  length: number;
  atA: Vec3;
  atB: Vec3;
};
function hinge(a: number, b: number, axis: Axis): Hinge {
  return { id: `${a}:${b}`, a, b, axis, length: axis === 'x' ? W : H, atA: axis === 'x' ? vec(0, H) : vec(W), atB: vec() };
}

export const HINGES = PANELS.flatMap(({ i, col, row }) => [
  ...(col < cols - 1 ? [hinge(i, i + 1, 'y')] : []),
  ...(row < rows - 1 ? [hinge(i, i + cols, 'x')] : []),
]);

// The rows form the ribs, column B the spine. The other physical creases
// follow the same rigid folds and can be checked against the solved panels.
const SPINE = HINGES.filter((h) => h.axis === 'y' || PANELS[h.a].col === 1);
export type Link = { hinge: Hinge; parent: number; child: number };

function walk(root: number): Link[] {
  const seen = new Set([root]);
  const links: Link[] = [];
  const visit = (parent: number) => {
    for (const h of SPINE) {
      const child = h.a === parent ? h.b : h.b === parent ? h.a : -1;
      if (child < 0 || seen.has(child)) continue;
      seen.add(child);
      links.push({ hinge: h, parent, child });
      visit(child);
    }
  };
  visit(root);
  return links;
}

const TREES = PANELS.map(({ i }) => walk(i));
export const treeAt = (root: number) => TREES[root];

export type Joint = { atA: Vec3; atB: Vec3; sign: number };
export type FoldStep = {
  id: string;
  axis: Axis;
  pivot: Vec3;
  sign: number;
  moving: ReadonlySet<number>;
  joints: ReadonlyMap<string, Joint>;
  from: ReturnType<typeof bounds>;
  to: ReturnType<typeof bounds>;
};
export type FoldPlan = { root: number; steps: readonly FoldStep[]; side: Side };
export type PlayedFold = { step: FoldStep; angle: number };

const CORNERS = [vec(), vec(W), vec(W, H), vec(0, H)] as const;
const outline = (m: Rigid[]) => bounds(m.flatMap((panel) => CORNERS.map((corner) => point(panel, corner))));

/** Repeat the same four guillotine folds, keeping the half that contains the
 * desired face at each cut. At each step both footprints have equal caliper.
 * Relative to the hinge the stacks start above it, on opposite sides. During
 * the first 90° the moving half stays on its side of the cut. In the second
 * 90° it is entirely below the hinge, hence also below the stationary half. */
function buildPlan(root: number, side: Side): FoldPlan {
  const fixed = PANELS[root];
  const up = side === 'recto' ? 1 : -1;
  let x = 0;
  let y = 0;
  let w: number = SHEET.w;
  let h: number = SHEET.h;
  let matrices = PANELS.map((p) => p.flat);
  const steps: FoldStep[] = [];
  for (const axis of ['x', 'y', 'x', 'y'] as const) {
    const cut = axis === 'x' ? y + h / 2 : x + w / 2;
    const coordinate = axis === 'x' ? 'y' : 'x';
    const fixedCentre = axis === 'x' ? (fixed.row + 0.5) * H : (fixed.col + 0.5) * W;
    const far = fixedCentre < cut;
    const sign = up * (far ? 1 : -1) * (axis === 'x' ? -1 : 1);
    const z = -up * T * (2 ** steps.length - 0.5);
    const pivot = axis === 'x' ? vec(0, cut, z) : vec(cut, 0, z);
    const moving = new Set(PANELS.filter(({ i }) =>
      (point(matrices[i], vec(W / 2, H / 2))[coordinate] > cut) === far).map(({ i }) => i));
    const joints = new Map<string, Joint>();
    for (const bond of HINGES) {
      const aMoves = moving.has(bond.a);
      if (aMoves === moving.has(bond.b)) continue;
      const a = matrices[bond.a];
      const b = matrices[bond.b];
      const edge = point(a, bond.atA);
      const onAxis = { ...pivot, [axis]: edge[axis] };
      joints.set(bond.id, {
        atA: unpoint(a, onAxis),
        atB: unpoint(b, onAxis),
        sign: sign * a[axis][axis] * (aMoves ? -1 : 1),
      });
    }
    const from = outline(matrices);
    const turn = rotate(axis, sign * Math.PI, pivot);
    matrices = matrices.map((m, i) => moving.has(i) ? compose(turn, m) : m);
    const to = outline(matrices);
    const id = `${side}:${steps.map((s) => s.sign).join(',')}:${axis}:${cut}:${sign}`;
    steps.push({ id, axis, pivot, sign, moving, joints, from, to });
    if (axis === 'x') {
      h /= 2;
      if (!far) y += h;
    } else {
      w /= 2;
      if (!far) x += w;
    }
  }
  return { root, steps, side };
}

const PLANS = {
  recto: PANELS.map(({ i }) => buildPlan(i, 'recto')),
  verso: PANELS.map(({ i }) => buildPlan(i, 'verso')),
};
export const foldPlan = (root: number, side: Side) => PLANS[side][root];

export function actuatedJoints(folds: readonly PlayedFold[]) {
  const joints = new Map<string, Joint & { angle: number }>();
  for (const { step, angle } of folds) {
    for (const [id, joint] of step.joints) joints.set(id, { ...joint, angle: angle * joint.sign });
  }
  return joints;
}

/** Seed the desired root with its absolute pose. Each child then receives
 * exactly the rotation about the shared edge in its parent's frame. */
export function solve(root: number, folds: readonly PlayedFold[], joints = actuatedJoints(folds)): Rigid[] {
  let seed = PANELS[root].flat;
  for (const { step, angle } of folds) {
    if (step.moving.has(root)) seed = compose(rotate(step.axis, step.sign * angle, step.pivot), seed);
  }
  const matrices = new Array<Rigid>(PANELS.length);
  matrices[root] = seed;
  for (const { hinge: h, parent, child } of treeAt(root)) {
    const flat = translation(vec(h.atA.x, h.atA.y));
    const joint = joints.get(h.id);
    const relative = joint ? compose(rotate(h.axis, joint.angle, joint.atA), flat) : flat;
    matrices[child] = compose(matrices[parent], parent === h.a ? relative : inverse(relative));
  }
  return matrices;
}
