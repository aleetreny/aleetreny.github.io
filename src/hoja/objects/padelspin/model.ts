// 2D Padel ball aerodynamics (gravity + quadratic drag + Magnus lift) and
// tangential spin-impulse bounces off both the court floor and the back 3 m glass wall.
//
// Coordinates:
//   x ∈ [0, 20] m (striker on left, net at x = 10 m, back glass wall at x = 20 m)
//   y >= 0 m      (court floor at y = 0, net height 0.88 m, glass wall height 3.0 m)
//   spinRpm > 0   = topspin (liftado -> clockwise ω_z < 0, dives down, kicks UP off glass)
//   spinRpm < 0   = backspin/slice (cortado -> counter-clockwise ω_z > 0, floats, drops DEAD off glass)

export type ShotId = 'vibora' | 'por3' | 'bandeja' | 'globo';

export const COURT_LEN = 20.0;
export const NET_X = 10.0;
export const NET_H = 0.88;
export const GLASS_H = 3.0;
export const FENCE_H = 4.0;
export const BALL_R = 0.0335; // 67 mm official padel ball diameter

const GRAVITY = 9.81;
const DRAG_K = 0.0175;      // 1/m quadratic aerodynamic drag factor
const MAGNUS_K = 0.00052;   // Magnus lift/dive acceleration per (rad/s * m/s)
const FLOOR_REST = 0.76;    // vertical restitution off artificial turf
const FLOOR_MU = 0.34;      // tangential spin-grip coupling on turf
const GLASS_REST = 0.82;    // horizontal restitution off tempered glass
const GLASS_MU = 0.36;      // tangential spin-kick coupling on glass

export type ShotPreset = {
  id: ShotId;
  es: string;
  en: string;
  x0: number;
  y0: number;
  speed: number;   // m/s
  angleDeg: number;
  spinRpm: number; // + topspin, - slice
};

export const SHOTS: readonly ShotPreset[] = [
  { id: 'vibora', es: 'VÍBORA', en: 'VÍBORA', x0: 3.4, y0: 2.15, speed: 20.5, angleDeg: -3.5, spinRpm: -2800 },
  { id: 'por3', es: 'POR 3', en: 'POR 3', x0: 5.8, y0: 2.85, speed: 27.5, angleDeg: -19.0, spinRpm: 3400 },
  { id: 'bandeja', es: 'BANDEJA', en: 'BANDEJA', x0: 3.2, y0: 2.2, speed: 15.6, angleDeg: 2.5, spinRpm: -2400 },
  { id: 'globo', es: 'GLOBO', en: 'LOB', x0: 1.6, y0: 0.95, speed: 14.3, angleDeg: 47.0, spinRpm: 500 },
];

export type TrailSample = {
  t: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  omega: number;
};

export type ShotOutcome = 'por3' | 'glass_dead' | 'glass_high' | 'net' | 'court';

export type SimulationResult = {
  samples: TrailSample[];
  duration: number;
  hitNet: boolean;
  hitGlass: boolean;
  clearedPor3: boolean;
  glassHitY: number | null;
  peakAfterGlassY: number | null;
  firstBounceX: number | null;
  outcome: ShotOutcome;
};

export function clampSpinRpm(rpm: number): number {
  if (!Number.isFinite(rpm)) return 0;
  return Math.max(-3600, Math.min(3600, Math.round(rpm)));
}

