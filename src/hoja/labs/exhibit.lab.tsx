import { Suspense, useEffect, useRef, useState, type CSSProperties } from 'react';
import { tx, type Lang } from '../i18n';
import { OBJECTS } from '../objects/registry';
import { useInstrumentActivity } from '../objects/petri/useInstrumentActivity';
import { exhibitScale } from '../table/exhibit';
import { createStubTable, useStubLight } from '../table/stub';
import { MM } from '../tokens';

const TEXT_MIN = 11;
const TARGET_MIN = 24;
const targetSelector = 'button, input, select, textarea, a[href], [role="button"], [role="switch"], [role="slider"], [tabindex="0"], [data-exhibit-target]';
const portalSelector = '[data-exhibit-portal]';

type Finding = { label: string; px: number; width?: number; height?: number };
type Audit = { text: Finding[]; targets: Finding[] };

function visible(element: Element) {
  if (!element.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false;
  // A folded-back coin or page may still have a layout box.
  for (let node: Element | null = element; node; node = node.parentElement) {
    const style = getComputedStyle(node);
    if (style.backfaceVisibility !== 'hidden' || style.transform === 'none') continue;
    if (new DOMMatrixReadOnly(style.transform).m33 < 0) return false;
  }
  return true;
}

function pixelsPerUnit(element: Element) {
  if (element instanceof SVGGraphicsElement) {
    const matrix = element.getScreenCTM();
    if (matrix) return Math.min(Math.hypot(matrix.a, matrix.b), Math.hypot(matrix.c, matrix.d));
  }
  // Computed HTML font sizes are in untransformed CSS px. Compose the camera
  // and local transforms instead of inferring zoom from a rotated box's width.
  let matrix = new DOMMatrixReadOnly();
  for (let node: Element | null = element; node; node = node.parentElement) {
    const transform = getComputedStyle(node).transform;
    if (transform !== 'none') matrix = new DOMMatrixReadOnly(transform).multiply(matrix);
  }
  return Math.min(Math.hypot(matrix.m11, matrix.m12), Math.hypot(matrix.m21, matrix.m22));
}

function measure(roots: Element[]): Audit {
  const text: Finding[] = [];
  const targets: Finding[] = [];
  const seen = new Set<Element>();
  const addText = (element: Element, value: string) => {
    if (!visible(element)) return;
    const px = Number.parseFloat(getComputedStyle(element).fontSize) * pixelsPerUnit(element);
    text.push({ label: value.trim().slice(0, 80), px });
  };

  for (const root of roots) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const element = node.parentElement;
      if (!element || !node.textContent?.trim()
        || element.closest('style, script, option, title, desc')) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      const box = range.getBoundingClientRect();
      if (box.width > 0 && box.height > 0) addText(element, node.textContent);
    }

    for (const element of root.querySelectorAll(targetSelector)) {
      if (seen.has(element) || element.matches(':disabled, [aria-disabled="true"]') || !visible(element)) continue;
      if (getComputedStyle(element).pointerEvents === 'none') continue;
      const { width, height } = element.getBoundingClientRect();
      const label = element.getAttribute('aria-label') || element.getAttribute('data-exhibit-target')
        || element.getAttribute('title') || element.textContent?.trim() || element.tagName.toLowerCase();
      seen.add(element);
      targets.push({ label: label.slice(0, 80), px: Math.min(width, height), width, height });
      if (element instanceof HTMLSelectElement) addText(element, element.selectedOptions[0]?.text ?? label);
    }

    for (const canvas of root.querySelectorAll<HTMLCanvasElement>('canvas[data-exhibit-canvas-font]')) {
      if (!visible(canvas)) continue;
      // A canvas reports its smallest font in backing-store pixels. Its box
      // includes the world transform (or the fixed eyepiece's CSS size).
      const box = canvas.getBoundingClientRect();
      const px = Number(canvas.dataset.exhibitCanvasFont) * Math.min(box.width / canvas.width, box.height / canvas.height);
      const label = canvas.getAttribute('aria-label') ?? canvas.dataset.exhibitTarget ?? 'Canvas';
      text.push({ label, px });
    }
  }

  return { text: text.sort((a, b) => a.px - b.px), targets: targets.sort((a, b) => a.px - b.px) };
}

