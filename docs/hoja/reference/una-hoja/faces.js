/* ---------- content → panel faces ---------- */
let LANG = 'es';
const tr = (o) => (o == null ? '' : typeof o === 'string' ? o : (o[LANG] || o.es || '')).trim();
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const S = (id) => CONTENT.sections.find((s) => s.id === id);
const P = CONTENT.person;

const UI = {
  brand: { es: 'Alejandro Treny Ortega, en una hoja', en: 'Alejandro Treny Ortega, on one sheet' },
  unfold: { es: 'Desplegar', en: 'Unfold' },
  flip: { es: 'Dar la vuelta', en: 'Turn over' },
  cv: { es: 'Plegar en CV', en: 'Fold into a CV' },
  print: { es: 'Imprimir', en: 'Print' },
  hintPacket: { es: 'Haz clic en la hoja para desplegarla.', en: 'Click the sheet to unfold it.' },
  hintOpen: { es: 'Elige un panel y la hoja se pliega hasta él.', en: 'Pick a panel and the sheet folds down to it.' },
  hintFocus: { es: 'Las flechas pasan de panel. Esc despliega la hoja.', en: 'Arrow keys move between panels. Esc unfolds the sheet.' },
  hintCv: { es: 'Todo cabe en una página si sabes doblarlo.', en: 'Everything fits on one page if you know how to fold it.' },
  sideA: { es: 'Cara A', en: 'Side A' },
  sideB: { es: 'Cara B', en: 'Side B' },
  sideAsub: { es: 'lo profesional', en: 'the professional side' },
  sideBsub: { es: 'lo personal', en: 'the personal side' },
  onSheet: { es: 'En esta cara', en: 'On this side' },
  cover: { es: 'Portada', en: 'Cover' },
  cvTitle: { es: 'CV en una página', en: 'One-page CV' },
  hola: { es: 'Hola', en: 'Hello' },
  kicker: { es: 'Una hoja, plegada', en: 'One sheet, folded' },
  kickerB: { es: 'Por la otra cara', en: 'On the other side' },
  langs: { es: 'Idiomas', en: 'Languages' },
  mTap: { es: 'Toca la hoja para desplegarla', en: 'Tap the sheet to unfold it' },
  cvLine: { es: 'Todo cabe en una página si sabes doblarlo.', en: 'Everything fits on one page if you know how to fold it.' },
};
const u = (k) => tr(UI[k]);

/* The physical sheet: 4 columns x 2 rows, two faces.
   Side A is indexed by panel id (c + 4r). Side B is indexed by where it appears
   once the sheet is turned over: the back of panel (c, r) shows at (3 - c, r). */
const COLS = 4, ROWS = 2;
const A_KEYS = ['cover', 'work', 'edu', 'research', 'cv', 'lab', 'repos', 'hack'];
const B_KEYS = ['hola', 'abroad', 'vol', 'h0', 'h1', 'h2', 'h3', 'h4'];
const refOf = (side, vc, r) => String.fromCharCode((side === 'a' ? 65 : 69) + vc) + (r + 1);
const backView = (c, r) => (COLS - 1 - c) + COLS * r; // view index of the back of panel (c, r)

function faceInfo(side, pidx) {
  const c = pidx % COLS, r = (pidx / COLS) | 0;
  const vi = side === 'a' ? pidx : backView(c, r);
  const vc = vi % COLS;
  const key = side === 'a' ? A_KEYS[pidx] : B_KEYS[vi];
  return { key, side, vc, r, vi, ref: refOf(side, vc, r) };
}

function titleOf(key) {
  if (key === 'cover') return u('cover');
  if (key === 'cv') return u('cvTitle');
  if (key === 'hola') return u('hola');
  if (key === 'abroad') return tr(S('experiencias-internacionales').title);
  if (key[0] === 'h' && key.length === 2) return tr(S('random').entries[+key[1]].title);
  return tr(S(key).title);
}
function sectionOf(key) {
  if (key[0] === 'h' && key.length === 2) return tr(S('random').title);
  return titleOf(key);
}

function locator(vc, r) {
  let s = '<svg class="loc" width="35" height="17" viewBox="0 0 35 17" aria-hidden="true">';
  for (let y = 0; y < 2; y++) for (let x = 0; x < 4; x++)
    s += `<rect x="${0.5 + x * 8.5}" y="${0.5 + y * 8}" width="8" height="7.5" class="${x === vc && y === r ? 'on' : ''}"/>`;
  return s + '</svg>';
}
function foot(info) {
  return `<div class="f-foot"><span class="lbl"><span class="ref">${info.ref}</span><span>${esc(sectionOf(info.key))}</span></span>${locator(info.vc, info.r)}</div>`;
}

