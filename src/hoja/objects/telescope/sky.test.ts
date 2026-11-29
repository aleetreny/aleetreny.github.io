import { describe, expect, it } from 'vitest';
import {
  MALAGA,
  equatorialToHorizontal,
  formatSiderealTime,
  gmstDegrees,
  julianDate,
  lstDegrees,
  projectSkyPoint,
  saturnEquatorial,
} from './sky';
import { CONSTELLATIONS, STARS } from './catalogue';

describe('telescope astronomical sky engine', () => {
  it('computes exact Julian Dates for J2000.0 and Meeus Example 12.a', () => {
    expect(julianDate(new Date('2000-01-01T12:00:00Z'))).toBeCloseTo(2451545.0, 6);
    expect(julianDate(new Date('1987-04-10T00:00:00Z'))).toBeCloseTo(2446895.5, 6);
  });

  it('matches Meeus Astronomical Algorithms Example 12.a GMST to < 0.001 deg', () => {
    // Meeus Ch. 12, Ex. 12.a: 1987 April 10, 0h UT -> GMST = 13h 10m 46.3668s = 197.693195°
    const jd = julianDate(new Date('1987-04-10T00:00:00Z'));
    const gmst = gmstDegrees(jd);
    const expectedDeg = (13 + 10 / 60 + 46.3668 / 3600) * 15;
    expect(gmst).toBeCloseTo(expectedDeg, 3);
    expect(formatSiderealTime(gmst)).toBe('13:10:46');
  });

  it('matches J2000.0 GMST and Málaga longitude offset', () => {
    const jd = 2451545.0;
    expect(gmstDegrees(jd)).toBeCloseTo(280.4606, 3);
    expect(lstDegrees(jd, MALAGA.lonDeg)).toBeCloseTo(280.46061837 + MALAGA.lonDeg, 4);
  });

  it('places Polaris near Málaga latitude and due North at every sidereal hour', () => {
    const polaris = STARS.find((s) => s.id === 'polaris')!;
    for (let h = 0; h < 24; h += 3) {
      const { altDeg, azDeg } = equatorialToHorizontal(polaris.ra, polaris.dec, h * 15, MALAGA.latDeg);
      // Polaris is ~0.74° from the North Celestial Pole.
      expect(Math.abs(altDeg - MALAGA.latDeg)).toBeLessThan(0.8);
      const distFromNorth = Math.min(azDeg, 360 - azDeg);
      expect(distFromNorth).toBeLessThan(1.2);
    }
  });

  it('maps zenith transit and rising equinox stars to exact Alt/Az', () => {
    // A star with Dec = lat and RA = LST/15 must sit at zenith (Alt = 90°).
    const zenith = equatorialToHorizontal(6.0, MALAGA.latDeg, 90.0, MALAGA.latDeg);
    expect(zenith.altDeg).toBeCloseTo(90, 4);

    // An equatorial star (Dec = 0°) 6 hours east of the meridian (H = -90°) rises due East (Alt = 0°, Az = 90°).
    const east = equatorialToHorizontal(12.0, 0.0, 90.0, MALAGA.latDeg);
    expect(east.altDeg).toBeCloseTo(0, 4);
    expect(east.azDeg).toBeCloseTo(90, 4);

    // Same star 6 hours west (H = +90°) sets due West (Alt = 0°, Az = 270°).
    const west = equatorialToHorizontal(0.0, 0.0, 90.0, MALAGA.latDeg);
    expect(west.altDeg).toBeCloseTo(0, 4);
    expect(west.azDeg).toBeCloseTo(270, 4);
  });

  it('projects zenith sky chart with North up and East left', () => {
    const north = projectSkyPoint(45, 0, 90, 180, 180);
    expect(north.x).toBeCloseTo(0, 5);
    expect(north.y).toBeCloseTo(-0.5, 5);

    const east = projectSkyPoint(45, 90, 90, 180, 180);
    expect(east.x).toBeCloseTo(-0.5, 5);
    expect(east.y).toBeCloseTo(0, 5);

    const west = projectSkyPoint(45, 270, 90, 180, 180);
    expect(west.x).toBeCloseTo(0.5, 5);
    expect(west.y).toBeCloseTo(0, 5);
  });

  it('computes plausible ecliptic Saturn coordinates and valid constellation references', () => {
    // J2000.0 Saturn was in Aries (~RA 2.5h, Dec +12.5°).
    const sat2000 = saturnEquatorial(2451545.0);
    expect(sat2000.raHours).toBeGreaterThan(2.0);
    expect(sat2000.raHours).toBeLessThan(3.2);
    expect(sat2000.decDeg).toBeGreaterThan(10);
    expect(sat2000.decDeg).toBeLessThan(16);

    const ids = new Set(STARS.map((s) => s.id));
    for (const c of CONSTELLATIONS) {
      for (const [a, b] of c.lines) {
        expect(ids.has(a)).toBe(true);
        expect(ids.has(b)).toBe(true);
      }
    }
  });
});
