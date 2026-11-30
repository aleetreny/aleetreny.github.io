import { Camera, open, Sheet, type Projection, type SheetFrame } from '../engine';
import { area, bounds, intersection, overlaps, rectQuad, union, vec, winding, type Quad, type Vec3 } from '../engine/geometry';
import { hitFaces } from '../engine/projection';
import { clamp, Spring } from '../engine/spring';
import type { Lang } from '../i18n';
import { shadowOffset } from '../objects/kit/shadow';
import type { RegisteredObject } from '../objects/registry';
import type { FaceId } from '../sheet/ids';
import { DETAIL_ATTRIBUTE, objectDetail } from '../table/detail';
import { ObjectPositions, tableBounds } from '../table/layout';
import { ObjectActivity } from '../table/ObjectLayer';
import { createTable, type SplatSurface } from '../table/services';
import type { Light, Rect, Vec2 } from '../table/types';
import { MM, SPRING, TABLE_GRID } from '../tokens';
import { DesktopDrawing, flatMatrix } from './drawing';
import { aheadOf, readChrome } from './framing';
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
  ink: HTMLElement;
  plate: HTMLElement;
  nodes: Map<string, HTMLElement>;
  stage: Rect;
  corners: Rect[];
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

function writeText(element: HTMLElement, text: string) {
  if (element.textContent !== text) element.textContent = text;
}

function platePose(base: Projection, live: Projection) {
  const from = base.project(vec());
  const to = live.project(vec());
  const scale = live.scale / base.scale;
  const x = to.x - from.x * scale;
  const y = to.y - from.y * scale;
  return { scale, x, y, transform: `translate3d(${x}px,${y}px,0) scale(${scale})` };
}

export class Scene {
  readonly camera = new Camera();
  private readonly pullBackCamera = new Camera();
  readonly sheet: Sheet;
  readonly positions: ObjectPositions;
  readonly activities: Map<string, ObjectActivity>;
  readonly table;
  private desk: DesktopMount | undefined;
  private route: Route;
  private ending: 'open' | 'flip' | 'pull' | undefined;
  private dwell = 0;
  private lang: Lang = 'es';
  private ready = '';
  private readonly watchers = new Set<() => void>();
  private manual = false;
  private inspection: { kind: string; box: Rect } | undefined;
  private dragging: string | undefined;
  private readonly lift = new Spring(0, SPRING.settle, true);
  private drift = 0;
  private readonly tableFrame: Rect;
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

