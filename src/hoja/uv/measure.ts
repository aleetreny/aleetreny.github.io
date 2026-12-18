// Finding the printed things the night crew draws on.
//
// The sheet is folded, turned and projected in 3D, so screen rectangles say
// little about where something sits on the paper. Layout offsets do: they
// ignore transforms, so an element's offset from the face, divided by the
// face's width in millimetres, is where it is printed, whatever the camera
// is doing. A single word is found the same way, on a throwaway copy of its
// paragraph laid exactly over the original.

import { tx, type Lang } from '../i18n';
import { keyOf, type MBox, type Target, type TargetKey } from './kinds';

/** Offset of an element from the top-left of the page, in CSS pixels. */
function offset(el: HTMLElement) {
  let x = 0;
  let y = 0;
  for (let n: HTMLElement | null = el; n; n = n.offsetParent as HTMLElement | null) {
    x += n.offsetLeft + (n === el ? 0 : n.clientLeft);
    y += n.offsetTop + (n === el ? 0 : n.clientTop);
  }
  return { x, y };
}

function find(root: HTMLElement, target: Target, lang: Lang): HTMLElement | undefined {
  const has = target.has === undefined ? undefined : tx(target.has, lang);
  const found = [...root.querySelectorAll<HTMLElement>(target.sel)].filter((el) =>
    el instanceof HTMLElement && !el.closest('.uvg') && el.offsetWidth > 0 && (has === undefined || (el.textContent ?? '').includes(has)));
  return found[target.nth ?? 0];
}

/** The box of the first occurrence of `word` in `el`, from a copy of it. */
function wordProbe(el: HTMLElement, word: string) {
  const copy = el.cloneNode(true) as HTMLElement;
  const walker = document.createTreeWalker(copy, NodeFilter.SHOW_TEXT);
  let node: Text | null = null;
  let at = -1;
  while (walker.nextNode()) {
    const text = walker.currentNode as Text;
    at = text.data.indexOf(word);
    if (at >= 0) { node = text; break; }
  }
  if (!node) return undefined;
  const range = document.createRange();
  range.setStart(node, at);
  range.setEnd(node, at + word.length);
  const span = document.createElement('span');
  range.surroundContents(span);
  const style = getComputedStyle(el);
  Object.assign(copy.style, {
    position: 'absolute', left: `${el.offsetLeft}px`, top: `${el.offsetTop}px`, width: `${el.offsetWidth}px`,
    margin: '0', visibility: 'hidden', pointerEvents: 'none', animation: 'none', transform: 'none',
    boxSizing: style.boxSizing,
  });
  copy.setAttribute('aria-hidden', 'true');
  return { el, copy, span };
}

export type Frame = {
  /** CSS pixels per millimetre of paper. */
  scale: number;
  /** Where the root's top-left corner is, in the paper's millimetres. */
  x0: number;
  y0: number;
};

type Probe = NonNullable<ReturnType<typeof wordProbe>>;
type PreparedMeasure = {
  boxes: Map<TargetKey, MBox>;
  probes: Map<TargetKey, Probe>;
  mm: (px: number) => number;
};

function prepareMeasure(root: HTMLElement, targets: readonly Target[], lang: Lang, frame: Frame): PreparedMeasure {
  const boxes = new Map<TargetKey, MBox>();
  const probes = new Map<TargetKey, Probe>();
  const origin = offset(root);
  const mm = (px: number) => px / frame.scale;
  for (const target of targets) {
    const key = keyOf(target);
    if (boxes.has(key)) continue;
    const el = find(root, target, lang);
    if (!el) continue;
    const at = offset(el);
    if (target.word !== undefined) {
      const probe = wordProbe(el, tx(target.word, lang));
      if (!probe) continue;
      probes.set(key, probe);
    }
    const box: MBox = {
      x: frame.x0 + mm(at.x - origin.x), y: frame.y0 + mm(at.y - origin.y),
      w: mm(el.offsetWidth), h: mm(el.offsetHeight),
    };
    // A card pinned at a slight angle: draw on it at the same angle.
    const tilted = el.closest<HTMLElement>('[style*="rotate"]');
    if (tilted && root.contains(tilted) && tilted !== root) {
      const deg = Number.parseFloat(tilted.style.rotate);
      if (Number.isFinite(deg) && deg) {
        const t = offset(tilted);
        box.turn = {
          deg,
          cx: frame.x0 + mm(t.x - origin.x + tilted.offsetWidth / 2),
          cy: frame.y0 + mm(t.y - origin.y + tilted.offsetHeight / 2),
        };
      }
    }
    boxes.set(key, box);
  }
  return { boxes, probes, mm };
}

