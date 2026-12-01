import { faceId, type FaceId, type Side } from '../sheet/ids';
import type { Rect, Vec2 } from '../table/types';
import { SHEET, SPRING } from '../tokens';
import { Camera, TABLE_VIEW } from './camera';
import { actuatedJoints, foldPlan, HINGES, panelOf, PANELS, solve, treeAt, type FoldStep, type Hinge } from './folding';
import { AXES, add, bounds, compose, point, rotate, scale, translation, union, vec, type Quad, type Rigid, type Vec3 } from './geometry';
import { lambert, paperWear, type CreaseWear, type WearModel } from './lighting';
import { hitFaces, visibleFaces, type Surface } from './projection';
import { clamp, jointAngle, Spring } from './spring';

export type SpreadSize = 'A3' | 'A2' | 'A1' | 'A0';
export type Configuration =
  | { kind: 'packet' }
  | { kind: 'spread'; size: SpreadSize }
  | { kind: 'focus'; faceId: FaceId }
  | { kind: 'open'; side: Side };

export const packet: Configuration = { kind: 'packet' };
export const spread = (size: SpreadSize): Configuration => ({ kind: 'spread', size });
export const focus = (faceId: FaceId): Configuration => ({ kind: 'focus', faceId });
export const open = (side: Side): Configuration => ({ kind: 'open', side });

const { faceW: W, faceH: H, thickness: T } = SHEET;
const SPREAD_DEPTH: Record<SpreadSize, number> = { A3: 3, A2: 2, A1: 1, A0: 0 };
const FLAT: Rect = { x: 0, y: 0, w: SHEET.w, h: SHEET.h };
const PACKET: Rect = { x: 0, y: 0, w: W, h: H };
/** A quarter turn about the sheet's centre. Negative: anticlockwise on screen. */
export const SPIN = -Math.PI / 2;
/** The open sheet after the quarter turn, in table millimetres. */
export const LANDSCAPE: Rect = {
  x: (SHEET.w - SHEET.h) / 2, y: (SHEET.h - SHEET.w) / 2, w: SHEET.h, h: SHEET.w,
};
const OPEN_CREASE = foldPlan(0, 'recto').steps[0];
type TurnMode = 'recto' | 'verso' | 'cv';
type Destination = { steps: readonly FoldStep[]; mode: TurnMode; root: number };
type Action = { kind: 'fold'; step: FoldStep; close: boolean } | { kind: 'turn'; mode: Exclude<TurnMode, 'recto'>; close: boolean };
type Motion = { action: Action; drive: Spring };
const TURNOVER_SECONDS = 0.90;
const TURNOVER_FOLD_SECONDS = 0.14;

function destination(target: Configuration): Destination {
  if (target.kind === 'open') return { mode: target.side, steps: [], root: 0 };
  if (target.kind === 'spread') {
    return { mode: 'recto', steps: foldPlan(0, 'recto').steps.slice(0, SPREAD_DEPTH[target.size]), root: 0 };
  }
  if (target.kind === 'packet') return { mode: 'recto', steps: foldPlan(0, 'recto').steps, root: 0 };
  if (target.faceId === 'B1') return { mode: 'cv', steps: foldPlan(0, 'recto').steps, root: panelOf('B1') };
  const root = panelOf(target.faceId);
  const side = target.faceId[0] <= 'D' ? 'recto' : 'verso';
  return { mode: side, steps: foldPlan(root, side).steps, root };
}

const corners = (z: number): Quad<Vec3> => [vec(0, 0, z), vec(W, 0, z), vec(W, H, z), vec(0, H, z)];
const TOP = corners(T / 2);
const LOW = corners(-T / 2);
const arc = (motion: Motion) => jointAngle(motion.drive.value);
const turnPivot = (mode: TurnMode) => mode === 'cv' ? vec(W / 2, H / 2, -7.5 * T) : vec(SHEET.w / 2, SHEET.h / 2);

type PanelGeometry = {
  i: number;
  matrix: Rigid;
  centre: Vec3;
  normal: Vec3;
  top: Quad<Vec3>;
  bottom: Quad<Vec3>;
  layer: number;
};
export type HingeGeometry = {
  hinge: Hinge;
  angle: number;
  edgeA: [Vec3, Vec3];
  edgeB: [Vec3, Vec3];
  wear: CreaseWear;
};
export type SheetFrame = {
  panels: PanelGeometry[];
  hinges: HingeGeometry[];
  surfaces: Surface[];
  bounds: Rect;
  height: number;
  clearance: number;
};

