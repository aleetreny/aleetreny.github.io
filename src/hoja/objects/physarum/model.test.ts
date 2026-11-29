import { expect, it } from 'vitest';
import { advance, AGENTS, CENTRE, createCulture, GRID, placeFood, RADIUS, steer, TURN_ANGLE } from './model';

it('holds the agent count and maintains single occupancy and nonnegative trails', () => {
  const culture = createCulture();
  expect(placeFood(culture, -1, -1)).toBe(false);
  expect(placeFood(culture, CENTRE, CENTRE)).toBe(true);
  for (let i = 0; i < 120; i += 1) advance(culture);
  const occupied = new Set<number>();
  for (let i = 0; i < AGENTS; i += 1) {
    expect(Math.hypot(culture.x[i] - CENTRE, culture.y[i] - CENTRE)).toBeLessThan(RADIUS);
    occupied.add((culture.y[i] | 0) * GRID + (culture.x[i] | 0));
  }
  expect(occupied.size).toBe(AGENTS);
  expect(culture.occupied.reduce((n, value) => n + value, 0)).toBe(AGENTS);
  expect(culture.trail.every((value) => Number.isFinite(value) && value >= 0)).toBe(true);
});

it('forms a reinforced connected trail across the three seeded food sites', () => {
  const culture = createCulture();
  const limit = 0.24; // Above any concentration in the initial field.
  for (let i = 0; i < 110; i += 1) advance(culture);
  const patches = culture.food.map(({ x, y }) =>
    Array.from({ length: 25 }, (_, i) => (y + ((i / 5) | 0) - 2) * GRID + x + (i % 5) - 2)
      .filter((i) => culture.trail[i] >= limit));
  const queue = [...patches[0]];
  const found = new Set(queue);
  const adjacent = [-1, 1, -GRID, GRID, -GRID - 1, -GRID + 1, GRID - 1, GRID + 1];
  for (let i = 0; i < queue.length; i += 1) {
    for (const offset of adjacent) {
      const next = queue[i] + offset;
      if (found.has(next) || !(culture.trail[next] >= limit)) continue;
      found.add(next);
      queue.push(next);
    }
  }
  expect(patches.map((patch) => patch.some((i) => found.has(i)))).toEqual([true, true, true]);
});

it('holds forward, turns toward the stronger side, or explores either side when forward is weakest', () => {
  expect(steer(0, 1, 3, 2, () => 0)).toBe(0);
  expect(steer(0, 3, 2, 1, () => 0)).toBe(64 - TURN_ANGLE);
  expect(steer(0, 1, 2, 3, () => 0)).toBe(TURN_ANGLE);
  expect(steer(0, 2, 1, 3, () => 0)).toBe(64 - TURN_ANGLE);
  expect(steer(0, 2, 1, 3, () => 0.9)).toBe(TURN_ANGLE);
});
