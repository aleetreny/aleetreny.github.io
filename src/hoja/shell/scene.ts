import { Camera, LANDSCAPE, open, packet, Sheet, spread, type Configuration, type Projection, type SheetFrame } from '../engine';
import { foldPlan } from '../engine/folding';
import { area, bounds, intersection, overlaps, rectQuad, union, vec, winding, type Quad, type Vec3 } from '../engine/geometry';
import type { Insets } from '../engine/camera';
import { hitFaces } from '../engine/projection';
import { clamp, Spring } from '../engine/spring';
import type { Lang } from '../i18n';
import { shadowOffset } from '../objects/kit/shadow';
import { preloadAllObjects, type RegisteredObject } from '../objects/registry';
import { warmPosterPlates } from '../poster/warmPlates';
import { cellOf, type FaceId } from '../sheet/ids';
import { DETAIL_ATTRIBUTE, objectDetail } from '../table/detail';
import { EXHIBIT } from '../table/exhibit';
import { ObjectPositions } from '../table/layout';
import { COMPANION_GAP, COMPANIONS } from './companions';
import { ObjectActivity } from '../table/ObjectLayer';
import { createTable, type SplatSurface } from '../table/services';
import type { Light, Rect, Vec2 } from '../table/types';
import { MM, SHEET, SPRING, TABLE_GRID } from '../tokens';
import { isCurtainCovered, isFlipping } from './flipTransition';
import { DesktopDrawing, flatMatrix } from './drawing';
import { LENS_POWER, type LoupeCallback } from './loupe';
import { aheadOf, readChrome } from './framing';
import { configuration, faceLabel, pathOf, routeFace, titleOf, type Route } from './routes';

type PointerGesture = {
  pointer: number;
  at: Vec2;
  start: Vec2;
  dragging: boolean;
  kind?: string;
  origin?: Vec2;
};

type DesktopMount = {
  app: HTMLElement | null;
  ink: HTMLElement;
  objects: HTMLElement;
  instruments: HTMLElement;
  plate: HTMLElement;
  nodes: Map<string, HTMLElement>;
  transforms: WeakMap<HTMLElement, string>;
  zooms: WeakMap<HTMLElement, string>;
  zoomValues: WeakMap<HTMLElement, number>;
  instrumentsPlaced: boolean;
  planeMode: 'plane' | 'direct' | undefined;
  stage: Rect;
  corners: Rect[];
  dock?: Rect;
  formatLabel: HTMLElement | null;
  scale: HTMLElement | null;
  faceCode: HTMLElement | null;
  coordinates: HTMLElement | null;
  ruler: HTMLElement | null;
  rulerLabel: HTMLElement | null;
  paper: DesktopDrawing;
  instLayered: boolean;
  instLayerScale: number;
  hudProjection?: { live: Projection; plate: { x: number; y: number; scale: number } };
  previous?: { frame: SheetFrame; camera: string; light: Light; motion: boolean; debug: boolean };
};

type FrameStats = { median: number; p95: number; max: number };
type CameraPose = ReturnType<typeof cameraPose>;
type Turnover = {
  from: CameraPose;
  toVerso: boolean;
  elapsed: number;
  lead: number;
  objectOpacity: number;
  repinned: boolean;
  framing?: { sweep: CameraPose; destination: CameraPose; settled: boolean };
};

/** Room kept above the whole table for the row of tools (poster, loupe). */
const TOOLS_TOP = 76;

const CAMERA_AXES = ['x', 'y', 'z', 'logScale', 'pitch', 'lean'] as const;
const TURNOVER_DURATION = 1.58;
const COMPANION_FADE_OUT = 0.24;
const TABLE_WARM_AT = 0.28;
// Leave room for antialiasing fine diagram strokes at the optical scale.
const LENS_RASTER_POWER = LENS_POWER * 1.25;
const EXHIBIT_RASTER_POWER = 1.25;
// Above this CSS scale (page companions ≈ 0.5–0.65, exhibit close-up ≈ 1.2–2.3),
// settled objects render with CSS `zoom` and pure 2D translation so WebKit's
// GraphicsLayerCA allocates backing stores at native device pixels instead of
// stretching/shrinking a 1× bitmap (WebKit disables root-relative scale updates
// on composited layers). Below it (full-table overview ≈ 0.14), keep per-object
// 2D `matrix()` so thin CSS borders do not snap up to 1 physical pixel.
const REST_ZOOM_MIN_SCALE = 0.35;
const FULL_RECTO: Rect = { x: 0, y: 0, w: SHEET.w, h: SHEET.h };
// Leave room for the diagonal of the paper as it rotates out of portrait.
const TURNOVER_SWEEP: Rect = { x: SHEET.w / 2 - 655, y: SHEET.h / 2 - 655, w: 1310, h: 1310 };

function cameraPose(camera: Camera, target = false) {
  return {
    axes: CAMERA_AXES.map((axis) => target ? camera[axis].target : camera[axis].value),
    insets: { ...camera.insets },
  };
}

const mix = (from: number, to: number, t: number) => from + (to - from) * t;
function ease(t: number) {
  const p = clamp(t);
  return p * p * (3 - 2 * p);
}

function isRecto(route: Route) {
  return route.kind === 'recto' || route.kind === 'packet' || route.kind === 'spread'
    || (route.kind === 'face' && cellOf(route.face).side === 'recto');
}

function statistics(samples: number[]): FrameStats {
  const sorted = [...samples].sort((a, b) => a - b);
  return { median: sorted[Math.floor(sorted.length * 0.5)] ?? 0, p95: sorted[Math.floor(sorted.length * 0.95)] ?? 0, max: sorted.at(-1) ?? 0 };
}

function writeText(element: HTMLElement, text: string) {
  if (element.textContent === text) return;
  if (element.firstChild && element.firstChild.nodeType === Node.TEXT_NODE && !element.firstChild.nextSibling) {
    element.firstChild.nodeValue = text;
  } else {
    element.textContent = text;
  }
}

function setFlag(element: HTMLElement, name: string, on: boolean) {
  if (element.hasAttribute(name) !== on) element.toggleAttribute(name, on);
}

function setTransform(cache: WeakMap<HTMLElement, string>, element: HTMLElement, value: string) {
  if ((cache.get(element) ?? '') === value) return;
  cache.set(element, value);
  element.style.transform = value;
}

function setZoom(cache: WeakMap<HTMLElement, string>, element: HTMLElement, value: string) {
  if ((cache.get(element) ?? '') === value) return;
  cache.set(element, value);
  element.style.zoom = value;
}

function chromeSignature(route: Route, exhibit?: string) {
  const reading = route.kind === 'face' && Boolean(route.slug);
  return `${reading ? 1 : 0}:${exhibit ? 1 : 0}:${route.kind === 'table' ? 1 : 0}:${route.kind === 'cv' ? 1 : 0}`;
}

function platePose(base: Projection, live: Projection) {
  const from = base.project(vec());
  const to = live.project(vec());
  const scale = live.scale / base.scale;
  const x = to.x - from.x * scale;
  const y = to.y - from.y * scale;
  return { scale, x, y, transform: `translate3d(${x}px,${y}px,0) scale(${scale})` };
}

/** How far the recto must be unfolded before a face is in view: the order in
 *  which unfolding reveals the faces (A4 → A3 → A2 → A1 → A0). */
const LEVELS: Configuration[] = [packet, spread('A3'), spread('A2'), spread('A1'), open('recto')];
function levelOf(face: FaceId) {
  const { col, row } = cellOf(face);
  return row >= 2 ? 4 : col >= 2 ? 3 : row === 1 ? 2 : col === 1 ? 1 : 0;
}
function opennessOf(target: Configuration) {
  if (target.kind === 'packet') return 0;
  if (target.kind === 'spread') return { A3: 1, A2: 2, A1: 3, A0: 4 }[target.size];
  if (target.kind === 'open' && target.side === 'recto') return 4;
  return -1;
}
/** Where a recto face lies on the open sheet, in table millimetres. */
function faceRect(face: FaceId): Rect {
  const { col, row } = cellOf(face);
  return { x: col * SHEET.faceW, y: row * SHEET.faceH, w: SHEET.faceW, h: SHEET.faceH };
}

export class Scene {
  readonly camera = new Camera();
  private readonly pullBackCamera = new Camera();
  private readonly turnoverCamera = new Camera();
  readonly sheet: Sheet;
  readonly positions: ObjectPositions;
  readonly activities: Map<string, ObjectActivity>;
  readonly table;
  private desk: DesktopMount | undefined;
  private route: Route;
  private ending: 'open' | 'flip' | 'pull' | undefined;
  private dwell = 0;
  private turnover: Turnover | undefined;
  private tourEnding = false;
  private lang: Lang = 'es';
  private ready = '';
  private readonly watchers = new Set<() => void>();
  private inspection: { kind: string; box: Rect } | undefined;
  private dragging: string | undefined;
  private readonly lift = new Spring(0, SPRING.settle, true);
  private drift = 0;
  private reduced = false;
  private debug = false;
  private timeScale = 1;
  private raf = 0;
  private last = 0;
  private lastHud = 0;
  private pointer: Vec2 | undefined;
  private objectFramePending = false;
  private readonly deltaSamples: number[] = [];
  private readonly workSamples: number[] = [];
  private peakRaster = 0;
  private phoneView: Rect | undefined;
  /** Right-hand share of the viewport held by the galley while reading. */
  private readingInset = 0;
  /** The verso blown up to the whole window: no chrome, no objects around it. */
  private immersive = false;
  private loupeActive = false;
  private loupeNear: ReadonlySet<string> = new Set();
  // Only the aperture and a handful of recent neighbours need a large
  // backing store. Keep a small cushion for back-and-forth movements.
  private readonly lensObjects = new Set<string>();
  private baseInsets: Insets = { top: 0, right: 0, bottom: 0, left: 0 };
  /** The object brought close on /mesa/<kind>, and the room its card takes. */
  private exhibit: string | undefined;
  private exhibitInset = 0;
  private remeasure: (() => void) | undefined;
  /** Companions set beside the page in hand; the rest are off the table. */
  private readonly pins = new Map<string, Rect>();
  /** What each exhibited object actually paints, in its own millimetres
   *  (drawings may run past the nominal footprint). Cached per kind. */
  private readonly exhibitPaints = new Map<string, Rect>();
  private framingKey = '';
  private layoutVersion = 0;
  private pinned = false;
  /** Snap the next orientation switch when objects were previously hidden. */
  private snapOrient = false;
  private wasSettled = true;
  private lastChrome = '';
  private snapReveal = false;
  private flipPaused = false;
  private dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
  private readonly coveredReveals = new Set<string>();

