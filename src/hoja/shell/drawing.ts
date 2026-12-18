import type { Projection, Viewport } from '../engine/camera';
import { PANELS } from '../engine/folding';
import { dot, scale, vec, winding, type Quad, type Vec3 } from '../engine/geometry';
import { castShadow, contactShade, lambert } from '../engine/lighting';
import { projectFace, visibleFaces, type ProjectedFace } from '../engine/projection';
import type { SheetFrame } from '../engine/sheet';
import { faceId, type FaceId } from '../sheet/ids';
import type { Light } from '../table/types';
import { INK, MM, SHEET } from '../tokens';
import { canvasPainted } from '../objects/kit/canvasPaint';
import { CREASE_SIDES, paperPrints } from './Paper';
import { placePopUps } from './PaperPopUps';

const { faceW: W, faceH: H } = SHEET;
const Z_EDGES = [vec(0, -1), vec(1), vec(0, 1), vec(-1)];
const SOFT_SHADOW_SCALE = 0.35;
/** Outer border indices of the flat 4×4 sheet: [panelStart, panelEnd, cornerA, cornerB, edgeIndex]. */
const OUTER_BORDERS: readonly [number, number, number, number, number][] = [
  [0, 3, 0, 1, 0],
  [3, 15, 1, 2, 1],
  [15, 12, 2, 3, 2],
  [12, 0, 3, 0, 3],
];

function polygon(path: Path2D | CanvasRenderingContext2D, quad: Quad<Vec3>) {
  const points = winding(quad);
  path.moveTo(points[0].x, points[0].y);
  for (const p of points.slice(1)) path.lineTo(p.x, p.y);
  path.closePath();
}

