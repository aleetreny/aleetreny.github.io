/* ---------- fold engine ----------
   The sheet is a tree of rigid panels joined by hinges along the crease lines.
   A tree is rooted at one panel; that panel stays put and the others fold onto it.
   Every frame: hinge angles -> panel matrices (sheet space) -> world -> DOM. */
const W = 560, H = 792, T = 1.4;               // panel size, paper thickness (px)
const PERSP = 1800;
const pid = (c, r) => c + COLS * r;
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const LIGHT = norm([-0.42, -0.52, 0.74]);       // towards the light: top-left, above
const FLAT_LIT = LIGHT[2];

function norm(v) { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }
const sub = (a, b) => [a.x - b.x, a.y - b.y, a.z - b.z];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const pt = (m, x, y, z = 0) => m.transformPoint(new DOMPoint(x, y, z));
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, k) => a + (b - a) * k;

/* easing: paper starts quickly and settles gently */
const E = {
  fold: (t) => 1 - Math.pow(1 - t, 2.6),
  flop: (t) => 1 - Math.pow(1 - t, 2.1) * Math.cos(t * Math.PI * 0.62), // falls open, settles flat
  cam: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  inout: (t) => 0.5 - Math.cos(Math.PI * t) / 2,
  lin: (t) => t,
};

/* crease memory: how the map was first folded (as seen from side A) */
const CREASE_V = { 1: -1, 2: +1, 3: -1 };      // -1 mountain, +1 valley
const REST = 3.4;                              // degrees of relaxed crease memory

function hingeM(side, th, d) {
  const m = new DOMMatrix();
  switch (side) {
    case 'right': return m.translate(W, 0, d).rotateAxisAngle(0, 1, 0, th).translate(0, 0, -d);
    case 'left': return m.translate(0, 0, d).rotateAxisAngle(0, 1, 0, th).translate(-W, 0, -d);
    case 'down': return m.translate(0, H, d).rotateAxisAngle(1, 0, 0, th).translate(0, 0, -d);
    case 'up': return m.translate(0, 0, d).rotateAxisAngle(1, 0, 0, th).translate(0, -H, -d);
  }
}
/* which way a positive angle swings each kind of child: +1 toward local +z */
const SWING = {};
for (const s of ['right', 'left', 'down', 'up']) SWING[s] = Math.sign(pt(hingeM(s, 90, 0), W / 2, H / 2).z);

function buildTree(rc, rr) {
  const o = 1 - rr, edges = [];
  for (let c = rc - 1; c >= 0; c--) edges.push({ p: pid(c + 1, rr), ch: pid(c, rr), side: 'left', kind: 'v', crease: c + 1 });
  for (let c = rc + 1; c < COLS; c++) edges.push({ p: pid(c - 1, rr), ch: pid(c, rr), side: 'right', kind: 'v', crease: c });
  for (let c = 0; c < COLS; c++) edges.push({ p: pid(c, rr), ch: pid(c, o), side: o > rr ? 'down' : 'up', kind: 'h' });
  for (const e of edges) {
    e.th = 0; e.d = 0;
    // relaxed crease memory: mountain = child dips toward local -z
    const want = e.kind === 'v' ? CREASE_V[e.crease] : 0;
    e.rest = want === 0 ? 0 : REST * want * SWING[e.side];
  }
  const kids = {};
  for (const e of edges) (kids[e.p] = kids[e.p] || []).push(e.ch);
  const subtree = (p) => { const out = [p]; for (const k of kids[p] || []) out.push(...subtree(k)); return out; };
  return { root: pid(rc, rr), rc, rr, edges, subtree, edge: (p, ch) => edges.find((e) => e.p === p && e.ch === ch) };
}

/* ---------- sheet state ---------- */
const sheet = {
  tree: buildTree(0, 0),
  root: { x: 0, y: 0, rz: 0 },      // where the root panel lies on the table
  restAmt: 0,                         // 0 = pressed flat/folded, 1 = relaxed creases
  lift: 0,                            // height above the table
  flipM: new DOMMatrix(),             // accumulated turns of the whole sheet
  flipAnim: null,                     // {axis:[x,y,z], pivot:[x,y,z], deg}
  cam: { cx: W / 2, cy: H / 2, cz: 0, s: 0.7, tilt: 16 },
};