  constructor(readonly objects: readonly RegisteredObject[], initial: Route, private readonly lab: boolean) {
    this.route = initial;
    // A page opened cold starts unfolded as far as the tour would have left it,
    // so the paper lies where the camera frames it (faceRect, open sheet).
    const start = initial.kind === 'face' && cellOf(initial.face).side === 'recto'
      ? LEVELS[levelOf(initial.face)] : configuration(initial);
    this.sheet = new Sheet(this.camera, start);
    if (initial.kind === 'packet') this.sheet.arrive();
    this.positions = new ObjectPositions(objects.map(({ meta }) => meta), LANDSCAPE);
    if (this.sheet.spun) this.positions.orient('landscape', true);
    this.activities = new Map(objects.map(({ meta }) => [meta.kind, new ObjectActivity()]));
    this.table = createTable({
      resolve: (at) => this.resolve(at),
      snapshot: () => ({
        faces: this.sheet.faceQuads().map((face) => ({ ...face, title: titleOf(face.id, this.lang) })),
        objects: this.objects.map(({ meta }) => ({ kind: meta.kind, rect: this.objectRect(meta.kind)!, label: meta.name[this.lang] })),
        view: this.phoneView ?? this.camera.view(),
      }),
    }, lab ? 'engine' : 'site');
  }

  private resolve(at: Vec2): SplatSurface {
    const pick = this.sheet.pickTable(at);
    if (pick) return { kind: 'face', id: pick.faceId, at: { x: pick.u, y: pick.v } };
    for (const { meta } of [...this.objects].reverse()) {
      const { x, y, w, h } = this.objectRect(meta.kind)!;
      if (this.hiddenObject(meta.kind)) continue;
      if (at.x >= x && at.x <= x + w && at.y >= y && at.y <= y + h) {
        return { kind: 'object', id: meta.kind, at: { x: at.x - x, y: at.y - y } };
      }
    }
    return { kind: 'table', at };
  }

  setLang(lang: Lang) {
    if (this.lang !== lang) {
      this.lang = lang;
      this.exhibitPaints.clear();
      this.framingKey = '';
    }
    this.wake();
  }
  setPhoneView(view?: Rect) { this.phoneView = view; }

  /** Pause ambient rAF work (simulation wakes & inert syncs) while a GPU
   *  View Transition wipe is animating, then resume cleanly on finish. */
  setFlipPaused(paused: boolean) {
    if (this.flipPaused === paused) return;
    this.flipPaused = paused;
    this.coveredReveals.clear();
    if (paused) {
      this.desk?.paper.pauseInertSync();
    } else {
      this.desk?.paper.resumeInertSync(this.reduced);
      this.objectFramePending = true;
      this.wake();
    }
  }

  /** A turn from a folded face can expose 65 new SVG trees. A swap
   *  between two open sides needs no extra frames. */
  revealBatch = () => {
    if (!this.coveredReveals.size || !this.desk) return false;
    const batch = new Set<string>();
    // A warm request can still be waiting on its import. Charge the
    // smaller cost only once the tile has actually mounted its drawing.
    let budget = 10;
    for (const kind of this.coveredReveals) {
      this.coveredReveals.delete(kind);
      batch.add(kind);
      budget -= this.desk.nodes.get(kind)?.hasAttribute('data-prepared') ? 1 : 3;
      if (budget <= 0) break;
    }
    this.placeObjects(this.camera.projection(), false, batch);
    return this.coveredReveals.size > 0;
  };

  getReady = () => this.ready;
  getPhase = () => this.turnover ? 'turnover' : this.ending ?? (this.sheet.settled ? 'rest' : 'fold');
  subscribeReady = (fn: () => void) => {
    this.watchers.add(fn);
    return () => { this.watchers.delete(fn); };
  };

  private setReady(path: string) {
    if (this.ready === path) return;
    this.ready = path;
    for (const fn of this.watchers) fn();
  }

  /** Prepare the back after the front has had time to paint: warm the poster
   *  plates and gradually pre-mount offscreen table instruments on idle so
   *  turning over never mounts 65 cold components mid-flight. */
  prepareTurn() {
    let idle: number | undefined;
    let cancelled = false;
    let nextObj = 0;
    const ric = window.requestIdleCallback as ((cb: (d: IdleDeadline) => void, opts?: { timeout: number }) => number) | undefined;
    const cic = window.cancelIdleCallback as ((handle: number) => void) | undefined;

    const scheduleNext = () => {
      if (cancelled || nextObj >= this.objects.length) return;
      if (typeof ric === 'function') {
        idle = ric(warmStep, { timeout: 600 });
      } else {
        idle = window.setTimeout(() => warmStep({ didTimeout: false, timeRemaining: () => 8 } as IdleDeadline), 80);
      }
    };

    const warmStep = (deadline: IdleDeadline) => {
      idle = undefined;
      if (cancelled) return;
      // Never compete with the opening arrival glide, active camera motion,
      // or a curtain cover swap. If the reader turns early, runWipeTransition
      // already kicks off loadPoster/preloadAllObjects immediately on click.
      const turning = isFlipping();
      if (this.getPhase() !== 'rest' || this.camera.moving || document.hidden
        || (turning && (!this.pinned || isCurtainCovered() || deadline.timeRemaining() < 8))) {
        scheduleNext();
        return;
      }
      // Compute the resting landscape table scale so pre-mounted canvases
      // rasterize once at their exact final resolution.
      const tableScale = Math.max(0.25, Math.ceil(
        Math.min(
          (this.camera.viewport.w || 1440) / Math.max(1, this.positions.frames.landscape.w),
          (this.camera.viewport.h || 900) / Math.max(1, this.positions.frames.landscape.h),
        ) * 4,
      ) / 4);
      let warmed = 0;
      while (nextObj < this.objects.length && warmed < 3 && (deadline.timeRemaining() > 8 || warmed === 0)) {
        const kind = this.objects[nextObj++].meta.kind;
        const activity = this.activities.get(kind)!;
        const state = activity.get();
        if (!state.visible && !state.warm) {
          activity.set({ ...state, pxPerMm: tableScale, dpr: this.dpr, warm: true });
          warmed++;
        }
      }
      scheduleNext();
    };

    const warm = () => {
      if (cancelled) return;
      if (this.getPhase() !== 'rest' || this.camera.moving) {
        delay = window.setTimeout(scheduleWarm, 200);
        return;
      }
      void warmPosterPlates(this.desk?.app);
      void preloadAllObjects();
      scheduleNext();
    };
    const scheduleWarm = () => {
      if (cancelled) return;
      if (typeof ric === 'function') idle = ric(warm, { timeout: 600 });
      else warm();
    };
    // Give the opening cover arrival (~650 ms) the full main thread before
    // pre-fetching and pre-mounting the 65 offscreen table instruments.
    let delay = window.setTimeout(scheduleWarm, this.route.kind === 'packet' ? 680 : 120);
    return () => {
      cancelled = true;
      window.clearTimeout(delay);
      if (idle !== undefined) {
        if (typeof cic === 'function') cic(idle);
        else window.clearTimeout(idle);
      }
    };
  }

  configure(route: Route, showEnding: boolean, phone: boolean, reduced: boolean, object?: string, instantSideSwitch = false) {
    const previous = this.route;
    const versoFace = (r: Route) => r.kind === 'face' && cellOf(r.face).side === 'verso';
    const forward = (route.kind === 'verso' || versoFace(route) || route.kind === 'table') && isRecto(previous);
    const backward = isRecto(route) && (previous.kind === 'verso' || versoFace(previous) || previous.kind === 'table');
    const sideSwitch = !phone && !reduced && !object && (forward || backward);
    const useInstantFlip = instantSideSwitch && sideSwitch;
    const from = sideSwitch && !useInstantFlip ? cameraPose(this.camera) : undefined;
    const motion = this.sheet.movement;
    const prevExhibit = this.exhibit;
    this.exhibit = object && this.objects.some(({ meta }) => meta.kind === object) ? object : undefined;
    this.framingKey = '';
    this.objectFramePending = true;
    const changed = pathOf(this.route) !== pathOf(route);
    const initial = this.ready === '' && !changed && !showEnding;
    const sameFace = routeFace(this.route) === routeFace(route) && this.route.kind === route.kind;
    const fullTable = route.kind === 'verso' || route.kind === 'table' || route.kind === 'recto';
    // Reveal all table objects in one cohesive beat when returning from an
    // exhibit or landing cold on a full table. When unfolding from a pinned
    // page (65 offscreen objects) into /abierta, let revealBudget stagger
    // their first layout smoothly across frames while the sheet opens.
    if ((prevExhibit && !this.exhibit) || (fullTable && !this.exhibit && (initial || (!this.pinned && changed)))) {
      this.snapReveal = true;
    }
    this.reduced = reduced;
    if (reduced) this.lift.set(0);
    this.route = route;
    if (changed || showEnding) {
      this.inspection = undefined;
      this.tourEnding = route.kind === 'table' && showEnding && (forward || this.tourEnding);
      this.turnover = from ? {
        from, toVerso: forward,
        elapsed: 0, lead: motion?.kind === 'turn' && motion.travel > 0 && motion.travel < 1 ? 0 : 0.33,
        objectOpacity: Number(this.desk?.objects.style.opacity || 1), repinned: false,
      } : undefined;
      this.ending = showEnding && !this.turnover && !useInstantFlip && isRecto(previous) && !phone && !reduced ? 'open' : undefined;
      if (this.turnover || this.ending || useInstantFlip) warmPosterPlates(this.desk?.app);
      this.dwell = 0;
      this.sheet.setTarget(this.ending ? open('recto') : this.targetFor(route, phone));
    }
    if (phone || reduced || useInstantFlip) {
      this.sheet.finish();
      this.ending = undefined;
      this.turnover = undefined;
      this.sheet.setTarget(this.targetFor(route, phone));
      this.sheet.finish();
      this.updateCompanions();
      this.positions.orient(this.sheet.spun ? 'landscape' : 'portrait', true);
      if (useInstantFlip) {
        this.snapReveal = true;
        this.snapOrient = true;
        if (this.desk?.objects.style.opacity) this.desk.objects.style.opacity = '';
        if (this.desk?.objects.style.willChange) this.desk.objects.style.willChange = '';
      }
      this.setReady(pathOf(route));
    } else if (!initial && (this.turnover || !this.sheet.settled) && !sameFace) {
      this.setReady('');
    }
    if (!this.turnover && !useInstantFlip) this.updateCompanions();
    // Only force a synchronous chrome measurement when chrome visibility or
    // dock structure actually changed (reading galley, exhibit card, table, CV).
    // Skip forced reflow during an instant GPU wipe — ResizeObserver already
    // tracks corner/dock bounds asynchronously without stalling snapshot capture.
    const nextChrome = chromeSignature(route, this.exhibit);
    const chromeChanged = nextChrome !== this.lastChrome;
    this.lastChrome = nextChrome;
    if (this.desk?.stage.w && chromeChanged && !useInstantFlip) this.remeasure?.();
    if (useInstantFlip && this.desk?.stage.w && this.desk.stage.h) {
      // This draw supersedes any pending navigation/resize frame.
      if (this.raf) cancelAnimationFrame(this.raf);
      this.frameCamera();
      this.camera.finish();
      this.tick(performance.now());
    } else {
      this.wake();
    }
  }

