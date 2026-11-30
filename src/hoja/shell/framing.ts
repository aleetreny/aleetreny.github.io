import type { Insets } from '../engine/camera';
import type { Rect } from '../table/types';

const GAP = 12;

/** The chrome floats over the table. The stage is the whole window; the
 *  edges reserve room for the page-turn buttons and the caption, and the four
 *  corner clusters are obstacles the camera frames around only when the
 *  subject actually reaches them. */
export function readChrome(root: HTMLElement) {
  const app = root.parentElement!;
  const pick = (selector: string) => app.querySelector<HTMLElement>(selector);
  const corners = ['.hoja-corner-tl', '.hoja-corner-tr', '.hoja-index', '.hoja-hud'];
  const edges = ['.hoja-step-prev', '.hoja-step-next', '.hoja-caption'];
  return {
    get elements() {
      return [...corners, ...edges].map(pick).filter((node): node is HTMLElement => Boolean(node));
    },
    measure() {
      const w = root.clientWidth;
      const h = root.clientHeight;
      const box = (selector: string) => {
        const node = pick(selector);
        if (!node || node.offsetParent === null) return undefined;
        const { x, y, width, height } = node.getBoundingClientRect();
        return width && height ? { x, y, w: width, h: height } : undefined;
      };
      const prev = box('.hoja-step-prev');
      const next = box('.hoja-step-next');
      const caption = box('.hoja-caption');
      const insets: Insets = {
        top: GAP * 2,
        left: prev ? Math.ceil(prev.x + prev.w) + GAP : GAP * 2,
        right: next ? Math.ceil(w - next.x) + GAP : GAP * 2,
        bottom: caption ? Math.ceil(h - caption.y) + GAP : GAP * 2,
      };
      const stage = { x: 0, y: 0, w, h };
      const obstacles = corners.map(box).filter((rect): rect is Rect => Boolean(rect));
      root.style.setProperty('--stage-top', '0px');
      root.style.setProperty('--stage-bottom', '0px');
      return { w, h, stage, corners: obstacles, insets };
    },
  };
}

/** Smooth camera target between the live silhouette and the sweep ahead. */
export function aheadOf(current: Rect, swept: Rect, lead: number): Rect {
  return {
    x: current.x + (swept.x - current.x) * lead,
    y: current.y + (swept.y - current.y) * lead,
    w: current.w + (swept.w - current.w) * lead,
    h: current.h + (swept.h - current.h) * lead,
  };
}
