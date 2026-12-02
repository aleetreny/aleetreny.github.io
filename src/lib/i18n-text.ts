// Pure bilingual text helpers with no fixture imports, shared between v2
// (src/lib/i18n.ts) and v3 (src/hoja/i18n.ts) so v3 never pulls in v2 fixtures.

/** A string, or the same string in several languages. */
export type Localised = string | Record<string, string>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** A language map is an object whose every value is a string and whose every
 *  key looks like a language code. That is narrow enough that ordinary content
 *  objects — `{ url, alt, caption }` — are never mistaken for one. */
export function isLanguageMap(value: unknown): value is Record<string, string> {
  if (!isRecord(value)) return false;
  const keys = Object.keys(value);
  if (keys.length === 0) return false;
  return keys.every((key) => /^[a-z]{2}(-[a-zA-Z0-9]{2,8})?$/.test(key) && typeof value[key] === 'string');
}

/** Read one language out of a localised value.
 *
 *  A plain string is the primary language by definition — that is what every
 *  document written before this feature contains. An empty slot falls back to
 *  the primary, then to any language that has something, so a half-translated
 *  board never shows a hole. */
export function pickText(value: unknown, lang: string, primary = lang): string {
  if (typeof value === 'string') return value;
  if (!isRecord(value)) return '';
  const wanted = value[lang];
  if (typeof wanted === 'string' && wanted.trim()) return wanted;
  const base = value[primary];
  if (typeof base === 'string' && base.trim()) return base;
  for (const candidate of Object.values(value)) {
    if (typeof candidate === 'string' && candidate.trim()) return candidate;
  }
  return '';
}