  /** The sheet never refolds to travel. A face is reached by unfolding only as
   *  far as it needs, and then by moving the camera across the open paper. */
  private targetFor(route: Route, phone: boolean): Configuration {
    if (phone) return configuration(route);
    const current = this.sheet.target;
    if (route.kind === 'cv') return current;
    if (route.kind !== 'face') return configuration(route);
    if (cellOf(route.face).side === 'verso') return open('verso');
    const need = levelOf(route.face);
    const have = opennessOf(current);
    if (have < 0) return open('recto');
    return have >= need ? current : LEVELS[need];
  }

  /** Where an object lies now: beside the page if it keeps it company. */
  objectRect(kind: string): Rect | undefined {
    return this.pins.get(kind) ?? this.positions.rect(kind);
  }

  /** On a page, only its companions are on the table. */
  hiddenObject(kind: string) {
    return this.pinned && !this.pins.has(kind);
  }

  private measureExhibit(kind: string): Rect | undefined {
    const cached = this.exhibitPaints.get(kind);
    if (cached) return cached;
    const node = this.desk?.nodes.get(kind);
    const figure = node?.querySelector<HTMLElement>('figure[data-object]');
    if (!node || !figure || node.hasAttribute('data-offscreen')) return undefined;
    const origin = figure.getBoundingClientRect();
    if (!origin.width) return undefined;
    // Screen px per world px along the figure, from its known footprint.
    const meta = this.objects.find((object) => object.meta.kind === kind)!.meta;
    const scale = origin.width / (meta.size.w * MM);
    let x0 = origin.left;
    let y0 = origin.top;
    let x1 = origin.right;
    let y1 = origin.bottom;
    const art = figure.querySelector<HTMLElement>(':scope > div');
    if (art) {
      // Avoid measuring hundreds of clipped SVG primitives (<path>/<circle>/<line>):
      // a clipped <svg> bounds all its own children, so only descend into
      // containers that can overflow (non-SVG containers or overflow: visible SVGs).
      const visit = (parent: Element) => {
        for (const child of parent.children) {
          const box = child.getBoundingClientRect();
          if (box.width && box.height) {
            if (box.left < x0) x0 = box.left;
            if (box.top < y0) y0 = box.top;
            if (box.right > x1) x1 = box.right;
            if (box.bottom > y1) y1 = box.bottom;
          }
          if (!child.childElementCount) continue;
          if (child instanceof SVGSVGElement) {
            if (getComputedStyle(child).overflow === 'visible') visit(child);
          } else if (!(child instanceof SVGElement)) {
            visit(child);
          }
        }
      };
      visit(art);
    }
    const toMm = (px: number) => px / scale / MM;
    const box = { x: toMm(x0 - origin.left), y: toMm(y0 - origin.top), w: toMm(x1 - x0), h: toMm(y1 - y0) };
    this.exhibitPaints.set(kind, box);
    return box;
  }

  private pinCompanions(route: Route) {
    this.pins.clear();
    const face = route.kind === 'face' ? route.face : route.kind === 'packet' ? 'A1' : undefined;
    this.pinned = Boolean(face) && cellOf(face!).side === 'recto';
    // While a dossier is out on the galley the page is read alone.
    if (route.kind === 'face' && route.slug) return;
    const pair = this.pinned ? COMPANIONS[face as keyof typeof COMPANIONS] : undefined;
    if (!pair) return;
    const page = faceRect(face!);
    pair.forEach((kind, i) => {
      const meta = this.objects.find((object) => object.meta.kind === kind)?.meta;
      if (!meta) return;
      const { w, h } = meta.size;
      const x = i === 0 ? page.x - COMPANION_GAP - w : page.x + page.w + COMPANION_GAP;
      this.pins.set(kind, { x, y: page.y + (page.h - h) / 2, w, h });
    });
  }

  private updateCompanions() {
    const wasPinned = this.pinned;
    this.pinCompanions(this.route);
    if (wasPinned && !this.pinned) this.snapOrient = true;
    if (this.pinned) this.snapOrient = false;
  }

  /** The exhibit card holds the right of the viewport; frame beside it. */
  setExhibitInset(px: number) {
    if (this.exhibitInset === px) return;
    this.exhibitInset = px;
    if (this.turnover) this.turnover.framing = undefined;
    this.wake();
  }

  /** The reading galley holds the right of the viewport; frame beside it. */
  setImmersive(on: boolean) {
    if (this.immersive === on) return;
    this.immersive = on;
    if (!on) {
      this.snapReveal = true;
      this.objectFramePending = true;
    }
    if (this.turnover) this.turnover.framing = undefined;
    this.wake();
  }

  /** Keep instruments near the glass live and crisp; pause distant ambient
   *  loops while the loupe is gliding so the glass never fights them. */
  setLoupeState: LoupeCallback = ({ active, near, raster }) => {
    const toggled = this.loupeActive !== active;
    const prevNear = this.loupeNear;
    this.loupeActive = active;
    this.loupeNear = near;
    const touched = new Set([...prevNear, ...near]);
    if (active) {
      for (const kind of raster) {
        this.lensObjects.delete(kind);
        this.lensObjects.add(kind);
        touched.add(kind);
      }
      for (const kind of this.lensObjects) {
        if (this.lensObjects.size <= 5) break;
        if (near.has(kind)) continue;
        this.lensObjects.delete(kind);
        touched.add(kind);
      }
    }
    const baseZoom = this.canvasScale(1);
    const lensZoom = this.canvasScale(LENS_RASTER_POWER);
    const sync = (kind: string) => {
      const activity = this.activities.get(kind)!;
      const state = activity.get();
      if (!state.visible) return;
      const wantActive = !this.immersive && !document.hidden && (!active || near.has(kind));
      const pxPerMm = this.lensObjects.has(kind) ? lensZoom : baseZoom;
      activity.set({ ...state, active: wantActive, pxPerMm, dpr: this.dpr });
    };
    if (toggled) {
      if (active) {
        // Immediately suspend distant ambient loops so loupe motion is 100% smooth.
        for (const { meta } of this.objects) sync(meta.kind);
      } else {
        // Gently restore rastered canvases and wake objects via placeObjects' wakeBudget.
        this.lensObjects.clear();
        this.objectFramePending = true;
        this.wake();
      }
      return;
    }
    for (const kind of touched) sync(kind);
  };

  private canvasScale(power: number) {
    return Math.max(0.25, Math.ceil(this.camera.pxPerMm * power * 4) / 4);
  }

  setReadingInset(px: number) {
    if (this.readingInset === px) return;
    if (px === 0 && this.readingInset > 0) {
      this.snapReveal = true;
      this.objectFramePending = true;
    }
    this.readingInset = px;
    if (this.turnover) this.turnover.framing = undefined;
    this.wake();
  }

  setTimeScale = (time: number) => {
    this.timeScale = Math.min(1, Math.max(0, time));
    this.wake();
  };

  setDebug(value: boolean) {
    this.debug = value;
    this.wake();
  }

  tidy = () => {
    this.positions.tidy(this.reduced);
    this.objectFramePending = true;
    this.inspection = undefined;
    this.wake();
  };

  reframe = () => {
    this.inspection = undefined;
    this.wake();
  };

  dismissInspection() {
    if (!this.inspection) return false;
    this.snapReveal = true;
    this.objectFramePending = true;
    this.reframe();
    return true;
  }

  setGravity(weightless: boolean) {
    this.lift.target = weightless && !this.reduced ? 1 : 0;
    this.objectFramePending = true;
    this.wake();
  }

  resetMetrics = () => {
    this.deltaSamples.length = 0;
    this.workSamples.length = 0;
    this.peakRaster = 0;
  };

  metrics = () => ({
    frames: this.deltaSamples.length,
    frame: statistics(this.deltaSamples),
    work: statistics(this.workSamples),
    inkMiB: this.desk?.paper.rasterMiB ?? 0,
    peakInkMiB: this.peakRaster,
    visibleFaces: this.desk?.paper.visible.length ?? 0,
    dpr: window.devicePixelRatio,
  });

  wake = () => {
    if (!this.desk || this.raf) return;
    this.raf = requestAnimationFrame(this.tick);
  };

  private advanceEnding(dt: number) {
    if (!this.ending || !this.sheet.settled) return;
    if (this.ending !== 'pull' && Math.abs(this.camera.logScale.target - this.camera.logScale.value) > 0.025) return;
    this.dwell += dt;
    if (this.ending === 'open' && this.dwell > 0.12) {
      this.ending = 'flip';
      this.dwell = 0;
      this.sheet.setTarget(open('verso'));
    } else if (this.ending === 'flip' && this.dwell > 0.3) {
      this.ending = 'pull';
      this.dwell = 0;
    } else if (this.ending === 'pull' && !this.camera.moving) {
      this.ending = undefined;
    }
  }

