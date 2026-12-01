import { expect, it } from 'vitest';
import { NOMINAL_LAMP, SPEED, streamline, streamingSpeed, trackLength } from './model';

it('produces a closed constant-speed streamline inside the cell', () => {
  const w = 116, h = 46, radius = 12;
  expect(streamline(w, h, radius, 0)).toEqual(streamline(w, h, radius, 1));
  const count = 1500;
  const segment = trackLength(w, h, radius) / count;
  for (let i = 0; i < count; i += 1) {
    const from = streamline(w, h, radius, i / count);
    const to = streamline(w, h, radius, (i + 1) / count);
    expect(from.x).toBeGreaterThanOrEqual(0);
    expect(from.x).toBeLessThanOrEqual(w);
    expect(from.y).toBeGreaterThanOrEqual(0);
    expect(from.y).toBeLessThanOrEqual(h);
    expect(Math.hypot(to.x - from.x, to.y - from.y)).toBeCloseTo(segment, 4);
  }
});

it('moves a plastid by the displayed distance in one second on a straight segment', () => {
  const length = trackLength(116, 46, 12);
  expect(streamingSpeed(NOMINAL_LAMP)).toBe(SPEED);
  expect(streamingSpeed(0)).toBe(0);
  expect(streamingSpeed(1)).toBeGreaterThan(streamingSpeed(NOMINAL_LAMP));
  for (const lamp of [0, NOMINAL_LAMP, 1]) {
    const speed = streamingSpeed(lamp);
    expect(streamline(116, 46, 12, speed / length).x - 12).toBeCloseTo(speed, 12);
  }
});