function paintDesk(
  ctx: CanvasRenderingContext2D, soft: CanvasRenderingContext2D, frame: SheetFrame,
  camera: Projection, viewport: Viewport, light: Light, flatHinges: boolean, liftedShadows = true,
) {
  const uv = light === 'uv';
  // On the turnover the paper casts no shadow: the resting shade fades out as
  // the sheet leaves the table and back in as it lands.
  const lift = Math.max(...frame.panels.map(({ centre }) => centre.z));
  const shade = liftedShadows ? 1 : Math.max(0, 1 - lift / 12);
  const nearer = new Path2D();
  const farther = new Path2D();
  const contact = new Path2D();
  let hasNearer = false;
  let hasFarther = false;
  let hasContact = false;
  let contactMinX = Infinity;
  let contactMinY = Infinity;
  let contactMaxX = -Infinity;
  let contactMaxY = -Infinity;
  const recordContact = (quad: Quad<Vec3>) => {
    polygon(contact, quad);
    hasContact = true;
    for (const p of quad) {
      if (p.x < contactMinX) contactMinX = p.x;
      if (p.y < contactMinY) contactMinY = p.y;
      if (p.x > contactMaxX) contactMaxX = p.x;
      if (p.y > contactMaxY) contactMaxY = p.y;
    }
  };
  if (shade > 0 && flatHinges) {
    // Flat open sheet: all 16 panels form one seamless rectangle (4 shadow
    // projections instead of 64, and no double-alpha crease seams).
    const p0 = frame.panels[0];
    const z = p0.centre.z;
    const outer = [
      p0.top[0],
      frame.panels[3].top[1],
      frame.panels[15].top[2],
      frame.panels[12].top[3],
    ].map((p) => {
      const shadow = castShadow(p);
      return camera.project(vec(shadow.x + 0.7, shadow.y + 0.9));
    }) as Quad<Vec3>;
    if (z < 40) {
      polygon(nearer, outer);
      hasNearer = true;
    } else {
      polygon(farther, outer);
      hasFarther = true;
    }
    if (z < 3) recordContact(outer);
  } else if (shade > 0) {
    for (const panel of frame.panels) {
      const cast = panel.top.map((p) => {
        const shadow = castShadow(p);
        return camera.project(vec(shadow.x + 0.7, shadow.y + 0.9));
      }) as Quad<Vec3>;
      if (panel.centre.z < 40) {
        polygon(nearer, cast);
        hasNearer = true;
      } else {
        polygon(farther, cast);
        hasFarther = true;
      }
      if (panel.centre.z < 3) recordContact(cast);
    }
  }
  if (shade > 0 && (hasFarther || hasNearer)) {
    soft.clearRect(0, 0, viewport.w, viewport.h);
    const softBlur = (path: Path2D, radius: number, alpha: number) => {
      soft.filter = `blur(${(radius * SOFT_SHADOW_SCALE).toFixed(2)}px)`;
      soft.fillStyle = uv ? `rgba(0,0,0,${alpha * 2 * shade})` : `rgba(23,41,89,${alpha * shade})`;
      soft.fill(path);
    };
    if (hasFarther) softBlur(farther, 18, 0.095);
    if (hasNearer) softBlur(nearer, 6 + Math.min(frame.height * 0.07, 10), 0.13);
    soft.filter = 'none';
    ctx.drawImage(soft.canvas, 0, 0, viewport.w, viewport.h);
  }
  if (shade > 0 && hasContact) {
    const pad = 10;
    const x0 = Math.max(0, Math.floor(contactMinX - pad));
    const y0 = Math.max(0, Math.floor(contactMinY - pad));
    const x1 = Math.min(viewport.w, Math.ceil(contactMaxX + pad));
    const y1 = Math.min(viewport.h, Math.ceil(contactMaxY + pad));
    if (x1 > x0 && y1 > y0) {
      const dpr = ctx.getTransform().a;
      ctx.save();
      ctx.beginPath();
      ctx.rect(x0, y0, x1 - x0, y1 - y0);
      ctx.clip();
      ctx.filter = `blur(${(1.9 * dpr).toFixed(2)}px)`;
      ctx.fillStyle = uv ? `rgba(0,0,0,${0.42 * shade})` : `rgba(23,41,89,${0.21 * shade})`;
      ctx.fill(contact);
      // Reset explicitly before restore: WebKit can otherwise keep the blur
      // filter active on subsequent wall fills.
      ctx.filter = 'none';
      ctx.restore();
    }
  }

  const walls: { quad: Quad<Vec3>; light: number; z: number }[] = [];
  if (flatHinges) {
    const ref = frame.panels[0];
    for (const [pA, pB, cA, cB, edge] of OUTER_BORDERS) {
      const { x, y } = Z_EDGES[edge];
      const n = vec(
        ref.matrix.x.x * x + ref.matrix.y.x * y,
        ref.matrix.x.y * x + ref.matrix.y.y * y,
        ref.matrix.x.z * x + ref.matrix.y.z * y,
      );
      if (dot(n, camera.normal) < 0.01) continue;
      const a = frame.panels[pA];
      const b = frame.panels[pB];
      const quad = [a.top[cA], a.bottom[cA], b.bottom[cB], b.top[cB]].map((p) => camera.project(p)) as Quad<Vec3>;
      walls.push({ quad, light: 1 - lambert(n), z: (quad[0].z + quad[2].z) / 2 });
    }
  } else {
    for (const panel of frame.panels) {
      for (let i = 0; i < 4; i++) {
        const { x, y } = Z_EDGES[i];
        const j = (i + 1) % 4;
        const n = vec(
          panel.matrix.x.x * x + panel.matrix.y.x * y,
          panel.matrix.x.y * x + panel.matrix.y.y * y,
          panel.matrix.x.z * x + panel.matrix.y.z * y,
        );
        if (dot(n, camera.normal) < 0.01) continue;
        const quad = [panel.top[i], panel.bottom[i], panel.bottom[j], panel.top[j]].map((p) => camera.project(p)) as Quad<Vec3>;
        walls.push({ quad, light: 1 - lambert(n), z: (quad[0].z + quad[2].z) / 2 });
      }
    }
  }
  for (const wall of walls.sort((a, b) => a.z - b.z)) {
    const k = Math.round((uv ? 37 : 120) + 125 * wall.light);
    ctx.fillStyle = `rgb(${k - 3} ${k} ${k + (uv ? 38 : 10)})`;
    ctx.beginPath();
    polygon(ctx, wall.quad);
    ctx.fill();
  }
}

const creaseCache = new WeakMap<SheetFrame, Map<string, number>>();

