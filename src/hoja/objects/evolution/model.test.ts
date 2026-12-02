import { describe, expect, it } from 'vitest';
import {
  MOTH_COUNT,
  createPopulation,
  huntMothAt,
  mothFitness,
  populationStats,
  stepGeneration,
} from './model';

describe('natural selection peppered-moth evolutionary model', () => {
  it('assigns highest survival fitness to moths matching the bark darkness', () => {
    expect(mothFitness(0.9, 0.9)).toBeGreaterThan(mothFitness(0.1, 0.9) * 3);
    expect(mothFitness(0.15, 0.15)).toBeGreaterThan(mothFitness(0.9, 0.15) * 3);
  });

  it('evolves a pale population dark under industrial soot, then reverses on clean bark', () => {
    const pop = createPopulation(0.12, 1859);
    const startMean = populationStats(pop.moths).mean;
    expect(startMean).toBeLessThan(0.38);

    // Industrial revolution: darken birch bark to soot = 0.92
    for (let g = 0; g < 18; g += 1) stepGeneration(pop, 0.92);
    const industrialMean = populationStats(pop.moths).mean;
    expect(industrialMean).toBeGreaterThan(0.75);

    // Clean Air Act: restore pale lichen bark (soot = 0.1)
    for (let g = 0; g < 22; g += 1) stepGeneration(pop, 0.1);
    const cleanMean = populationStats(pop.moths).mean;
    expect(cleanMean).toBeLessThan(0.32);
  });

  it('allows direct predator clicks to replace hunted moths while keeping population size constant', () => {
    const pop = createPopulation(0.2, 2026);
    const ok = huntMothAt(pop, 0, 0.2);
    expect(ok).toBe(true);
    expect(pop.moths).toHaveLength(MOTH_COUNT);
    expect(pop.huntedByUser).toBe(1);
    expect(pop.history.length).toBe(2);
  });
});