  private frameTurnover(turnover: Turnover) {
    const settled = this.sheet.settled;
    if (turnover.framing?.settled !== settled) {
      const guide = this.turnoverCamera;
      guide.resize(this.camera.viewport);
      this.frameAround(TURNOVER_SWEEP, { margin: 20 }, 0, guide);
      const sweep = cameraPose(guide, true);
      this.frameCamera(guide, true);
      turnover.framing = { sweep, destination: cameraPose(guide, true), settled };
    }
    const { sweep: sweepPose, destination } = turnover.framing;
    const recto = turnover.toVerso ? turnover.from : destination;
    const verso = turnover.toVerso ? destination : turnover.from;
    // When one end already shows the whole table it has room for the turn:
    // pull out only that far, so the zoom never overshoots and comes back.
    const scaleAt = CAMERA_AXES.indexOf('logScale');
    const widest = recto.axes[scaleAt] <= verso.axes[scaleAt] ? recto : verso;
    const wide = widest.axes[scaleAt] < sweepPose.axes[scaleAt] + 0.1 ? widest : sweepPose;
    const elapsed = clamp(turnover.elapsed / TURNOVER_DURATION);
    const t = turnover.toVerso ? elapsed : 1 - elapsed;
    const pullOut = ease(t / 0.52);
    const intoPoster = ease((t - 0.40) / 0.60);
    // To and from the table the camera goes straight to the whole table,
    // objects on every side, without stopping at the poster framing first.
    const blend = (a: number, b: number, c: number) => mix(mix(a, b, pullOut), c, intoPoster);

    const arc = this.sheet.movement;
    const tilt = arc?.kind === 'turn' ? Math.sin(arc.angle) ** 2 : 0;
    for (const [i, axis] of CAMERA_AXES.entries()) {
      const accent = axis === 'pitch' ? 0.09 * tilt : axis === 'lean' ? -0.11 * tilt
        : axis === 'z' ? this.sheet.frame.height * 0.35 * tilt : 0;
      this.camera[axis].set(blend(recto.axes[i], wide.axes[i], verso.axes[i]) + accent);
    }
    const inset = (side: keyof Insets) => blend(recto.insets[side], wide.insets[side], verso.insets[side]);
    this.camera.insets = { top: inset('top'), right: inset('right'), bottom: inset('bottom'), left: inset('left') };
  }

  private frameCamera(camera = this.camera, resting = false) {
    const pose = this.sheet.frame;
    const target = this.sheet.target;
    const folds = target.kind === 'packet' ? 4 : target.kind === 'spread' ? 4 - opennessOf(target) : 0;
    const current = !resting || this.sheet.settled ? pose.bounds : folds ? foldPlan(0, 'recto').steps[folds - 1].to
      : target.kind === 'open' && target.side === 'verso' ? LANDSCAPE : FULL_RECTO;
    const height = resting ? SHEET.thickness * (1 << folds) : pose.height;
    const arc = resting ? undefined : this.sheet.movement;
    if (this.dragging && !resting) return;
    const shown = this.exhibit && this.objectRect(this.exhibit);
    // When the sheet is settled and framing inputs are unchanged, skip
    // recomputing camera.target and the 68-box corner avoidance pass on every glide frame.
    const useCache = camera === this.camera && !resting && this.sheet.settled && !arc;
    const cachedPaint = this.exhibit ? this.exhibitPaints.get(this.exhibit) : undefined;
    const inspKey = this.inspection
      ? `${this.inspection.kind}:${this.inspection.box.x},${this.inspection.box.y},${this.inspection.box.w},${this.inspection.box.h}` : '';
    const shownKey = shown ? `${shown.x},${shown.y},${shown.w},${shown.h}` : '';
    const paintKey = cachedPaint ? `${cachedPaint.x},${cachedPaint.y},${cachedPaint.w},${cachedPaint.h}` : '';
    const nextFramingKey = useCache
      ? `${pathOf(this.route)}|${this.exhibit ?? ''}|${shownKey}|${paintKey}|${inspKey}|${this.ending ?? ''}|${this.immersive ? 1 : 0}|${this.readingInset}|${this.exhibitInset}|${this.layoutVersion}|${current.x},${current.y},${current.w},${current.h}|${height}`
      : '';
    if (useCache && nextFramingKey === this.framingKey) return;
    if (useCache && (!this.exhibit || cachedPaint)) this.framingKey = nextFramingKey;
    else if (camera === this.camera && !resting) this.framingKey = '';
    if (shown && (!this.ending || this.ending === 'pull')) {
      const detail = this.inspection && this.inspection.kind === this.exhibit ? this.inspection.box : undefined;
      const paint = this.measureExhibit(this.exhibit!);
      const painted = paint ? { ...paint, x: shown.x + paint.x, y: shown.y + paint.y } : { x: shown.x, y: shown.y, w: shown.w, h: shown.h };
      // Room for the technical dimensions drawn outside the object on hover.
      const body = { x: painted.x - 9, y: painted.y - 9, w: painted.w + 18, h: painted.h + 18 };
      const subject = detail ? union(body, { ...detail, x: shown.x + detail.x, y: shown.y + detail.y }) : body;
      this.frameAround(subject, { margin: 26, zoom: EXHIBIT.maxPxPerMm * 1.35 }, this.exhibitInset, camera);
      return;
    }
    if (this.inspection && !resting) {
      const { kind, box } = this.inspection;
      const { x, y } = this.objectRect(kind)!;
      this.frameAround({ ...box, x: x + box.x, y: y + box.y }, {
        margin: 32, zoom: kind === 'camera' ? 2 : 3.6,
      }, 0, camera);
      return;
    }
    // The back has two framings only: the whole table, objects on every side
    // of the poster, or, in the full view, the poster alone.
    const back = this.route.kind === 'table' || this.route.kind === 'verso'
      || (this.route.kind === 'face' && cellOf(this.route.face).side === 'verso');
    const tabletop = back && !this.immersive && (!this.ending || this.ending === 'pull');
    // The whole front, open, stands among its objects: two columns a side.
    const openFront = this.route.kind === 'recto' && !this.ending;
    const above = arc ? Math.sin(arc.angle) : 0;
    const face = this.route.kind === 'face' && cellOf(this.route.face).side === 'recto' && !this.ending
      ? faceRect(this.route.face) : undefined;
    const toPoster = back && this.immersive && !this.ending;
    const swept = arc ? union(this.sheet.sweptBounds, current) : current;
    const sweep = toPoster
      ? (arc?.kind === 'turn' ? LANDSCAPE : union(current, LANDSCAPE))
      : arc ? aheadOf(current, swept, arc.kind === 'turn' ? 1 : 0.85) : current;
    // A face is the subject: while the paper is still unfolding towards it,
    // keep the moving flap and the face in the same shot.
    const frame = tabletop ? this.positions.frames.landscape : openFront ? this.positions.frames.portrait
      : face ? (arc ? union(face, sweep) : face) : sweep;
    this.frameAround(frame, {
      height: arc ? height * 0.58 : height / 2,
      margin: tabletop || openFront ? 14 : face && !arc ? 18 : this.route.kind === 'packet' && !arc ? 32 : toPoster ? (this.immersive ? 2 : 14) : 16 + 26 * above,
      zoom: 3.6,
      pitch: arc ? (toPoster ? 0.08 : 0.19) * above : 0,
      lean: arc ? (toPoster ? -0.10 : arc.axis === 'y' ? -0.22 : -0.06) * above : 0,
    }, this.readingInset, camera, tabletop || openFront ? TOOLS_TOP : 0,
    tabletop ? this.positions.contents.landscape : openFront ? this.positions.contents.portrait : undefined);
  }

  /** Frame `subject`, then step clear of any corner cluster it would run
   *  under. Corners only cost room when the subject actually reaches them:
   *  with `content`, only what is drawn counts, not the empty table between. */
  private frameAround(subject: Rect, options: Parameters<Camera['frame']>[1], right = 0, camera = this.camera, top = 0,
    content: readonly Rect[] = [subject]) {
    const base = this.immersive ? { top: 12, right: 12, bottom: 12, left: 12 } : this.baseInsets;
    const insets = { ...base, top: Math.max(base.top, top), right: right ? Math.max(base.right, right) : base.right };
    camera.insets = insets;
    camera.frame(subject, options);
    const corners = this.immersive ? [] : this.desk?.corners ?? [];
    const { h } = camera.viewport;
    for (let pass = 0; pass < 3; pass++) {
      const target = camera.projection(true);
      const boxes = content.map((rect) => bounds(rectQuad(rect).map((p) => target.project(vec(p.x, p.y)))));
      let moved = false;
      for (const corner of corners) {
        if (!boxes.some((box) => overlaps(box, corner, 8))) continue;
        if (corner.y + corner.h / 2 < h / 2) {
          const top = Math.ceil(corner.y + corner.h) + 12;
          if (top > insets.top) { insets.top = top; moved = true; }
        } else {
          const bottom = Math.ceil(h - corner.y) + 12;
          if (bottom > insets.bottom) { insets.bottom = bottom; moved = true; }
        }
      }
      if (!moved) break;
      camera.insets = insets;
      camera.frame(subject, options);
    }
  }

  private drawPullBack(desk: DesktopMount, live: Projection) {
    const settled = this.sheet.settled;
    const enabled = !this.reduced && !this.inspection && settled
      && (this.ending === 'flip' || this.ending === 'pull');
    desk.plate.toggleAttribute('data-pull-back', enabled);
    if (!enabled) {
      if (desk.plate.style.transform) desk.plate.style.transform = '';
      return { projection: live, scale: 1, x: 0, y: 0, enabled };
    }
    // With the turnover finished, the paper, lamplight and rails share a
    // single camera plane. Paint at the table's final scale during the
    // poster hold, then move that plate without repainting each item.
    this.pullBackCamera.resize(this.camera.viewport, this.camera.insets);
    this.pullBackCamera.frame(this.positions.frames.landscape, { margin: 14, height: this.sheet.frame.height / 2 });
    const projection = this.pullBackCamera.projection(true);
    const { transform, ...pose } = platePose(projection, live);
    if (desk.plate.style.transform !== transform) desk.plate.style.transform = transform;
    return { projection, ...pose, enabled };
  }