  constructor(readonly objects: readonly RegisteredObject[], initial: Route, private readonly lab: boolean) {
    this.route = initial;
    this.sheet = new Sheet(this.camera, configuration(initial));
    if (initial.kind === 'packet') this.sheet.arrive();
    this.positions = new ObjectPositions(objects.map(({ meta }) => meta));
    this.tableFrame = tableBounds(this.positions.layout);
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
  getPhase = () => this.ending ?? (this.sheet.settled ? 'rest' : 'fold');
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
    if (reduced) this.lift.set(0);
    this.route = route;
    if (changed || showEnding) {
      if (!sameFace) this.manual = false;
      this.inspection = undefined;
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
    this.inspection = undefined;
    this.wake();
  };

  reframe = () => {
    this.manual = false;
    this.inspection = undefined;
    this.wake();
  };

  dismissInspection() {
    if (!this.inspection) return false;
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
    const { height, bounds: current } = this.sheet.frame;
    const arc = this.sheet.movement;
    if (this.inspection) {
      if (this.dragging) return;
      const { kind, box } = this.inspection;
      const { x, y } = this.positions.rect(kind)!;
      this.camera.frame({ ...box, x: x + box.x, y: y + box.y }, {
        margin: 32, zoom: kind === 'camera' ? 2 : 3.6,
      });
      return;
    }
    const tabletop = this.route.kind === 'table' && (!this.ending || this.ending === 'pull');
    const above = arc ? Math.sin(arc.angle) : 0;
    const lead = arc?.kind === 'turn' ? 1 : arc?.closing ? 0.4 * above : 0.85;
    const frame = tabletop ? this.tableFrame : arc
      ? aheadOf(current, union(this.sheet.sweptBounds, current), lead) : current;
    this.camera.frame(frame, {
      height: arc ? height * 0.58 : height / 2,
      margin: tabletop ? 14 : this.route.kind === 'packet' && !arc ? 32 : 16 + 26 * above,
      zoom: 3.6,
      pitch: arc ? 0.19 * above : 0,
      lean: arc ? (arc.axis === 'y' ? -0.22 : -0.06) * above : 0,
    });
  }

  private drawPullBack(desk: DesktopMount, live: Projection) {
    const settled = this.sheet.settled;
    const enabled = !this.manual && !this.reduced && !this.inspection && settled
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
    this.pullBackCamera.frame(this.tableFrame, { margin: 14, height: this.sheet.frame.height / 2 });
    const projection = this.pullBackCamera.projection(true);
    const { transform, ...pose } = platePose(projection, live);
    if (desk.plate.style.transform !== transform) desk.plate.style.transform = transform;
    return { projection, ...pose, enabled };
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
    const objectsMoving = this.positions.moving;
    const moved = objectsMoving ? this.positions.step(dt) : undefined;
    const floating = this.lift.target !== 0 || this.lift.moving;
    if (floating) {
      this.lift.step(dt, 0.002);
      this.drift += dt;
    }
    this.advanceEnding(dt);
    if (!this.manual) this.frameCamera();
    if (this.reduced) this.camera.finish();
    this.camera.step(this.ending === 'pull' ? elapsed / 1000 * this.timeScale : dt);
    const pose = this.sheet.frame;
    if (!this.manual && !this.inspection && this.sheet.movement) {
      this.camera.keepInView(pose.panels.flatMap(({ top, bottom }) => [...top, ...bottom]), 5);
    }
    const moving = this.camera.moving || !this.sheet.settled;
    const live = this.camera.projection();
    const plate = this.drawPullBack(desk, live);
    const { projection } = plate;
    const { viewport } = this.camera;
    const cameraKey = `${viewport.w},${viewport.h},${projection.screen.x},${projection.screen.y},${projection.centre.x},${projection.centre.y},${projection.centre.z},${projection.scale},${projection.right.z},${projection.down.z},${plate.enabled}`;
    const light = this.table.light;
    const motion = !plate.enabled && moving && this.timeScale > 0;
    const previous = desk.previous;
    if (pose !== previous?.frame || cameraKey !== previous.camera || light !== previous.light || motion !== previous.motion || this.debug !== previous.debug) {
      desk.paper.draw(pose, projection, viewport, light, motion, this.debug, this.reduced);
      desk.previous = { frame: pose, camera: cameraKey, light, motion, debug: this.debug };
    }

    if (desk.previous !== previous || floating || this.objectFramePending) {
      this.placeObjects(projection, moving || plate.enabled);
      this.objectFramePending = false;
    } else if (moved?.size) {
      this.placeObjects(projection, moving || plate.enabled, moved);
    }

    if (!plate.enabled || now - this.lastHud >= 80) {
      this.paintHud(desk, live, plate);
      this.lastHud = now;
    }
    if (!this.ending && this.sheet.settled) this.setReady(pathOf(this.route));

    if (this.lab && movingBefore && this.timeScale > 0) {
      if (this.last) this.deltaSamples.push(elapsed);
      this.workSamples.push(performance.now() - start);
      if (this.deltaSamples.length > 1200) this.deltaSamples.shift();
      if (this.workSamples.length > 1200) this.workSamples.shift();
      this.peakRaster = Math.max(this.peakRaster, desk.paper.rasterMiB);
    }
    if ((moving || objectsMoving || floating || this.ending) && this.timeScale > 0 && !document.hidden) {
      this.last = now;
      this.wake();
    } else {
      this.last = 0;
    }
  };

  private paintHud(desk: DesktopMount, live: Projection, plate: { x: number; y: number; scale: number }) {
    if (desk.scale) writeText(desk.scale, `1 : ${this.camera.scaleRatio.toFixed(2)}`);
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
    if (desk.ruler && desk.rulerLabel) {
      const length = [100, 50, 30, 20, 10, 5].find((mm) => mm * this.camera.pxPerMm <= 78) ?? 5;
      const scale = `scaleX(${(length * this.camera.pxPerMm / 78).toFixed(4)})`;
      if (desk.ruler.style.transform !== scale) desk.ruler.style.transform = scale;
      writeText(desk.rulerLabel, `${length} mm`);
    }
  }

  private placeObjects(projection: Projection, moving: boolean, only?: ReadonlySet<string>) {
    const desk = this.desk!;
    const origin = projection.project(vec());
    const right = projection.project(vec(1));
    const down = projection.project(vec(0, 1));
    const plane = flatMatrix(origin, right, down, MM);
    if (desk.ink.style.transform !== plane) desk.ink.style.transform = plane;

    const flying = clamp(this.lift.value);
    const zoom = Math.max(0.25, Math.ceil(this.camera.pxPerMm * 4) / 4);
    const settle = this.route.kind === 'table' && !this.ending;
    for (const [i, { meta }] of this.objects.entries()) {
      if (only && !only.has(meta.kind)) continue;
      const el = desk.nodes.get(meta.kind)!;
      const activity = this.activities.get(meta.kind)!;
      const rect = this.positions.rect(meta.kind)!;
      const raised = this.inspection?.kind === meta.kind || this.dragging === meta.kind;
      const phase = i * 2.39996 + this.drift * 1.25;
      const h = flying * (9 + 4 * Math.sin(phase));
      const turn = flying * 0.052 * Math.cos(phase * 1.17);
      const x = rect.x + 8 * flying * Math.cos(phase);
      const y = rect.y + 6 * flying * Math.sin(phase * 0.8) - h * 0.34;
      const detail = this.inspection?.kind === meta.kind ? this.inspection.box : undefined;
      const footprint = detail ? { ...detail, x: x + detail.x, y: y + detail.y } : { ...rect, x, y };
      const shape = rectQuad(footprint).map((p) => projection.project(vec(p.x, p.y, h))) as Quad<Vec3>;
      const screen = bounds(shape);
      const caption = bounds(rectQuad({ x, y, w: Math.max(40, rect.w), h: rect.h + 17 })
        .map((p) => projection.project(vec(p.x, p.y, h))));
      const painted = union(screen, caption);
      const cropped = !raised && !this.manual && !settle && (
        painted.y < desk.stage.y + 4 || painted.y + painted.h > desk.stage.y + desk.stage.h - 4
        || painted.x < 4 || painted.x + painted.w > desk.stage.w - 4
        || desk.corners.some((corner) => overlaps(painted, corner, 5))
      );
      const inView = !cropped && overlaps(desk.stage, painted);
      el.toggleAttribute('data-offscreen', !inView);
      el.toggleAttribute('data-raised', raised);
      if (!inView) {
        if (activity.get().visible) activity.set({ ...activity.get(), visible: false, active: false });
        continue;
      }

      const at = projection.project(vec(x, y, h));
      const dx = vec(at.x + right.x - origin.x, at.y + right.y - origin.y);
      const dy = vec(at.x + down.x - origin.x, at.y + down.y - origin.y);
      const transform = flatMatrix(at, dx, dy, MM) + (flying ? ` rotate(${turn.toFixed(4)}rad)` : '');
      if (el.style.transform !== transform) el.style.transform = transform;
      el.toggleAttribute('data-floating', flying > 0);
      if (flying) {
        const shadow = shadowOffset(h);
        el.style.setProperty('--float-shadow', `${shadow.dx * MM}px ${shadow.dy * MM}px ${shadow.blur * MM}px`);
      }

      const covered = !raised && desk.paper.visible.some((face) =>
        overlaps(screen, face.bounds) && area(intersection(winding(shape), face.polygon)) > 1e-6);
      const visible = !covered;
      const active = visible && !document.hidden && (!moving || raised);
      const pxPerMm = moving ? activity.get().pxPerMm : zoom;
      if (activity.get().pxPerMm !== pxPerMm || !activity.get().visible) {
        el.style.setProperty('--object-grab-scale', String(MM / this.camera.pxPerMm));
      }
      activity.set({ active, visible, pxPerMm });
    }
  }

  connect(root: HTMLElement, select: (face: FaceId) => void, reduced: boolean) {
    this.reduced = reduced;
    if (reduced) this.sheet.finish();
    const chrome = readChrome(root);
    const desk: DesktopMount = this.desk = {
      paper: new DesktopDrawing(root),
      plate: root.querySelector<HTMLElement>('.hoja-scene-plate')!,
      ink: root.querySelector<HTMLElement>('.hoja-table-ink')!,
      nodes: new Map([...root.querySelectorAll<HTMLElement>('[data-table-object]')].map((node) => [node.dataset.tableObject!, node])),
      stage: { x: 0, y: 0, w: 0, h: 0 },
      corners: [] as Rect[],
      scale: root.parentElement?.querySelector('[data-hoja-scale]') as HTMLElement | null,
      faceCode: root.parentElement?.querySelector('[data-hoja-face-code]') as HTMLElement | null,
      coordinates: root.parentElement?.querySelector('[data-hoja-coordinates]') as HTMLElement | null,
      ruler: root.parentElement?.querySelector('[data-hoja-ruler]') as HTMLElement | null,
      rulerLabel: root.parentElement?.querySelector('[data-hoja-ruler-label]') as HTMLElement | null,
    };
    this.phoneView = undefined;
    this.objectFramePending = true;
    const resize = () => {
      const { w, h, insets, stage, corners } = chrome.measure();
      if (!w || !h) return;
      desk.stage = stage;
      desk.corners = corners;
      const first = !initialized;
      if (first || w !== this.camera.viewport.w || h !== this.camera.viewport.h) desk.paper.resize({ w, h });
      this.camera.resize({ w, h }, insets);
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
    resize();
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
          this.manual = false;
        } else if (this.inspection?.kind === kind) {
          this.inspection = undefined;
        }
      }
      this.objectFramePending = true;
      this.wake();
    });
    details.observe(root, { attributes: true, subtree: true, attributeFilter: [DETAIL_ATTRIBUTE] });
    const disconnect = this.bindInput(root, select);
    const visibility = () => {
      this.objectFramePending = true;
      this.wake();
    };
    document.addEventListener('visibilitychange', visibility);
    const unsubscribe = this.table.on('light', this.wake);
    return () => {
      observer.disconnect();
      details.disconnect();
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
        this.dragging = undefined;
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
        this.dragging = kind;
        this.objectFramePending = true;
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
