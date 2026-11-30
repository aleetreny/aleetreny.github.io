import type { Insets } from '../engine/camera';
import type { Rect } from '../table/types';

const GAP = 12;

export function readChrome(root: HTMLElement) {
  const app = root.parentElement!;
  const header = app.querySelector<HTMLElement>('.hoja-head')!;
  const footer = app.querySelector<HTMLElement>('.hoja-tour')!;
  const locator = app.querySelector<HTMLElement>('.hoja-index')!;
  const scale = app.querySelector<HTMLElement>('.hoja-hud')!;
  return {
    elements: [header, footer, locator, scale],
    measure() {
      const w = root.clientWidth;
      const h = root.clientHeight;
      const index = locator.getBoundingClientRect();
      const hud = scale.getBoundingClientRect();
      const stageTop = Math.ceil(header.getBoundingClientRect().bottom);
      const stageBottom = Math.ceil(h - footer.getBoundingClientRect().top);
      const insets: Insets = {
        top: stageTop + GAP, bottom: stageBottom + GAP,
        left: Math.ceil(index.right) + GAP, right: Math.ceil(w - hud.left) + GAP,
      };
      const stage = { x: 0, y: stageTop, w, h: h - stageTop - stageBottom };
      const corners = [index, hud].map(({ x, y, width, height }) => ({ x, y, w: width, h: height }));
      root.style.setProperty('--stage-top', `${stageTop}px`);
      root.style.setProperty('--stage-bottom', `${stageBottom}px`);
      return { w, h, stage, corners, insets };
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