function creaseOpacities(frame: SheetFrame): Map<string, number> {
  const cached = creaseCache.get(frame);
  if (cached) return cached;
  const result = new Map<string, number>();
  for (const { hinge, angle, wear } of frame.hinges) {
    const a = frame.panels[hinge.a];
    const b = frame.panels[hinge.b];
    for (const [self, other] of [[a, b], [b, a]]) {
      const { col, row } = PANELS[self.i];
      const first = self.i === hinge.a;
      for (const side of ['recto', 'verso'] as const) {
        const edge = hinge.axis === 'x' ? (first ? 'bottom' : 'top')
          : first === (side === 'recto') ? 'right' : 'left';
        const normal = side === 'recto' ? self.normal : scale(self.normal, -1);
        const shade = contactShade(angle, normal, self.centre, other.centre) + 1.15 * Math.abs(wear.rest);
        result.set(`${faceId(side, col, row)}:${edge}`, shade);
      }
    }
  }
  creaseCache.set(frame, result);
  return result;
}

type FaceNode = {
  element: HTMLElement;
  shade: HTMLElement;
  creases: HTMLElement[];
  shown: boolean;
  inert: boolean;
  /** The face is its own compositor layer while it moves, so a glide never
   *  repaints the print. `layerScale` is the scale that layer was made at. */
  layered: boolean;
  layerScale: number;
  transform: string;
  zIndex: string;
  shadeHidden: boolean;
  shadeOpacity: string;
  lit: boolean;
  dimmed: boolean;
  creaseHidden: boolean[];
  creaseOpacity: string[];
};

export function flatMatrix(origin: Vec3, right: Vec3, down: Vec3, base: number, baseY = base): string {
  const f = (a: number) => a.toFixed(6);
  return `matrix(${f((right.x - origin.x) / base)},${f((right.y - origin.y) / base)},${f((down.x - origin.x) / baseY)},${f((down.y - origin.y) / baseY)},${origin.x.toFixed(4)},${origin.y.toFixed(4)})`;
}

export class DesktopDrawing {
  private readonly faces = new Map<FaceId, FaceNode>();
  private readonly popUps: Map<string, HTMLElement>;
  private readonly prints: ReturnType<typeof paperPrints.get>;
  private readonly desk: CanvasRenderingContext2D;
  private readonly softShadow: CanvasRenderingContext2D;
  private readonly debug: CanvasRenderingContext2D;
  visible: ProjectedFace[] = [];
  private readonly poster: HTMLElement | null;
  private readonly posterShade: HTMLElement | null;
  private posterShown = false;
  private posterInert = true;
  private posterMoving = false;
  private posterLayered = false;
  private posterTransform = '';
  private posterShadeHidden = false;
  private posterShadeOpacity = '';
  private debugOn = false;
  private inertRaf = 0;
  private posterH1: ProjectedFace | undefined;
  private readonly paper: HTMLElement | null;

  get rasterMiB(): number {
    const dpr2 = (window.devicePixelRatio || 1) ** 2;
    if (this.posterShown && this.posterH1) {
      const [q0, q1, q2] = this.posterH1.screen;
      const w = Math.hypot(q2.x - q1.x, q2.y - q1.y) * 4;
      const h = Math.hypot(q0.x - q1.x, q0.y - q1.y) * 4;
      return w * h * dpr2 * 4 / 2 ** 20;
    }
    return this.visible.reduce((sum, { screen }) => {
      const w = Math.hypot(screen[1].x - screen[0].x, screen[1].y - screen[0].y);
      const h = Math.hypot(screen[3].x - screen[0].x, screen[3].y - screen[0].y);
      return sum + w * h * dpr2 * 4 / 2 ** 20;
    }, 0);
  }

  constructor(root: HTMLElement) {
    this.prints = paperPrints.get(root.querySelector<HTMLElement>('.hoja-paper-layer')!);
    this.desk = root.querySelector<HTMLCanvasElement>('[data-hoja-shadow]')!.getContext('2d')!;
    this.softShadow = document.createElement('canvas').getContext('2d')!;
    this.debug = root.querySelector<HTMLCanvasElement>('[data-hoja-debug]')!.getContext('2d')!;
    this.debug.canvas.width = 0;
    this.debug.canvas.height = 0;
    this.popUps = new Map([...root.querySelectorAll<HTMLElement>('[data-pop-up]')].map((node) => [node.dataset.popUp!, node]));
    this.poster = root.querySelector<HTMLElement>('[data-poster-overlay]');
    this.posterShade = this.poster?.querySelector<HTMLElement>('.hoja-lambert') ?? null;
    this.paper = root.querySelector<HTMLElement>('.hoja-paper-layer');
    for (const element of root.querySelectorAll<HTMLElement>('[data-sheet-face]')) {
      const creases = [...element.querySelectorAll<HTMLElement>('.hoja-crease')];
      this.faces.set(element.dataset.sheetFace as FaceId, {
        element,
        shade: element.querySelector<HTMLElement>('.hoja-lambert')!,
        creases,
        shown: false,
        inert: true,
        layered: false,
        layerScale: 0,
        transform: '',
        zIndex: '',
        shadeHidden: false,
        shadeOpacity: '',
        lit: false,
        dimmed: false,
        creaseHidden: creases.map(() => false),
        creaseOpacity: creases.map(() => ''),
      });
    }
  }