const tab: CSSProperties = {
  minWidth: 32, minHeight: 32, padding: '4px 8px', background: 'var(--paper)',
  border: '1px solid var(--ink-navy)', color: 'var(--ink-navy)', font: 'inherit', cursor: 'pointer',
};

function AuditOverlay({ audit }: { audit: Audit | null }) {
  if (!audit) return <p>Midiendo…</p>;
  const smallText = audit.text.filter((finding) => finding.px < TEXT_MIN);
  const smallTargets = audit.targets.filter((finding) => finding.px < TARGET_MIN);
  const fmt = (px?: number) => px === undefined ? '—' : `${px.toFixed(2)} px`;
  return (
    <section data-exhibit-audit
      data-min-text={audit.text[0]?.px} data-min-target={audit.targets[0]?.px}
      data-text-failures={smallText.length} data-target-failures={smallTargets.length}
      style={{ borderTop: '1px solid var(--tint-line)', paddingTop: 14 }}>
      <h2 style={{ fontSize: 15, margin: '0 0 6px' }}>Auditoría</h2>
      <div style={{ fontFamily: 'var(--font-code)', fontSize: 12 }}>
        <div>Texto · {fmt(audit.text[0]?.px)} / {TEXT_MIN} px</div>
        <div>Control · {fmt(audit.targets[0]?.px)} / {TARGET_MIN} px</div>
      </div>
      {smallText.length + smallTargets.length > 0 && (
        <ul style={{ maxHeight: '30vh', overflow: 'auto', fontSize: 13, paddingLeft: 18 }}>
          {smallText.map((finding, i) => (
            <li key={`text-${i}`}>{finding.label} · {fmt(finding.px)}</li>
          ))}
          {smallTargets.map((finding, i) => (
            <li key={`target-${i}`}>{finding.label} · {fmt(finding.width)} × {fmt(finding.height)}</li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Specimen({ index, lang, light: initialLight }: { index: number; lang: Lang; light: 'day' | 'uv' }) {
  const [table] = useState(() => {
    const stub = createStubTable();
    stub.setLight(initialLight);
    return stub;
  });
  const light = useStubLight(table);
  const [viewport, setViewport] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }));
  const [audit, setAudit] = useState<Audit | null>(null);
  const [detail, setDetail] = useState('');
  const specimen = useRef<HTMLDivElement>(null);
  const active = useInstrumentActivity(specimen, true);
  const [reducedMotion, setReducedMotion] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  const { meta, Component } = OBJECTS[index];
  const pxPerMm = exhibitScale(meta.size, viewport);

  useEffect(() => {
    const resize = () => setViewport({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, []);

  useEffect(() => {
    const preference = matchMedia('(prefers-reduced-motion: reduce)');
    const update = (event: MediaQueryListEvent) => setReducedMotion(event.matches);
    preference.addEventListener('change', update);
    return () => preference.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    const inspect = () => {
      if (!specimen.current?.firstElementChild) return;
      const roots = [specimen.current, ...document.querySelectorAll(portalSelector)];
      setAudit(measure(roots));
      setDetail(specimen.current.querySelector<HTMLElement>('[data-table-detail]')?.dataset.tableDetail ?? '');
    };
    const timer = window.setInterval(inspect, 300);
    return () => window.clearInterval(timer);
  }, []);

  // An open book, envelope or print may extend beyond its closed footprint.
  // Reserve scrollable room for it while retaining the prescribed exhibit zoom.
  const [left, top, width, height] = detail ? detail.split(' ').map(Number) : [0, 0, meta.size.w, meta.size.h];
  const minX = Math.min(left, 0);
  const minY = Math.min(top, 0);
  const stageWidth = Math.max(left + width, meta.size.w) - minX;
  const stageHeight = Math.max(top + height, meta.size.h) - minY;

  return (
    <div style={{
      display: 'flex', flexWrap: 'wrap', gap: 24, alignItems: 'start', justifyContent: 'space-between',
      padding: '24px clamp(16px, 4vw, 56px)', minHeight: 'calc(100vh - 64px)',
      background: light === 'uv' ? 'var(--ink-navy)' : 'var(--table)',
    }}>
      <div style={{ flex: '1 1 auto', display: 'grid', justifyItems: 'start', minHeight: '70vh', paddingBlock: 12 }}>
        <div style={{ position: 'relative', width: stageWidth * pxPerMm, height: stageHeight * pxPerMm }}>
          <div ref={specimen} data-exhibit-object={meta.kind} style={{
            position: 'absolute', width: meta.size.w * MM, height: meta.size.h * MM,
            left: -minX * pxPerMm, top: -minY * pxPerMm,
            transform: `scale(${pxPerMm / MM})`, transformOrigin: '0 0',
          }}>
            <Suspense fallback={null}>
              <Component lang={lang} active={active} pxPerMm={pxPerMm} reducedMotion={reducedMotion} table={table} />
            </Suspense>
          </div>
        </div>
      </div>
      <aside style={{
        position: 'relative', zIndex: 10000, width: 260, maxWidth: '100%', background: 'var(--paper)',
        borderTop: '2px solid var(--ink-navy)', padding: '16px 18px', alignSelf: 'start',
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <span style={{ fontFamily: 'var(--font-code)', fontSize: 12 }}>{pxPerMm.toFixed(2)} px/mm</span>
          <button type="button" style={tab} aria-pressed={light === 'uv'}
            onClick={() => table.setLight(light === 'day' ? 'uv' : 'day')}>UV</button>
        </div>
        <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 32, lineHeight: 1, margin: '14px 0 8px' }}>
          {tx(meta.name, lang)}
        </h1>
        <p>{tx(meta.info.what, lang)}</p>
        <p>{tx(meta.info.how, lang)}</p>
        <AuditOverlay audit={audit} />
      </aside>
    </div>
  );
}

export default function ExhibitLab() {
  const [query] = useState(() => new URLSearchParams(window.location.hash.split('?')[1]));
  const [index, setIndex] = useState(() => Math.max(0, OBJECTS.findIndex(({ meta }) => meta.kind === query.get('kind'))));
  const [lang, setLang] = useState<Lang>(() => query.get('lang') === 'en' ? 'en' : 'es');

  useEffect(() => {
    const navigate = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.target instanceof Element && event.target.closest(`[data-exhibit-object], ${portalSelector}, select`)) return;
      if (document.querySelector(portalSelector)) return;
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      const step = event.key === 'ArrowLeft' ? -1 : 1;
      setIndex((current) => (current + step + OBJECTS.length) % OBJECTS.length);
    };
    window.addEventListener('keydown', navigate);
    return () => window.removeEventListener('keydown', navigate);
  }, []);

  return (
    <main lang={lang}>
      <header style={{
        display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, minHeight: 64,
        padding: '8px clamp(16px, 4vw, 56px)', borderBottom: '1px solid var(--tint-line)',
      }}>
        <button type="button" style={tab} aria-label={lang === 'es' ? 'Objeto anterior' : 'Previous object'}
          onClick={() => setIndex((index + OBJECTS.length - 1) % OBJECTS.length)}>←</button>
        <button type="button" style={tab} aria-label={lang === 'es' ? 'Objeto siguiente' : 'Next object'}
          onClick={() => setIndex((index + 1) % OBJECTS.length)}>→</button>
        <select style={tab} aria-label={lang === 'es' ? 'Objeto' : 'Object'} value={index}
          onChange={(event) => setIndex(Number(event.target.value))}>
          {OBJECTS.map(({ meta }, i) => (
            <option key={meta.kind} value={i}>{i + 1}. {tx(meta.name, lang)}</option>
          ))}
        </select>
        <button type="button" style={tab} aria-label={lang === 'es' ? 'Leer en inglés' : 'Read in Spanish'}
          onClick={() => setLang(lang === 'es' ? 'en' : 'es')}>{lang === 'es' ? 'EN' : 'ES'}</button>
      </header>
      <Specimen key={index} index={index} lang={lang} light={query.get('light') === 'uv' ? 'uv' : 'day'} />
    </main>
  );
}