function rootMatrix(root) {
  return new DOMMatrix().translate(root.x, root.y, 0).translate(W / 2, H / 2).rotate(0, 0, root.rz).translate(-W / 2, -H / 2);
}
function flipMatrix(f) {
  if (!f) return new DOMMatrix();
  return new DOMMatrix().translate(f.pivot[0], f.pivot[1], f.pivot[2])
    .rotateAxisAngle(f.axis[0], f.axis[1], f.axis[2], f.deg).translate(-f.pivot[0], -f.pivot[1], -f.pivot[2]);
}
function baseMatrix(st = sheet) {
  return new DOMMatrix().translate(0, 0, st.lift).multiply(flipMatrix(st.flipAnim)).multiply(st.flipM);
}
/* panel matrices in world space (before the camera) */
function solve(tree, rootM, base, angleOf) {
  const M = new Array(COLS * ROWS);
  M[tree.root] = base.multiply(rootM);
  for (const e of tree.edges) {
    const [th, d] = angleOf(e);
    M[e.ch] = M[e.p].multiply(hingeM(e.side, th, d));
  }
  return M;
}
const liveAngles = (e) => [e.th + e.rest * sheet.restAmt, e.d];
function currentMatrices() { return solve(sheet.tree, rootMatrix(sheet.root), baseMatrix(), liveAngles); }

const centerZ = (m) => pt(m, W / 2, H / 2).z;
const facingZ = (m) => Math.sign(pt(m, 0, 0, 1).z - pt(m, 0, 0, 0).z) || 1;

/* ---------- planning a fold ----------
   steps: [[group, group...], ...]; a group is a list of edges that turn together
   about one shared axis. Each group folds its subtree flat behind everything that
   stays, so layers never pass through each other. Returns final angle/offset per edge. */
function planFold(tree, rootM, base, steps) {
  const th = new Map(), dd = new Map();
  for (const e of tree.edges) { th.set(e, 0); dd.set(e, 0); }
  const get = (e) => [th.get(e), dd.get(e)];
  for (const step of steps) for (const group of step) {
    const M = solve(tree, rootM, base, get);
    const U = new Set(group.flatMap((e) => tree.subtree(e.ch)));
    let zS = Infinity, zU = Infinity;
    for (let i = 0; i < M.length; i++) { const z = centerZ(M[i]); if (U.has(i)) zU = Math.min(zU, z); else zS = Math.min(zS, z); }
    const a = (zS + zU) / 2 - T / 2;                          // shared axis depth (world)
    for (const e of group) {
      const d = (a - centerZ(M[e.p])) * facingZ(M[e.p]);      // in the parent's own frame
      dd.set(e, d);
      th.set(e, 180 * (Math.sign(d) === SWING[e.side] ? 1 : -1));
    }
  }
  return { th, dd };
}

/* ---------- DOM ---------- */
const world = document.getElementById('world');
const viewport = document.getElementById('viewport');
const shAmb = document.querySelector('#sh-amb path'), shCon = document.querySelector('#sh-con path');
const shAmbSvg = document.getElementById('sh-amb'), shConSvg = document.getElementById('sh-con');
const shFar = document.querySelector('#sh-far path'), shFarSvg = document.getElementById('sh-far');
const shadowLayer = document.getElementById('shadow');
const panels = [];
const edgesDom = []; // paper thickness along every crease segment

function creaseDeco(side, c, r) {
  // faint printed crease line + memory shading on the edges of this face
  const g = [];
  const dir = (k) => (side === 'a' ? CREASE_V[k] : -CREASE_V[k]);
  const edgeGrad = (pos, kind) => {
    const dark = kind > 0; // valley seen from this face
    const col = dark ? 'rgba(20,26,30,.085)' : 'rgba(255,255,255,.55)';
    const ang = { l: '90deg', r: '270deg', t: '180deg', b: '0deg' }[pos];
    g.push(`linear-gradient(${ang}, rgba(40,46,52,.16) 0, rgba(40,46,52,.16) 1px, ${col} 1px, transparent 26px)`);
  };
  // in face-local terms, side B mirrors left and right
  const L = side === 'a' ? c - 1 : c + 1, R = side === 'a' ? c + 1 : c - 1;
  if (L >= 0 && L < COLS) edgeGrad('l', dir(Math.max(L, c)));
  if (R >= 0 && R < COLS) edgeGrad('r', dir(Math.max(R, c)));
  const hk = side === 'a' ? -1 : 1;
  if (r === 1) edgeGrad('t', hk);
  if (r === 0) edgeGrad('b', hk);
  return g.join(',');
}

