/* ---------- states and choreography (desktop) ---------- */
const app = { mode: 'packet', side: 'a', focus: -1 };
const MOBILE = matchMedia('(max-width: 720px)');

const flatRoot = (i) => ({ x: (i % COLS) * W, y: ((i / COLS) | 0) * H, rz: 0 });
const allEdges = (tree, kind) => tree.edges.filter((e) => e.kind === kind);

function planFor(rootIdx, kind) {
  const tree = buildTree(rootIdx % COLS, (rootIdx / COLS) | 0);
  const root = flatRoot(rootIdx);
  const vs = tree.edges.filter((e) => e.kind === 'v');
  const left = vs.filter((e) => e.side === 'left'), right = vs.filter((e) => e.side === 'right');
  const hs = allEdges(tree, 'h');
  // a real map: crossing creases never move at the same time
  const steps = kind === 'packet'
    ? [right.map((e) => [e]), [hs]]                       // pleat the columns, then fold the strip in half
    : [[hs], left.map((e) => [e]), right.map((e) => [e])]; // fold the other row away, then pleat the columns behind
  const base = new DOMMatrix().multiply(sheet.flipM);
  const plan = planFold(tree, rootMatrix(root), base, steps);
  const M = solve(tree, rootMatrix(root), base, (e) => [plan.th.get(e), plan.dd.get(e)]);
  let zmin = Infinity;
  for (const m of M) for (const [x, y] of [[0, 0], [W, H]]) zmin = Math.min(zmin, pt(m, x, y).z);
  return { tree, root, plan, M, lift: Math.max(0, -zmin + TABLE_Z + 1.2), left, right, hs, steps };
}

const camOverview = () => {
  const bb = { x0: 0, y0: 0, x1: COLS * W, y1: ROWS * H, w: COLS * W, h: ROWS * H, cx: COLS * W / 2, cy: ROWS * H / 2, z1: 0 };
  const f = frame(bb, { tilt: 13, padX: 150, padTop: 118, padBot: 150 });
  f.s *= 0.95;
  return f;
};
const camPanel = (bb, extra = {}) => frame(bb, { tilt: 0, padX: 80, padTop: 84, padBot: 64, maxS: 1.25, ...extra });

/* ---- the sequences ---- */
function seqRelax(to, dur = 260) {
  return () => segment(dur, [valTrack(sheet, 'restAmt', to, 0, dur, E.inout)]);
}
function seqSwapTree(rootIdx) {
  return () => {
    const tr = buildTree(rootIdx % COLS, (rootIdx / COLS) | 0);
    sheet.tree = tr; sheet.root = flatRoot(rootIdx);
    return null;
  };
}

function seqOpenPacket() {
  return () => {
    const tree = sheet.tree;
    const hs = allEdges(tree, 'h'), vs = tree.edges.filter((e) => e.kind === 'v').sort((a, b) => a.crease - b.crease);
    const tH0 = 120, tH = 820, tV = 760, gap = 340;
    const tracks = [
      ...hingeTracks(hs.map((e) => ({ e, th: 0, d: e.d })), tH0, tH, 0, E.flop),
      ...hingeTracks(vs.map((e) => ({ e, th: 0, d: e.d })), tH0 + tH - 60, tV, gap, E.flop),
      valTrack(sheet.root, 'rz', 0, 0, 1500, E.inout),
      valTrack(sheet, 'lift', 0, 0, 900, E.inout),
    ];
    const end = tH0 + tH - 60 + gap * (vs.length - 1) + tV;
    tracks.push(valTrack(sheet, 'restAmt', 1, end - 260, end + 380, E.inout));
    tracks.push(camTrack(camOverview(), 0, end + 200, (t) => 1 - Math.pow(1 - t, 2.4)));
    return segment(end + 400, tracks, () => setMode('overview'));
  };
}

