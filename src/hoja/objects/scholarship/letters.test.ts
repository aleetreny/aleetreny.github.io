import { describe, expect, it } from 'vitest';
import settings from '../../../../fixtures/site-settings.json';
import { tx } from '../../i18n';
import {
  SCHOLARSHIP_CARDS,
  buildWaxPuddlePath,
  envelopeKinematics,
} from './letters';

describe('scholarship envelope & tri-fold letter data', () => {
  it('loads Kareema and Fundación Telefónica cards verbatim from site-settings fixture', () => {
    expect(SCHOLARSHIP_CARDS).toHaveLength(2);
    const board = settings.find((row) => row.key === 'board')?.value as { cards: Array<{ id: string } & Record<string, unknown>> };
    for (const letter of SCHOLARSHIP_CARDS) {
      const source = board.cards.find((card) => card.id === letter.id);
      for (const [key, value] of Object.entries(letter)) expect(value).toEqual(source?.[key]);
    }
    const [kareema, telefonica] = SCHOLARSHIP_CARDS;
    expect(kareema.id).toBe('kareema-scholarship');
    expect(tx(kareema.title, 'es')).toBe('Fundación Kareema');
    expect(tx(kareema.barCaption, 'es')).toBe('€45,000');
    expect(tx(kareema.label, 'en')).toBe('Excellence Scholarship');

    expect(telefonica.id).toBe('telefonica-scholarship');
    expect(tx(telefonica.title, 'es')).toBe('Fundación Telefónica');
    expect(tx(telefonica.barCaption, 'es')).toBe('€80,000');
    expect(tx(telefonica.label, 'en')).toBe('Postgraduate scholarship');
  });

  it('sequences flap opening, sheet slide-out, and tri-fold unfolding monotonically', () => {
    const closed = envelopeKinematics(0);
    const mid = envelopeKinematics(0.45);
    const open = envelopeKinematics(1);

    expect(closed.flapDeg).toBe(0);
    expect(closed.slide).toBe(0);
    expect(Math.abs(closed.topPanelDeg)).toBeGreaterThan(170);

    expect(mid.flapDeg).toBeGreaterThan(105);
    expect(mid.slide).toBeGreaterThan(0.4);
    expect(mid.slide).toBeLessThan(0.7);

    expect(open.flapDeg).toBeGreaterThan(105);
    expect(open.slide).toBe(1);
    expect(open.topPanelDeg).toBeCloseTo(0, 4);
    expect(open.bottomPanelDeg).toBeCloseTo(0, 4);
  });

  it('builds a closed organic wax-puddle silhouette', () => {
    const path = buildWaxPuddlePath(11.4, 11, 48);
    expect(path.startsWith('M')).toBe(true);
    expect(path.endsWith('Z')).toBe(true);
    expect(path).not.toContain('NaN');
  });
});
