/* ---------- phone: the same sheet, read as an accordion ----------
   The strip follows the sheet's own creases (A1 B1 C1 D1, down, D2 C2 B2 A2), so every
   pair of neighbours really is joined by a fold. Each panel keeps its two faces, so
   turning the strip over shows the real back of each panel. */
const strip = document.getElementById('strip');
const SNAKE = [0, 1, 2, 3, 7, 6, 5, 4];
const mob = { built: false, open: false, side: 'a', cv: false, items: [], busy: false };
const MD = (ms) => (REDUCED ? 0 : ms);

function mobileBuild() {
  strip.innerHTML = '';
  mob.items = SNAKE.map((p, i) => {
    const sp = document.createElement('section');
    sp.className = 'sp';
    sp.dataset.pid = p;
    sp.innerHTML = `<div class="hinge"><div class="flipper">
      <div class="face a"><div class="content"></div><div class="ov shade"></div></div>
      <div class="face b"><div class="content"></div><div class="ov shade"></div></div></div></div>`;
    strip.appendChild(sp);
    return {
      p, i, sp, hinge: sp.firstElementChild, flipper: sp.querySelector('.flipper'),
      fa: sp.querySelector('.face.a'), fb: sp.querySelector('.face.b'),
      shades: sp.querySelectorAll('.shade'), h: 0,
    };
  });
  const cta = document.createElement('p');
  cta.className = 'strip-cta';
  strip.appendChild(cta);
  mob.cta = cta;
  mob.built = true;
  mobileRefresh();
  for (const it of mob.items) if (it.i > 0) tuck(it, true, 0);
  strip.classList.add('packet');
  strip.addEventListener('scroll', () => requestAnimationFrame(mobileScroll), { passive: true });
  strip.addEventListener('click', (ev) => {
    const go = ev.target.closest('[data-go]');
    if (go) { ev.preventDefault(); const p = +go.dataset.go.split(':')[1]; mobileAct('focus', p); return; }
    if (!mob.open && !mob.cv && ev.target.closest('.sp')) mobileAct('open');
  });
  mobileUI();
  mobileScroll();
}

function mobileRefresh() {
  if (!mob.built) return;
  for (const it of mob.items) {
    for (const [side, el] of [['a', it.fa], ['b', it.fb]]) {
      const { cls, html } = faceHTML(side, it.p);
      el.className = 'face ' + side + (cls ? ' ' + cls : '');
      el.querySelector('.content').innerHTML = html;
    }
  }
  measure();
  mobileUI();
}
function measure() {
  for (const it of mob.items) {
    const ha = it.fa.querySelector('.fc').scrollHeight, hb = it.fb.querySelector('.fc').scrollHeight;
    it.h = Math.max(ha, hb, 420);
    if (!it.tucked) it.sp.style.height = it.h + 'px';
  }
}

function tuck(it, on, delay, dir = -1) {
  it.tucked = on;
  const t = `height ${MD(560)}ms cubic-bezier(.3,.7,.2,1) ${delay}ms, margin ${MD(560)}ms ${delay}ms`;
  it.sp.style.transition = t;
  it.hinge.style.transition = `transform ${MD(640)}ms cubic-bezier(.22,.8,.22,1) ${delay}ms, opacity ${MD(300)}ms ${delay + (on ? 250 : 0)}ms`;
  it.hinge.style.transformOrigin = '50% 0';
  it.sp.style.height = on ? '0px' : it.h + 'px';
  it.sp.style.marginTop = on ? '0px' : '';
  it.hinge.style.transform = on ? `rotateX(${dir * 90}deg)` : 'rotateX(0deg)';
  it.hinge.style.opacity = on ? '0' : '1';
  it.sp.setAttribute('aria-hidden', on ? 'true' : 'false');
}

function mobileScroll() {
  if (!mob.built) return;
  const vh = innerHeight;
  strip.style.perspectiveOrigin = `50% ${strip.scrollTop + vh / 2}px`;
  for (const it of mob.items) {
    if (it.tucked || it.animating) continue;
    const r = it.sp.getBoundingClientRect();
    const enter = clamp((r.top - vh * 0.5) / (vh * 0.5));
    const leave = clamp((vh * 0.28 - r.bottom) / (vh * 0.4));
    let tf = 'rotateX(0deg)', origin = '50% 0', sh = 0;
    if (enter > 0) { tf = `rotateX(${-enter * 40}deg)`; sh = enter * 0.3; }
    else if (leave > 0) { tf = `rotateX(${leave * 40}deg)`; origin = '50% 100%'; sh = leave * 0.3; }
    it.hinge.style.transition = 'none';
    it.hinge.style.transformOrigin = origin;
    it.hinge.style.transform = tf;
    it.shades.forEach((s) => { s.style.opacity = sh.toFixed(3); });
  }
}

function mobileAct(name, arg) {
  if (mob.busy) return;
  const later = (ms, fn) => { mob.busy = true; setTimeout(() => { mob.busy = false; fn && fn(); mobileUI(); mobileScroll(); }, MD(ms) + 30); };
  if (name === 'open' || (name === 'back' && mob.cv)) {
    strip.classList.remove('packet');
    mob.open = true; mob.cv = false;
    mob.items.forEach((it) => { if (it.tucked) tuck(it, false, (it.i) * 110); });
    mobileUI();
    return later(110 * 8 + 640);
  }
  if (name === 'flip') {
    if (!mob.open) { mobileAct('open'); return; }
    mob.side = mob.side === 'a' ? 'b' : 'a';
    const vh = innerHeight;
    mob.items.forEach((it) => {
      const r = it.sp.getBoundingClientRect();
      const dist = Math.abs(r.top + r.height / 2 - vh / 2);
      it.flipper.style.transition = `transform ${MD(950)}ms cubic-bezier(.45,.05,.25,1) ${Math.min(240, dist * 0.25)}ms`;
      it.flipper.style.transform = mob.side === 'b' ? 'rotateY(180deg)' : 'rotateY(0deg)';
    });
    return later(1200);
  }
  if (name === 'cv') {
    const run = () => {
      mob.cv = true; mob.open = false;
      mob.items.forEach((it, k) => { if (it.p !== 4) tuck(it, true, (7 - k) * 70, k % 2 ? 1 : -1); });
      strip.scrollTo({ top: 0, behavior: REDUCED ? 'auto' : 'smooth' });
      later(7 * 70 + 640);
    };
    if (mob.side === 'b') { mobileAct('flip'); setTimeout(run, MD(1250) + 60); } else run();
    return;
  }
  if (name === 'focus') {
    const it = mob.items.find((x) => x.p === arg);
    const go = () => it.sp.scrollIntoView({ behavior: REDUCED ? 'auto' : 'smooth', block: 'start' });
    if (!mob.open) { mobileAct('open'); setTimeout(go, MD(1500)); } else go();
  }
}

function mobileUI() {
  if (!mob.built || !MOBILE.matches) return;
  btn.back.hidden = !mob.cv;
  btn.flip.hidden = mob.cv;
  btn.cv.hidden = mob.cv;
  btn.print.hidden = true;
  mob.cta.textContent = !mob.open && !mob.cv ? u('mTap') : '';
}

function mobileInit() { if (MOBILE.matches && !mob.built) mobileBuild(); }
MOBILE.addEventListener('change', () => { mobileInit(); if (!MOBILE.matches) { setMode(app.mode); render(); } else mobileUI(); });
addEventListener('resize', () => { if (mob.built && MOBILE.matches) { measure(); mobileScroll(); } });
boot();
mobileInit();
