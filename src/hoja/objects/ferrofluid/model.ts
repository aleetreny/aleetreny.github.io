const GRAVITY = 9.80665;
export const SURFACE_TENSION = 0.028; // N/m, representative fluid
export const DENSITY = 1210; // kg/m³, air density neglected
export const wavelength = (sigma: number, rho: number, g = GRAVITY) => 2 * Math.PI * Math.sqrt(sigma / (rho * g));
export const WAVELENGTH_MM = 1000 * wavelength(SURFACE_TENSION, DENSITY);
// For three plane waves 120° apart, the λ-spaced crest lines are
// √3/2 as far apart as the neighboring peaks in the triangular lattice.
export const PITCH = 2 * WAVELENGTH_MM / Math.sqrt(3);
const CENTRE = 35;
export const POOL_RADIUS = 30;
const CRITICAL = 1;
const POLE_HEIGHT = 22;

export function createSites() {
  const sites: { x: number; y: number; rim: number; height: number }[] = [];
  const rowPitch = PITCH * Math.sqrt(3) / 2;
  const rows = Math.ceil(POOL_RADIUS / rowPitch);
  for (let row = -rows; row <= rows; row += 1) {
    for (let col = -rows; col <= rows; col += 1) {
      const x = (col + (row & 1) / 2) * PITCH;
      const y = row * rowPitch;
      const r = Math.hypot(x, y);
      if (r <= POOL_RADIUS - 2) sites.push({ x: CENTRE + x, y: CENTRE + y, rim: 1 - 0.28 * (r / POOL_RADIUS) ** 4, height: 0 });
    }
  }
  return sites;
}

export type Magnet = { x: number; y: number };

export function fieldRatio(distance: number) {
  return 2.8 * (1 + (distance / POLE_HEIGHT) ** 2) ** -1.5;
}

// Reduced onset model: dipole-like field envelope, fixed critical modes,
// square-root growth above threshold and overdamped relaxation. The lattice
// is prescribed by the onset wavelength; this does not solve the fluid PDE.
export function advance(sites: ReturnType<typeof createSites>, magnet: Magnet | null, seconds: number) {
  const relaxation = 1 - Math.exp(-seconds / 0.11);
  let moving = false;
  for (const site of sites) {
    const field = magnet ? site.rim * fieldRatio(Math.hypot(site.x - magnet.x, site.y - magnet.y)) : 0;
    const target = 1.8 * Math.sqrt(Math.max(0, field / CRITICAL - 1));
    site.height += relaxation * (target - site.height);
    if (Math.abs(site.height - target) < 0.015) site.height = target;
    else moving = true;
  }
  return moving;
}