  private tick = (now: number) => {
    this.raf = 0;
    const desk = this.desk;
    if (!desk?.stage.w || !desk.stage.h) return;
    const start = performance.now();
    const elapsed = this.last ? now - this.last : 1000 / 60;
    const dt = Math.min(elapsed / 1000, 0.048) * this.timeScale;
    const turnover = this.turnover;
    const movingBefore = this.camera.moving || !this.sheet.settled || this.positions.moving || Boolean(this.ending || turnover);
    if (turnover) {
      // Let the camera start pulling out before the lift. Early faces use
      // that lead-in to unfold, then go straight into the turn.
      const turnDt = this.sheet.movement?.kind === 'turn'
        ? clamp(turnover.elapsed + dt - turnover.lead, 0, dt) : dt;
      turnover.elapsed += dt;
      if (!turnover.repinned && turnover.elapsed >= COMPANION_FADE_OUT) {
        turnover.repinned = true;
        this.updateCompanions();
      }
      this.sheet.step(turnDt, true);
    } else {
      this.sheet.step(dt);
    }
    if (!turnover || turnover.repinned) {
      const targetOrient = turnover
        ? (turnover.toVerso ? 'landscape' : 'portrait')
        : (this.sheet.spun ? 'landscape' : 'portrait');
      const immediateOrient = this.reduced || this.snapOrient || Boolean(turnover && turnover.elapsed < 0.94);
      if (this.positions.orient(targetOrient, immediateOrient)) {
        this.snapOrient = false;
        this.objectFramePending = true;
      }
    }
    if (!this.wasSettled && this.sheet.settled) {
      this.snapOrient = false;
      this.objectFramePending = true;
    }
    this.wasSettled = this.sheet.settled;
    const objectsMoving = this.positions.moving;
    const moved = objectsMoving ? this.positions.step(dt) : undefined;
    const floating = this.lift.target !== 0 || this.lift.moving;
    if (floating) {
      this.lift.step(dt, 0.002);
      this.drift += dt;
    }
    if (turnover) {
      this.frameTurnover(turnover);
      if (turnover.elapsed >= TURNOVER_DURATION && this.sheet.settled) this.turnover = undefined;
    } else {
      this.advanceEnding(dt);
      this.frameCamera();
      if (this.reduced) this.camera.finish();
      this.camera.step(this.ending === 'pull' ? elapsed / 1000 * this.timeScale : dt);
    }
    const pose = this.sheet.frame;
    if (!turnover && !this.inspection && this.sheet.movement) {
      this.camera.keepInView(pose.panels.flatMap(({ top, bottom }) => [...top, ...bottom]), 5);
    }
    const moving = this.camera.moving || !this.sheet.settled || Boolean(this.turnover);
    const turning = Boolean(turnover && this.turnover);
    const objectOpacity = turning ? (turnover!.objectOpacity * (1 - ease(turnover!.elapsed / COMPANION_FADE_OUT))
      + ease((turnover!.elapsed - 0.94) / 0.55)).toFixed(3) : '';
    const objectWillChange = turning && !this.reduced ? 'opacity' : '';
    if (desk.objects.style.willChange !== objectWillChange) desk.objects.style.willChange = objectWillChange;
    if (desk.objects.style.opacity !== objectOpacity) desk.objects.style.opacity = objectOpacity;
    const live = this.camera.projection();
    const plate = this.drawPullBack(desk, live);
    const { projection } = plate;
    const { viewport } = this.camera;
    const cameraKey = `${viewport.w},${viewport.h},${projection.screen.x},${projection.screen.y},${projection.centre.x},${projection.centre.y},${projection.centre.z},${projection.scale},${projection.right.z},${projection.down.z},${plate.enabled}`;
    const light = this.table.light;
    const motion = !plate.enabled && moving && this.timeScale > 0;
    const previous = desk.previous;
    const projectionChanged = !previous || pose !== previous.frame || cameraKey !== previous.camera || motion !== previous.motion;
    if (projectionChanged || this.debug !== previous.debug || (this.debug && light !== previous.light)) {
      desk.paper.draw(pose, projection, viewport, light, motion, this.debug, this.reduced, this.litFace(), !this.turnover, this.flipPaused);
      desk.previous = { frame: pose, camera: cameraKey, light, motion, debug: this.debug };
    } else if (light !== previous.light) {
      // Ink and lamplight change without moving the sheet or its instruments.
      desk.paper.drawShade(pose, projection, viewport, light, !this.turnover);
      previous.light = light;
    }

    // Nothing is drawn in the middle of the object fade. Resume framing
    // before revealing the table, so new instruments still warm in batches.
    const betweenObjectViews = turnover && this.turnover && turnover.elapsed >= COMPANION_FADE_OUT && turnover.elapsed < TABLE_WARM_AT;
    if (betweenObjectViews) {
      this.objectFramePending = true;
    } else if (projectionChanged || floating || this.objectFramePending) {
      this.objectFramePending = false;
      this.placeObjects(projection, moving || plate.enabled, undefined, !plate.enabled && moving && !this.reduced);
    } else if (moved?.size) {
      this.placeObjects(projection, moving || plate.enabled, moved, !plate.enabled && moving && !this.reduced);
    }

    desk.hudProjection = { live, plate };
    if ((!moving && !plate.enabled) || now - this.lastHud >= 80) {
      this.paintHud(desk, live, plate);
      this.lastHud = now;
    }
    if (!this.ending && !this.turnover && this.sheet.settled) this.setReady(pathOf(this.route));

    if (this.lab && movingBefore && this.timeScale > 0) {
      if (this.last) this.deltaSamples.push(elapsed);
      this.workSamples.push(performance.now() - start);
      if (this.deltaSamples.length > 1200) this.deltaSamples.shift();
      if (this.workSamples.length > 1200) this.workSamples.shift();
      this.peakRaster = Math.max(this.peakRaster, desk.paper.rasterMiB);
    }
    if ((moving || objectsMoving || floating || this.ending || this.objectFramePending) && !this.flipPaused && this.timeScale > 0 && !document.hidden) {
      this.last = now;
      this.wake();
    } else {
      this.last = 0;
    }
  };

  /** The lamp: on a face route the face in hand is lit and the rest of the
   *  paper falls back into the table. */
  private litFace(): FaceId | undefined {
    if (this.route.kind !== 'face' || this.ending || this.turnover) return undefined;
    const { side } = cellOf(this.route.face);
    if (side === 'verso' || this.sheet.target.kind === 'packet') return undefined;
    return this.route.face;
  }

  private paintCursorHud(desk: DesktopMount, live: Projection, plate: { x: number; y: number; scale: number }) {
    if (desk.coordinates) {
      const point = this.pointer && live.table(this.pointer);
      writeText(desk.coordinates, point ? `X ${point.x.toFixed(1)}   Y ${point.y.toFixed(1)} mm` : 'X —   Y — mm');
    }
    if (desk.faceCode) {
      const cursor = this.pointer && { x: (this.pointer.x - plate.x) / plate.scale, y: (this.pointer.y - plate.y) / plate.scale };
      const face = (cursor && hitFaces(desk.paper.visible, cursor)?.faceId) ?? routeFace(this.route);
      const verso = this.route.kind === 'table' || this.route.kind === 'verso';
      writeText(desk.faceCode, face ? faceLabel(face, this.lang) :
        verso ? (this.lang === 'es' ? 'Reverso' : 'Verso') : (this.lang === 'es' ? 'Anverso' : 'Recto'));
    }
  }

  private paintHud(desk: DesktopMount, live: Projection, plate: { x: number; y: number; scale: number }) {
    const target = this.sheet.target;
    const format = target.kind === 'spread' ? target.size : target.kind === 'packet' || target.kind === 'focus' ? 'A4' : 'A0';
    if (desk.formatLabel) writeText(desk.formatLabel, format);
    if (desk.app && desk.app.dataset.hojaFormat !== format) desk.app.dataset.hojaFormat = format;
    if (desk.scale) writeText(desk.scale, `1 : ${this.camera.scaleRatio.toFixed(2)}`);
    this.paintCursorHud(desk, live, plate);
    if (desk.ruler && desk.rulerLabel) {
      const length = [100, 50, 30, 20, 10, 5].find((mm) => mm * this.camera.pxPerMm <= 78) ?? 5;
      const scale = `scaleX(${(length * this.camera.pxPerMm / 78).toFixed(4)})`;
      if (desk.ruler.style.transform !== scale) desk.ruler.style.transform = scale;
      writeText(desk.rulerLabel, `${length} mm`);
    }
  }

  private destinationProjection(): Projection | undefined {
    const dest = this.turnover?.framing?.destination;
    if (!dest) return undefined;
    const guide = this.turnoverCamera;
    guide.resize(this.camera.viewport, dest.insets);
    for (const [i, axis] of CAMERA_AXES.entries()) guide[axis].set(dest.axes[i]);
    return guide.projection();
  }