function seqFoldPacket() {
  return () => {
    const P = planFor(0, 'packet');
    sheet.tree = P.tree; sheet.root = P.root;
    const tracks = [];
    const vs = P.right; // v1, v2, v3 collapse together, like closing an accordion
    tracks.push(...hingeTracks(vs.map((e) => ({ e, th: P.plan.th.get(e), d: P.plan.dd.get(e) })), 0, 760, 90));
    const tH0 = 760 + 90 * 2 + 40;
    tracks.push(...hingeTracks(P.hs.map((e) => ({ e, th: P.plan.th.get(e), d: P.plan.dd.get(e) })), tH0, 700, 0));
    tracks.push(valTrack(sheet, 'lift', P.lift, tH0, tH0 + 700));
    const col = frame({ x0: 0, y0: 0, x1: W, y1: 2 * H, w: W, h: 2 * H, cx: W / 2, cy: H, z1: 0 }, { tilt: 12, padTop: 110, padBot: 110 });
    const camA = camTrack(col, 0, tH0, E.inout);
    let camB = null;
    tracks.push(camA, { t0: tH0, t1: tH0 + 760, ease: E.inout, f: (k) => {
      camB = camB || camTrack(camPanel({ x0: 0, y0: 0, x1: W, y1: H, w: W, h: H, cx: W / 2, cy: H / 2, z1: P.lift }, { tilt: 21, padTop: 150, padBot: 175 }), 0, 1, E.lin);
      camB.f(k);
    } });
    return segment(tH0 + 720, tracks, () => setMode('packet'));
  };
}

function seqFocus(idx) {
  return () => {
    const P = planFor(idx, 'focus');
    sheet.tree = P.tree; sheet.root = P.root;
    const tr = (list) => list.map((e) => ({ e, th: P.plan.th.get(e), d: P.plan.dd.get(e) }));
    const tH = 640, tV0 = tH + 30, tV = 700;
    const tracks = [
      ...hingeTracks(tr(P.hs), 0, tH, 0),
      ...hingeTracks(tr(P.left), tV0, tV, 70),
      ...hingeTracks(tr(P.right), tV0, tV, 70),
      valTrack(sheet, 'lift', P.lift, 0, tV0 + tV),
    ];
    const bb = bboxOf(P.M.map((m) => new DOMMatrix().translate(0, 0, P.lift).multiply(m)), [idx]);
    const end = tV0 + tV + 70 * 2;
    tracks.push(camTrack(camPanel(bb), 80, end));
    return segment(end, tracks, () => { app.focus = idx; setMode('focus'); });
  };
}

function seqUnfocus(fast = false) {
  return () => {
    const tree = sheet.tree;
    const vs = tree.edges.filter((e) => e.kind === 'v'), hs = allEdges(tree, 'h');
    const k = fast ? 0.8 : 1;
    const tV = 640 * k, tH0 = tV + 20, tH = 700 * k;
    const outward = (list) => list.slice().reverse().map((e) => ({ e, th: 0, d: e.d }));
    const tracks = [
      ...hingeTracks(outward(vs.filter((e) => e.side === 'left')), 0, tV, 60),
      ...hingeTracks(outward(vs.filter((e) => e.side === 'right')), 0, tV, 60),
      ...hingeTracks(hs.map((e) => ({ e, th: 0, d: e.d })), tH0, tH, 0, E.flop),
      valTrack(sheet, 'lift', 0, 0, tH0 + tH),
    ];
    if (!fast) {
      tracks.push(valTrack(sheet, 'restAmt', 1, tH0 + tH - 200, tH0 + tH + 300));
      tracks.push(camTrack(camOverview(), 0, tH0 + tH + 200));
    } else {
      tracks.push(camTrack({ ...camOverview(), s: camOverview().s * 1.15 }, 0, tH0 + tH));
    }
    return segment(tH0 + tH + (fast ? 0 : 320), tracks, () => { app.focus = -1; if (!fast) setMode('overview'); });
  };
}

