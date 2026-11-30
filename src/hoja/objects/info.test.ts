import { describe, expect, it } from 'vitest';
import { OBJECTS } from './registry';

describe('object exhibit cards', () => {
  it('covers all registered tabletop objects', () => {
    expect(OBJECTS.length).toBeGreaterThanOrEqual(25);
  });

  it.each(OBJECTS.map(({ meta }) => [meta.kind, meta.info] as const))('%s has concise bilingual copy', (_kind, info) => {
    for (const lang of ['es', 'en'] as const) {
      expect(info.what[lang].trim().length).toBeGreaterThan(0);
      expect(info.what[lang].length).toBeLessThanOrEqual(190);
      expect(info.how[lang].trim().length).toBeGreaterThan(0);
      expect(info.how[lang].length).toBeLessThanOrEqual(130);
    }
  });
});
