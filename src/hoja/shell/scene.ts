import { Camera, open, Sheet, type Projection, type SheetFrame } from '../engine';
import { area, bounds, intersection, overlaps, rectQuad, union, vec, winding, type Quad, type Vec3 } from '../engine/geometry';
import { hitFaces } from '../engine/projection';
import type { Lang } from '../i18n';
import type { RegisteredObject } from '../objects/registry';
import type { FaceId } from '../sheet/ids';
import { ObjectPositions, tableBounds } from '../table/layout';
import { ObjectActivity } from '../table/ObjectLayer';
import { createTable, type SplatSurface } from '../table/services';
import type { Light, Rect, Vec2 } from '../table/types';
import { MM, TABLE_GRID } from '../tokens';
import { DesktopDrawing, flatMatrix } from './drawing';
import { configuration, faceLabel, pathOf, routeFace, titleOf, type Route } from './routes';

type ShellPointer = Vec2 & { id: number };
type PointerGesture = {
  pointer: number;
  at: Vec2;
  start: Vec2;
  dragging: boolean;
  kind?: string;
  origin?: Vec2;
};

type DesktopMount = {
  plane: HTMLElement;
  nodes: Map<string, HTMLElement>;
  scale: HTMLElement | null;
  faceCode: HTMLElement | null;
  coordinates: HTMLElement | null;
  ruler: HTMLElement | null;
  rulerLabel: HTMLElement | null;
  paper: DesktopDrawing;
  previous?: { frame: SheetFrame; camera: string; light: Light; motion: boolean; debug: boolean };
};

type FrameStats = { median: number; p95: number; max: number };

function statistics(samples: number[]): FrameStats {
  const sorted = [...samples].sort((a, b) => a - b);
  return { median: sorted[Math.floor(sorted.length * 0.5)] ?? 0, p95: sorted[Math.floor(sorted.length * 0.95)] ?? 0, max: sorted.at(-1) ?? 0 };
}

export class Scene {
  readonly camera = new Camera();
  readonly sheet: Sheet;
  readonly positions: ObjectPositions;
  readonly activities: Map<string, ObjectActivity>;
  readonly table;
  private desk: DesktopMount | undefined;
  private route: Route;
  private ending: 'open' | 'flip' | 'pull' | undefined;
  private dwell = 0;
  private mountCount = 0;
  private lang: Lang = 'es';
  private ready = '';
  private readonly watchers = new Set<() => void>();
  private manual = false;
  private reduced = false;
  private debug = false;
  private timeScale = 1;
  private raf = 0;
  private last = 0;
  private pointer: Vec2 | undefined;
  private lastScaleNotice = 0;
  private lastObjectPaint = new Map<string, string>();
  private objectFramePending = false;
  private readonly deltaSamples: number[] = [];
  private readonly workSamples: number[] = [];
  private peakRaster = 0;
  private phoneView: Rect | undefined;

  constructor(readonly objects: readonly RegisteredObject[], initial: Route, private readonly lab: boolean) {
    this.route = initial;
    this.sheet = new Sheet(this.camera, configuration(initial));
    if (initial.kind === 'packet') this.sheet.arrive();
    this.positions = new ObjectPositions(objects.map(({ meta }) => meta));
    this.activities = new Map(objects.map(({ meta }) => [meta.kind, new ObjectActivity()]));
    this.table = createTable({
      resolve: (at) => this.resolve(at),
      snapshot: () => ({
        faces: this.sheet.faceQuads().map((face) => ({ ...face, title: titleOf(face.id, this.lang) })),
        objects: this.objects.map(({ meta }) => ({ kind: meta.kind, rect: this.positions.rect(meta.kind)!, label: meta.name[this.lang] })),
        view: this.phoneView ?? this.camera.view(),
      }),
    }, lab ? 'engine' : 'site');
  }