export function simulateShot(preset: ShotPreset, spinRpmOverride?: number): SimulationResult {
  const spinRpm = clampSpinRpm(spinRpmOverride ?? preset.spinRpm);
  // Right-handed z-axis angular velocity: topspin (+rpm) is clockwise (ω < 0)
  let omega = -(spinRpm * 2 * Math.PI) / 60;
  const rad = (preset.angleDeg * Math.PI) / 180;
  let x = preset.x0;
  let y = preset.y0;
  let vx = Math.cos(rad) * preset.speed;
  let vy = Math.sin(rad) * preset.speed;

  const dt = 0.004;
  const maxTime = 2.8;
  const samples: TrailSample[] = [{ t: 0, x, y, vx, vy, omega }];

  let hitNet = false;
  let hitGlass = false;
  let clearedPor3 = false;
  let glassHitY: number | null = null;
  let peakAfterGlassY: number | null = null;
  let firstBounceX: number | null = null;
  let floorBounces = 0;

  for (let step = 1; step <= Math.round(maxTime / dt); step++) {
    const t = step * dt;
    const prevX = x;
    const prevY = y;

    const speed = Math.hypot(vx, vy);
    // Aerodynamic drag + Magnus force (ω × v = (-ω·vy, +ω·vx))
    const ax = -DRAG_K * speed * vx - MAGNUS_K * omega * vy;
    const ay = -GRAVITY - DRAG_K * speed * vy + MAGNUS_K * omega * vx;

    vx += ax * dt;
    vy += ay * dt;
    x += vx * dt;
    y += vy * dt;
    omega *= 1 - 0.14 * dt; // mild air spin decay

    // Net collision at x = NET_X
    if ((prevX < NET_X && x >= NET_X) || (prevX > NET_X && x <= NET_X)) {
      const frac = (NET_X - prevX) / (x - prevX || 1);
      const yAtNet = prevY + (y - prevY) * frac;
      if (yAtNet < NET_H + BALL_R) {
        hitNet = true;
        x = NET_X - 0.05;
        y = Math.max(BALL_R, yAtNet);
        vx = -vx * 0.15;
        vy = -Math.abs(vy) * 0.25;
        samples.push({ t, x, y, vx, vy, omega });
        break;
      }
    }

    // Court floor bounce (y = 0)
    if (y <= BALL_R && vy < 0) {
      y = BALL_R;
      if (firstBounceX === null) firstBounceX = x;
      floorBounces += 1;

      const vn = Math.abs(vy);
      // Tangential contact slip velocity at bottom of ball: v_slip = vx + ω * R
      const vSlip = vx + omega * BALL_R;
      const impulseT = Math.max(-FLOOR_MU * (1 + FLOOR_REST) * vn, Math.min(FLOOR_MU * (1 + FLOOR_REST) * vn, vSlip * 0.42));

      vx -= impulseT;
      // Topspin (ω < 0) kicks forward & slightly steeper; slice (ω > 0) checks speed & stays low
      const spinLiftKick = -omega * BALL_R * 0.14;
      vy = Math.max(0.4, vn * FLOOR_REST + spinLiftKick);
      omega -= (impulseT / BALL_R) * 0.65;

      if (floorBounces >= 2 && hitGlass) {
        samples.push({ t, x, y, vx, vy, omega });
        break;
      }
      if (floorBounces >= 3 || (vy < 0.8 && Math.abs(vx) < 1.5)) {
        samples.push({ t, x, y, vx, vy, omega });
        break;
      }
    }

    // Back glass wall at x = COURT_LEN (height 3.0 m tempered glass; > 3.0 m exits "por 3"!)
    if (x >= COURT_LEN - BALL_R && vx > 0) {
      const frac = (COURT_LEN - BALL_R - prevX) / (x - prevX || 1);
      const yWall = prevY + (y - prevY) * Math.max(0, Math.min(1, frac));
      if (yWall > GLASS_H && firstBounceX !== null) {
        // Exited OVER the 3 m glass wall after bouncing in court: ¡POR 3!
        clearedPor3 = true;
        x = COURT_LEN + 0.9;
        y = yWall + 0.2;
        samples.push({ t, x, y, vx, vy, omega });
        break;
      }
      // Tempered glass wall impact (spin dramatically alters rebound height!)
      hitGlass = true;
      glassHitY = yWall;
      x = COURT_LEN - BALL_R;
      const vn = Math.abs(vx);
      // Rightmost point slip velocity on glass: v_slip_y = vy + ω * R
      // Topspin (ω < 0) rubs DOWN -> glass kicks ball UP (+Δvy)!
      // Slice (ω > 0) rubs UP -> glass kills ball DOWN (-Δvy)!
      const vSlipY = vy + omega * BALL_R;
      const impulseY = Math.max(-GLASS_MU * (1 + GLASS_REST) * vn, Math.min(GLASS_MU * (1 + GLASS_REST) * vn, vSlipY * 0.55));

      vx = -vn * GLASS_REST;
      vy -= impulseY;
      omega -= (impulseY / BALL_R) * 0.6;
      peakAfterGlassY = y;
    }

    if (hitGlass && peakAfterGlassY !== null && y > peakAfterGlassY) {
      peakAfterGlassY = y;
    }

    // Downsample recorded points cleanly (~60 Hz visual resolution)
    if (step % 4 === 0) {
      samples.push({ t, x, y, vx, vy, omega });
    }

    if (x < 0.2 || y > 7.5) break;
  }

  let outcome: ShotOutcome = 'court';
  if (hitNet) outcome = 'net';
  else if (clearedPor3) outcome = 'por3';
  else if (hitGlass) {
    outcome = (peakAfterGlassY ?? glassHitY ?? 1) < 1.15 ? 'glass_dead' : 'glass_high';
  }

  return {
    samples,
    duration: samples[samples.length - 1]?.t ?? 0,
    hitNet,
    hitGlass,
    clearedPor3,
    glassHitY,
    peakAfterGlassY,
    firstBounceX,
    outcome,
  };
}