function buildPanels() {
  world.innerHTML = '';
  panels.length = 0;
  for (let i = 0; i < COLS * ROWS; i++) {
    const c = i % COLS, r = (i / COLS) | 0;
    const el = document.createElement('div');
    el.className = 'panel';
    el.dataset.pid = i;
    const faces = {};
    for (const side of ['a', 'b']) {
      const f = document.createElement('div');
      f.className = 'face ' + side;
      f.innerHTML = `<div class="content"></div><div class="ov cr" style="background:${creaseDeco(side, c, r)}"></div>
        <div class="ov ao l"></div><div class="ov ao r"></div><div class="ov ao t"></div><div class="ov ao bt"></div>
        <div class="ov shade"></div><div class="ov hl"></div>`;
      el.appendChild(f);
      faces[side] = {
        el: f, content: f.firstElementChild,
        shade: f.querySelector('.shade'), hl: f.querySelector('.hl'),
        ao: { l: f.querySelector('.ao.l'), r: f.querySelector('.ao.r'), t: f.querySelector('.ao.t'), b: f.querySelector('.ao.bt') },
        cache: {},
      };
    }
    world.appendChild(el);
    panels.push({ c, r, el, faces });
  }
  edgesDom.length = 0;
  const mk = (a, b, kind) => {
    const el = document.createElement('div');
    el.className = 'edge';
    el.innerHTML = '<i></i>';
    world.appendChild(el);
    edgesDom.push({ a, b, kind, el, shade: el.firstChild, vis: false });
  };
  for (let r = 0; r < ROWS; r++) for (let c = 1; c < COLS; c++) mk(pid(c - 1, r), pid(c, r), 'v');
  for (let c = 0; c < COLS; c++) mk(pid(c, 0), pid(c, 1), 'h');
}

function fillFaces() {
  for (let i = 0; i < panels.length; i++) for (const side of ['a', 'b']) {
    const { cls, html, info } = faceHTML(side, i);
    const f = panels[i].faces[side];
    f.el.className = 'face ' + side + (cls ? ' ' + cls : '');
    f.content.innerHTML = html;
    f.info = info;
  }
}

/* ---------- per-frame render ---------- */
const setO = (f, key, el, v) => { v = Math.round(v * 1000) / 1000; if (f.cache[key] !== v) { f.cache[key] = v; el.style.opacity = v; } };
let lastM = null;

function camMatrix(cam = sheet.cam) {
  const vw = innerWidth, vh = innerHeight;
  const Z = PERSP * (1 - 1 / cam.s);
  return new DOMMatrix().translate(vw / 2, vh / 2, Z).rotateAxisAngle(1, 0, 0, cam.tilt).translate(-cam.cx, -cam.cy, -cam.cz);
}

function render() {
  const M = currentMatrices();
  lastM = M;
  const camM = camMatrix();
  world.style.transform = camM.toString();
  shadowLayer.style.transform = camM.toString();
  const geo = M.map((m) => {
    const o = pt(m, 0, 0), x = pt(m, W, 0), y = pt(m, 0, H), cc = pt(m, W / 2, H / 2), xy = pt(m, W, H);
    return { o, x, y, xy, c: cc, n: norm(cross(sub(x, o), sub(y, o))) };
  });
  for (let i = 0; i < panels.length; i++) {
    const p = panels[i], g = geo[i];
    p.el.style.transform = M[i].toString();
    for (const side of ['a', 'b']) {
      const f = p.faces[side];
      const n = side === 'a' ? g.n : [-g.n[0], -g.n[1], -g.n[2]];
      const lit = dot(n, LIGHT);
      setO(f, 's', f.shade, clamp((FLAT_LIT - lit) * 0.62, 0, 0.62));
      setO(f, 'h', f.hl, clamp((lit - FLAT_LIT) * 1.1, 0, 0.35));
      // ambient occlusion in the valley of each crease, from the real dihedral
      const nb = { l: side === 'a' ? p.c - 1 : p.c + 1, r: side === 'a' ? p.c + 1 : p.c - 1 };
      for (const k of ['l', 'r', 't', 'b']) {
        let j = -1;
        if (k === 'l' || k === 'r') { if (nb[k] >= 0 && nb[k] < COLS) j = pid(nb[k], p.r); }
        else if (k === 't' && p.r === 1) j = pid(p.c, 0);
        else if (k === 'b' && p.r === 0) j = pid(p.c, 1);
        let v = 0;
        if (j >= 0) {
          const q = geo[j];
          const rise = dot(sub(q.c, g.c), n) / W;         // neighbour rises toward this face?
          const fold = (1 - dot(g.n, q.n)) / 2;           // 0 flat .. 1 closed
          if (rise > 0.002) v = Math.pow(clamp(fold * 1.6), 0.75) * 0.9;
        }
        setO(f, 'ao' + k, f.ao[k], v);
      }
    }
  }
  renderEdges(geo);
  renderShadow(geo);
}