  private resolve(at: Vec2): SplatSurface {
    const pick = this.sheet.pickTable(at);
    if (pick) return { kind: 'face', id: pick.faceId, at: { x: pick.u, y: pick.v } };
    for (const { meta } of [...this.objects].reverse()) {
      const { x, y, w, h } = this.positions.rect(meta.kind)!;
      if (at.x >= x && at.x <= x + w && at.y >= y && at.y <= y + h) {
        return { kind: 'object', id: meta.kind, at: { x: at.x - x, y: at.y - y } };
      }
    }
    return { kind: 'table', at };
  }

  setLang(lang: Lang) { this.lang = lang; this.wake(); }
  setPhoneView(view?: Rect) { this.phoneView = view; }

  getReady = () => this.ready;
  subscribeReady = (fn: () => void) => {
    this.watchers.add(fn);
    return () => { this.watchers.delete(fn); };
  };

  private setReady(path: string) {
    if (this.ready === path) return;
    this.ready = path;
    for (const fn of this.watchers) fn();
  }

  configure(route: Route, showEnding: boolean, phone: boolean, reduced: boolean) {
    const changed = pathOf(this.route) !== pathOf(route);
    const initial = this.ready === '' && !changed && !showEnding;
    const sameFace = routeFace(this.route) === routeFace(route) && this.route.kind === route.kind;
    this.reduced = reduced;
    this.route = route;
    if (changed || showEnding) {
      if (!sameFace) this.manual = false;
      this.ending = showEnding && !phone && !reduced ? 'open' : undefined;
      this.dwell = 0;
      this.sheet.setTarget(this.ending ? open('recto') : configuration(route));
    }
    if (phone || reduced) {
      this.sheet.finish();
      this.ending = undefined;
      this.sheet.setTarget(configuration(route));
      this.sheet.finish();
      this.setReady(pathOf(route));
    } else if (!initial && !this.sheet.settled && !sameFace) {
      this.setReady('');
    }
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
    this.manual = false;
    this.wake();
  };