  private placeObjects(projection: Projection, moving: boolean, only?: ReadonlySet<string>, promoteLayer = false) {
    const desk = this.desk!;
    const origin = projection.project(vec());
    const right = projection.project(vec(1));
    const down = projection.project(vec(0, 1));
    const plane = flatMatrix(origin, right, down, MM);
    setTransform(desk.transforms, desk.ink, plane);

    // Changing CSS transform scale on an ancestor of 67 SVGs forces Blink to
    // re-layout ~500 SVG <text> elements every frame. When the full 67-object
    // table is fading out/in during turnover or immersive view, hold its plane
    // at the resting table projection so only GPU opacity animates.
    const flying = clamp(this.lift.value);
    const tableTurnover = Boolean(this.turnover) && !this.pinned;
    const holdFadeOut = tableTurnover && this.turnover!.elapsed < COMPANION_FADE_OUT && desk.instrumentsPlaced;
    const holdImmersive = this.immersive && !this.pinned && desk.instrumentsPlaced;
    const holdPlacement = holdFadeOut || holdImmersive;
    const useDestinationPlane = !this.pinned && !this.exhibit && !this.inspection && !this.dragging && !this.ending && (
      (tableTurnover && this.turnover!.elapsed >= TABLE_WARM_AT)
      || (!this.turnover && !this.immersive && moving && (this.route.kind === 'verso' || this.route.kind === 'table' || this.route.kind === 'recto'))
    );
    const instProjection = useDestinationPlane
      ? (this.destinationProjection() ?? this.camera.projection(true))
      : projection;
    const iOrigin = instProjection === projection ? origin : instProjection.project(vec());
    const iRight = instProjection === projection ? right : instProjection.project(vec(1));
    const iDown = instProjection === projection ? down : instProjection.project(vec(0, 1));
    const mA = (iRight.x - iOrigin.x) / MM;
    const mB = (iRight.y - iOrigin.y) / MM;
    const mC = (iDown.x - iOrigin.x) / MM;
    const mD = (iDown.y - iOrigin.y) / MM;
    const flatUniform = mA > 0 && Math.abs(mA - mD) < 1e-4 && Math.abs(mB) < 1e-4 && Math.abs(mC) < 1e-4;
    const instScale = instProjection.scale / MM;
    const targetScale = Math.exp(this.camera.logScale.target) / MM;
    let focusTargetScale = targetScale;
    if (moving && this.pinned && !this.exhibit && !this.inspection && !this.ending && !this.sheet.settled) {
      const { w, h } = this.camera.viewport;
      const rightInset = Math.max(this.baseInsets.right, this.readingInset);
      const faceFit = Math.min(
        (w - this.baseInsets.left - rightInset - 36) / SHEET.faceW,
        (h - this.baseInsets.top - this.baseInsets.bottom - 36) / SHEET.faceH,
        3.6,
      ) / MM;
      if (faceFit > focusTargetScale) focusTargetScale = faceFit;
    }
    const directTarget = this.pinned || Boolean(this.exhibit) || Boolean(this.inspection);
    // Keep 1–5 focused objects (page companions, exhibit, inspection) on direct
    // target-zoom layers from frame 0 of a glide so WebKit allocates their full
    // Retina backing store immediately instead of waiting ~600–1000 ms for the
    // spring's subpixel tail to settle. Full-table glides/turnovers stay on the
    // single GPU plane transform.
    const usePlaneTransform = holdPlacement
      ? desk.planeMode === 'plane'
      : (flying > 0 || Boolean(this.dragging) || Boolean(this.turnover)
        || (moving && (!directTarget || focusTargetScale < REST_ZOOM_MIN_SCALE))
        || (!moving && !flatUniform));
    const nextPlaneMode: 'plane' | 'direct' = usePlaneTransform ? 'plane' : 'direct';
    const modeChanged = desk.planeMode !== nextPlaneMode;
    if (!holdPlacement) {
      desk.planeMode = nextPlaneMode;
      desk.instrumentsPlaced = true;
      setFlag(desk.instruments, 'data-plane-transform', usePlaneTransform);
      if (usePlaneTransform) {
        const q = (n: number) => n.toFixed(5);
        const instMatrix = `matrix(${q(mA)},${q(mB)},${q(mC)},${q(mD)},${iOrigin.x.toFixed(2)},${iOrigin.y.toFixed(2)})`;
        setTransform(desk.transforms, desk.instruments, instMatrix);
      } else {
        setTransform(desk.transforms, desk.instruments, '');
      }
    }
    const useRestZoom = !usePlaneTransform && instScale >= REST_ZOOM_MIN_SCALE;
    const restZoom = useRestZoom ? Number(instScale.toFixed(5)) : 1;
    const targetZoom = Number(Math.max(focusTargetScale, instScale).toFixed(5));
    const filter = modeChanged ? undefined : only;
    let instMoving = usePlaneTransform && promoteLayer && !holdPlacement && !useDestinationPlane;
    if (instMoving) {
      // Re-raster the instruments plane once when enlarged sharply during a
      // glide (e.g. /abierta → face or face → exhibit), mirroring DesktopDrawing.
      if (desk.instLayered && instScale > desk.instLayerScale * 1.6) {
        instMoving = false;
        desk.instLayered = false;
        desk.instLayerScale = 0;
      } else if (!desk.instLayered) {
        desk.instLayered = true;
        desk.instLayerScale = instScale;
      }
    } else if (desk.instLayered) {
      desk.instLayered = false;
      desk.instLayerScale = 0;
    }
    setFlag(desk.instruments, 'data-moving', instMoving);
    setFlag(desk.instruments, 'data-raised-layer', this.pinned || Boolean(this.dragging || this.exhibit || this.inspection));

    const scaleAt = CAMERA_AXES.indexOf('logScale');
    const destinationPxPerMm = this.turnover?.framing
      ? Math.exp(this.turnover.framing.destination.axes[scaleAt])
      : instProjection.scale;
    const zoom = Math.max(0.25, Math.ceil(destinationPxPerMm * 4) / 4);
    const raisedCanvasZoom = Math.max(0.25, Math.ceil(Math.max(destinationPxPerMm, Math.exp(this.camera.logScale.target)) * 4) / 4);
    const settle = (this.route.kind === 'table' || this.route.kind === 'verso' || this.route.kind === 'recto') && !this.ending;
    // On a turnover, prepare newly framed instruments in small batches
    // while the table plane is still transparent.
    const preparingTable = this.turnover && this.turnover.elapsed >= TABLE_WARM_AT;
    const sheetBusy = !this.sheet.settled && !preparingTable;
    // Only stagger newly exposed subtrees behind an opaque wipe. Preserve
    // the single, simultaneous reveal when leaving an exhibit or poster.
    const batchReveal = this.flipPaused && isCurtainCovered() && settle && !this.exhibit && !only;
    if (batchReveal) this.coveredReveals.clear();
    let revealBudget = batchReveal ? 0 : this.reduced || this.snapReveal || only ? Infinity : 12;
    this.snapReveal = false;
    // Also stagger waking and pausing ambient instruments so starting or
    // landing a turnover never triggers 67 React updates in one frame.
    // While a GPU wipe is animating, keep simulations quiet until it lands.
    let wakeBudget = this.flipPaused ? 0 : (this.reduced || moving ? Infinity : 6);
    let sleepBudget = this.reduced || !moving ? Infinity : 6;
    const exhibitZoom = this.exhibit
      ? Math.max(0.25, Math.ceil(Math.exp(this.camera.logScale.target) * EXHIBIT_RASTER_POWER * 4) / 4)
      : zoom;
    let sheetBox: Rect | undefined;
    for (const face of desk.paper.visible) {
      sheetBox = sheetBox ? union(sheetBox, face.bounds) : face.bounds;
    }
    const ox = iOrigin.x;
    const oy = iOrigin.y;
    const pAx = mA * MM;
    const pAy = mB * MM;
    const pCx = mC * MM;
    const pCy = mD * MM;
    const affineBounds = (rx: number, ry: number, rw: number, rh: number): Rect => {
      const x00 = ox + rx * pAx + ry * pCx;
      const y00 = oy + rx * pAy + ry * pCy;
      const dx1 = rw * pAx;
      const dy1 = rw * pAy;
      const dx2 = rh * pCx;
      const dy2 = rh * pCy;
      const minX = x00 + (dx1 < 0 ? dx1 : 0) + (dx2 < 0 ? dx2 : 0);
      const maxX = x00 + (dx1 > 0 ? dx1 : 0) + (dx2 > 0 ? dx2 : 0);
      const minY = y00 + (dy1 < 0 ? dy1 : 0) + (dy2 < 0 ? dy2 : 0);
      const maxY = y00 + (dy1 > 0 ? dy1 : 0) + (dy2 > 0 ? dy2 : 0);
      return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
    };
    for (const [i, { meta }] of this.objects.entries()) {
      if (filter && !filter.has(meta.kind)) continue;
      const el = desk.nodes.get(meta.kind)!;
      const activity = this.activities.get(meta.kind)!;
      const currentActivity = activity.get();
      const companion = this.pins.has(meta.kind);
      const raised = companion || this.inspection?.kind === meta.kind || this.dragging === meta.kind || this.exhibit === meta.kind;
      // Off-screen instruments wait until the sheet lands or the turnover
      // reaches the transparent part of the table fade.
      const wasOffscreen = el.hasAttribute('data-offscreen');
      if (this.hiddenObject(meta.kind) || (sheetBusy && !raised && wasOffscreen)) {
        // Fast skip for already-hidden offscreen instruments on face routes.
        if (wasOffscreen && !currentActivity.visible && !el.hasAttribute('data-companion')
          && (holdPlacement || (!desk.transforms.get(el) && !desk.zooms.get(el)))) {
          continue;
        }
        if (!wasOffscreen) el.toggleAttribute('data-offscreen', true);
        if (el.hasAttribute('data-companion')) el.toggleAttribute('data-companion', false);
        if (!holdPlacement) {
          setZoom(desk.zooms, el, '');
          desk.zoomValues.delete(el);
          setFlag(el, 'data-zoomed', false);
          setTransform(desk.transforms, el, '');
        }
        // Defer React inert/activity updates while a GPU wipe snapshot is
        // being captured so hiding 65 objects doesn't stall the transition.
        if (currentActivity.visible && !this.flipPaused) activity.set({ ...currentActivity, visible: false, active: false });
        continue;
      }
      setFlag(el, 'data-companion', companion);
      const rect = this.objectRect(meta.kind)!;
      const phase = flying ? i * 2.39996 + this.drift * 1.25 : 0;
      const h = flying ? flying * (9 + 4 * Math.sin(phase)) : 0;
      const x = flying ? rect.x + 8 * flying * Math.cos(phase) : rect.x;
      const y = flying ? rect.y + 6 * flying * Math.sin(phase * 0.8) - h * 0.34 : rect.y;
      const detail = this.inspection?.kind === meta.kind ? this.inspection.box : undefined;
      const fx = detail ? x + detail.x : x;
      const fy = detail ? y + detail.y : y;
      const fw = detail ? detail.w : rect.w;
      const fh = detail ? detail.h : rect.h;
      let screen: Rect;
      let caption: Rect;
      let shape: Quad<Vec3> | undefined;
      if (flying) {
        shape = rectQuad({ x: fx, y: fy, w: fw, h: fh }).map((p) => instProjection.project(vec(p.x, p.y, h))) as Quad<Vec3>;
        screen = bounds(shape);
        caption = bounds(rectQuad({ x, y, w: Math.max(40, rect.w), h: rect.h + 17 })
          .map((p) => instProjection.project(vec(p.x, p.y, h))));
      } else {
        screen = affineBounds(fx, fy, fw, fh);
        caption = affineBounds(x, y, Math.max(40, rect.w), rect.h + 17);
      }
      const painted = union(screen, caption);
      const cropped = (!raised || (companion && !this.exhibit)) && !settle && (
        painted.y < desk.stage.y + 4 || painted.y + painted.h > desk.stage.y + desk.stage.h - 4
        || painted.x < 4 || painted.x + painted.w > desk.stage.w - 4
        || desk.corners.some((corner) => overlaps(painted, corner, 5))
        || (desk.dock ? overlaps(painted, desk.dock, 5) : false)
      );
      const inView = !cropped && overlaps(desk.stage, painted);
      const alreadyWarm = el.hasAttribute('data-warm') || Boolean(currentActivity.warm);
      if (inView && !raised && wasOffscreen && (batchReveal || !alreadyWarm || revealBudget < Infinity)) {
        if (revealBudget <= 0) {
          if (batchReveal) this.coveredReveals.add(meta.kind);
          this.objectFramePending = true;
          continue;
        }
        revealBudget--;
      }
      setFlag(el, 'data-offscreen', !inView);
      if (inView && !el.hasAttribute('data-warm')) el.toggleAttribute('data-warm', true);
      setFlag(el, 'data-raised', raised || this.exhibit === meta.kind);
      setFlag(el, 'data-exhibited', this.exhibit === meta.kind);
      // A closed object's own controls stay out of the tab order until it is
      // brought close; the tile itself is the keyboard's way in.
      const inner = el.firstElementChild as HTMLElement | null;
      const pickable = el.hasAttribute('data-pickable');
      if (inner && pickable && !this.flipPaused) {
        const nextInert = this.exhibit !== meta.kind;
        if (inner.inert !== nextInert) inner.inert = nextInert;
      }
      if (this.exhibit === meta.kind && el.tabIndex === 0) el.tabIndex = -1;
      else if (this.exhibit !== meta.kind && pickable && el.tabIndex !== 0) el.tabIndex = 0;
      setFlag(el, 'data-receded', Boolean(this.exhibit) && this.exhibit !== meta.kind);
      if (!inView) {
        if (!holdPlacement && !(moving && raised)) {
          setZoom(desk.zooms, el, '');
          desk.zoomValues.delete(el);
          setFlag(el, 'data-zoomed', false);
          setTransform(desk.transforms, el, '');
        }
        if (currentActivity.visible) activity.set({ ...currentActivity, visible: false, active: false });
        continue;
      }

      const local = flying ? projection.table(projection.project(vec(x, y, h))) : { x, y };
      if (!holdPlacement) {
        if (usePlaneTransform) {
          const turn = flying ? ` rotate(${(flying * 0.052 * Math.cos(phase * 1.17)).toFixed(4)}rad)` : '';
          const transform = flying || this.dragging === meta.kind
            ? `translate3d(${(local.x * MM).toFixed(2)}px,${(local.y * MM).toFixed(2)}px,0)${turn}`
            : `translate(${(local.x * MM).toFixed(2)}px,${(local.y * MM).toFixed(2)}px)`;
          setZoom(desk.zooms, el, '');
          desk.zoomValues.delete(el);
          setFlag(el, 'data-zoomed', false);
          setTransform(desk.transforms, el, transform);
        } else {
          const sx = iOrigin.x + (local.x * mA + local.y * mC) * MM;
          const sy = iOrigin.y + (local.x * mB + local.y * mD) * MM;
          const zoomDuringMotion = this.exhibit ? this.exhibit === meta.kind : raised;
          const shouldZoom = moving
            ? (zoomDuringMotion && targetZoom >= REST_ZOOM_MIN_SCALE)
            : useRestZoom;
          if (shouldZoom) {
            const prevZoom = desk.zoomValues.get(el) ?? 0;
            // During a glide, jump zoom up immediately to the destination scale
            // (so the full Retina backing store is ready on frame 0), ignore
            // minor mid-glide target jitter (< 8%), and keep a larger zoom while
            // shrinking back down; normalize on settle. Keep `will-change` off
            // the object itself so Blink never locks a low-res snapshot at the
            // initial matrix(< 1) scale.
            const z = moving
              ? (prevZoom > 0 && targetZoom <= prevZoom * 1.08 ? prevZoom : targetZoom)
              : restZoom;
            desk.zoomValues.set(el, z);
            setZoom(desk.zooms, el, String(z));
            setFlag(el, 'data-zoomed', true);
            const unitScale = flatUniform && Math.abs(mA - z) < 1e-4;
            const transform = unitScale
              ? `translate(${(sx / z).toFixed(4)}px,${(sy / z).toFixed(4)}px)`
              : `matrix(${(mA / z).toFixed(6)},${(mB / z).toFixed(6)},${(mC / z).toFixed(6)},${(mD / z).toFixed(6)},${(sx / z).toFixed(4)},${(sy / z).toFixed(4)})`;
            setTransform(desk.transforms, el, transform);
          } else {
            desk.zoomValues.delete(el);
            setZoom(desk.zooms, el, '');
            setFlag(el, 'data-zoomed', false);
            setTransform(desk.transforms, el, `matrix(${mA.toFixed(5)},${mB.toFixed(5)},${mC.toFixed(5)},${mD.toFixed(5)},${sx.toFixed(2)},${sy.toFixed(2)})`);
          }
        }
      }
      setFlag(el, 'data-floating', flying > 0);
      if (flying) {
        const shadow = shadowOffset(h);
        el.style.setProperty('--float-shadow', `${shadow.dx * MM}px ${shadow.dy * MM}px ${shadow.blur * MM}px`);
      }

      const covered = !raised && Boolean(sheetBox && overlaps(screen, sheetBox)) && desk.paper.visible.some((face) => {
        if (!overlaps(screen, face.bounds)) return false;
        shape ??= rectQuad({ x: fx, y: fy, w: fw, h: fh }).map((p) => instProjection.project(vec(p.x, p.y, h))) as Quad<Vec3>;
        return area(intersection(winding(shape), face.polygon)) > 1e-6;
      });
      const visible = !covered;
      // The poster-only view fades the instruments out. Keep the last print
      // during its glide and avoid waking or rerasterizing it behind the poster.
      const wantActive = visible && !this.immersive && !document.hidden && (!moving || raised)
        && (!this.loupeActive || this.loupeNear.has(meta.kind));
      const isExhibited = this.exhibit === meta.kind;
      const objectZoom = raised ? raisedCanvasZoom : zoom;
      const wantPxPerMm = isExhibited
        ? exhibitZoom
        : !currentActivity.visible
          ? (this.lensObjects.has(meta.kind) ? this.canvasScale(LENS_RASTER_POWER) : objectZoom)
          : (moving || this.immersive
            ? (raised && !this.immersive && objectZoom > currentActivity.pxPerMm ? objectZoom : currentActivity.pxPerMm)
            : this.lensObjects.has(meta.kind) ? this.canvasScale(LENS_RASTER_POWER) : objectZoom);
      const needsWake = (wantActive && !currentActivity.active)
        || ((wantPxPerMm !== currentActivity.pxPerMm || this.dpr !== currentActivity.dpr) && currentActivity.visible);
      const needsSleep = !wantActive && currentActivity.active && visible === currentActivity.visible;
      if (this.flipPaused) {
        this.objectFramePending = true;
        // Commit visibility & exact resting canvas resolution while hidden
        // behind the opaque wipe sheet (keeping ambient animations paused until
        // the sheet exits so zero double-rasterization occurs after reveal).
        if ((!currentActivity.warm && visible !== currentActivity.visible)
          || (visible && (currentActivity.pxPerMm !== wantPxPerMm || currentActivity.dpr !== this.dpr))) {
          activity.set({ ...currentActivity, visible, active: false, pxPerMm: wantPxPerMm, dpr: this.dpr });
        }
        continue;
      }
      if (needsWake && !raised && wakeBudget <= 0) {
        this.objectFramePending = true;
        if (visible !== currentActivity.visible) activity.set({ ...currentActivity, visible });
        continue;
      }
      if (needsSleep && !raised && sleepBudget <= 0) {
        this.objectFramePending = true;
        continue;
      }
      if (needsWake && !raised) wakeBudget--;
      if (needsSleep && !raised) sleepBudget--;
      activity.set({ active: wantActive, visible, pxPerMm: wantPxPerMm, dpr: this.dpr });
    }
  }

