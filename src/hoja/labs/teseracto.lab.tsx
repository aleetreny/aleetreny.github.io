// Prototype: the 16 recto pages as the 16 vertices of a tesseract.
//
// The 4 × 4 grid with wrap-around (a torus, C4 × C4) is exactly the graph of
// the 4-cube Q4. Gray-coding each index (0,1,3,2) turns a column step or a row
// step into one flipped coordinate: column bits drive axes x, y and row bits
// drive axes z, w. So every arrow press walks one edge of the tesseract, and
// A ↔ D, 1 ↔ 4 are neighbours too.
//
// Moving from vertex u to its neighbour v is a 60° rotation in the plane
// spanned by u and v, which brings v to where u was (the "front" slot nearest
// the 4D and 3D cameras). The orientation accumulates, so the rest of the
// figure turns inside out on the way: that is the interdimensional part.

import { memo, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { RECTO_FACE_DEFS } from '../faces/registry';
import { RECTO_FACES, type RectoFaceId } from '../sheet/ids';
import { tx, type Lang } from '../i18n';
import { FONT, INK, MM, SHEET } from '../tokens';
import { PosterSheet } from '../poster/faces';
import { POSTER } from '../poster/landscape';
import { Galley } from '../reader/Galley';
import { OBJECTS, objectByKind } from '../objects/registry';
import type { ObjectMeta } from '../objects/types';
import { COMPANIONS } from '../shell/companions';
import { exhibitScale } from '../table/exhibit';
import { createStubTable } from '../table/stub';

export const title = 'Teseracto: las 16 páginas en un hipercubo';

type V4 = [number, number, number, number];
type M4 = number[][]; // row-major 4 × 4

const GRAY = [0, 1, 3, 2];
const COLS = ['A', 'B', 'C', 'D'];
const DURATION = 600;   // one edge, one 60° turn
const COLLAPSE = 650;   // the figure breathes in to its centre
const GROW = 420;       // a page or the poster blooms out of a point
const SHRINK = 220;

function vertexOf(face: RectoFaceId): V4 {
  const col = COLS.indexOf(face[0]);
  const row = Number(face[1]) - 1;
  const g = GRAY[col], h = GRAY[row];
  return [(g >> 1) & 1, g & 1, (h >> 1) & 1, h & 1].map((b) => (b ? 1 : -1)) as V4;
}
const faceAt = (col: number, row: number) => `${COLS[(col + 4) % 4]}${((row + 4) % 4) + 1}` as RectoFaceId;
const cellOf = (face: RectoFaceId) => ({ col: COLS.indexOf(face[0]), row: Number(face[1]) - 1 });

const GRID = [0, 1, 2, 3].flatMap((row) => [0, 1, 2, 3].map((col) => faceAt(col, row)));
const VERTS = Object.fromEntries(RECTO_FACES.map((f) => [f, vertexOf(f)])) as Record<RectoFaceId, V4>;
const EDGES: [RectoFaceId, RectoFaceId][] = [];
RECTO_FACES.forEach((a, i) => RECTO_FACES.slice(i + 1).forEach((b) => {
  const diff = VERTS[a].reduce((n, x, k) => n + (x !== VERTS[b][k] ? 1 : 0), 0);
  if (diff === 1) EDGES.push([a, b]);
}));

const mul = (a: M4, b: M4): M4 => a.map((row) => [0, 1, 2, 3].map((j) => row.reduce((s, x, k) => s + x * b[k][j], 0)));
const apply = (m: M4, v: V4): V4 => m.map((row) => row.reduce((s, x, k) => s + x * v[k], 0)) as V4;
const dot = (a: number[], b: number[]) => a.reduce((s, x, i) => s + x * b[i], 0);
const unit = (a: number[]) => { const n = Math.hypot(...a); return a.map((x) => x / n); };

/** Rotation by t·θ in the plane of a and b, taking a towards b (θ = angle a→b). */
function rotTowards(a: number[], b: number[], t: number): M4 {
  const u = unit(a);
  const bu = unit(b);
  const c = Math.max(-1, Math.min(1, dot(u, bu)));
  const theta = Math.acos(c) * t;
  const w = unit(bu.map((x, i) => x - c * u[i]));
  const s = Math.sin(theta), k = Math.cos(theta) - 1;
  return [0, 1, 2, 3].map((i) => [0, 1, 2, 3].map((j) =>
    (i === j ? 1 : 0) + s * (w[i] * u[j] - u[i] * w[j]) + k * (u[i] * u[j] + w[i] * w[j])));
}

// The front slot: near both cameras (large z and w), a little off-centre so the
// figure behind it stays readable.
const FRONT = unit([0.55, -0.35, 1, 1.15]).map((x) => x * 2);

function project(v: V4, yaw: number, size: number) {
  const k4 = 3.4 / (3.4 - v[3]);
  let x = v[0] * k4, y = v[1] * k4, z = v[2] * k4;
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  [x, z] = [x * cy + z * sy, -x * sy + z * cy];
  const tilt = -0.32, ct = Math.cos(tilt), st = Math.sin(tilt);
  [y, z] = [y * ct - z * st, y * st + z * ct];
  const k3 = 7 / (7 - z);
  return { x: x * k3 * size, y: y * k3 * size, depth: v[3] * 0.6 + z * 0.4, scale: k4 * k3 };
}

/** Shortest walk on the torus, one edge (one arrow press) per step. */
function path(from: RectoFaceId, to: RectoFaceId): RectoFaceId[] {
  const a = cellOf(from), b = cellOf(to);
  const step = (d: number) => (((d % 4) + 6) % 4) - 2; // −2..1
  const dc = step(b.col - a.col), dr = step(b.row - a.row);
  const out: RectoFaceId[] = [];
  let { col, row } = a;
  for (let i = 0; i < Math.abs(dc); i++) { col += Math.sign(dc); out.push(faceAt(col, row)); }
  for (let i = 0; i < Math.abs(dr); i++) { row += Math.sign(dr); out.push(faceAt(col, row)); }
  return out;
}

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const BLOOM = 'cubic-bezier(.2,.9,.25,1)';

/** Quarter turn in the x–w plane: the inner cube swaps with the outer one. */
function turnXW(v: V4, angle: number): V4 {
  const c = Math.cos(angle), s = Math.sin(angle);
  return [v[0] * c - v[3] * s, v[1], v[2], v[0] * s + v[3] * c];
}

type Pose = { rot: M4; yaw: number; collapse: number; phase: number; moving: boolean };

/** Three ways to show the objects, side by side for comparison. */
type Variant = 'dorso' | 'centro' | 'vitrina';
const VARIANTS: { id: Variant; es: string; en: string }[] = [
  { id: 'dorso', es: '1 · Dorso', en: '1 · Back' },
  { id: 'centro', es: '2 · Centro', en: '2 · Centre' },
  { id: 'vitrina', es: '3 · Vitrina', en: '3 · Showcase' },
];
const initialVariant = ((): Variant => {
  const v = new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('v');
  return v === 'centro' || v === 'vitrina' ? v : 'dorso';
})();

/** Scale that fits an object's footprint in a w × h box. */
const fit = (meta: ObjectMeta, w: number, h: number) => Math.min(w / (meta.size.w * MM), h / (meta.size.h * MM));

/** Convex hull of screen points (monotone chain), for the showcase glass. */
function hull(points: { x: number; y: number }[]) {
  const p = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
  const cross = (o: typeof p[0], a: typeof p[0], b: typeof p[0]) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const lower: typeof p = [], upper: typeof p = [];
  for (const q of p) { while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], q) <= 0) lower.pop(); lower.push(q); }
  for (const q of [...p].reverse()) { while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], q) <= 0) upper.pop(); upper.push(q); }
  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}