function seqFlip(axis, after) {
  return () => {
    const M = currentMatrices();
    const ids = [...M.keys()];
    const bb = bboxOf(M, ids);
    let zmin = Infinity, zmax = -Infinity;
    for (const m of M) { const z = centerZ(m); zmin = Math.min(zmin, z); zmax = Math.max(zmax, z); }
    const pz = (zmin + zmax) / 2 - sheet.lift;
    const ax = axis === 'y' ? [0, 1, 0] : [1, 0, 0];
    sheet.flipAnim = { axis: ax, pivot: [bb.cx, bb.cy, pz], deg: 0 };
    const half = (axis === 'y' ? bb.w : bb.h) / 2;
    const dur = axis === 'y' ? 1350 : 1150;
    const baseLift = sheet.lift;
    const cam0 = { ...sheet.cam };
    const tracks = [
      { t0: 0, t1: dur, ease: E.inout, f: (k) => { sheet.flipAnim.deg = (axis === 'y' ? -180 : 180) * k; } },
      // lifted by its edge so it never goes through the table
      { t0: 0, t1: dur, ease: E.lin, f: (k) => { const a = Math.PI * E.inout(k); sheet.lift = baseLift + Math.abs(Math.sin(a)) * half * 0.4; } },
      { t0: 0, t1: dur, ease: E.lin, f: (k) => { sheet.cam.s = cam0.s * (1 - 0.16 * Math.sin(Math.PI * k)); } },
    ];
    if (after && after.cam) tracks.push(camTrack(after.cam, dur * 0.25, dur));
    return segment(dur, tracks, () => {
      sheet.flipM = flipMatrix({ ...sheet.flipAnim, deg: axis === 'y' ? -180 : 180 }).multiply(sheet.flipM);
      sheet.flipAnim = null;
      sheet.lift = baseLift;
      if (axis === 'y') app.side = app.side === 'a' ? 'b' : 'a';
      else app.side = app.side === 'cv' ? 'a' : 'cv';
      renderLocator();
    });
  };
}

/* ---- public actions ---- */
const cvCam = () => {
  const bb = { x0: 0, y0: 0, x1: W, y1: H, w: W, h: H, cx: W / 2, cy: H / 2, z1: sheet.lift };
  return camPanel(bb, { padTop: 76, padBot: 40, maxS: 1.3 });
};
function act(name, arg) {
  if (MOBILE.matches) return mobileAct(name, arg);
  if (busy) return;
  const m = app.mode;
  if (name === 'open' && m === 'packet') return go([seqOpenPacket()]);
  if (name === 'open' && m === 'cv') return go([seqFlip('x', { cam: { ...camPanel({ x0: 0, y0: 0, x1: W, y1: H, w: W, h: H, cx: W / 2, cy: H / 2, z1: sheet.lift }, { tilt: 21, padTop: 150, padBot: 175 }) } }), seqOpenPacket()]);
  if (name === 'focus') {
    if (m === 'packet') return go([seqOpenPacket(), seqRelax(0, 220), seqFocus(arg)]);
    if (m === 'overview') return go([seqRelax(0, 200), seqFocus(arg)]);
    if (m === 'focus' && arg !== app.focus) return go([seqUnfocus(true), seqFocus(arg)]);
  }
  if (name === 'back') {
    if (m === 'focus') return go([seqUnfocus()]);
    if (m === 'cv') return act('open');
  }
  if (name === 'flip') {
    if (m === 'overview') return go([seqFlip('y')], () => setMode('overview'));
    if (m === 'focus') return go([seqUnfocus(), seqFlip('y')], () => setMode('overview'));
    if (m === 'packet') return go([seqOpenPacket(), seqFlip('y')], () => setMode('overview'));
  }
  if (name === 'cv') {
    const pre = [];
    if (m === 'focus') pre.push(seqUnfocus());
    if (app.side === 'b' && m !== 'packet') pre.push(seqFlip('y'));
    if (m !== 'packet') pre.push(seqRelax(0, 200), seqSwapTree(0), seqFoldPacket());
    pre.push(seqFlip('x', { cam: cvCam() }));
    return go(pre, () => setMode('cv'));
  }
}
function go(seqs, onEnd) { setMode('moving'); runQueue(seqs, onEnd); }