  private sizeDebug({ w, h }: Viewport) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.debug.canvas.width = Math.round(w * dpr);
    this.debug.canvas.height = Math.round(h * dpr);
    this.debug.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  resize({ w, h }: Viewport) {
    const dpr = Math.min(1.35, window.devicePixelRatio || 1);
    this.desk.canvas.width = Math.round(w * dpr);
    this.desk.canvas.height = Math.round(h * dpr);
    this.desk.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (this.debugOn) this.sizeDebug({ w, h });
    this.softShadow.canvas.width = Math.max(1, Math.round(w * SOFT_SHADOW_SCALE));
    this.softShadow.canvas.height = Math.max(1, Math.round(h * SOFT_SHADOW_SCALE));
    this.softShadow.setTransform(SOFT_SHADOW_SCALE, 0, 0, SOFT_SHADOW_SCALE, 0, 0);
  }

  drawShade(frame: SheetFrame, camera: Projection, viewport: Viewport, light: Light, liftedShadows: boolean,
    flatHinges = frame.hinges.every(({ angle }) => Math.abs(angle) < 0.09)) {
    this.desk.clearRect(0, 0, viewport.w, viewport.h);
    paintDesk(this.desk, this.softShadow, frame, camera, viewport, light, flatHinges, liftedShadows);
    canvasPainted(this.desk.canvas);
  }