function readProbes({ boxes, probes, mm }: PreparedMeasure) {
  for (const [key, { copy, span }] of probes) {
    const box = boxes.get(key)!;
    const base = offset(copy);
    const own = offset(span);
    box.x += mm(own.x - base.x);
    box.y += mm(own.y - base.y);
    box.w = mm(span.offsetWidth);
    box.h = mm(span.offsetHeight);
  }
}

/** Measure every target inside `root`; a target not found is left out. */
export function measure(root: HTMLElement, targets: readonly Target[], lang: Lang, frame: Frame) {
  const prepared = prepareMeasure(root, targets, lang, frame);
  // Insert all the typesetting probes together, so measuring one word
  // doesn't have to flush the layout changes from the previous word.
  for (const { el, copy } of prepared.probes.values()) el.after(copy);
  try {
    readProbes(prepared);
  } finally {
    for (const { copy } of prepared.probes.values()) copy.remove();
  }
  return prepared.boxes;
}

type MeasureJob = {
  read: () => { root: HTMLElement; targets: readonly Target[]; lang: Lang; frame: Frame } | null;
  deliver: (boxes: Map<TargetKey, MBox>) => void;
};

const pendingBatch = new Set<MeasureJob>();
let batchRaf = 0;

function flushMeasureBatch() {
  batchRaf = 0;
  const jobs = [...pendingBatch];
  pendingBatch.clear();
  if (!jobs.length) return;
  // Phase 1 (read-only): gather element offsets and clone word probes across
  // all queued faces/poster before mutating the DOM anywhere.
  const prepared: { job: MeasureJob; data: PreparedMeasure }[] = [];
  for (const job of jobs) {
    const input = job.read();
    if (!input) continue;
    prepared.push({ job, data: prepareMeasure(input.root, input.targets, input.lang, input.frame) });
  }
  if (!prepared.length) return;
  // Phase 2 (write-only): attach every word probe across all queued faces at once.
  for (const { data } of prepared) {
    for (const { el, copy } of data.probes.values()) el.after(copy);
  }
  // Phase 3 (single forced layout read) & Phase 4 (clean removal).
  try {
    for (const { data } of prepared) readProbes(data);
  } finally {
    for (const { data } of prepared) {
      for (const { copy } of data.probes.values()) copy.remove();
    }
  }
  for (const { job, data } of prepared) job.deliver(data.boxes);
}

/** Coalesce UV measurements across all visible faces into one rAF and one
 *  shared layout pass so toggling UV on /abierta never thrashes 16× in a row. */
export function scheduleMeasure(job: MeasureJob): () => void {
  pendingBatch.add(job);
  if (!batchRaf) batchRaf = requestAnimationFrame(flushMeasureBatch);
  return () => {
    pendingBatch.delete(job);
    if (!pendingBatch.size && batchRaf) {
      cancelAnimationFrame(batchRaf);
      batchRaf = 0;
    }
  };
}

export const sameBoxes = (a: ReadonlyMap<TargetKey, MBox>, b: ReadonlyMap<TargetKey, MBox>) => {
  if (a.size !== b.size) return false;
  for (const [key, box] of a) {
    const other = b.get(key);
    if (!other || Math.abs(other.x - box.x) > 0.05 || Math.abs(other.y - box.y) > 0.05
      || Math.abs(other.w - box.w) > 0.05 || Math.abs(other.h - box.h) > 0.05) return false;
  }
  return true;
};