  reframe = () => {
    this.manual = false;
    this.wake();
  };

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
    this.dwell += dt;
    if (this.ending === 'open' && this.dwell > 0.42) {
      this.ending = 'flip';
      this.dwell = 0;
      this.sheet.setTarget(open('verso'));
    } else if (this.ending === 'flip' && this.dwell > 0.58) {
      this.ending = 'pull';
      this.dwell = 0;
    } else if (this.ending === 'pull' && !this.camera.moving) {
      this.ending = undefined;
    }
  }

  private frameCamera() {
    const moving = !this.sheet.settled;
    const { height, bounds: current } = this.sheet.frame;
    const arc = this.sheet.movement;
    const above = arc ? Math.sin(arc.angle) : 0.16;
    const tabletop = this.route.kind === 'table' && (!this.ending || this.ending === 'pull');
    const frame = tabletop ? tableBounds(this.positions.layout)
      : moving ? union(this.sheet.sweptBounds, current) : current;
    this.camera.frame(frame, {
      height: moving ? height * 0.64 : height / 2,
      margin: tabletop ? 15 : 27,
      zoom: 3.6,
      pitch: moving ? 0.06 + 0.11 * above : 0,
      lean: moving ? (arc?.axis === 'y' ? -0.12 - 0.075 * above : -0.04) : 0,
    });
  }

  private tick = (now: number) => {
    this.raf = 0;
    const desk = this.desk;
    if (!desk) return;
    const start = performance.now();
    const elapsed = this.last ? now - this.last : 1000 / 60;
    const dt = Math.min(elapsed / 1000, 0.048) * this.timeScale;
    const movingBefore = this.camera.moving || !this.sheet.settled || this.positions.moving || Boolean(this.ending);
    this.sheet.step(dt);
    this.positions.step(dt);
    this.advanceEnding(dt);
    if (!this.manual) this.frameCamera();
    if (this.reduced) this.camera.finish();
    this.camera.step(dt);
    const moving = this.camera.moving || !this.sheet.settled;
    const projection = this.camera.projection();
    const { viewport } = this.camera;
    const pose = this.sheet.frame;
    const cameraKey = `${viewport.w},${viewport.h},${this.camera.x.value},${this.camera.y.value},${this.camera.z.value},${this.camera.pxPerMm},${this.camera.pitch.value},${this.camera.lean.value}`;
    const light = this.table.light;
    const motion = moving && this.timeScale > 0;
    const previous = desk.previous;
    if (pose !== previous?.frame || cameraKey !== previous.camera || light !== previous.light || motion !== previous.motion || this.debug !== previous.debug) {
      desk.paper.draw(pose, projection, viewport, light, motion, this.debug);
      desk.previous = { frame: pose, camera: cameraKey, light, motion, debug: this.debug };
    }

    const at = projection.project(vec());
    const m = flatMatrix(at, projection.project(vec(1)), projection.project(vec(0, 1)), MM);
    if (desk.plane.style.transform !== m) desk.plane.style.transform = m;
    if (desk.previous !== previous || this.positions.moving || this.objectFramePending) {
      this.placeObjects(projection, now, moving);
      this.objectFramePending = this.positions.moving;
    }

    if (desk.scale) desk.scale.textContent = `1 : ${this.camera.scaleRatio.toFixed(2)}`;
    if (desk.coordinates) {
      const point = this.pointer && projection.table(this.pointer);
      desk.coordinates.textContent = point ? `X ${point.x.toFixed(1)}   Y ${point.y.toFixed(1)} mm` : 'X —   Y — mm';
    }
    if (desk.faceCode) {
      const face = (this.pointer && hitFaces(desk.paper.visible, this.pointer)?.faceId) ?? routeFace(this.route);
      const verso = this.route.kind === 'table' || this.route.kind === 'verso';
      desk.faceCode.textContent = face ? faceLabel(face, this.lang) :
        verso ? (this.lang === 'es' ? 'Reverso' : 'Verso') : (this.lang === 'es' ? 'Anverso' : 'Recto');
    }
    if (desk.ruler && desk.rulerLabel) {
      const length = this.camera.pxPerMm > 1.6 ? 30 : this.camera.pxPerMm > 0.8 ? 50 : 100;
      desk.ruler.style.width = `${length * this.camera.pxPerMm}px`;
      desk.rulerLabel.textContent = `${length} mm`;
    }
    if (!this.ending && this.sheet.settled) this.setReady(pathOf(this.route));

    if (this.lab && movingBefore && this.timeScale > 0) {
      if (this.last) this.deltaSamples.push(elapsed);
      this.workSamples.push(performance.now() - start);
      if (this.deltaSamples.length > 1200) this.deltaSamples.shift();
      if (this.workSamples.length > 1200) this.workSamples.shift();
      this.peakRaster = Math.max(this.peakRaster, desk.paper.rasterMiB);
    }
    if ((moving || this.positions.moving || this.ending) && this.timeScale > 0) {
      this.last = now;
      this.wake();
    } else {
      this.last = 0;
    }
  };

  private placeObjects(projection: Projection, now: number, moving: boolean) {
    if (!this.desk || !this.objects.length) return;
    const viewport = { x: 0, y: 0, ...this.camera.viewport };
    const view = rectQuad(viewport);
    const mayUpdateScale = !moving || now - this.lastScaleNotice >= 100;
    if (mayUpdateScale) this.lastScaleNotice = now;
    const zoom = moving ? Math.round(this.camera.pxPerMm * 16) / 16 : this.camera.pxPerMm;
    for (const { meta } of this.objects) {
      const rect = this.positions.rect(meta.kind)!;
      const el = this.desk.nodes.get(meta.kind)!;
      const transform = `translate(${(rect.x * MM).toFixed(3)}px,${(rect.y * MM).toFixed(3)}px)`;
      if (this.lastObjectPaint.get(meta.kind) !== transform) {
        el.style.transform = transform;
        this.lastObjectPaint.set(meta.kind, transform);
      }
      const shape = winding(rectQuad(rect).map(({ x, y }) => projection.project(vec(x, y))) as Quad<Vec3>);
      const screen = bounds(shape);
      const inView = !document.hidden && overlaps(viewport, screen) && area(intersection(shape, view)) > 1e-6;
      const uncovered = inView && !this.desk.paper.visible.some((face) =>
        overlaps(screen, face.bounds) && area(intersection(shape, face.polygon)) > 1e-6);
      el.toggleAttribute('data-offscreen', !inView);
      if (!inView && this.activities.get(meta.kind)!.get().active === false) continue;
      el.style.setProperty('--object-grab-scale', String(MM / this.camera.pxPerMm));
      const activity = this.activities.get(meta.kind)!;
      activity.set({ active: uncovered, pxPerMm: mayUpdateScale ? zoom : activity.get().pxPerMm });
    }
  }

  connect(root: HTMLElement, select: (face: FaceId) => void) {
    this.desk = {
      paper: new DesktopDrawing(root),
      plane: root.querySelector('[data-table-plane]')!,
      nodes: new Map([...root.querySelectorAll<HTMLElement>('[data-table-object]')].map((node) => [node.dataset.tableObject!, node])),
      scale: root.parentElement?.querySelector('[data-hoja-scale]') ?? null,
      faceCode: root.parentElement?.querySelector('[data-hoja-face-code]') ?? null,
      coordinates: root.parentElement?.querySelector('[data-hoja-coordinates]') ?? null,
      ruler: root.parentElement?.querySelector('[data-hoja-ruler]') ?? null,
      rulerLabel: root.parentElement?.querySelector('[data-hoja-ruler-label]') ?? null,
    };
    this.phoneView = undefined;
    this.lastObjectPaint.clear();
    this.objectFramePending = true;
    const resize = () => {
      const w = root.clientWidth;
      const h = root.clientHeight;
      if (!w || !h || !this.desk) return;
      if (w === this.camera.viewport.w && h === this.camera.viewport.h && initialized) return;
      this.camera.resize({ w, h }, {
        left: w > 1040 ? 205 : 58, right: w > 1040 ? 139 : 50, top: h > 700 ? 93 : 76, bottom: h > 700 ? 118 : 102,
      });
      this.desk.paper.resize({ w, h });
      if (!initialized) {
        this.frameCamera();
        this.camera.finish();
        if (!this.reduced && this.mountCount === 0 && this.route.kind === 'packet') {
          this.camera.logScale.value -= 0.09;
          this.camera.pitch.value = 0.09;
        }
      }
      initialized = true;
      this.wake();
    };
    let initialized = false;
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(root);
    this.mountCount++;
    const disconnect = this.bindInput(root, select);
    const visibility = () => {
      this.objectFramePending = true;
      this.wake();
    };
    document.addEventListener('visibilitychange', visibility);
    const unsubscribe = this.table.on('light', this.wake);
    return () => {
      observer.disconnect();
      disconnect();
      unsubscribe();
      document.removeEventListener('visibilitychange', visibility);
      if (this.raf) cancelAnimationFrame(this.raf);
      this.raf = 0;
      this.last = 0;
      this.desk = undefined;
    };
  }

  private bindInput(root: HTMLElement, select: (face: FaceId) => void) {
    const pointers = new Map<number, ShellPointer>();
    let gesture: PointerGesture | undefined;
    let pinching = false;
    let pinchDistance = 0;
    const interactive = 'button, a, input, select, textarea, label, [contenteditable], [data-object], [data-native-scroll], [data-nodrag]';
    const at = (event: MouseEvent): Vec2 => ({ x: event.clientX, y: event.clientY });
    const nativeScroll = (target: Element | null) => {
      for (let el = target; el && el !== root; el = el.parentElement) {
        if (el.closest('[data-native-scroll], [data-object]')) return true;
        if (el.scrollHeight > el.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(el).overflowY)) return true;
      }
      return false;
    };
    const manual = () => {
      this.manual = true;
      this.wake();
    };
    const distance = () => {
      const [a, b] = [...pointers.values()];
      return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
    };
    const wheel = (event: WheelEvent) => {
      if (nativeScroll(event.target as Element | null)) return;
      event.preventDefault();
      manual();
      const delta = event.deltaY * (event.deltaMode === 1 ? 17 : event.deltaMode === 2 ? 300 : 1);
      this.camera.zoomAt(at(event), Math.exp(-Math.max(-300, Math.min(300, delta)) * (event.ctrlKey ? 0.006 : 0.0015)));
    };
    const down = (event: PointerEvent) => {
      if (event.button !== 0) return;
      const point = at(event);
      const target = event.target as Element;
      const handle = target.closest<HTMLElement>('[data-object-grab]');
      if (!handle && target.closest(interactive)) return;
      pointers.set(event.pointerId, { ...point, id: event.pointerId });
      if (pointers.size === 2) {
        if (gesture?.kind) this.positions.drop(gesture.kind);
        gesture = undefined;
        pinching = true;
        pinchDistance = distance();
        for (const id of pointers.keys()) root.setPointerCapture(id);
      } else {
        const kind = handle?.dataset.objectGrab;
        const origin = kind ? this.positions.rect(kind) : undefined;
        gesture = { pointer: event.pointerId, at: point, start: point, dragging: false, kind, origin };
      }
    };
    const move = (event: PointerEvent) => {
      const point = at(event);
      this.pointer = point;
      this.wake();
      if (pointers.has(event.pointerId)) pointers.set(event.pointerId, { ...point, id: event.pointerId });
      if (pinching && pointers.size >= 2) {
        const next = distance();
        const [a, b] = [...pointers.values()];
        if (next > 4 && pinchDistance > 4) {
          manual();
          this.camera.zoomAt({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, next / pinchDistance);
        }
        pinchDistance = next;
        return;
      }
      if (!gesture || event.pointerId !== gesture.pointer) return;
      const { start, at: previous, kind, origin } = gesture;
      if (!gesture.dragging && Math.hypot(point.x - start.x, point.y - start.y) > 4) {
        gesture.dragging = true;
        root.setPointerCapture(event.pointerId);
        root.toggleAttribute('data-dragging', true);
      }
      if (!gesture.dragging) return;
      if (kind && origin) {
        const projection = this.camera.projection();
        const from = projection.table(start);
        const to = projection.table(point);
        this.positions.move(kind, { x: origin.x + to.x - from.x, y: origin.y + to.y - from.y });
      } else {
        manual();
        this.camera.pan(point.x - previous.x, point.y - previous.y);
      }
      gesture.at = point;
    };
    const up = (event: PointerEvent) => {
      pointers.delete(event.pointerId);
      if (pinching) {
        if (!pointers.size) pinching = false;
        return;
      }
      if (!gesture || gesture.pointer !== event.pointerId) return;
      const { dragging, kind } = gesture;
      gesture = undefined;
      root.removeAttribute('data-dragging');
      if (kind) {
        if (dragging) this.positions.drop(kind);
      } else if (!dragging && event.type === 'pointerup' && !this.routeHasReader()) {
        const pick = this.sheet.pick(event.clientX, event.clientY);
        if ('faceId' in pick) select(pick.faceId);
      }
      this.wake();
    };
    const leave = () => { this.pointer = undefined; this.wake(); };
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
    root.addEventListener('pointerdown', down);
    root.addEventListener('pointermove', move);
    root.addEventListener('pointerup', up);
    root.addEventListener('pointercancel', up);
    root.addEventListener('pointerleave', leave);
    root.addEventListener('keydown', objectKey);
    return () => {
      root.removeEventListener('wheel', wheel);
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