/** A live object at its true proportions; memoised so the figure can move it every frame. */
const Mini = memo(function Mini({ kind, lang, active, table }: { kind: string; lang: Lang; active: boolean; table: ReturnType<typeof createStubTable> }) {
  const obj = objectByKind(kind);
  if (!obj) return null;
  const { meta, Component } = obj;
  return <div style={{ width: meta.size.w * MM, height: meta.size.h * MM, position: 'relative', pointerEvents: 'none' }}>
    <Suspense fallback={null}>
      <Component lang={lang} active={active} pxPerMm={2} reducedMotion={false} table={table} />
    </Suspense>
  </div>;
});
type Mode = 'pages' | 'closing' | 'poster' | 'opening';

/** Grow `el` out of the screen point (x, y), or shrink it back into it. */
function bloom(el: HTMLElement, frame: HTMLElement, x: number, y: number, out: boolean, duration: number) {
  const r = frame.getBoundingClientRect();
  const ox = x - r.left, oy = y - r.top;
  el.style.transformOrigin = `${ox}px ${oy}px`;
  // The clip opens from the card's edge nearest the point, like a bubble.
  const cx = Math.max(0, Math.min(r.width, ox)), cy = Math.max(0, Math.min(r.height, oy));
  const radius = Math.hypot(Math.max(cx, r.width - cx), Math.max(cy, r.height - cy));
  const shut = { transform: 'scale(0.02)', clipPath: `circle(0px at ${cx}px ${cy}px)`, opacity: 0.4 };
  const open = { transform: 'scale(1)', clipPath: `circle(${radius}px at ${cx}px ${cy}px)`, opacity: 1 };
  el.getAnimations().forEach((a) => a.cancel());
  return el.animate(out ? [shut, open] : [open, shut], { duration, easing: out ? BLOOM : 'cubic-bezier(.5,0,.75,0)', fill: out ? 'none' : 'forwards' });
}