const transformed = (m: Rigid, q: Quad<Vec3>) => q.map((p) => point(m, p)) as Quad<Vec3>;
const endPoint = (m: Rigid, at: Vec3, h: Hinge) => point(m, add(at, scale(AXES[h.axis], h.length)));

export class Sheet {
  private mode: TurnMode;
  private closed: FoldStep[];
  private goal: Destination;
  private motion: Motion | undefined;
  private root: number;
  private cached: SheetFrame | undefined;
  private readonly history = new Map<string, { count: number; sign: number }>();
  private wearVersion = 0;
  private readonly wearListeners = new Set<() => void>();
  private readonly slideX = new Spring(0, SPRING.settle, true);
  private readonly slideY = new Spring(0, SPRING.settle, true);
  private readonly yaw = new Spring(0, SPRING.fold, true);
  private readonly memory = new Spring(0, SPRING.settle, true);
  /** Turned over, the sheet is also given a quarter turn on the table, so the
   *  poster on its back lies landscape, like a screen. */
  private readonly spin = new Spring(0, SPRING.spin, true);
  private readonly pose = [this.slideX, this.slideY, this.yaw, this.spin];

  constructor(
    readonly camera = new Camera(), public target: Configuration = packet, private readonly wearModel: WearModel = paperWear,
  ) {
    this.goal = destination(target);
    this.mode = this.goal.mode;
    this.root = this.goal.root;
    this.closed = [...this.goal.steps];
    const original = foldPlan(0, 'recto').steps;
    for (const step of original) this.markFold(step);
    for (const step of this.closed) {
      if (!original.some(({ id }) => id === step.id)) this.markFold(step);
    }
    if (target.kind === 'open') this.memory.set(this.openRest());
    if (this.mode === 'verso' && this.lying) this.spin.set(SPIN);
  }

  get settled() { return this.motion === undefined && !this.memory.moving && this.pose.every((spring) => !spring.moving); }
  get tree() { return treeAt(this.root); }

  getWearVersion = () => this.wearVersion;
  subscribeWear = (listener: () => void) => {
    this.wearListeners.add(listener);
    return () => { this.wearListeners.delete(listener); };
  };
  foldsAt(id: string) { return this.history.get(id)?.count ?? 0; }

  reRoot(face: FaceId) {
    this.root = panelOf(face);
    this.cached = undefined;
  }

  arrive() {
    this.slideX.set(-23);
    this.slideY.set(29);
    this.yaw.set(-0.065);
    for (const spring of this.pose) spring.target = 0;
    this.cached = undefined;
  }

  setTarget(target: Configuration) {
    this.target = target;
    this.goal = destination(target);
    this.root = this.goal.root;
    this.cached = undefined;
    this.schedule();
  }

  private desiredFold(steps: readonly FoldStep[]): Action | undefined {
    let shared = 0;
    while (shared < this.closed.length && this.closed[shared].id === steps[shared]?.id) shared++;
    if (shared < this.closed.length) return { kind: 'fold', step: this.closed[this.closed.length - 1], close: false };
    if (shared < steps.length) return { kind: 'fold', step: steps[shared], close: true };
  }

  private nextAction(): Action | undefined {
    if (this.mode === 'cv' && this.goal.mode !== 'cv') return { kind: 'turn', mode: 'cv', close: false };
    if (this.mode === 'verso' && this.goal.mode !== 'verso') {
      return this.desiredFold([]) ?? { kind: 'turn', mode: 'verso', close: false };
    }
    if (this.mode === 'recto' && this.goal.mode === 'verso') {
      return this.desiredFold([]) ?? { kind: 'turn', mode: 'verso', close: true };
    }
    return this.desiredFold(this.goal.steps) ??
      (this.mode === 'recto' && this.goal.mode === 'cv' ? { kind: 'turn', mode: 'cv', close: true } : undefined);
  }

  private schedule() {
    const next = this.nextAction();
    // A rigid grid only has compatible residual motion along an entire cut.
    // Let the middle cross-crease relax as one hinge when the sheet is open.
    // Release that bend before asking a mechanical fold to take over.
    this.memory.target = !this.closed.length && this.target.kind === 'open'
      && this.motion?.action.kind !== 'fold' && next?.kind !== 'fold'
      ? this.openRest() : 0;
    if (!this.motion) {
      if (!next || (next.kind === 'fold' && this.memory.moving)) return;
      if (next.kind === 'fold' && !next.close) this.closed.pop();
      // A crease that is one of several in a row is made faster: the sheet is
      // only travelling through it. A turnover runs in lockstep with its spin.
      const spec = next.kind === 'turn' ? SPRING.spin : this.actionsLeft() > 1 ? SPRING.rush : SPRING.crease;
      this.motion = { action: next, drive: new Spring(next.close ? 0 : 1, spec, true) };
    }
    const { action, drive } = this.motion;
    // The open end of a moving fold is the current common prefix. At the
    // closed end it is extended by that fold. These are the only exits.
    if (action.kind === 'fold') {
      action.close = Boolean(next?.kind === 'fold' && next.step.id === action.step.id && next.close);
    } else {
      action.close = this.goal.mode === action.mode;
    }
    drive.target = action.close ? 1.07 : -0.07;
  }

