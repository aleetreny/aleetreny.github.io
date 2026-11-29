// The existing DOM is the authoritative layout. Range measurements preserve
// its wrapping, inline links, list markers, font metrics and language.
export type LineBox = { top: number; bottom: number; center: number };

const atomic = 'img, svg, canvas, table, iframe, video, hr, input, [data-roller-atomic]';
const ignored = '[data-reprint-copy], [aria-hidden="true"].hf-prose-copy';

export function measureLines(content: HTMLElement): LineBox[] {
  const root = content.getBoundingClientRect();
  const scale = (content.offsetWidth > 0 && root.width > 0 ? root.width / content.offsetWidth : 0)
    || (content.offsetHeight > 0 && root.height > 0 ? root.height / content.offsetHeight : 0)
    || 1;
  const maxHeight = content.offsetHeight || root.height / scale;
  const ranges: LineBox[] = [];
  const add = (rect: DOMRect, extra: number) => {
    if (rect.width === 0 || rect.height === 0) return;
    const top = Math.max(0, (rect.top - root.top) / scale - extra);
    const bottom = Math.min(maxHeight, (rect.bottom - root.top) / scale + extra);
    if (bottom <= top) return;
    ranges.push({ top, bottom, center: (top + bottom) / 2 });
  };
  for (const element of content.querySelectorAll(atomic)) {
    if (element.closest(ignored)) continue;
    if (!element.parentElement?.closest(atomic)) add(element.getBoundingClientRect(), 0);
  }
  const walker = document.createTreeWalker(content, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const parent = node.parentElement;
    if (!parent || parent.closest(atomic) || parent.closest(ignored)) continue;
    const style = getComputedStyle(parent);
    const parsedLineHeight = Number.parseFloat(style.lineHeight);
    const fontSize = Number.parseFloat(style.fontSize);
    const lineHeight = Number.isFinite(parsedLineHeight)
      ? parsedLineHeight
      : Number.isFinite(fontSize) ? fontSize * 1.25 : Number.NaN;
    for (const match of (node.textContent ?? '').matchAll(/\S+/gu)) {
      range.setStart(node, match.index);
      range.setEnd(node, match.index + match[0].length);
      for (const rect of range.getClientRects()) {
        const extra = Number.isFinite(lineHeight) ? Math.max(0, (lineHeight - rect.height / scale) / 2) : 0;
        add(rect, extra);
      }
    }
  }
  const lines: LineBox[] = [];
  for (const box of ranges.sort((a, b) => a.center - b.center)) {
    const prior = lines.at(-1);
    const close = prior && Math.abs(box.center - prior.center) <
      0.45 * Math.min(box.bottom - box.top, prior.bottom - prior.top);
    if (close) {
      prior.top = Math.min(prior.top, box.top);
      prior.bottom = Math.max(prior.bottom, box.bottom);
      prior.center = (prior.top + prior.bottom) / 2;
    } else {
      lines.push(box);
    }
  }
  // Distinct lines must not paint overlapping copies of the same ink.
  for (let i = 1; i < lines.length; i++) {
    const before = lines[i - 1];
    const after = lines[i];
    if (before.bottom > after.top) before.bottom = after.top = (before.center + after.center) / 2;
  }
  return lines;
}