  connect(root: HTMLElement, select: (face: FaceId) => void, step: (direction: 1 | -1) => void, reduced: boolean) {
    this.reduced = reduced;
    if (reduced) this.sheet.finish();
    const chrome = readChrome(root);
    const desk: DesktopMount = this.desk = {
      app: root.parentElement,
      paper: new DesktopDrawing(root),
      instLayered: false,
      instLayerScale: 0,
      plate: root.querySelector<HTMLElement>('.hoja-scene-plate')!,
      ink: root.querySelector<HTMLElement>('.hoja-table-ink')!,
      objects: root.querySelector<HTMLElement>('.hoja-table-plane')!,
      instruments: root.querySelector<HTMLElement>('.hoja-table-instruments')!,
      nodes: new Map([...root.querySelectorAll<HTMLElement>('[data-table-object]')].map((node) => [node.dataset.tableObject!, node])),
      transforms: new WeakMap(),
      zooms: new WeakMap(),
      zoomValues: new WeakMap(),
      instrumentsPlaced: false,
      planeMode: undefined,
      stage: { x: 0, y: 0, w: 0, h: 0 },
      corners: [] as Rect[],
      formatLabel: root.parentElement?.querySelector('[data-hoja-format-label]') as HTMLElement | null,
      scale: root.parentElement?.querySelector('[data-hoja-scale]') as HTMLElement | null,
      faceCode: root.parentElement?.querySelector('[data-hoja-face-code]') as HTMLElement | null,
      coordinates: root.parentElement?.querySelector('[data-hoja-coordinates]') as HTMLElement | null,
      ruler: root.parentElement?.querySelector('[data-hoja-ruler]') as HTMLElement | null,
      rulerLabel: root.parentElement?.querySelector('[data-hoja-ruler-label]') as HTMLElement | null,
    };
    this.phoneView = undefined;
    this.objectFramePending = true;
    const resize = () => {
      if (this.turnover) this.turnover.framing = undefined;
      const { w, h, insets, stage, corners, dock } = chrome.measure();
      if (!w || !h) return;
      desk.stage = stage;
      desk.corners = corners;
      desk.dock = dock;
      this.layoutVersion++;
      this.framingKey = '';
      const first = !initialized;
      const dpr = window.devicePixelRatio || 1;
      const dprChanged = dpr !== this.dpr;
      if (first || w !== this.camera.viewport.w || h !== this.camera.viewport.h || dprChanged) {
        this.dpr = dpr;
        desk.paper.resize({ w, h });
        if (dprChanged) desk.previous = undefined;
      }
      this.baseInsets = insets;
      this.camera.resize({ w, h }, this.turnover && !first ? this.camera.insets : insets);
      if (first) {
        this.frameCamera();
        this.camera.finish();
        if (!this.reduced && !this.ready && this.route.kind === 'packet' && !this.sheet.settled) {
          this.camera.logScale.value -= 0.14;
          this.camera.pitch.value = 0.075;
        }
      }
      initialized = true;
      this.objectFramePending = true;
      this.wake();
    };
    let initialized = false;
    this.remeasure = resize;
    // The initial ResizeObserver delivery measures the committed desk after
    // layout. Doing it in React's layout effect flushes the entire desk twice.
    const observer = new ResizeObserver(resize);
    observer.observe(root);
    chrome.elements.forEach((node) => observer.observe(node));

    const details = new MutationObserver((changes) => {
      for (const { target } of changes) {
        if (!(target instanceof HTMLElement)) continue;
        const tile = target.closest<HTMLElement>('[data-table-object]');
        if (!tile) continue;
        const kind = tile.dataset.tableObject!;
        const box = objectDetail(tile);
        if (box) {
          this.inspection = { kind, box };
        } else if (this.inspection?.kind === kind) {
          this.inspection = undefined;
        }
      }
      this.objectFramePending = true;
      this.wake();
    });
    details.observe(desk.instruments, { attributes: true, subtree: true, attributeFilter: [DETAIL_ATTRIBUTE] });
    const disconnect = this.bindInput(root, select, step);
    const visibility = () => {
      this.objectFramePending = true;
      this.wake();
    };
    document.addEventListener('visibilitychange', visibility);
    let dprQuery: MediaQueryList | undefined;
    const onDprChange = () => {
      watchDpr();
      const nextDpr = window.devicePixelRatio || 1;
      if (nextDpr === this.dpr) return;
      this.dpr = nextDpr;
      if (desk.stage.w && desk.stage.h) {
        desk.paper.resize(this.camera.viewport);
        desk.previous = undefined;
      }
      this.objectFramePending = true;
      this.wake();
    };
    const watchDpr = () => {
      dprQuery?.removeEventListener('change', onDprChange);
      if (typeof window.matchMedia !== 'function') return;
      dprQuery = window.matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`);
      dprQuery.addEventListener('change', onDprChange, { once: true });
    };
    watchDpr();
    const unsubscribe = this.table.on('light', this.wake);
    return () => {
      observer.disconnect();
      details.disconnect();
      disconnect();
      unsubscribe();
      document.removeEventListener('visibilitychange', visibility);
      dprQuery?.removeEventListener('change', onDprChange);
      if (this.raf) cancelAnimationFrame(this.raf);
      desk.paper.dispose();
      this.raf = 0;
      this.last = 0;
      this.desk = undefined;
      this.remeasure = undefined;
    };
  }

  private bindInput(root: HTMLElement, select: (face: FaceId) => void, step: (direction: 1 | -1) => void) {
    let gesture: PointerGesture | undefined;
    let cursorFrame = 0;
    let hudPaintedAt = -Infinity;
    // When the desk is at rest, pointer travel only changes the HUD. Reuse
    // the last projection instead of waking the camera and folding engine.
    const paintCursor = (now: number) => {
      cursorFrame = 0;
      if (this.raf) return;
      const desk = this.desk;
      if (!desk?.hudProjection) return;
      // The face readout needs hit-testing and can change the DOM text. Skip
      // while the loupe is sweeping fast and pace slowly while inspecting.
      if (desk.app?.hasAttribute('data-loupe-fast')) return;
      if (desk.app?.hasAttribute('data-loupe') && now - hudPaintedAt < 1000 / 15 - 1) {
        cursorFrame = requestAnimationFrame(paintCursor);
        return;
      }
      hudPaintedAt = now;
      this.paintCursorHud(desk, desk.hudProjection.live, desk.hudProjection.plate);
    };
    const updateCursor = () => {
      if (this.raf || cursorFrame) return;
      cursorFrame = requestAnimationFrame(paintCursor);
    };
    const interactive = 'button, a, input, select, textarea, label, [contenteditable], [data-object], [data-native-scroll], [data-nodrag]';
    const at = (event: MouseEvent): Vec2 => ({ x: event.clientX, y: event.clientY });
    const nativeScroll = (target: Element | null) => {
      if (target?.closest('[data-native-scroll], [data-object]')) return true;
      for (let el = target; el && el !== root; el = el.parentElement) {
        if (el.scrollHeight > el.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(el).overflowY)) return true;
      }
      return false;
    };
    // The camera is directed: there is no free zoom or pan. One wheel or
    // trackpad gesture turns one page. A gesture ends after a short silence,
    // which also swallows the inertia tail of a trackpad flick.
    let travel = 0;
    let latched = false;
    let latchedTarget: EventTarget | null = null;
    let quiet = 0;
    const wheel = (event: WheelEvent) => {
      if (latched && event.target === latchedTarget) {
        event.preventDefault();
        window.clearTimeout(quiet);
        quiet = window.setTimeout(() => { travel = 0; latched = false; latchedTarget = null; }, 220);
        return;
      }
      if (nativeScroll(event.target as Element | null)) return;
      event.preventDefault();
      window.clearTimeout(quiet);
      quiet = window.setTimeout(() => { travel = 0; latched = false; latchedTarget = null; }, 220);
      if (latched || event.ctrlKey) return;
      const unit = event.deltaMode === 1 ? 17 : event.deltaMode === 2 ? 300 : 1;
      travel += (Math.abs(event.deltaY) >= Math.abs(event.deltaX) ? event.deltaY : event.deltaX) * unit;
      if (Math.abs(travel) < 42) return;
      latched = true;
      latchedTarget = event.target;
      step(travel > 0 ? 1 : -1);
    };
    const down = (event: PointerEvent) => {
      if (event.button !== 0) return;
      const point = at(event);
      const target = event.target as Element;
      const handle = target.closest<HTMLElement>('[data-object-grab]');
      if (!handle && target.closest(interactive)) return;
      const kind = handle?.dataset.objectGrab;
      const origin = kind ? this.positions.rect(kind) : undefined;
      gesture = { pointer: event.pointerId, at: point, start: point, dragging: false, kind, origin };
    };
    const move = (event: PointerEvent) => {
      const point = at(event);
      this.pointer = point;
      updateCursor();
      if (!gesture || event.pointerId !== gesture.pointer) return;
      const { start, kind, origin } = gesture;
      if (!gesture.dragging && Math.hypot(point.x - start.x, point.y - start.y) > 4) {
        gesture.dragging = true;
        this.dragging = kind;
        this.objectFramePending = true;
        this.wake();
        root.setPointerCapture(event.pointerId);
        if (kind) root.toggleAttribute('data-dragging', true);
      }
      if (!gesture.dragging || !kind || !origin) return;
      const projection = this.camera.projection();
      const from = projection.table(start);
      const to = projection.table(point);
      this.positions.move(kind, { x: origin.x + to.x - from.x, y: origin.y + to.y - from.y });
      this.wake();
      gesture.at = point;
    };
    const up = (event: PointerEvent) => {
      if (!gesture || gesture.pointer !== event.pointerId) return;
      const { dragging, kind } = gesture;
      gesture = undefined;
      this.dragging = undefined;
      this.objectFramePending = true;
      root.removeAttribute('data-dragging');
      if (kind) {
        if (dragging) this.positions.drop(kind);
      } else if (!dragging && event.type === 'pointerup' && !this.routeHasReader()) {
        const pick = this.sheet.pick(event.clientX, event.clientY);
        if ('faceId' in pick) select(pick.faceId);
      }
      this.wake();
    };
    const leave = () => { this.pointer = undefined; updateCursor(); };
    const objectKey = (event: KeyboardEvent) => {
      const kind = (event.target as HTMLElement).closest<HTMLElement>('[data-object-grab]')?.dataset.objectGrab;
      if (!kind) return;
      const p = this.positions.rect(kind);
      const direction = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[event.key];
      if (!p || !direction) return;
      event.preventDefault();
      event.stopPropagation();
      this.positions.move(kind, { x: p.x + direction[0] * TABLE_GRID.step, y: p.y + direction[1] * TABLE_GRID.step });
      this.positions.drop(kind);
      this.wake();
    };
    root.addEventListener('wheel', wheel, { passive: false });
    const stopWheel = () => window.clearTimeout(quiet);
    root.addEventListener('pointerdown', down);
    root.addEventListener('pointermove', move);
    root.addEventListener('pointerup', up);
    root.addEventListener('pointercancel', up);
    root.addEventListener('pointerleave', leave);
    root.addEventListener('keydown', objectKey);
    return () => {
      root.removeEventListener('wheel', wheel);
      cancelAnimationFrame(cursorFrame);
      stopWheel();
      root.removeEventListener('pointerdown', down);
      root.removeEventListener('pointermove', move);
      root.removeEventListener('pointerup', up);
      root.removeEventListener('pointercancel', up);
      root.removeEventListener('pointerleave', leave);
      root.removeEventListener('keydown', objectKey);
    };
  }

  private routeHasReader() { return this.route.kind === 'face' && !!this.route.slug; }
}