  /** How many folds and turns remain between the sheet and its goal. */
  private actionsLeft() {
    const turn = this.mode !== this.goal.mode;
    if (turn) return this.closed.length + 1 + this.goal.steps.length;
    let shared = 0;
    while (shared < this.closed.length && this.closed[shared].id === this.goal.steps[shared]?.id) shared++;
    return this.closed.length - shared + this.goal.steps.length - shared;
  }

  private markFold(step: FoldStep) {
    for (const [id, joint] of step.joints) {
      this.history.set(id, { count: (this.history.get(id)?.count ?? 0) + 1, sign: joint.sign });
    }
    this.wearVersion++;
    for (const listener of this.wearListeners) listener();
  }

  private openRest() {
    const [id, joint] = OPEN_CREASE.joints.entries().next().value!;
    const mark = this.history.get(id);
    return Math.abs(this.wearModel(mark?.count ?? 0, joint.sign).rest);
  }

  /** The quarter turn follows the turnover: it starts with the turn to the
   *  poster side and unwinds with the turn back. */
  private spinTarget() {
    if (!this.lying) return 0;
    const action = this.motion?.action;
    if (action?.kind === 'turn' && action.mode === 'verso') return action.close ? SPIN : 0;
    return this.mode === 'verso' && this.goal.mode === 'verso' ? SPIN : 0;
  }

  /** Only the whole open poster is laid landscape; a folded verso face is not. */
  private get lying() { return this.target.kind === 'open' && this.target.side === 'verso'; }

  step(dt: number, turnover = false) {
    this.spin.target = this.spinTarget();
    if (this.settled || dt <= 0) return;
    this.cached = undefined;
    for (const spring of this.pose) spring.step(dt, spring === this.yaw ? 0.00005 : spring === this.spin ? 0.005 : 0.003);
    this.memory.step(dt, 0.0002);
    if (!this.motion) {
      if (!this.memory.moving) this.schedule();
      return;
    }
    const { action, drive } = this.motion;
    if (turnover) {
      // The mechanical stops already ease the angle at both ends. Drive the
      // legal arc directly so the turn and the landscape spin arrive together.
      const speed = (action.close ? 1 : -1) / (action.kind === 'turn' ? TURNOVER_SECONDS : TURNOVER_FOLD_SECONDS);
      drive.velocity = drive.velocity * speed < 0
        ? drive.velocity + Math.sign(speed) * Math.min(Math.abs(speed - drive.velocity), dt * 35)
        : speed;
      drive.value = clamp(drive.value + drive.velocity * dt);
      if (action.kind === 'turn' && action.mode === 'verso') this.spin.set(SPIN * arc(this.motion) / Math.PI);
    } else {
      drive.step(dt);
    }
    if (action.close ? drive.value < 1 : drive.value > 0) return;
    if (action.kind === 'fold') {
      if (action.close) {
        this.closed.push(action.step);
        this.markFold(action.step);
      }
    } else {
      this.mode = action.close ? action.mode : 'recto';
    }
    this.motion = undefined;
    this.schedule();
  }

  /** For reduced-motion presentation and deterministic lab setup. */
  finish() {
    this.spin.target = this.spinTarget();
    while (!this.settled) this.step(1 / 30);
  }

  /** Is the poster side up, or turning up? */
  get spun() { return this.spin.target !== 0; }

  get movement() {
    if (this.motion) {
      const { action, drive } = this.motion;
      return {
        kind: action.kind, axis: action.kind === 'fold' ? action.step.axis : 'y' as const,
        angle: arc(this.motion), travel: drive.value, velocity: drive.velocity, closing: action.close,
      };
    }
    return undefined;
  }

  /** Current and impending spread, so the camera can get ahead of the paper. */
  get sweptBounds(): Rect {
    const running = this.motion?.action;
    const region = running?.kind === 'fold' ? union(running.step.from, running.step.to)
      : running?.kind === 'turn' ? (running.mode === 'cv' ? PACKET : union(FLAT, LANDSCAPE)) : this.frame.bounds;
    if (running?.kind === 'fold' && this.mode === 'verso') {
      return { ...region, x: SHEET.w - region.x - region.w };
    }
    return region;
  }

