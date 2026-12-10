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

import { useCallback, useEffect, useRef, useState } from 'react';
import { RECTO_FACE_DEFS } from '../faces/registry';
import { RECTO_FACES, type RectoFaceId } from '../sheet/ids';
import { tx, type Lang } from '../i18n';
import { FONT, INK, MM, SHEET } from '../tokens';

export const title = 'Teseracto: las 16 páginas en un hipercubo';

type V4 = [number, number, number, number];
type M4 = number[][]; // row-major 4 × 4

const GRAY = [0, 1, 3, 2];
const COLS = ['A', 'B', 'C', 'D'];
const DURATION = 700;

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

export default function TesseractLab() {
  const [lang, setLang] = useState<Lang>('es');
  const [current, setCurrent] = useState<RectoFaceId>('A1');
  const [pose, setPose] = useState<{ rot: M4; yaw: number }>(() => ({ rot: rotTowards(VERTS.A1, FRONT, 1), yaw: 0 }));
  const base = useRef<M4>(rotTowards(VERTS.A1, FRONT, 1));
  const anim = useRef<{ from: RectoFaceId; to: RectoFaceId; start: number } | null>(null);
  const queue = useRef<RectoFaceId[]>([]);
  const at = useRef<RectoFaceId>('A1');
  const [view, setView] = useState({ w: window.innerWidth, h: window.innerHeight });

  useEffect(() => {
    const resize = () => setView({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', resize);
    let raf = 0;
    const loop = (now: number) => {
      const a = anim.current;
      if (a && now - a.start >= DURATION) {
        base.current = mul(base.current, rotTowards(VERTS[a.to], VERTS[a.from], 1));
        anim.current = null;
      }
      if (!anim.current && queue.current.length) {
        const next = queue.current.shift()!;
        anim.current = { from: at.current, to: next, start: now };
        at.current = next;
        setCurrent(next);
      }
      const live = anim.current;
      const t = live ? ease(Math.min(1, (now - live.start) / DURATION)) : 1;
      const rot = live ? mul(base.current, rotTowards(VERTS[live.to], VERTS[live.from], t)) : base.current;
      setPose({ rot, yaw: Math.sin(now / 2400) * 0.12 });
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', resize); };
  }, []);

  const go = useCallback((target: RectoFaceId) => {
    const from = queue.current.length ? queue.current[queue.current.length - 1] : at.current;
    if (target !== from) queue.current.push(...path(from, target));
  }, []);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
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
  }, []);

  const { rot, yaw } = pose;

  const narrow = view.w < 900;
  const stageW = narrow ? view.w : view.w * 0.56;
  const stageH = narrow ? view.w * 1.25 : view.h;
  const size = Math.min(stageW, stageH) * (narrow ? 0.13 : 0.16);
  const pts = Object.fromEntries(RECTO_FACES.map((f) => [f, project(apply(rot, VERTS[f]), yaw, size)])) as Record<RectoFaceId, ReturnType<typeof project>>;
  const { col, row } = cellOf(current);
  const neighbours = new Set([faceAt(col + 1, row), faceAt(col - 1, row), faceAt(col, row + 1), faceAt(col, row - 1)]);
  const depths = RECTO_FACES.map((f) => pts[f].depth);
  const dMin = Math.min(...depths), dMax = Math.max(...depths);
  const near = (d: number) => (d - dMin) / (dMax - dMin || 1);

  const edges = [...EDGES].sort((p, q) => pts[p[0]].depth + pts[p[1]].depth - pts[q[0]].depth - pts[q[1]].depth);
  const verts = [...RECTO_FACES].sort((p, q) => pts[p].depth - pts[q].depth);

  // The page beside it: the real face, scaled to fit.
  const faceW = SHEET.faceW * MM, faceH = SHEET.faceH * MM;
  const panelW = narrow ? view.w - 32 : view.w * 0.44 - 48;
  const panelH = narrow ? view.h * 0.9 : view.h - 120;
  const fScale = Math.min(panelW / faceW, panelH / faceH);
  const { Component } = RECTO_FACE_DEFS[current];
  const title = tx(RECTO_FACE_DEFS[current].title, lang);

  return (
    <main style={{
      minHeight: '100vh', background: INK.navy, color: '#fff', fontFamily: FONT.text,
      display: 'flex', flexDirection: narrow ? 'column' : 'row', overflowX: 'hidden',
    }}>
      <section style={{ position: 'relative', width: stageW, height: stageH, flex: 'none' }}>
        <header style={{ position: 'absolute', top: 20, left: 24, right: 24, display: 'flex', alignItems: 'baseline', gap: 16, zIndex: 1 }}>
          <h1 style={{ margin: 0, font: `600 ${narrow ? 20 : 26}px/1 ${FONT.display}`, letterSpacing: '0.02em' }}>Alejandro Treny Ortega</h1>
          {!narrow && <span style={{ font: `11px ${FONT.code}`, opacity: 0.6 }}>16 páginas · 16 vértices · 32 aristas</span>}
          <span style={{ marginLeft: 'auto', display: 'flex', gap: 4 }}>
            {(['es', 'en'] as Lang[]).map((l) => (
              <button key={l} type="button" onClick={() => setLang(l)} style={{
                font: `600 12px ${FONT.code}`, padding: '4px 8px', cursor: 'pointer', border: '1px solid rgba(255,255,255,.3)',
                background: lang === l ? INK.lime : 'transparent', color: lang === l ? INK.navy : '#fff',
              }}>{l.toUpperCase()}</button>
            ))}
          </span>
        </header>
        <svg width={stageW} height={stageH} viewBox={`${-stageW / 2} ${-stageH / 2} ${stageW} ${stageH}`} style={{ display: 'block' }}>
          {edges.map(([p, q]) => {
            const hot = (p === current && neighbours.has(q)) || (q === current && neighbours.has(p));
            const n = near((pts[p].depth + pts[q].depth) / 2);
            return <line key={p + q} x1={pts[p].x} y1={pts[p].y} x2={pts[q].x} y2={pts[q].y}
              stroke={hot ? INK.lime : INK.blue} strokeOpacity={hot ? 0.95 : 0.25 + 0.65 * n}
              strokeWidth={hot ? 2.4 : 0.8 + 1.6 * n} strokeLinecap="round" />;
          })}
          {verts.map((f) => {
            const p = pts[f];
            const isCur = f === current, isNb = neighbours.has(f);
            const n = near(p.depth);
            const r = (isCur ? 9 : 3 + 3 * n) * Math.min(1.4, p.scale);
            return (
              <g key={f} transform={`translate(${p.x} ${p.y})`} style={{ cursor: 'pointer' }} onClick={() => go(f)}>
                <circle r={Math.max(r, 12)} fill="transparent" />
                <circle r={r} fill={isCur ? INK.lime : isNb ? '#fff' : INK.blue} fillOpacity={isCur || isNb ? 1 : 0.35 + 0.65 * n}
                  stroke={isCur ? '#fff' : 'none'} strokeWidth={2} />
                <text x={r + 6} y={4} fill={isCur ? INK.lime : '#fff'} fillOpacity={isCur ? 1 : isNb ? 0.95 : 0.2 + 0.5 * n}
                  style={{ font: `${isCur ? 600 : 500} ${isCur ? 14 : 11}px ${FONT.code}`, pointerEvents: 'none' }}>
                  {f}{(isCur || isNb) ? ` · ${tx(RECTO_FACE_DEFS[f].title, lang)}` : ''}
                </text>
              </g>
            );
          })}
        </svg>
        <footer style={{ position: 'absolute', left: 24, bottom: 20, display: 'flex', alignItems: 'end', gap: 20 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 22px)', gap: 3 }}>
            {GRID.map((f) => {
              return <button key={f} type="button" onClick={() => go(f)} title={f} style={{
                width: 22, height: 22, padding: 0, cursor: 'pointer', font: `9px ${FONT.code}`,
                background: f === current ? INK.lime : neighbours.has(f) ? 'rgba(255,255,255,.85)' : 'rgba(12,74,234,.45)',
                color: f === current || neighbours.has(f) ? INK.navy : 'rgba(255,255,255,.75)', border: 0,
              }}>{f}</button>;
            })}
          </div>
          {!narrow && <p style={{ margin: 0, font: `11px/1.6 ${FONT.code}`, opacity: 0.65, maxWidth: 360 }}>
            ← → columna · ↑ ↓ fila · clic en cualquier vértice.<br />
            Los bordes se tocan: D sigue a A y 4 sigue a 1. Cada tecla es una arista; cada arista, un giro de 60° en 4D.
          </p>}
        </footer>
      </section>
      <section style={{ flex: 1, display: 'grid', placeItems: 'center', padding: narrow ? 16 : '24px 24px 24px 0' }}>
        <div style={{ display: 'grid', gap: 10 }}>
          <div style={{ font: `12px ${FONT.code}`, color: INK.lime }}>{current} · {title}</div>
          <div key={current} style={{
            width: faceW * fScale, height: faceH * fScale, overflow: 'hidden', background: '#fff',
            boxShadow: '0 20px 60px rgba(0,0,0,.35)', animation: 'tess-in 420ms cubic-bezier(.2,.8,.2,1)',
          }}>
            <div style={{ width: faceW, height: faceH, transform: `scale(${fScale})`, transformOrigin: '0 0', color: INK.navy }}>
              <Component id={current} lang={lang} state="focus" reading={null} onRead={() => {}}
                onGo={(target) => { if (target in RECTO_FACE_DEFS) go(target as RectoFaceId); }} light="day" />
            </div>
          </div>
        </div>
      </section>
      <style>{`@keyframes tess-in { from { opacity: 0; transform: perspective(900px) rotateY(-24deg) scale(.92); } to { opacity: 1; transform: none; } }`}</style>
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
