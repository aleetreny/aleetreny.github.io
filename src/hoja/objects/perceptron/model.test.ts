import { describe, expect, it } from 'vitest';
import { createNet, createPreset, evaluateMetrics, hiddenHyperplanes, predict, trainSteps } from './model';

describe('perceptron MLP model', () => {
  it('cannot solve non-linear XOR with 1 hidden neuron, but solves it cleanly with 6', () => {
    const xor = createPreset('xor');

    const linear = createNet(1);
    trainSteps(linear, xor, 350);
    expect(linear.accuracy).toBeLessThanOrEqual(0.75);

    const nonlinear = createNet(6);
    trainSteps(nonlinear, xor, 350);
    expect(nonlinear.accuracy).toBeGreaterThanOrEqual(0.95);
    expect(nonlinear.loss).toBeLessThan(0.18);
  });

  it('separates ring, moons and spiral datasets with 6 hidden neurons', () => {
    for (const id of ['ring', 'moons', 'spiral'] as const) {
      const data = createPreset(id);
      const net = createNet(6);
      trainSteps(net, data, 550);
      const metrics = evaluateMetrics(net, data);
      expect(metrics.accuracy, id).toBeGreaterThanOrEqual(0.9);
      expect(Number.isFinite(metrics.loss), id).toBe(true);
    }
  });

  it('returns bounded finite predictions and clipped hidden hyperplanes', () => {
    const net = createNet(3);
    trainSteps(net, createPreset('xor'), 40);
    const p = predict(net, 0.25, -0.5);
    expect(p).toBeGreaterThan(0);
    expect(p).toBeLessThan(1);
    const lines = hiddenHyperplanes(net);
    expect(lines.length).toBeGreaterThan(0);
    for (const seg of lines) {
      expect(Math.abs(seg.x1)).toBeLessThanOrEqual(1.001);
      expect(Math.abs(seg.y1)).toBeLessThanOrEqual(1.001);
      expect(Math.abs(seg.x2)).toBeLessThanOrEqual(1.001);
      expect(Math.abs(seg.y2)).toBeLessThanOrEqual(1.001);
    }
  });
});
