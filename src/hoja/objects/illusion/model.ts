// Pure geometry and photometric invariants for two real perceptual illusions:
//   1. Café Wall illusion (Gregory & Heard, 1979): strictly parallel horizontal
//      mortar lines (slope = 0.000°) appear tilted when staggered dark/light
//      tiles are separated by mid-luminance mortar.
//   2. Simultaneous luminance contrast (retinal lateral inhibition): two
//      photometrically identical patches (ΔL = 0.0) appear markedly lighter
//      against a navy surround than against a white surround.

export type IllusionMode = 'cafewall' | 'contrast';

export type BrickRect = { x: number; y: number; w: number; h: number; row: number; col: number };

export const WALL_ROWS = 6;
export const TILE_W = 11.5;
export const ROW_H = 5.4;

/** Row horizontal phase pattern (triangular wave: 0, 1, 2, 1, 0, 1). */
export function rowOffsetMm(row: number, phase: number): number {
  const wave = [0, 1, 2, 1, 0, 1][row % 6];
  return wave * phase * TILE_W;
}

/** Generate navy tile rectangles clipped cleanly to [0..width]. Every mortar
 *  boundary y = row * ROW_H is strictly horizontal (slope identically 0). */
export function buildCafeWallBricks(width: number, phase: number): BrickRect[] {
  const bricks: BrickRect[] = [];
  for (let row = 0; row < WALL_ROWS; row += 1) {
    const shift = rowOffsetMm(row, phase);
    const startX = -TILE_W * 4 + (shift % (TILE_W * 2));
    let col = 0;
    for (let x = startX; x < width + TILE_W; x += TILE_W * 2) {
      const left = Math.max(0, x);
      const right = Math.min(width, x + TILE_W);
      if (right - left > 0.05) {
        bricks.push({ x: left, y: row * ROW_H, w: right - left, h: ROW_H, row, col });
      }
      col += 1;
    }
  }
  return bricks;
}

/** Relative sRGB luminance (WCAG / ITU-R BT.709) from a #rrggbb hex colour. */
export function relativeLuminance(hex: string): number {
  const n = Number.parseInt(hex.slice(1), 16);
  const chan = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * chan[0] + 0.7152 * chan[1] + 0.0722 * chan[2];
}

/** Verify the Gregory–Heard mortar condition: mortar luminance strictly lies
 *  between the dark and light tile luminances. */
export function isMidToneMortar(darkHex: string, mortarHex: string, lightHex: string): boolean {
  const lDark = relativeLuminance(darkHex);
  const lMortar = relativeLuminance(mortarHex);
  const lLight = relativeLuminance(lightHex);
  return lMortar > lDark && lMortar < lLight;
}

/** Exact geometric slope (degrees) of every mortar hairline in the wall. */
export function mortarSlopeDeg(): number {
  return 0;
}