const entryList = (sec, cls = '') => `<ul class="list ${cls}">` + sec.entries.map((e) => `
  <li class="e"><span class="e-when">${esc(tr(e.when))}</span><div>
    <p class="e-t">${esc(tr(e.title))}</p>${tr(e.summary) ? `<p class="e-s">${esc(tr(e.summary))}</p>` : ''}
    ${tr(e.where) ? `<p class="e-w">${esc(tr(e.where))}</p>` : ''}</div></li>`).join('') + '</ul>';

const gridList = (sec, kicker, cls = '') => '<div class="grid2 ' + cls + '">' + sec.entries.map((e) => `
  <div><p class="g-t">${esc(tr(e.title))}</p><p class="g-k">${esc(kicker(e))}</p>
  <p class="g-s">${esc(tr(e.summary))}</p></div>`).join('') + '</div>';

const head = (sec) => `<h2 class="f-title">${esc(tr(sec.title))}</h2><p class="f-blurb">${esc(tr(sec.blurb))}</p>`;

const SYMS = [
  // horticulture: a sprout over two furrows
  '<path d="M60 92V54"/><path d="M60 66c-17 0-27-10-27-27 17 0 27 10 27 27z"/><path d="M60 58c0-17 10-28 29-28 0 19-12 28-29 28z"/><path d="M26 92h68"/><path d="M38 102h44"/>',
  // astronomy: a constellation inside a dashed orbit
  '<circle cx="60" cy="60" r="46" stroke-dasharray="1.5 6"/><path d="M28 46l24 12 16-24 24 30-28 18z"/><g fill="currentColor" stroke="none" style="fill:var(--accent)"><circle cx="28" cy="46" r="3.5"/><circle cx="52" cy="58" r="3.5"/><circle cx="68" cy="34" r="4.5"/><circle cx="92" cy="64" r="3.5"/><circle cx="64" cy="82" r="3"/></g>',
  // racket sports: a racket and a ball in flight
  '<ellipse cx="50" cy="46" rx="25" ry="29"/><path d="M50 75v31"/><g fill="currentColor" stroke="none" style="fill:var(--accent)"><circle cx="42" cy="36" r="2"/><circle cx="58" cy="36" r="2"/><circle cx="42" cy="52" r="2"/><circle cx="58" cy="52" r="2"/><circle cx="50" cy="44" r="2"/></g><circle cx="94" cy="80" r="8"/><path d="M78 64c4 1 7 3 9 7" stroke-dasharray="2 4"/>',
  // board games: a die and a pawn
  '<rect x="18" y="40" width="54" height="54" rx="8"/><g fill="currentColor" stroke="none" style="fill:var(--accent)"><circle cx="32" cy="54" r="4"/><circle cx="45" cy="67" r="4"/><circle cx="58" cy="80" r="4"/></g><circle cx="94" cy="42" r="8"/><path d="M84 94l5-38h10l5 38z"/><path d="M80 94h28"/>',
  // diary: a notebook with a ribbon
  '<rect x="30" y="18" width="60" height="84" rx="3"/><path d="M41 18v84"/><path d="M52 40h28M52 52h28M52 64h20"/><path d="M76 18v22l-5-5-5 5V18"/>',
];

