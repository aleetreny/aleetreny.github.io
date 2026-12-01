import { mulberry32 } from '../../../lib/world/rng';

export const FIELD = 360; // µm in the focal plane
export const SPEED = 6; // µm/s at the nominal lamp setting (typical Elodea cyclosis: 4–12 µm/s)
export const NOMINAL_LAMP = 0.5;
export const streamingSpeed = (lamp: number) => Math.max(0, lamp) * SPEED * 2;
export const WALL = 1.4;

const random = mulberry32(31415);
export const CELLS = Array.from({ length: 7 }, (_, row) => {
  let x = row % 2 ? -105 : -38;
  let y = row * 62 - 26;
  return Array.from({ length: 5 }, () => {
    const w = 106 + random() * 32;
    const cell = {
      x, y, w, h: 62,
      rotation: random() > 0.5 ? 1 : -1,
      plastids: Array.from({ length: 26 }, (_, i) => ({
        phase: (i + 0.15 + random() * 0.7) / 26,
        inset: 4 + random() * 14,
        width: 3.1 + random() * 0.8,
        tone: random() > 0.4,
      })),
    };
    x += w;
    y += Math.sin(row * 3 + x) * 0.6;
    return cell;
  }).filter((cell) => cell.x < FIELD && cell.x + cell.w > 0);
}).flat();

export function trackLength(w: number, h: number, radius: number) {
  return 2 * (w + h - 4 * radius) + 2 * Math.PI * radius;
}

// Arc-length parameterization of a peripheral stream around a central vacuole.
// Consecutive segments share both position and tangent. No walls are crossed.
export function streamline(w: number, h: number, r: number, fraction: number) {
  const horizontal = w - 2 * r;
  const vertical = h - 2 * r;
  const arc = Math.PI * r / 2;
  let d = (fraction - Math.floor(fraction)) * trackLength(w, h, r);
  if (d < horizontal) return { x: r + d, y: 0, angle: 0 };
  d -= horizontal;
  if (d < arc) return corner(w - r, r, r, -Math.PI / 2 + d / r);
  d -= arc;
  if (d < vertical) return { x: w, y: r + d, angle: Math.PI / 2 };
  d -= vertical;
  if (d < arc) return corner(w - r, h - r, r, d / r);
  d -= arc;
  if (d < horizontal) return { x: w - r - d, y: h, angle: Math.PI };
  d -= horizontal;
  if (d < arc) return corner(r, h - r, r, Math.PI / 2 + d / r);
  d -= arc;
  if (d < vertical) return { x: 0, y: h - r - d, angle: Math.PI * 1.5 };
  return corner(r, r, r, Math.PI + (d - vertical) / r);
}

function corner(x: number, y: number, radius: number, angle: number) {
  return { x: x + radius * Math.cos(angle), y: y + radius * Math.sin(angle), angle: angle + Math.PI / 2 };
}
