import { describe, expect, it } from 'vitest';
import {
  PAD_W,
  PERF_Y,
  SHEET_H,
  SPIKE_CX,
  SPIKE_CY,
  buildTornSheetOutline,
  perforationPunches,
  sheetFlightTransform,
  spikedSheetPose,
} from './perforation';
import {
  buildInkRibbonPath,
  computePointRadii,
  filterStrokePoints,
  fitSmoothCurve,
  strokeToPath,
  type RawStrokePoint,
} from './stroke';

describe('notepad ink stroke smoothing', () => {
  it('filters sub-threshold jitter clusters while preserving endpoints', () => {
    const raw: RawStrokePoint[] = [
      { x: 10, y: 10, t: 0 },
      { x: 10.05, y: 10.02, t: 4 },
      { x: 10.1, y: 10.05, t: 8 },
      { x: 12, y: 11, t: 24 },
      { x: 12.04, y: 11.02, t: 28 },
      { x: 18, y: 15, t: 60 },
    ];
    const filtered = filterStrokePoints(raw);
    expect(filtered).toHaveLength(3);
    expect(filtered[0]).toEqual(raw[0]);
    expect(filtered[filtered.length - 1]).toEqual(raw[raw.length - 1]);
  });

  it('produces wider ink on slow strokes and finer ink on fast sweeps', () => {
    const slow: RawStrokePoint[] = [
      { x: 10, y: 10, t: 0 },
      { x: 11, y: 10, t: 50 },
      { x: 12, y: 10, t: 100 },
      { x: 13, y: 10, t: 150 },
    ];
    const fast: RawStrokePoint[] = [
      { x: 10, y: 10, t: 0 },
      { x: 25, y: 10, t: 20 },
      { x: 40, y: 10, t: 40 },
      { x: 55, y: 10, t: 60 },
    ];
    const slowR = computePointRadii(slow);
    const fastR = computePointRadii(fast);
    expect(slowR[1]).toBeGreaterThan(fastR[1]);
  });

  it('fits a smooth centripetal Catmull-Rom curve and builds valid SVG paths', () => {
    const raw: RawStrokePoint[] = [
      { x: 8, y: 20, t: 0 },
      { x: 18, y: 14, t: 40 },
      { x: 30, y: 28, t: 90 },
      { x: 46, y: 18, t: 150 },
    ];
    const samples = fitSmoothCurve(raw);
    expect(samples.length).toBeGreaterThan(raw.length * 2);
    for (const s of samples) {
      expect(Number.isFinite(s.x)).toBe(true);
      expect(Number.isFinite(s.y)).toBe(true);
      expect(s.r).toBeGreaterThan(0);
    }
    const path = buildInkRibbonPath(samples);
    expect(path.startsWith('M')).toBe(true);
    expect(path.endsWith('Z')).toBe(true);
    expect(path).not.toContain('NaN');
  });

  it('handles single-point dots cleanly', () => {
    const dot = strokeToPath([{ x: 20, y: 25, t: 10 }]);
    expect(dot).toMatch(/^M.*A.*Z$/);
    expect(dot).not.toContain('NaN');
  });
});

describe('notepad perforation & spike physics', () => {
  it('places evenly spaced perforation punches within the 74 mm A7 pad width', () => {
    const punches = perforationPunches(PAD_W, 2.0);
    expect(punches.length).toBeGreaterThan(30);
    expect(punches[0].x).toBeGreaterThan(0);
    const last = punches[punches.length - 1];
    expect(last.x + last.w).toBeLessThan(PAD_W);
  });

  it('builds deterministic serrated tear contours only up to tearProgress', () => {
    const untorn = buildTornSheetOutline(123, PAD_W, SHEET_H, 0);
    const halfTorn = buildTornSheetOutline(123, PAD_W, SHEET_H, 0.5);
    const fullTorn = buildTornSheetOutline(123, PAD_W, SHEET_H, 1);
    expect(untorn).not.toEqual(halfTorn);
    expect(halfTorn).not.toEqual(fullTorn);
    expect(fullTorn).toEqual(buildTornSheetOutline(123, PAD_W, SHEET_H, 1));
    expect(fullTorn).toMatch(/^M0,0 .* Z$/);
  });

  it('flies a detached sheet from the pad perforation cleanly onto the spike center', () => {
    const pose = spikedSheetPose('note-1', 0);
    const atStart = sheetFlightTransform(0, pose);
    const atMid = sheetFlightTransform(0.5, pose);
    const atEnd = sheetFlightTransform(1, pose);

    expect(atStart.x).toBeCloseTo(0, 4);
    expect(atStart.y).toBeCloseTo(PERF_Y, 4);
    expect(atMid.liftMm).toBeGreaterThan(10);
    // At landing, the puncture point sits exactly on (SPIKE_CX, SPIKE_CY).
    expect(atEnd.x + pose.punctureX).toBeCloseTo(SPIKE_CX, 4);
    expect(atEnd.y + pose.punctureY).toBeCloseTo(SPIKE_CY, 4);
    expect(atEnd.scale).toBe(1);
  });
  it('uses centripetal knots on uneven chords and collapses coincident endpoints to a dot', () => {
    const raw = [{ x: 0, y: 0, t: 0 }, { x: 1, y: 0, t: 10 }, { x: 1, y: 4, t: 20 }];
    // Mirrored endpoint and chord lengths 1, 1, 4 give knots 0, 1, 2, 4.
    const midpoint = fitSmoothCurve(raw, 2)[1];
    expect(midpoint.x).toBeCloseTo(13 / 24, 8);
    expect(midpoint.y).toBeCloseTo(-1 / 12, 8);
    expect(fitSmoothCurve([raw[0], { ...raw[0], t: 20 }])).toHaveLength(1);
  });

});
