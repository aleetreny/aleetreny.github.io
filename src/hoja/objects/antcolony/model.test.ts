import { describe, expect, it } from 'vitest';
import {
  ANT_COUNT,
  GRID_H,
  GRID_W,
  addFoodAt,
  addWallAt,
  createColony,
  insideDome,
  stepColony,
} from './model';

describe('ant colony stigmergy simulation', () => {
  it('forages food, lays bounded pheromones, and keeps every ant inside the dome', () => {
    const colony = createColony(42);
    for (let i = 0; i < 160; i += 1) stepColony(colony);

    let maxPher = 0;
    for (let i = 0; i < colony.foodPher.length; i += 1) {
      if (colony.foodPher[i] > maxPher) maxPher = colony.foodPher[i];
      expect(colony.foodPher[i]).toBeGreaterThanOrEqual(0);
      expect(colony.foodPher[i]).toBeLessThanOrEqual(1);
    }

    expect(maxPher).toBeGreaterThan(0.05);
    expect(colony.delivered).toBeGreaterThan(0);

    for (let i = 0; i < ANT_COUNT; i += 1) {
      expect(colony.antX[i]).toBeGreaterThanOrEqual(0);
      expect(colony.antX[i]).toBeLessThan(GRID_W);
      expect(colony.antY[i]).toBeGreaterThanOrEqual(0);
      expect(colony.antY[i]).toBeLessThan(GRID_H);
    }
  });

  it('adds stone barriers without burying the nest and clears local pheromones', () => {
    const colony = createColony(99);
    const gx = 36;
    const gy = 30;
    colony.foodPher[gy * GRID_W + gx] = 0.8;
    addWallAt(colony, gx, gy);
    expect(colony.wall[gy * GRID_W + gx]).toBe(1);
    expect(colony.foodPher[gy * GRID_W + gx]).toBe(0);

    // Nest remains protected against walls
    addWallAt(colony, colony.nestX, colony.nestY);
    expect(colony.wall[Math.round(colony.nestY) * GRID_W + Math.round(colony.nestX)]).toBe(0);
  });

  it('adds bounded food piles and respects the arched ceiling mask', () => {
    const colony = createColony(7);
    expect(insideDome(52, 26)).toBe(true);
    expect(insideDome(2, 2)).toBe(false);

    for (let k = 0; k < 8; k += 1) {
      addFoodAt(colony, 32 + k * 7, 18 + (k % 3) * 10);
    }
    expect(colony.foods.length).toBeLessThanOrEqual(6);
  });
});
