import { describe, expect, it } from 'vitest';
import { exhibitScale } from './exhibit';

describe('exhibitScale', () => {
  it.each([
    [{ w: 105, h: 148 }, { w: 1440, h: 900 }, 630 / 148],
    [{ w: 105, h: 148 }, { w: 1280, h: 720 }, 504 / 148],
    [{ w: 160, h: 32 }, { w: 1280, h: 720 }, 704 / 160],
    [{ w: 16, h: 16 }, { w: 1440, h: 900 }, 9],
  ])('frames %j mm in a %j px viewport', (size, viewport, scale) => {
    expect(exhibitScale(size, viewport)).toBeCloseTo(scale, 10);
  });
});