  get frame(): SheetFrame {
    if (this.cached) return this.cached;
    const motion = this.motion;
    const action = motion?.action;
    const folds = this.closed
      .filter((step) => action?.kind !== 'fold' || action.step.id !== step.id)
      .map((step) => ({ step, angle: Math.PI }));
    if (motion && action?.kind === 'fold') folds.push({ step: action.step, angle: arc(motion) });
    if (this.memory.value) folds.push({ step: OPEN_CREASE, angle: this.memory.value });
    const joints = actuatedJoints(folds);
    const matrices = solve(this.root, folds, joints);
    const turn = motion && action?.kind === 'turn' ? arc(motion) : this.mode === 'recto' ? 0 : Math.PI;
    const pivot = turnPivot(action?.kind === 'turn' ? action.mode : this.mode);
    const body = compose(
      translation(vec(this.slideX.value, this.slideY.value)),
      compose(
        rotate('z', this.spin.value, vec(SHEET.w / 2, SHEET.h / 2)),
        compose(rotate('z', this.yaw.value, vec(W / 2, H / 2)), rotate('y', turn, pivot)),
      ),
    );
    const oriented = matrices.map((matrix) => compose(body, matrix));
    const mid = oriented.map((m) => transformed(m, corners(0)));
    let low = Infinity;
    let high = -Infinity;
    const supports: number[] = [];
    const openness = motion ? Math.sin(arc(motion)) ** 2 : 0;
    for (let i = 0; i < oriented.length; i++) {
      const halfCaliper = Math.hypot(oriented[i].z.z, openness * 0.02) * T / 2;
      for (const p of mid[i]) {
        const support = p.z - halfCaliper;
        supports.push(support);
        low = Math.min(low, support);
        high = Math.max(high, p.z + halfCaliper);
      }
    }
    // Lift from the underside of the lowest ply. The whole rigid pose receives
    // the same correction, even mid-turn, so the paper cannot cross the table.
    const softness = 0.04 * openness;
    if (softness > 1e-7) low -= softness * Math.log(supports.reduce((sum, z) => sum + Math.exp((low - z) / softness), 0));
    const air = 1.2 * openness;
    const lift = -low + air;
    const panels = oriented.map((m, i) => {
      const matrix = { ...m, at: add(m.at, vec(0, 0, lift)) };
      return {
        i, matrix, centre: point(matrix, vec(W / 2, H / 2)), normal: matrix.z,
        top: transformed(matrix, TOP), bottom: transformed(matrix, LOW), layer: 0,
      };
    });
    const ranks = [...panels].sort((a, b) => a.centre.z - b.centre.z || a.i - b.i);
    ranks.forEach((panel, i) => { panel.layer = i + 1; });
    const surfaces = panels.flatMap(({ i, normal, top, bottom }): Surface[] => {
      const { col, row } = PANELS[i];
      const back = scale(normal, -1);
      return [
        { id: faceId('recto', col, row), panel: i, quad: top, normal, shade: lambert(normal) },
        { id: faceId('verso', col, row), panel: i, quad: [bottom[1], bottom[0], bottom[3], bottom[2]], normal: back, shade: lambert(back) },
      ];
    });
    const hinges = HINGES.map((hinge): HingeGeometry => {
      const { a, b, atA, atB } = hinge;
      const joint = joints.get(hinge.id);
      const history = this.history.get(hinge.id);
      const ma = panels[a].matrix;
      const mb = panels[b].matrix;
      const ha = joint?.atA ?? atA;
      const hb = joint?.atB ?? atB;
      return {
        hinge, angle: joint?.angle ?? 0,
        edgeA: [point(ma, ha), endPoint(ma, ha, hinge)],
        edgeB: [point(mb, hb), endPoint(mb, hb, hinge)],
        wear: this.wearModel(history?.count ?? 0, history?.sign ?? 0),
      };
    });
    this.cached = { panels, surfaces, hinges, bounds: bounds(mid.flat()), height: high + lift, clearance: air };
    return this.cached;
  }

  faceQuads() {
    return visibleFaces(this.frame.surfaces, TABLE_VIEW).map(({ id, quad, shade }) => ({
      id, quad: quad.map(({ x, y }) => ({ x, y })) as Quad<Vec2>, shade,
    }));
  }

  pick(screenX: number, screenY: number) {
    const at = { x: screenX, y: screenY };
    const projection = this.camera.projection();
    return hitFaces(visibleFaces(this.frame.surfaces, projection), at) ?? { table: projection.table(at) };
  }

  pickTable(at: Vec2) {
    return hitFaces(visibleFaces(this.frame.surfaces, TABLE_VIEW), at);
  }
}