function renderEdges(geo) {
  for (const e of edgesDom) {
    const A = geo[e.a], B = geo[e.b];
    // shared crease segment on each panel
    const a0 = e.kind === 'v' ? A.x : A.y, a1 = e.kind === 'v' ? A.xy : A.xy;
    const b0 = e.kind === 'v' ? B.o : B.o;
    const v = sub(b0, a0), len = Math.hypot(v[0], v[1], v[2]);
    const show = len > 0.6;
    if (show !== e.vis) { e.vis = show; e.el.style.display = show ? 'block' : 'none'; }
    if (!show) continue;
    const ux = norm(v);
    const along = sub(e.kind === 'v' ? a1 : A.xy, a0);
    const L = Math.hypot(along[0], along[1], along[2]);
    const uy = norm(along);
    const nz = norm(cross(ux, uy));
    const m = e.kind === 'v'
      ? new DOMMatrix([ux[0], ux[1], ux[2], 0, uy[0], uy[1], uy[2], 0, nz[0], nz[1], nz[2], 0, a0.x, a0.y, a0.z, 1])
      : new DOMMatrix([uy[0], uy[1], uy[2], 0, ux[0], ux[1], ux[2], 0, -nz[0], -nz[1], -nz[2], 0, a0.x, a0.y, a0.z, 1]);
    e.el.style.width = (e.kind === 'v' ? len : L) + 'px';
    e.el.style.height = (e.kind === 'v' ? L : len) + 'px';
    e.el.style.transform = m.toString();
    const lit = Math.abs(dot(nz, LIGHT));
    e.shade.style.opacity = clamp(0.5 - lit * 0.55, 0.04, 0.45);
  }
}

