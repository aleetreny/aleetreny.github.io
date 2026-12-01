import { describe, expect, it } from 'vitest';
import { pathOf, readRoute } from '../shell/routes';
import { PHONE_RECTO_STOPS, PHONE_TOUR, PHONE_VERSO_STOPS, phoneStep, phoneStopIndex } from './tour';

describe('phone tour', () => {
  it('leads with work and studies, keeps the scholarships after the core, then the 2 verso screens', () => {
    expect(PHONE_RECTO_STOPS.map((stop) => stop.face)).toEqual([
      'A1', 'B1', 'B2', 'C1', 'D1', 'D2', 'C2', 'A3',
      'A2', 'B3', 'D3', 'A4', 'C3', 'B4', 'C4', 'D4',
    ]);
    expect(new Set(PHONE_RECTO_STOPS.map((stop) => stop.face)).size).toBe(16);
    expect(PHONE_VERSO_STOPS.map((stop) => stop.path)).toEqual([
      '/reverso', '/reverso/mapa',
    ]);
    expect(PHONE_TOUR).toHaveLength(18);
  });

  it('round-trips verso routes without breaking /reverso', () => {
    expect(readRoute('#/reverso')).toEqual({ kind: 'verso' });
    expect(pathOf(readRoute('#/reverso'))).toBe('/reverso');
    expect(readRoute('#/reverso/mapa')).toEqual({ kind: 'verso', section: 'mapa' });
    expect(pathOf(readRoute('#/reverso/mapa'))).toBe('/reverso/mapa');
    expect(readRoute('#/reverso/unknown')).toEqual({ kind: 'verso' });
  });

  it('maps routes, deep links, and removed /mesa or /reverso/archivo onto the 18-stop tour', () => {
    expect(phoneStopIndex(readRoute('/'))).toBe(0);
    expect(phoneStopIndex(readRoute('#/A1'))).toBe(0);
    expect(phoneStopIndex(readRoute('#/B1'))).toBe(1);
    expect(phoneStopIndex(readRoute('#/A2'))).toBe(8);
    expect(phoneStopIndex(readRoute('#/B2/siemens'))).toBe(2);
    expect(phoneStopIndex(readRoute('#/B3/diary'))).toBe(9);
    expect(phoneStopIndex(readRoute('#/D4'))).toBe(15);
    expect(phoneStopIndex(readRoute('#/reverso'))).toBe(16);
    expect(phoneStopIndex(readRoute('#/reverso/mapa'))).toBe(17);
    expect(phoneStopIndex(readRoute('#/reverso/archivo'))).toBe(16);
    expect(phoneStopIndex(readRoute('#/E1/stamp:stamp-py'))).toBe(16);
    expect(phoneStopIndex(readRoute('#/E1/stamp:stamp-py'), { fallbackVerso: 'mapa' })).toBe(17);
    // Mesa is removed on phone: /mesa always falls gracefully onto «Lo demás» (R1).
    expect(phoneStopIndex(readRoute('#/mesa'))).toBe(16);
    expect(phoneStopIndex(readRoute('#/mesa'), { fallbackVerso: 'mapa' })).toBe(16);
    expect(phoneStopIndex(readRoute('#/cv'), { fallbackIndex: 7 })).toBe(7);
  });

  it('steps linearly from start to end and stops at both boundaries', () => {
    expect(phoneStep(0, -1)).toBeUndefined();
    expect(phoneStep(0, 1)?.id).toBe('B1');
    expect(phoneStep(15, 1)?.path).toBe('/reverso');
    expect(phoneStep(16, 1)?.path).toBe('/reverso/mapa');
    expect(phoneStep(17, 1)).toBeUndefined();
    expect(phoneStep(17, -1)?.path).toBe('/reverso');
  });
});
