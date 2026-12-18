import { describe, expect, it } from 'vitest';
import { readRoute } from '../shell/routeCore';
import {
  APP_TABS, DEFAULT_LOCATION, entryMonogram, formatSocialLabel,
  locationForRoute, pathForProfileFilter, pathForWorkCategory,
} from './navigation';

describe('phoneNext navigation', () => {
  it('exposes five top-level native app tabs', () => {
    expect(APP_TABS.map((t) => t.id)).toEqual(['inicio', 'perfil', 'obra', 'viajes', 'mas']);
  });

  it('maps every face and deep link onto its natural tab and sub-section', () => {
    expect(locationForRoute(readRoute('/')).tab).toBe('inicio');
    expect(locationForRoute(readRoute('#/A1')).tab).toBe('inicio');
    expect(locationForRoute(readRoute('#/B2/siemens'))).toMatchObject({ tab: 'perfil', profileFilter: 'all' });
    expect(locationForRoute(readRoute('#/C1/ucl'))).toMatchObject({ tab: 'perfil', profileFilter: 'edu' });
    expect(locationForRoute(readRoute('#/A2'))).toMatchObject({ tab: 'perfil', profileFilter: 'scholarships' });
    expect(locationForRoute(readRoute('#/D3/erasmus-programme'))).toMatchObject({ tab: 'perfil', profileFilter: 'mobility' });
    expect(locationForRoute(readRoute('#/D2/arraigo'))).toMatchObject({ tab: 'obra', workCategory: 'projects' });
    expect(locationForRoute(readRoute('#/B3/diary'))).toMatchObject({ tab: 'obra', workCategory: 'projects' });
    expect(locationForRoute(readRoute('#/A3'))).toMatchObject({ tab: 'obra', workCategory: 'competitions' });
    expect(locationForRoute(readRoute('#/D1'))).toMatchObject({ tab: 'obra', workCategory: 'research' });
    expect(locationForRoute(readRoute('#/C2'))).toMatchObject({ tab: 'obra', workCategory: 'lab' });
    expect(locationForRoute(readRoute('#/reverso'))).toMatchObject({ tab: 'viajes', travelView: 'postcards' });
    expect(locationForRoute(readRoute('#/reverso/mapa'))).toMatchObject({ tab: 'viajes', travelView: 'cities' });
    expect(locationForRoute(readRoute('#/E1/place:tokio'))).toMatchObject({ tab: 'viajes' });
    expect(locationForRoute(readRoute('#/B4')).tab).toBe('mas');
    expect(locationForRoute(readRoute('#/C4/podcast')).tab).toBe('mas');
    expect(locationForRoute(readRoute('#/C3')).tab).toBe('mas');
    expect(locationForRoute(readRoute('#/D4')).tab).toBe('mas');
  });

  it('preserves active tab while the CV overlay is open', () => {
    const prev = { ...DEFAULT_LOCATION, tab: 'obra' as const, workCategory: 'research' as const };
    expect(locationForRoute(readRoute('#/cv'), prev)).toEqual(prev);
  });

  it('maps sub-tabs back to canonical hash paths', () => {
    expect(pathForProfileFilter('edu')).toBe('/C1');
    expect(pathForProfileFilter('scholarships')).toBe('/A2');
    expect(pathForWorkCategory('competitions')).toBe('/A3');
    expect(pathForWorkCategory('lab')).toBe('/C2');
  });

  it('formats monograms and social platform names cleanly', () => {
    expect(entryMonogram('MSc in Data Science & Machine Learning, UCL')).toBe('UCL');
    expect(entryMonogram('Pharos Atlas')).toBe('PA');
    expect(formatSocialLabel('github.com/aleetreny', 'https://github.com/aleetreny')).toBe('GitHub');
    expect(formatSocialLabel('linkedin.com/in/aleetreny', 'https://linkedin.com/in/aleetreny')).toBe('LinkedIn');
  });
});
