import type { Projection, Viewport } from '../engine/camera';
import { PANELS } from '../engine/folding';
import { dot, scale, vec, winding, type Quad, type Vec3 } from '../engine/geometry';
import { castShadow, contactShade, lambert } from '../engine/lighting';
import { visibleFaces, type ProjectedFace } from '../engine/projection';
import type { SheetFrame } from '../engine/sheet';
import { faceId, type FaceId } from '../sheet/ids';
import type { Light } from '../table/types';
import { INK, MM, SHEET } from '../tokens';
import { CREASE_SIDES } from './Paper';
import { placePopUps } from './PaperPopUps';

const { faceW: W, faceH: H } = SHEET;
const Z_EDGES = [vec(0, -1), vec(1), vec(0, 1), vec(-1)];

function polygon(path: Path2D | CanvasRenderingContext2D, quad: Quad<Vec3>) {
  const points = winding(quad);
  path.moveTo(points[0].x, points[0].y);
  for (const p of points.slice(1)) path.lineTo(p.x, p.y);
  path.closePath();
}

function paintDesk(ctx: CanvasRenderingContext2D, frame: SheetFrame, camera: Projection, light: Light) {
  const nearer = new Path2D();
  const farther = new Path2D();
  const contact = new Path2D();
  for (const panel of frame.panels) {
    const project = (p: Vec3) => {
      const shadow = castShadow(p);
      return camera.project(vec(shadow.x + 0.7, shadow.y + 0.9));
    };
    const cast = panel.top.map(project) as Quad<Vec3>;
    polygon(panel.centre.z < 40 ? nearer : farther, cast);
    if (panel.centre.z < 3) polygon(contact, cast);
  }
  const uv = light === 'uv';
  const dpr = ctx.getTransform().a;
  const blur = (path: Path2D, radius: number, alpha: number) => {
    ctx.filter = `blur(${radius * dpr}px)`;
    ctx.fillStyle = uv ? `rgba(0,0,0,${alpha * 2})` : `rgba(23,41,89,${alpha})`;
    ctx.fill(path);
  };
  blur(farther, 18, 0.095);
  blur(nearer, 6 + Math.min(frame.height * 0.07, 10), 0.13);
  blur(contact, 1.9, 0.21);
  ctx.filter = 'none';

  const walls: { quad: Quad<Vec3>; light: number; z: number }[] = [];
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
  for (const wall of walls.sort((a, b) => a.z - b.z)) {
    const k = Math.round((uv ? 37 : 120) + 125 * wall.light);
    ctx.fillStyle = `rgb(${k - 3} ${k} ${k + (uv ? 38 : 10)})`;
    ctx.beginPath();
    polygon(ctx, wall.quad);
    ctx.fill();
  }
}

function creaseOpacities(frame: SheetFrame): Map<string, number> {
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
  return result;
}

type FaceNode = {
  element: HTMLElement;
  shade: HTMLElement;
  creases: HTMLElement[];
  shown: boolean;
  raster: number;
};

function set(element: HTMLElement, prop: keyof CSSStyleDeclaration, value: string) {
  if (element.style[prop] !== value) (element.style as unknown as Record<string, string>)[String(prop)] = value;
}

export function flatMatrix(origin: Vec3, right: Vec3, down: Vec3, base: number, baseY = base): string {
  const f = (a: number) => a.toFixed(6);
  return `matrix(${f((right.x - origin.x) / base)},${f((right.y - origin.y) / base)},${f((down.x - origin.x) / baseY)},${f((down.y - origin.y) / baseY)},${origin.x.toFixed(4)},${origin.y.toFixed(4)})`;
}

export class DesktopDrawing {
  private readonly faces = new Map<FaceId, FaceNode>();
  private readonly popUps: Map<string, HTMLElement>;
  private readonly desk: CanvasRenderingContext2D;
  private readonly debug: CanvasRenderingContext2D;
  private readonly canvasDpr = Math.min(1.35, window.devicePixelRatio || 1);
  visible: ProjectedFace[] = [];
  rasterMiB = 0;

  constructor(root: HTMLElement) {
    this.desk = root.querySelector<HTMLCanvasElement>('[data-hoja-shadow]')!.getContext('2d')!;
    this.debug = root.querySelector<HTMLCanvasElement>('[data-hoja-debug]')!.getContext('2d')!;
    this.popUps = new Map([...root.querySelectorAll<HTMLElement>('[data-pop-up]')].map((node) => [node.dataset.popUp!, node]));
    for (const element of root.querySelectorAll<HTMLElement>('[data-sheet-face]')) {
      this.faces.set(element.dataset.sheetFace as FaceId, {
        element,
        shade: element.querySelector<HTMLElement>('.hoja-lambert')!,
        creases: [...element.querySelectorAll<HTMLElement>('.hoja-crease')],
        shown: false,
        raster: 0,
      });
    }
  }

  resize({ w, h }: Viewport) {
    for (const ctx of [this.desk, this.debug]) {
      const dpr = ctx === this.desk ? this.canvasDpr : Math.min(2, window.devicePixelRatio || 1);
      ctx.canvas.width = Math.round(w * dpr);
      ctx.canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  }

  draw(frame: SheetFrame, camera: Projection, viewport: Viewport, light: Light, moving: boolean, debug: boolean, reduced: boolean) {
    this.desk.clearRect(0, 0, viewport.w, viewport.h);
    paintDesk(this.desk, frame, camera, light);
    // An exposed fraction of a CSS pixel is caliper, painted on the desk
    // canvas. It does not need a full DOM surface raster behind the packet.
    const faces = visibleFaces(frame.surfaces, camera, { x: 0, y: 0, ...viewport }, 0.36);
    this.visible = faces;
    const exact = camera.scale / MM;
    // Layout zoom allocates ink at its displayed density. During a gesture we
    // use a few raster sizes, then remove the scale from the resting matrix.
    const raster = moving ? Math.max(0.125, Math.round(exact * 8) / 8) : exact;
    const drawn = new Set(faces.map(({ id }) => id));
    for (const [id, node] of this.faces) {
      const show = drawn.has(id);
      if (show !== node.shown) {
        node.shown = show;
        node.element.toggleAttribute('data-culled', !show);
        node.element.inert = !show;
      }
    }

    const creases = creaseOpacities(frame);
    faces.forEach(({ id, screen, shade }, i) => {
      const node = this.faces.get(id)!;
      const { element } = node;
      if (node.raster !== raster) {
        node.raster = raster;
        element.style.setProperty('--raster', String(raster));
        set(element, 'width', `${W * MM * raster}px`);
        set(element, 'height', `${H * MM * raster}px`);
      }
      set(element, 'transform', flatMatrix(screen[0], screen[1], screen[3], W * MM * raster, H * MM * raster));
      set(element, 'zIndex', String(i + 1));
      set(node.shade, 'opacity', shade.toFixed(3));
      node.creases.forEach((crease, k) => set(crease, 'opacity', (creases.get(`${id}:${CREASE_SIDES[k]}`) ?? 0).toFixed(3)));
    });
    this.rasterMiB = faces.length * W * H * (MM * raster * window.devicePixelRatio) ** 2 * 4 / 2 ** 20;
    placePopUps(this.popUps, frame, camera, faces, reduced);
    if (debug || this.debug.canvas.dataset.on !== undefined) this.debug.clearRect(0, 0, viewport.w, viewport.h);
    this.debug.canvas.toggleAttribute('data-on', debug);
    if (debug) this.drawDebug(frame, camera, light);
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