function faceHTML(side, pidx) {
  const f = faceInfo(side, pidx);
  const k = f.key;
  let cls = '', body = '';
  if (k === 'cover') {
    cls = 'cover';
    const items = A_KEYS.map((kk, i) => ({ kk, i })).filter((x) => x.kk !== 'cover');
    body = `<p class="c-kicker">${u('kicker')}</p>
      <h1 class="c-name">${P.name.split(' ').map(esc).join('<br>')}</h1>
      <p class="c-tag">${esc(tr(P.tagline))}</p>
      <p class="c-now">${esc(tr(P.now))}</p>
      <nav class="legend"><h3>${u('onSheet')}</h3><ol>${items.map(({ kk, i }) =>
        `<li><button type="button" data-go="a:${i}"><span class="ref">${refOf('a', i % 4, (i / 4) | 0)}</span><span>${esc(titleOf(kk))}</span></button></li>`).join('')}</ol></nav>`;
  } else if (k === 'cv') {
    cls = 'cv';
    body = cvHTML();
  } else if (k === 'work' || k === 'edu') {
    body = head(S(k)) + entryList(S(k));
  } else if (k === 'research') {
    body = head(S(k)) + `<ul class="list tight">` + S(k).entries.map((e) => `
      <li class="e"><span class="e-when">${esc(tr(e.when))}</span><div><p class="e-t">${esc(tr(e.title))}</p>
      <p class="e-s">${esc(tr(e.summary))}</p><p class="e-w">${esc(tr(e.where))}</p></div></li>`).join('') + '</ul>';
  } else if (k === 'lab') {
    body = head(S(k)) + gridList(S(k), (e) => tr(e.where), 'dense');
  } else if (k === 'repos') {
    body = head(S(k)) + gridList(S(k), (e) => tr(e.where) + ', ' + tr(e.when));
  } else if (k === 'hack') {
    body = head(S(k)) + `<ul class="list tight">` + S(k).entries.map((e) => `
      <li class="e"><span class="e-when">${esc(tr(e.when))}</span><div><p class="e-t">${esc(tr(e.title))}</p>
      ${tr(e.summary) ? `<p class="e-s">${esc(tr(e.summary))}</p>` : ''}<p class="e-w">${esc(tr(e.where))}</p></div></li>`).join('') + '</ul>';
  } else if (k === 'hola') {
    cls = 'hola';
    body = `<p class="c-kicker">${u('kickerB')}</p><h2 class="f-title" style="margin-top:22px">${u('hola')}</h2>
      <p class="big">${esc(tr(P.intro))}</p><p class="sub">${esc(tr(P.languages))}</p>`;
  } else if (k === 'abroad') {
    const s = S('experiencias-internacionales');
    body = head(s) + '<ul class="gaz">' + s.entries.map((e) => {
      const [city, ...rest] = tr(e.where).split(',');
      return `<li><div class="row"><span class="place">${esc(city)}</span><span class="lead"></span><span class="yr">${esc(tr(e.when))}</span></div>
        <p class="country">${esc(rest.join(',').trim())}</p><p class="what"><b>${esc(tr(e.title))}.</b> ${esc(tr(e.summary))}</p></li>`;
    }).join('') + '</ul>';
  } else if (k === 'vol') {
    body = head(S('vol')) + entryList(S('vol'), 'tight');
  } else {
    cls = 'hobby';
    const i = +k[1], s = S('random'), e = s.entries[i];
    body = `${i === 0 ? `<p class="h-pre">${esc(tr(s.blurb))}</p>` : '<p class="h-pre">&nbsp;</p>'}
      <div class="sym"><svg viewBox="0 0 120 120" aria-hidden="true">${SYMS[i]}</svg></div>
      <h2 class="h-t">${esc(tr(e.title))}</h2><p class="h-s">${esc(tr(e.summary))}</p><div style="height:70px"></div>`;
  }
  return { cls, html: `<div class="fc">${body}</div>${k === 'cv' ? '' : foot(f)}`, info: f };
}

function cvHTML() {
  const w = S('work'), ed = S('edu'), rs = S('research'), rp = S('repos'), lb = S('lab'), hk = S('hack'), vo = S('vol'), ab = S('experiencias-internacionales');
  const item = (e, withSummary = true) => `<div class="cv-i"><p class="w">${esc(tr(e.when))}${tr(e.where) ? '&ensp;' + esc(tr(e.where)) : ''}</p>
    <p><b>${esc(tr(e.title))}</b>${withSummary && tr(e.summary) ? ' <span class="s">' + esc(tr(e.summary)) + '</span>' : ''}</p></div>`;
  const run = (list, fmt) => `<p class="run">${list.map(fmt).join('; ')}.</p>`;
  const c = P.contact;
  return `
  <div class="cv-top"><div><h2 class="cv-name">${esc(P.name)}</h2><p class="cv-tag">${esc(tr(P.tagline))}<br>${esc(tr(P.languages))}</p></div>
    <p class="cv-contact"><a href="mailto:${c.email}">${c.email}</a><br><a href="https://${c.github}">${c.github}</a><br><a href="https://${c.linkedin}">${c.linkedin}</a></p></div>
  <p class="cv-now">${esc(tr(P.now))}</p>
  <div class="cv-cols">
    <div>
      <h4>${esc(tr(w.title))}</h4>${w.entries.map((e) => item(e)).join('')}
      <h4>${esc(tr(ed.title))}</h4>${ed.entries.map((e) => item(e)).join('')}
      <h4>${esc(tr(rs.title))}</h4>${rs.entries.map((e) => item(e)).join('')}
    </div>
    <div>
      <h4>${esc(tr(rp.title))}</h4>${run(rp.entries, (e) => `<b>${esc(tr(e.title))}</b> ${esc(tr(e.where))}`)}
      <h4>${esc(tr(lb.title))}</h4>${run(lb.entries, (e) => esc(tr(e.title)))}
      <h4>${esc(tr(hk.title))}</h4>${run(hk.entries, (e) => `${esc(tr(e.title))} ${esc(tr(e.when))}`)}
      <h4>${esc(tr(vo.title))}</h4>${run(vo.entries, (e) => `<b>${esc(tr(e.title))}</b> ${esc(tr(e.where).split(',')[0])} ${esc(tr(e.when))}`)}
      <h4>${esc(tr(ab.title))}</h4>${run(ab.entries, (e) => `<b>${esc(tr(e.title))}</b> ${esc(tr(e.where).split(',')[0])} ${esc(tr(e.when))}`)}
    </div>
  </div>
  <div class="cv-foot"><span><span class="ref">A2</span>&ensp;${u('cvLine')}</span>${locator(0, 1)}</div>`;
}