  draw(frame: SheetFrame, camera: Projection, viewport: Viewport, light: Light, moving: boolean, debug: boolean, reduced: boolean, lit?: FaceId, liftedShadows = true, skipInert = false) {
    const flatHinges = frame.hinges.every(({ angle }) => Math.abs(angle) < 0.09);
    this.drawShade(frame, camera, viewport, light, liftedShadows, flatHinges);
    // An exposed fraction of a CSS pixel is caliper, painted on the desk
    // canvas. It does not need a full DOM surface raster behind the packet.
    const faces = visibleFaces(frame.surfaces, camera, { x: 0, y: 0, ...viewport }, 0.36);
    this.visible = faces;

    const h1 = this.poster && flatHinges && faces.length > 0 && faces.every(({ id }) => id[0] >= 'E')
      ? faces.find(({ id }) => id === 'H1') ?? projectFace(frame.surfaces.find(({ id }) => id === 'H1')!, camera)
      : undefined;

    if (moving && this.inertRaf) {
      cancelAnimationFrame(this.inertRaf);
      this.inertRaf = 0;
    }

    if (h1 && this.poster) {
      // Flat verso (mid-turn, camera glide, or rest): composite the single
      // landscape poster overlay instead of sixteen rotated face crops.
      this.prints?.revealPoster();
      for (const node of this.faces.values()) {
        if (node.shown) {
          node.shown = false;
          node.element.toggleAttribute('data-culled', true);
        }
        if (node.layered) this.unlayer(node);
      }
      this.posterH1 = h1;
      this.placePoster(h1, moving && !reduced);
    } else {
      this.posterH1 = undefined;
      this.hidePoster();
      this.prints?.reveal(faces);
      const drawn = new Set(faces.map(({ id }) => id));
      for (const [id, node] of this.faces) {
        const show = drawn.has(id);
        if (show !== node.shown) {
          node.shown = show;
          node.element.toggleAttribute('data-culled', !show);
        }
        if (!show && node.layered) this.unlayer(node);
      }

      const creases = creaseOpacities(frame);
      // Every face is typeset once, at 1 mm = MM px, and only ever moved as a
      // rigid print. Its text can never reflow in the middle of a fold.
      faces.forEach(({ id, screen, shade }, i) => {
        const node = this.faces.get(id)!;
        const { element } = node;
        const scale = Math.hypot(screen[1].x - screen[0].x, screen[1].y - screen[0].y) / (W * MM);
        if (moving && !reduced) {
          // Re-raster a layer that has been enlarged a lot, once, so a glide
          // towards a face does not arrive blurred.
          if (node.layered && scale > node.layerScale * 1.6) this.unlayer(node);
          else if (!node.layered) {
            node.layered = true;
            node.layerScale = scale;
            element.style.willChange = 'transform';
          }
        } else if (node.layered) this.unlayer(node);
        const transform = flatMatrix(screen[0], screen[1], screen[3], W * MM, H * MM);
        if (node.transform !== transform) {
          node.transform = transform;
          element.style.transform = transform;
        }
        const zIndex = String(i + 1);
        if (node.zIndex !== zIndex) {
          node.zIndex = zIndex;
          element.style.zIndex = zIndex;
        }
        const shadeHidden = shade <= 0.001;
        if (node.shadeHidden !== shadeHidden) {
          node.shadeHidden = shadeHidden;
          node.shade.style.visibility = shadeHidden ? 'hidden' : '';
        }
        if (!shadeHidden) {
          const shadeOpacity = shade.toFixed(3);
          if (node.shadeOpacity !== shadeOpacity) {
            node.shadeOpacity = shadeOpacity;
            node.shade.style.opacity = shadeOpacity;
          }
        }
        const isLit = lit === id;
        if (node.lit !== isLit) {
          node.lit = isLit;
          element.toggleAttribute('data-lit', isLit);
        }
        const isDimmed = Boolean(lit) && lit !== id;
        if (node.dimmed !== isDimmed) {
          node.dimmed = isDimmed;
          element.toggleAttribute('data-dimmed', isDimmed);
        }
        node.creases.forEach((crease, k) => {
          const op = creases.get(`${id}:${CREASE_SIDES[k]}`) ?? 0;
          const hidden = op <= 0.001;
          if (node.creaseHidden[k] !== hidden) {
            node.creaseHidden[k] = hidden;
            crease.style.visibility = hidden ? 'hidden' : '';
          }
          if (!hidden) {
            const opacity = op.toFixed(3);
            if (node.creaseOpacity[k] !== opacity) {
              node.creaseOpacity[k] = opacity;
              crease.style.opacity = opacity;
            }
          }
        });
      });
    }

    placePopUps(this.popUps, frame, camera, faces, reduced);
    if (this.debugOn !== debug) {
      this.debugOn = debug;
      this.debug.canvas.toggleAttribute('data-on', debug);
      if (debug) this.sizeDebug(viewport);
      else {
        this.debug.canvas.width = 0;
        this.debug.canvas.height = 0;
      }
    } else if (debug) {
      this.debug.clearRect(0, 0, viewport.w, viewport.h);
    }
    if (debug) {
      this.drawDebug(frame, camera, light);
      canvasPainted(this.debug.canvas);
    }
    if (!moving && !skipInert) this.scheduleInertSync(reduced);
  }

  /** Cancel any in-flight inert sync during a GPU View Transition wipe. */
  pauseInertSync() {
    if (this.inertRaf) {
      cancelAnimationFrame(this.inertRaf);
      this.inertRaf = 0;
    }
  }

  /** Resume deferred inert sync once a GPU View Transition wipe finishes. */
  resumeInertSync(immediate = false) {
    this.scheduleInertSync(immediate);
  }

  /** Sync inherited `inert` state on faces and the poster in small chunks
   *  after motion settles, so landing from a turnover never triggers a single
   *  5,000-element style recalculation on the final animation frame. */
  private scheduleInertSync(immediate: boolean) {
    const syncStep = () => {
      this.inertRaf = 0;
      let budget = immediate ? Infinity : 4;
      for (const node of this.faces.values()) {
        const want = !node.shown;
        if (node.inert === want) continue;
        if (budget <= 0) {
          this.inertRaf = requestAnimationFrame(syncStep);
          return;
        }
        node.inert = want;
        node.element.inert = want;
        budget--;
      }
      if (this.poster) {
        const wantPoster = !this.posterShown;
        if (this.posterInert !== wantPoster) {
          if (!immediate && budget < 4) {
            this.inertRaf = requestAnimationFrame(syncStep);
            return;
          }
          this.posterInert = wantPoster;
          this.poster.inert = wantPoster;
        }
      }
    };
    if (immediate) {
      if (this.inertRaf) { cancelAnimationFrame(this.inertRaf); this.inertRaf = 0; }
      syncStep();
      return;
    }
    if (!this.inertRaf) this.inertRaf = requestAnimationFrame(syncStep);
  }