/* ---- UI ---- */
const $ = (s) => document.querySelector(s);
const btn = { back: $('#b-back'), flip: $('#b-flip'), cv: $('#b-cv'), print: $('#b-print') };

function setMode(mode) {
  if (mode !== 'moving') app.mode = mode;
  const m = mode === 'moving' || queue.length ? 'moving' : app.mode;
  document.body.dataset.mode = m;
  btn.back.hidden = !(m === 'focus' || m === 'cv');
  btn.flip.hidden = m === 'cv' || m === 'moving';
  btn.cv.hidden = m === 'cv' || m === 'moving';
  btn.print.hidden = m !== 'cv';
  const hint = { packet: 'hintPacket', overview: 'hintOpen', focus: 'hintFocus', cv: 'hintCv' }[m];
  $('#hint').textContent = hint ? u(hint) : '';
  $('#hint').style.opacity = hint ? 1 : 0;
  world.classList.toggle('folded', m !== 'overview' && m !== 'moving');
  for (const p of panels) {
    const active = m === 'overview' || m === 'packet';
    p.el.classList.toggle('can-open', active);
    p.el.tabIndex = m === 'overview' ? 0 : -1;
    const f = p.faces[app.side === 'b' ? 'b' : 'a'];
    p.el.setAttribute('role', m === 'overview' ? 'button' : 'group');
    p.el.setAttribute('aria-label', f.info ? f.info.ref + ' ' + titleOf(f.info.key) : '');
    // links inside a face only work when that face is the one being read
    const reading = (m === 'focus' && +p.el.dataset.pid === app.focus) || (m === 'cv' && +p.el.dataset.pid === 4) || (m === 'packet' && +p.el.dataset.pid === 0);
    p.el.querySelectorAll('a,button').forEach((a) => { a.tabIndex = reading ? 0 : -1; });
  }
  renderLocator();
  if (MOBILE.matches && mob.built) mobileUI();
}

function renderLocator() {
  const side = app.side === 'b' ? 'b' : 'a';
  const cur = app.mode === 'focus' ? viewIndex(app.focus) : app.mode === 'cv' ? 4 : app.mode === 'packet' ? 0 : -1;
  let h = `<div class="side"><b>${u(side === 'a' ? 'sideA' : 'sideB')}</b>${u(side === 'a' ? 'sideAsub' : 'sideBsub')}</div><div class="mapnav">`;
  for (let vi = 0; vi < 8; vi++) {
    const vc = vi % 4, r = (vi / 4) | 0;
    const key = side === 'a' ? A_KEYS[vi] : B_KEYS[vi];
    h += `<button type="button" data-vi="${vi}" class="${vi === cur ? 'on' : ''}" title="${esc(titleOf(key))}" aria-label="${refOf(side, vc, r)} ${esc(titleOf(key))}">${refOf(side, vc, r)}</button>`;
  }
  $('#locator').innerHTML = h + '</div>';
}
const viewIndex = (pidx) => (app.side === 'b' ? backView(pidx % COLS, (pidx / COLS) | 0) : pidx);
const physFromView = (vi) => (app.side === 'b' ? backView(vi % COLS, (vi / COLS) | 0) : vi); // the mapping is its own inverse