/* soft contact shadow: every panel projected along the light onto the table */
const TABLE_Z = -1;
const SH = [0.34, 0.44];
function renderShadow(geo) {
  let zLow = Infinity;
  for (const g of geo) for (const q of [g.o, g.x, g.xy, g.y]) zLow = Math.min(zLow, q.z);
  // anything hanging below the table means the sheet is being held up in the air
  const floor = Math.min(TABLE_Z, zLow - 0.5);
  const held = TABLE_Z - floor;
  let dCon = '', dAmb = '', dFar = '', sumH = 0, nAmb = 0;
  for (const g of geo) {
    const hs = [];
    let P = [g.o, g.x, g.xy, g.y].map((q) => {
      const h = Math.max(0, q.z - floor);
      hs.push(h);
      return [q.x + 4000 + SH[0] * h, q.y + 4000 + SH[1] * h];
    });
    // same winding for every quad, so overlapping panels never punch holes
    let area = 0;
    for (let i = 0; i < 4; i++) { const a = P[i], b = P[(i + 1) % 4]; area += a[0] * b[1] - b[0] * a[1]; }
    if (area < 0) P = P.reverse();
    const d = 'M' + P.map((q) => q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join('L') + 'Z';
    const avg = (hs[0] + hs[1] + hs[2] + hs[3]) / 4, mx = Math.max(...hs);
    // three depths of shadow: touching, near, and held high (soft and faint)
    if (mx < 14) dCon += d;
    if (avg < 90) { dAmb += d; sumH += avg; nAmb++; } else dFar += d;
  }
  const avg = nAmb ? sumH / nAmb : 0;
  shCon.setAttribute('d', dCon);
  shAmb.setAttribute('d', dAmb);
  shFar.setAttribute('d', dFar);
  shAmbSvg.style.filter = `blur(${(8 + avg * 0.18).toFixed(1)}px)`;
  shAmbSvg.style.opacity = (0.3 - Math.min(0.14, held * 0.0005)).toFixed(3);
  shFarSvg.style.filter = 'blur(46px)';
  shFarSvg.style.opacity = '0.07';
  shConSvg.style.filter = `blur(${(1.3 + held * 0.04).toFixed(1)}px)`;
  shConSvg.style.opacity = clamp(0.5 * (1 - held / 40), 0, 0.5).toFixed(3);
}

/* ---------- animation clock + timeline ---------- */
const clock = { manual: false, t: 0, now() { return this.manual ? this.t : performance.now(); } };
let seg = null;            // running segment {start, dur, tracks, done}
const queue = [];          // functions that build the next segment when its turn comes
let busy = false;

function segment(dur, tracks, done) { return { dur: REDUCED ? Math.min(dur, 1) : dur, tracks, done }; }
function runQueue(builders, onEnd) {
  queue.push(...builders);
  if (onEnd) queue.push(() => { onEnd(); return null; });
  if (!seg) next();
}
function next() {
  while (queue.length) {
    const s = queue.shift()();
    if (!s) continue;
    seg = s; seg.start = clock.now(); busy = true;
    world.classList.add('moving');
    if (!clock.manual && !ticking) { ticking = true; requestAnimationFrame(tick); }
    return;
  }
  seg = null; busy = false;
  world.classList.remove('moving');
  afterIdle();
}
function step() {
  if (!seg) return;
  const el = clock.now() - seg.start;
  for (const k of seg.tracks) {
    const span = Math.max(1, (k.t1 ?? seg.dur) - (k.t0 || 0));
    const u = REDUCED ? 1 : clamp((el - (k.t0 || 0)) / span);
    k.f((k.ease || E.lin)(u), u);
  }
  render();
  if (el >= seg.dur) { const d = seg.done; seg = null; d && d(); next(); }
}
let ticking = false;
function tick() { step(); if (seg && !clock.manual) requestAnimationFrame(tick); else ticking = false; }
let afterIdle = () => {};

/* tracks that move hinges from where they are to a plan */
function hingeTracks(edgesWithTarget, t0, dur, stagger = 0, ease) {
  return edgesWithTarget.map(({ e, th, d }, i) => {
    const from = e.th, fromD = e.d, closing = Math.abs(th) > Math.abs(from);
    const useD = closing ? d : fromD;
    return {
      t0: t0 + i * stagger, t1: t0 + i * stagger + dur,
      ease: ease || (closing ? E.fold : E.flop),
      f: (k) => { e.th = lerp(from, th, k); e.d = useD; if (k >= 1 && !closing) e.d = d; },
    };
  });
}
function camTrack(to, t0, t1, ease = E.cam) {
  const from = { ...sheet.cam };
  return { t0, t1, ease, f: (k) => { for (const key in to) sheet.cam[key] = lerp(from[key], to[key], k); } };
}
function valTrack(obj, key, to, t0, t1, ease = E.inout) {
  let from = null;
  return { t0, t1, ease, f: (k) => { if (from === null) from = obj[key]; obj[key] = lerp(from, to, k); } };
}
function bumpTrack(obj, key, peak, t0, t1, base = 0) {
  return { t0, t1, ease: E.lin, f: (k) => { obj[key] = base + Math.sin(Math.PI * k) * peak; } };
}

/* ---------- camera framing ---------- */
function bboxOf(M, ids) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
  for (const i of ids ?? M.keys()) for (const [x, y] of [[0, 0], [W, 0], [0, H], [W, H]]) {
    const q = pt(M[i], x, y);
    x0 = Math.min(x0, q.x); y0 = Math.min(y0, q.y); x1 = Math.max(x1, q.x); y1 = Math.max(y1, q.y); z1 = Math.max(z1, q.z);
  }
  return { x0, y0, x1, y1, z1, w: x1 - x0, h: y1 - y0, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
}
function frame(bb, { padX = 140, padTop = 120, padBot = 120, tilt = 0, maxS = 1.6 } = {}) {
  const vw = innerWidth, vh = innerHeight;
  const s = Math.min((vw - 2 * padX) / bb.w, (vh - padTop - padBot) / (bb.h * Math.cos(tilt * Math.PI / 180)), maxS);
  // nudge so the optical centre sits between the top and bottom chrome
  const cy = bb.cy - ((padTop - padBot) / 2) / s;
  return { cx: bb.cx, cy, cz: bb.z1, s, tilt };
}