  dispose() {
    if (this.inertRaf) {
      cancelAnimationFrame(this.inertRaf);
      this.inertRaf = 0;
    }
  }

  /** H1 holds the poster's top-left crop: its quad gives the whole plate's
   *  pose. Poster (0, 0) is H1's corner 1, (H, 0) corner 2, (0, W) corner 0. */
  private placePoster(corner: ProjectedFace, movingLayer: boolean) {
    const overlay = this.poster!;
    if (!this.posterShown) {
      this.posterShown = true;
      overlay.toggleAttribute('data-culled', false);
      this.paper?.toggleAttribute('data-poster-flat', true);
    }
    if (this.posterMoving !== movingLayer) {
      this.posterMoving = movingLayer;
      overlay.toggleAttribute('data-moving', movingLayer);
    }
    if (movingLayer !== this.posterLayered) {
      this.posterLayered = movingLayer;
      overlay.style.willChange = movingLayer ? 'transform' : '';
    }
    const [q0, q1, q2] = corner.screen;
    const transform = flatMatrix(q1, q2, q0, H * MM, W * MM);
    if (this.posterTransform !== transform) {
      this.posterTransform = transform;
      overlay.style.transform = transform;
    }
    if (this.posterShade) {
      const shadeHidden = corner.shade <= 0.001;
      if (this.posterShadeHidden !== shadeHidden) {
        this.posterShadeHidden = shadeHidden;
        this.posterShade.style.visibility = shadeHidden ? 'hidden' : '';
      }
      if (!shadeHidden) {
        const shadeOpacity = corner.shade.toFixed(3);
        if (this.posterShadeOpacity !== shadeOpacity) {
          this.posterShadeOpacity = shadeOpacity;
          this.posterShade.style.opacity = shadeOpacity;
        }
      }
    }
  }

  private hidePoster() {
    const overlay = this.poster;
    if (!overlay) return;
    if (this.posterShown) {
      this.posterShown = false;
      overlay.toggleAttribute('data-culled', true);
      if (this.posterMoving) {
        this.posterMoving = false;
        overlay.toggleAttribute('data-moving', false);
      }
      this.paper?.toggleAttribute('data-poster-flat', false);
    }
    if (this.posterLayered) {
      this.posterLayered = false;
      overlay.style.willChange = '';
    }
  }

  private unlayer(node: FaceNode) {
    node.layered = false;
    node.layerScale = 0;
    node.element.style.willChange = '';
  }

  private drawDebug(frame: SheetFrame, camera: Projection, light: Light) {
    const ctx = this.debug;
    ctx.font = '11px "JetBrains Mono", monospace';
    ctx.textBaseline = 'middle';
    const tag = (s: string, p: Vec3) => {
      const w = ctx.measureText(s).width;
      ctx.fillStyle = light === 'uv' ? '#172959' : '#ffffff';
      ctx.fillRect(p.x - 3, p.y - 8, w + 6, 16);
      ctx.fillStyle = light === 'uv' ? '#daef37' : INK.blue;
      ctx.fillText(s, p.x, p.y + 0.5);
    };
    for (const face of this.visible) {
      const { centre, layer } = frame.panels[face.panel];
      tag(`${face.id} · ${layer}`, camera.project(centre));
    }
    for (const { edgeA: [a, b], angle, wear } of frame.hinges) {
      const [p, q] = [camera.project(a), camera.project(b)];
      ctx.strokeStyle = '#0c4aea80';
      ctx.setLineDash([3, 5]);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(q.x, q.y);
      ctx.stroke();
      if (Math.abs(angle) > 0.01 || frame.height < 1) {
        tag(`${Math.round(angle * 180 / Math.PI)}° · ×${wear.count}`, vec((p.x + q.x) / 2 + 3, (p.y + q.y) / 2, 0));
      }
    }
  }
}