function setLang(l) {
  LANG = l;
  document.documentElement.lang = l;
  document.querySelectorAll('[data-t]').forEach((el) => { el.textContent = u(el.dataset.t); });
  document.querySelectorAll('[data-lang]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === l)));
  fillFaces();
  $('#print-cv').innerHTML = `<div class="face cv">${faceHTML('a', 4).html}</div>`;
  if (typeof mobileRefresh === 'function') mobileRefresh();
  setMode(app.mode);
  try { localStorage.setItem('una-hoja-lang', l); } catch (e) {}
}

/* events */
world.addEventListener('click', (ev) => {
  const go = ev.target.closest('[data-go]');
  if (go) { ev.stopPropagation(); const i = +go.dataset.go.split(':')[1]; act('focus', i); return; }
  if (ev.target.closest('a')) return;
  const p = ev.target.closest('.panel');
  if (!p) return;
  ev.stopPropagation();
  if (app.mode === 'packet') act('open');
  else if (app.mode === 'overview') act('focus', +p.dataset.pid);
});
world.addEventListener('keydown', (ev) => {
  const p = ev.target.closest && ev.target.closest('.panel');
  if (p && app.mode === 'overview' && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); act('focus', +p.dataset.pid); }
});
$('#desk').addEventListener('click', (ev) => {
  if (ev.target.closest('.panel')) return;
  if (app.mode === 'focus') act('back');
  else if (app.mode === 'packet') act('open');
});
btn.back.addEventListener('click', () => act('back'));
btn.flip.addEventListener('click', () => act('flip'));
btn.cv.addEventListener('click', () => act('cv'));
btn.print.addEventListener('click', () => print());
document.querySelectorAll('[data-lang]').forEach((b) => b.addEventListener('click', () => setLang(b.dataset.lang)));
$('#locator').addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-vi]');
  if (b) act('focus', physFromView(+b.dataset.vi));
});
addEventListener('keydown', (ev) => {
  if (MOBILE.matches) return;
  if (ev.key === 'Escape') act('back');
  if ((ev.key === 'Enter' || ev.key === ' ') && app.mode === 'packet' && !ev.target.closest('button')) { ev.preventDefault(); act('open'); }
  if (app.mode === 'focus' && (ev.key === 'ArrowRight' || ev.key === 'ArrowLeft')) {
    const vi = viewIndex(app.focus);
    const nv = (vi + (ev.key === 'ArrowRight' ? 1 : 7)) % 8;
    act('focus', physFromView(nv));
  }
});
addEventListener('resize', () => {
  if (busy) return;
  if (app.mode === 'overview') Object.assign(sheet.cam, camOverview());
  else if (app.mode === 'focus') Object.assign(sheet.cam, camPanel(bboxOf(currentMatrices(), [app.focus])));
  else if (app.mode === 'cv') Object.assign(sheet.cam, cvCam());
  else Object.assign(sheet.cam, camPanel({ x0: 0, y0: 0, x1: W, y1: H, w: W, h: H, cx: W / 2, cy: H / 2, z1: sheet.lift }, { tilt: 21, padTop: 150, padBot: 175 }));
  render();
});
afterIdle = () => {};

/* ---- boot: start as a folded packet, slightly askew on the table ---- */
function boot() {
  buildPanels();
  let l = 'es';
  try { l = localStorage.getItem('una-hoja-lang') || (navigator.language || 'es').slice(0, 2); } catch (e) {}
  setLang(l === 'en' ? 'en' : 'es');
  const P = planFor(0, 'packet');
  sheet.tree = P.tree; sheet.root = { ...P.root, rz: -4 };
  for (const e of P.tree.edges) { e.th = P.plan.th.get(e); e.d = P.plan.dd.get(e); }
  sheet.lift = P.lift; sheet.restAmt = 0;
  Object.assign(sheet.cam, camPanel({ x0: 0, y0: 0, x1: W, y1: H, w: W, h: H, cx: W / 2, cy: H / 2, z1: P.lift }, { tilt: 21, padTop: 150, padBot: 175 }));
  setMode('packet');
  render();
}

/* debug hooks for screenshots */
window.__una = {
  app, sheet, act, render,
  manual() { clock.manual = true; clock.t = performance.now(); },
  advance(ms) { for (let t = 0; t < ms; t += 16) { clock.t += 16; step(); } render(); },
  finish() { let n = 0; while ((seg || queue.length) && n++ < 5000) { clock.t += 16; if (seg) step(); else next(); } render(); },
};