export default function TesseractLab() {
  const [lang, setLang] = useState<Lang>('es');
  const [current, setCurrent] = useState<RectoFaceId>('A1');
  const [shown, setShown] = useState<{ face: RectoFaceId; n: number }>({ face: 'A1', n: 0 });
  const [mode, setMode] = useState<Mode>('pages');
  const [pose, setPose] = useState<Pose>(() => ({ rot: rotTowards(VERTS.A1, FRONT, 1), yaw: 0, collapse: 0, phase: 0, moving: false }));
  const [variant, setVariant] = useState<Variant>(initialVariant);
  const [flipped, setFlipped] = useState(false);
  const variantRef = useRef(variant);
  const base = useRef<M4>(rotTowards(VERTS.A1, FRONT, 1));
  const anim = useRef<{ from: RectoFaceId; to: RectoFaceId; start: number } | null>(null);
  const breath = useRef<{ to: 0 | 1; start: number; done: () => void } | null>(null);
  const collapse = useRef(0);
  const queue = useRef<RectoFaceId[]>([]);
  const at = useRef<RectoFaceId>('A1');
  const modeRef = useRef<Mode>('pages');
  const svg = useRef<SVGSVGElement>(null);
  const frontPoint = useRef({ x: 0, y: 0 });
  const cardFrame = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const posterFrame = useRef<HTMLDivElement>(null);
  const poster = useRef<HTMLDivElement>(null);
  const [view, setView] = useState({ w: window.innerWidth, h: window.innerHeight });
  // An article blooms from the title that was pressed; an object from its moon.
  const [reading, setReading] = useState<{ slug: string; x: number; y: number } | null>(null);
  const [exhibit, setExhibit] = useState<{ kind: string; x: number; y: number } | null>(null);
  const readingRef = useRef(reading);
  const exhibitRef = useRef(exhibit);
  const press = useRef({ x: 0, y: 0 });
  const readFrame = useRef<HTMLDivElement>(null);
  const readEl = useRef<HTMLDivElement>(null);
  const exFrame = useRef<HTMLDivElement>(null);
  const exEl = useRef<HTMLDivElement>(null);
  const [table] = useState(() => createStubTable());
  useEffect(() => { readingRef.current = reading; exhibitRef.current = exhibit; variantRef.current = variant; });

  const setModeBoth = (m: Mode) => { modeRef.current = m; setMode(m); };

  /** Where a point of the figure sits on screen. */
  const screenOf = useCallback((x: number, y: number) => {
    const r = svg.current!.getBoundingClientRect();
    return { x: r.left + r.width / 2 + x, y: r.top + r.height / 2 + y };
  }, []);

  useEffect(() => {
    const resize = () => setView({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', resize);
    let raf = 0;
    const loop = (now: number) => {
      const a = anim.current;
      if (a && now - a.start >= DURATION) {
        base.current = mul(base.current, rotTowards(VERTS[a.to], VERTS[a.from], 1));
        anim.current = null;
        // Arrived and nothing else queued: the page blooms out of its vertex.
        if (!queue.current.length) setShown(({ n }) => ({ face: at.current, n: n + 1 }));
      }
      if (!anim.current && queue.current.length && modeRef.current === 'pages') {
        const next = queue.current.shift()!;
        if (card.current && cardFrame.current && !card.current.dataset.away) {
          const p = frontPoint.current;
          bloom(card.current, cardFrame.current, p.x, p.y, false, SHRINK);
          card.current.dataset.away = '1';
        }
        setFlipped(false);
        anim.current = { from: at.current, to: next, start: now };
        at.current = next;
        setCurrent(next);
      }
      const b = breath.current;
      if (b) {
        const t = Math.min(1, (now - b.start) / COLLAPSE);
        collapse.current = b.to ? ease(t) : 1 - ease(t);
        if (t >= 1) { breath.current = null; b.done(); }
      }
      const live = anim.current;
      const t = live ? ease(Math.min(1, (now - live.start) / DURATION)) : 1;
      const rot = live ? mul(base.current, rotTowards(VERTS[live.to], VERTS[live.from], t)) : base.current;
      const moving = !!live || queue.current.length > 0;
      setPose({ rot, yaw: Math.sin(now / 2400) * 0.12, collapse: collapse.current, phase: now / 1000, moving });
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', resize); };
  }, []);

  // A page arrives: it grows out of the lime vertex.
  useLayoutEffect(() => {
    if (!card.current || !cardFrame.current || modeRef.current !== 'pages') return;
    delete card.current.dataset.away;
    const p = frontPoint.current;
    bloom(card.current, cardFrame.current, p.x, p.y, true, GROW);
  }, [shown]);

  // «Lo demás»: the figure breathes in to its centre, the poster blooms from it.
  const toPoster = useCallback(() => {
    if (modeRef.current !== 'pages' || anim.current || queue.current.length) return;
    setModeBoth('closing');
    if (card.current && cardFrame.current) {
      const p = frontPoint.current;
      bloom(card.current, cardFrame.current, p.x, p.y, false, SHRINK);
      card.current.dataset.away = '1';
    }
    breath.current = { to: 1, start: performance.now(), done: () => setModeBoth('poster') };
  }, []);

  const toPages = useCallback(() => {
    if (modeRef.current !== 'poster') return;
    setModeBoth('opening');
    const c = screenOf(0, 0);
    const finish = () => {
      breath.current = {
        to: 0, start: performance.now(),
        done: () => { setModeBoth('pages'); setShown(({ n }) => ({ face: at.current, n: n + 1 })); },
      };
    };
    if (poster.current && posterFrame.current) bloom(poster.current, posterFrame.current, c.x, c.y, false, SHRINK + 60).finished.then(finish, finish);
    else finish();
  }, [screenOf]);

  useLayoutEffect(() => {
    if (mode !== 'poster' || !poster.current || !posterFrame.current) return;
    const c = screenOf(0, 0);
    bloom(poster.current, posterFrame.current, c.x, c.y, true, GROW + 80);
  }, [mode, screenOf]);

  const closeArticle = useCallback(() => {
    const r = readingRef.current;
    if (!r || !readEl.current || !readFrame.current) { setReading(null); return; }
    const done = () => setReading(null);
    bloom(readEl.current, readFrame.current, r.x, r.y, false, SHRINK + 40).finished.then(done, done);
  }, []);
  const openArticle = useCallback((slug: string | null) => {
    if (!slug) { closeArticle(); return; }
    const was = readingRef.current;
    setReading({ slug, x: was ? was.x : press.current.x, y: was ? was.y : press.current.y });
  }, [closeArticle]);
  useLayoutEffect(() => {
    if (!reading || !readEl.current || !readFrame.current) return;
    bloom(readEl.current, readFrame.current, reading.x, reading.y, true, GROW + 120);
    // Only on opening; switching to a sibling keeps the strip where it is.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reading !== null]);

  const closeExhibit = useCallback(() => {
    const e = exhibitRef.current;
    if (!e || !exEl.current || !exFrame.current) { setExhibit(null); return; }
    const done = () => setExhibit(null);
    bloom(exEl.current, exFrame.current, e.x, e.y, false, SHRINK + 40).finished.then(done, done);
  }, []);
  useLayoutEffect(() => {
    if (!exhibit || !exEl.current || !exFrame.current) return;
    bloom(exEl.current, exFrame.current, exhibit.x, exhibit.y, true, GROW + 80);
  }, [exhibit]);

  const go = useCallback((target: RectoFaceId) => {
    if (modeRef.current !== 'pages') return;
    if (readingRef.current) closeArticle();
    const from = queue.current.length ? queue.current[queue.current.length - 1] : at.current;
    if (target !== from) queue.current.push(...path(from, target));
  }, [closeArticle]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (exhibitRef.current) { if (e.key === 'Escape') { e.preventDefault(); closeExhibit(); } return; }
      if (readingRef.current) { if (e.key === 'Escape') { e.preventDefault(); closeArticle(); } return; }
      if (e.key === ' ' || e.key === 'Escape') {
        e.preventDefault();
        if (modeRef.current === 'poster') toPages();
        else if (e.key === ' ') toPoster();
        return;
      }
      if (modeRef.current !== 'pages') return;
      if ((e.key === 'f' || e.key === 'F') && variantRef.current === 'dorso') { setFlipped((x) => !x); return; }
      const last = queue.current.length ? queue.current[queue.current.length - 1] : at.current;
      const { col, row } = cellOf(last);
      const moves: Record<string, RectoFaceId> = {
        ArrowRight: faceAt(col + 1, row), ArrowLeft: faceAt(col - 1, row),
        ArrowDown: faceAt(col, row + 1), ArrowUp: faceAt(col, row - 1),
      };
      if (moves[e.key]) { e.preventDefault(); queue.current.push(moves[e.key]); }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [toPages, toPoster, closeExhibit, closeArticle]);

  const { rot, yaw, collapse: c } = pose;
  const shrinkBy = 1 - c;
  const narrow = view.w < 900;
  const stageW = narrow ? view.w : view.w * 0.56;
  const stageH = narrow ? view.w * 1.25 : view.h;
  const size = Math.min(stageW, stageH) * (narrow ? 0.13 : variant === 'vitrina' ? 0.18 : 0.16);
  const pts = Object.fromEntries(RECTO_FACES.map((f) => {
    const v = turnXW(apply(rot, VERTS[f]), c * Math.PI / 2).map((x) => x * shrinkBy) as V4;
    return [f, project(v, yaw, size)];
  })) as Record<RectoFaceId, ReturnType<typeof project>>;
  const { col, row } = cellOf(current);
  const neighbours = new Set([faceAt(col + 1, row), faceAt(col - 1, row), faceAt(col, row + 1), faceAt(col, row - 1)]);
  const depths = RECTO_FACES.map((f) => pts[f].depth);
  const dMin = Math.min(...depths), dMax = Math.max(...depths);
  const near = (d: number) => (dMax - dMin < 1e-6 ? 1 : (d - dMin) / (dMax - dMin));
  const fade = 1 - c;
  const companions = COMPANIONS[current] ?? [];
  // Showcase: of the four cubic cells that meet at this vertex, the innermost
  // (smallest on screen) becomes a glass case holding the page's two objects.
  const cells = [0, 1, 2, 3].map((k) => RECTO_FACES.filter((f) => VERTS[f][k] === VERTS[current][k]));
  const boxOf = (cell: RectoFaceId[]) => {
    const xs = cell.map((f) => pts[f].x), ys = cell.map((f) => pts[f].y);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    return { x0, x1, y0, y1, area: (x1 - x0) * (y1 - y0) };
  };
  const cell = cells.reduce((a, b) => (boxOf(b).area < boxOf(a).area ? b : a));
  const cellSet = new Set(cell);
  const cbox = boxOf(cell);
  const glass = hull(cell.map((f) => pts[f]));
  const showcaseOn = variant === 'vitrina' && !pose.moving && c < 0.01 && !reading;

  // The front slot is where every page is born; remember it on screen.
  useEffect(() => {
    if (!svg.current) return;
    const p = pts[current];
    frontPoint.current = screenOf(p.x, p.y);
  });

  const edges = [...EDGES].sort((p, q) => pts[p[0]].depth + pts[p[1]].depth - pts[q[0]].depth - pts[q[1]].depth);
  const verts = [...RECTO_FACES].sort((p, q) => pts[p].depth - pts[q].depth);

  const faceW = SHEET.faceW * MM, faceH = SHEET.faceH * MM;
  const panelW = narrow ? view.w - 32 : view.w * 0.44 - 48;
  const panelH = narrow ? view.h * 0.9 : view.h - 120;
  const fScale = Math.min(panelW / faceW, panelH / faceH);
  const { Component } = RECTO_FACE_DEFS[shown.face];
  const posterW = POSTER.w * MM, posterH = POSTER.h * MM;
  const pScale = Math.min((view.w * 0.94) / posterW, (view.h * 0.84) / posterH);
  const inPages = mode === 'pages';

  const pill = (active: boolean) => ({
    font: `600 12px ${FONT.code}`, padding: '5px 9px', cursor: 'pointer', border: '1px solid rgba(255,255,255,.3)',
    background: active ? INK.lime : 'transparent', color: active ? INK.navy : '#fff',
  });

  return (
    <main style={{
      minHeight: '100vh', background: INK.navy, color: '#fff', fontFamily: FONT.text,
      display: 'flex', flexDirection: narrow ? 'column' : 'row', overflowX: 'hidden', position: 'relative',
    }}>
      <section style={{ position: 'relative', width: stageW, height: stageH, flex: 'none' }}>
        <header style={{ position: 'absolute', top: 20, left: 24, right: 24, display: 'flex', alignItems: 'baseline', gap: 16, zIndex: 1 }}>
          <h1 style={{ margin: 0, font: `600 ${narrow ? 20 : 26}px/1 ${FONT.display}`, letterSpacing: '0.02em' }}>Alejandro Treny Ortega</h1>
          {!narrow && <span style={{ font: `11px ${FONT.code}`, opacity: 0.6 }}>16 · 32 · 1</span>}
          <span style={{ marginLeft: 'auto', display: 'flex', gap: 4, alignItems: 'center' }}>
            <span style={{ font: `11px ${FONT.code}`, opacity: 0.6, marginRight: 4 }}>{lang === 'es' ? 'Objetos' : 'Objects'}</span>
            {VARIANTS.map((v) => (
              <button key={v.id} type="button" onClick={() => { setVariant(v.id); setFlipped(false); }} style={pill(variant === v.id)}>{v[lang]}</button>
            ))}
            <span style={{ width: 10 }} />
            {(['es', 'en'] as Lang[]).map((l) => (
              <button key={l} type="button" onClick={() => setLang(l)} style={pill(lang === l)}>{l.toUpperCase()}</button>
            ))}
          </span>
        </header>
        <svg ref={svg} width={stageW} height={stageH} viewBox={`${-stageW / 2} ${-stageH / 2} ${stageW} ${stageH}`} style={{ display: 'block', overflow: 'visible', position: 'relative', zIndex: 2, opacity: reading ? 0.12 : 1, transition: 'opacity .35s' }}>
          {variant === 'vitrina' && glass.length > 2 && (
            <polygon points={glass.map((q) => `${q.x},${q.y}`).join(' ')} fill={INK.lime} fillOpacity={showcaseOn ? 0.07 : 0}
              stroke={INK.lime} strokeOpacity={showcaseOn ? 0.35 : 0} strokeWidth={1} style={{ transition: 'fill-opacity .3s, stroke-opacity .3s' }} />
          )}
          {/* Spokes: every page is the same distance from the centre. They show while the figure breathes. */}
          {c > 0.001 && verts.map((f) => (
            <line key={`s${f}`} x1={0} y1={0} x2={pts[f].x} y2={pts[f].y} stroke={INK.lime}
              strokeOpacity={0.55 * Math.sin(c * Math.PI) + 0.08} strokeWidth={0.8} strokeDasharray="2 4" />
          ))}
          {edges.map(([p, q]) => {
            const hot = (p === current && neighbours.has(q)) || (q === current && neighbours.has(p));
            const n = near((pts[p].depth + pts[q].depth) / 2);
            const inCase = variant === 'vitrina' && cellSet.has(p) && cellSet.has(q) && showcaseOn;
            return <line key={p + q} x1={pts[p].x} y1={pts[p].y} x2={pts[q].x} y2={pts[q].y}
              stroke={(hot || inCase) && fade > 0.5 ? INK.lime : INK.blue} strokeOpacity={(hot ? 0.95 : 0.25 + 0.65 * n) * (0.3 + 0.7 * fade)}
              strokeWidth={hot ? 2.4 : 0.8 + 1.6 * n} strokeLinecap="round" />;
          })}
          {verts.map((f) => {
            const p = pts[f];
            const isCur = f === current, isNb = neighbours.has(f);
            const n = near(p.depth);
            const r = ((isCur ? 9 : 3 + 3 * n) * Math.min(1.4, p.scale)) * (0.4 + 0.6 * fade);
            return (
              <g key={f} transform={`translate(${p.x} ${p.y})`} style={{ cursor: inPages ? 'pointer' : 'default' }} onClick={() => go(f)}>
                <circle r={Math.max(r, 12)} fill="transparent" />
                <circle r={r} fill={isCur ? INK.lime : isNb ? '#fff' : INK.blue} fillOpacity={isCur || isNb ? 1 : 0.35 + 0.65 * n}
                  stroke={isCur ? '#fff' : 'none'} strokeWidth={2} />
                {fade > 0.6 && <text x={r + 6} y={4} fill={isCur ? INK.lime : '#fff'} fillOpacity={(isCur ? 1 : isNb ? 0.95 : 0.2 + 0.5 * n) * fade}
                  style={{ font: `${isCur ? 600 : 500} ${isCur ? 14 : 11}px ${FONT.code}`, pointerEvents: 'none' }}>
                  {f}{(isCur || isNb) ? ` · ${tx(RECTO_FACE_DEFS[f].title, lang)}` : ''}
                </text>}
              </g>
            );
          })}
          {/* The centre: «Lo demás». One step from every page. */}
          <g style={{ cursor: 'pointer' }} onClick={toPoster} opacity={mode === 'poster' ? 0 : 1}>
            <circle r={16} fill="transparent" />
            <circle r={4 + 6 * c} fill={c > 0.5 ? INK.lime : 'none'} stroke={INK.lime} strokeWidth={1.5} />
            <circle r={10 + 4 * Math.sin(yaw * 20)} fill="none" stroke={INK.lime} strokeOpacity={0.35 * fade} />
            {fade > 0.6 && <text x={0} y={30} textAnchor="middle" fill={INK.lime} fillOpacity={0.85 * fade}
              style={{ font: `500 11px ${FONT.code}`, pointerEvents: 'none' }}>{lang === 'es' ? 'Lo demás · espacio' : 'The rest · space'}</text>}
          </g>
        </svg>
        {variant === 'vitrina' && companions.length > 0 && (() => {
          const w = Math.min(340, Math.max(220, cbox.x1 - cbox.x0)), h = Math.min(190, Math.max(110, cbox.y1 - cbox.y0));
          const cx = (cbox.x0 + cbox.x1) / 2, cy = (cbox.y0 + cbox.y1) / 2;
          return <div style={{
            position: 'absolute', left: stageW / 2 + cx - w / 2, top: stageH / 2 + cy - h / 2, width: w, height: h, zIndex: 3,
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10,
            opacity: showcaseOn ? 1 : 0, transition: 'opacity .3s', pointerEvents: showcaseOn ? 'auto' : 'none',
          }}>
            {companions.map((kind) => {
              const meta = objectByKind(kind)!.meta;
              const sc = fit(meta, w / 2 - 14, h - 30);
              return <figure key={kind} className="tess-obj" style={{ margin: 0, display: 'grid', justifyItems: 'center', gap: 6 }}>
                <div style={{ width: meta.size.w * MM * sc, height: meta.size.h * MM * sc, position: 'relative' }}>
                  <div style={{ transform: `scale(${sc})`, transformOrigin: '0 0', position: 'absolute', filter: 'drop-shadow(0 10px 24px rgba(0,0,0,.45))' }}>
                    <Mini kind={kind} lang={lang} active={showcaseOn} table={table} />
                  </div>
                  <button type="button" className="tess-hit" aria-label={tx(meta.name, lang)}
                    onClick={(ev) => { const r = ev.currentTarget.getBoundingClientRect(); setExhibit({ kind, x: r.left + r.width / 2, y: r.top + r.height / 2 }); }} />
                </div>
                <figcaption style={{ font: `600 11px ${FONT.code}`, color: INK.lime, whiteSpace: 'nowrap' }}>{tx(meta.name, lang)}</figcaption>
              </figure>;
            })}
          </div>;
        })()}
        <footer style={{ position: 'absolute', zIndex: 4, left: 24, bottom: 20, display: 'flex', alignItems: 'end', gap: 20, opacity: fade }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 22px)', gap: 3 }}>
            {GRID.map((f) => {
              return <button key={f} type="button" onClick={() => go(f)} title={f} style={{
                width: 22, height: 22, padding: 0, cursor: 'pointer', font: `9px ${FONT.code}`,
                background: f === current ? INK.lime : neighbours.has(f) ? 'rgba(255,255,255,.85)' : 'rgba(12,74,234,.45)',
                color: f === current || neighbours.has(f) ? INK.navy : 'rgba(255,255,255,.75)', border: 0,
              }}>{f}</button>;
            })}
          </div>
          {!narrow && <p style={{ margin: 0, font: `11px/1.6 ${FONT.code}`, opacity: 0.65, maxWidth: 380 }}>
            ← → columna · ↑ ↓ fila · clic en cualquier vértice.<br />
            Espacio: todo se recoge en el centro y de ahí sale «Lo demás». Esc cierra.<br />
            {variant === 'dorso' ? 'Objetos · Dorso: «Dar la vuelta» o F gira la página; detrás están sus dos objetos.'
              : variant === 'centro' ? 'Objetos · Centro: los 71 objetos están en «Lo demás», bajo el póster.'
              : 'Objetos · Vitrina: la celda más interior del vértice es una vitrina con sus dos objetos.'}
          </p>}
        </footer>
      </section>
      <section style={{ flex: 1, display: 'grid', placeItems: 'center', padding: narrow ? 16 : '24px 24px 24px 0' }}>
        <div style={{ display: 'grid', gap: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', font: `12px ${FONT.code}`, color: INK.lime, opacity: inPages ? 1 : 0, transition: 'opacity .2s' }}>
            <span>{shown.face} · {tx(RECTO_FACE_DEFS[shown.face].title, lang)}</span>
            {variant === 'dorso' && <button type="button" onClick={() => setFlipped((x) => !x)} style={pill(flipped)}>
              {flipped ? (lang === 'es' ? '↺ Volver a la página' : '↺ Back to the page') : (lang === 'es' ? '↻ Dar la vuelta · F' : '↻ Turn over · F')}
            </button>}
          </div>
          <div ref={cardFrame} style={{ width: faceW * fScale, height: faceH * fScale }}
            onPointerDownCapture={(e) => { press.current = { x: e.clientX, y: e.clientY }; }}>
            <div ref={card} style={{ width: '100%', height: '100%', perspective: 1800 }}>
              <div style={{
                position: 'relative', width: '100%', height: '100%', transformStyle: 'preserve-3d',
                transform: `rotateY(${flipped && variant === 'dorso' ? 180 : 0}deg)`, transition: 'transform 650ms cubic-bezier(.3,.7,.2,1)',
              }}>
                <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', background: '#fff', boxShadow: '0 20px 60px rgba(0,0,0,.35)', backfaceVisibility: 'hidden' }}>
                  <div style={{ width: faceW, height: faceH, transform: `scale(${fScale})`, transformOrigin: '0 0', color: INK.navy }}>
                    <Component id={shown.face} lang={lang} state={reading ? 'reading' : 'focus'} reading={reading?.slug ?? null} onRead={openArticle}
                      onGo={(target) => { if (target in RECTO_FACE_DEFS) go(target as RectoFaceId); }} light="day" />
                  </div>
                </div>
                {variant === 'dorso' && (
                  <div style={{
                    position: 'absolute', inset: 0, background: '#f5f6f4', color: INK.navy, transform: 'rotateY(180deg)', backfaceVisibility: 'hidden',
                    boxShadow: '0 20px 60px rgba(0,0,0,.35)', display: 'grid', gridTemplateRows: 'auto 1fr auto', padding: 28 * (fScale / 0.55), boxSizing: 'border-box',
                  }}>
                    <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', borderBottom: `1px solid ${INK.navy}33`, paddingBottom: 10 }}>
                      <strong style={{ font: `600 28px/1 ${FONT.display}` }}>{lang === 'es' ? 'En la mesa' : 'On the table'}</strong>
                      <code style={{ font: `11px ${FONT.code}`, color: INK.blue }}>{shown.face} · {lang === 'es' ? 'dorso' : 'back'}</code>
                    </header>
                    <div style={{ display: 'grid', gridTemplateColumns: (COMPANIONS[shown.face] ?? []).length ? '1fr 1fr' : '1fr', alignItems: 'center', gap: 20 }}>
                      {(COMPANIONS[shown.face] ?? []).length === 0 && <p style={{ font: `500 16px ${FONT.text}`, opacity: 0.6, textAlign: 'center' }}>
                        {lang === 'es' ? 'Esta página no lleva objetos.' : 'This page carries no objects.'}</p>}
                      {(COMPANIONS[shown.face] ?? []).map((kind) => {
                        const meta = objectByKind(kind)!.meta;
                        const boxW = faceW * fScale / 2 - 46, boxH = faceH * fScale * 0.48;
                        const sc = fit(meta, boxW, boxH);
                        return <figure key={kind} className="tess-obj" style={{ margin: 0, display: 'grid', justifyItems: 'center', gap: 10 }}>
                          <div style={{ width: meta.size.w * MM * sc, height: meta.size.h * MM * sc, position: 'relative' }}>
                            <div style={{ transform: `scale(${sc})`, transformOrigin: '0 0', position: 'absolute', filter: 'drop-shadow(0 8px 16px rgba(23,41,89,.25))' }}>
                              <Mini kind={kind} lang={lang} active={flipped} table={table} />
                            </div>
                            <button type="button" className="tess-hit" aria-label={tx(meta.name, lang)}
                              onClick={(ev) => { const r = ev.currentTarget.getBoundingClientRect(); setExhibit({ kind, x: r.left + r.width / 2, y: r.top + r.height / 2 }); }} />
                          </div>
                          <figcaption style={{ textAlign: 'center', maxWidth: boxW }}>
                            <strong style={{ display: 'block', font: `600 20px/1.05 ${FONT.display}` }}>{tx(meta.name, lang)}</strong>
                            <span style={{ font: `12px/1.35 ${FONT.text}`, opacity: 0.75 }}>{tx(meta.caption, lang)}</span>
                          </figcaption>
                        </figure>;
                      })}
                    </div>
                    <footer style={{ font: `11px ${FONT.code}`, opacity: 0.55 }}>{lang === 'es' ? 'Pulsa un objeto para traerlo cerca.' : 'Press an object to bring it close.'}</footer>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>
      {reading && (
        <div ref={readFrame} className="tess-galley" style={{
          position: 'fixed', top: 16, bottom: 16, left: narrow ? 8 : 24, width: narrow ? view.w - 16 : Math.min(620, stageW - 48), zIndex: 4,
          ['--galley-right' as string]: '0px', ['--galley-width' as string]: '100%',
        }}>
          <div ref={readEl} style={{ position: 'absolute', inset: 0 }}>
            <Galley slug={reading.slug} siblings={RECTO_FACE_DEFS[shown.face].entries} face={shown.face} lang={lang} onRead={openArticle} />
          </div>
        </div>
      )}
      {exhibit && (() => {
        const obj = objectByKind(exhibit.kind);
        if (!obj) return null;
        const { meta, Component: Obj } = obj;
        const ppm = exhibitScale(meta.size, { w: view.w * 0.7, h: view.h });
        return (
          <div style={{ position: 'fixed', inset: 0, zIndex: 6, display: 'grid', placeItems: 'center', background: 'rgba(23,41,89,.55)' }}
            onClick={(e) => { if (e.target === e.currentTarget) closeExhibit(); }}>
            <div ref={exFrame} style={{ display: 'flex', gap: 28, alignItems: 'center', flexWrap: 'wrap', justifyContent: 'center', maxWidth: '94vw' }}>
              <div ref={exEl} style={{ display: 'flex', gap: 28, alignItems: 'center', flexWrap: 'wrap', justifyContent: 'center' }}>
                <div style={{ position: 'relative', width: meta.size.w * ppm, height: meta.size.h * ppm }}>
                  <div style={{ position: 'absolute', width: meta.size.w * MM, height: meta.size.h * MM, transform: `scale(${ppm / MM})`, transformOrigin: '0 0' }}>
                    <Suspense fallback={null}>
                      <Obj lang={lang} active pxPerMm={ppm} reducedMotion={false} table={table} />
                    </Suspense>
                  </div>
                </div>
                <aside style={{ width: 260, background: '#fff', color: INK.navy, padding: '16px 18px', borderTop: `3px solid ${INK.lime}` }}>
                  <h2 style={{ margin: '0 0 8px', font: `600 30px/1 ${FONT.display}` }}>{tx(meta.name, lang)}</h2>
                  <p style={{ margin: '0 0 8px', font: `14px/1.45 ${FONT.text}` }}>{tx(meta.info.what, lang)}</p>
                  <p style={{ margin: 0, font: `13px/1.45 ${FONT.text}`, opacity: 0.75 }}>{tx(meta.info.how, lang)}</p>
                </aside>
              </div>
            </div>
            <button type="button" onClick={closeExhibit} style={{ ...pill(false), position: 'fixed', top: 18, right: 18 }}>
              {lang === 'es' ? 'Volver · esc' : 'Back · esc'}
            </button>
          </div>
        );
      })()}
      {(mode === 'poster' || mode === 'opening') && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 5, overflowY: variant === 'centro' ? 'auto' : 'hidden' }}>
          <div ref={posterFrame} style={{ width: posterW * pScale, margin: '0 auto', paddingTop: (view.h - posterH * pScale) / 2 }}>
            <div ref={poster}>
              <div style={{ width: posterW * pScale, height: posterH * pScale, overflow: 'hidden', background: '#fff', boxShadow: '0 30px 80px rgba(0,0,0,.45)' }}>
                <div style={{ width: posterW, height: posterH, transform: `scale(${pScale})`, transformOrigin: '0 0', color: INK.navy }}>
                  <PosterSheet lang={lang} onRead={() => {}} />
                </div>
              </div>
              {variant === 'centro' && (
                <section style={{ padding: '56px 0 80px' }}>
                  <header style={{ display: 'flex', alignItems: 'baseline', gap: 14, marginBottom: 20 }}>
                    <h2 style={{ margin: 0, font: `600 44px/1 ${FONT.display}`, color: '#fff' }}>{lang === 'es' ? 'La mesa' : 'The table'}</h2>
                    <code style={{ font: `12px ${FONT.code}`, color: INK.lime }}>{OBJECTS.length} {lang === 'es' ? 'objetos · ↓ sigue bajando' : 'objects · ↓ keep scrolling'}</code>
                  </header>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 12 }}>
                    {OBJECTS.map(({ meta }) => {
                      const sc = fit(meta, 128, 104);
                      return <figure key={meta.kind} className="tess-tile" style={{ margin: 0, background: '#f5f6f4', color: INK.navy, padding: '14px 10px 10px', display: 'grid', gridTemplateRows: '108px auto', justifyItems: 'center', gap: 8, position: 'relative' }}>
                        <div style={{ width: meta.size.w * MM * sc, height: meta.size.h * MM * sc, position: 'relative', alignSelf: 'center' }}>
                          <div style={{ transform: `scale(${sc})`, transformOrigin: '0 0', position: 'absolute' }}>
                            <Mini kind={meta.kind} lang={lang} active={false} table={table} />
                          </div>
                        </div>
                        <figcaption style={{ font: `600 15px/1.05 ${FONT.display}`, textAlign: 'center' }}>{tx(meta.name, lang)}</figcaption>
                        <button type="button" className="tess-hit" aria-label={tx(meta.name, lang)}
                          onClick={(ev) => { const r = ev.currentTarget.getBoundingClientRect(); setExhibit({ kind: meta.kind, x: r.left + r.width / 2, y: r.top + r.height / 2 }); }} />
                      </figure>;
                    })}
                  </div>
                </section>
              )}
            </div>
          </div>
          <button type="button" onClick={toPages} style={{ ...pill(false), position: 'fixed', top: 18, right: 18, background: INK.navy }}>
            {lang === 'es' ? 'Volver · esc' : 'Back · esc'}
          </button>
        </div>
      )}
      <style>{`.tess-galley .hg-paper { animation: none !important; }
        .tess-hit { position: absolute; inset: 0; background: transparent; border: 0; cursor: pointer; }
        .tess-obj, .tess-tile { transition: transform .25s cubic-bezier(.2,.8,.2,1); }
        .tess-obj:hover, .tess-tile:hover { transform: translateY(-3px); }
        .tess-tile:hover { outline: 2px solid ${INK.lime}; }
`}</style>
    </main>
  );
}

// Keep the derivation honest: every face has exactly four tesseract neighbours,
// and they are its four torus neighbours.
if (import.meta.env.DEV) {
  for (const f of RECTO_FACES) {
    const { col, row } = cellOf(f);
    const torus = new Set([faceAt(col + 1, row), faceAt(col - 1, row), faceAt(col, row + 1), faceAt(col, row - 1)]);
    const cube = EDGES.filter((e) => e.includes(f)).map((e) => (e[0] === f ? e[1] : e[0]));
    if (cube.length !== 4 || cube.some((g) => !torus.has(g))) console.error('tesseract mapping broken at', f);
  }
}
