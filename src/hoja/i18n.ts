import { pickText } from '../lib/i18n-text';

export type Lang = 'es' | 'en';
export const LANGS: Lang[] = ['es', 'en'];

/** Text in both languages. Every string a visitor reads has both. */
export type Bi = Record<Lang, string>;

/** Read a stored localised value (a plain string or a language map) the same
 *  way the first portfolio does, so both sites agree on every fallback. */
export function tx(value: unknown, lang: Lang): string {
  return pickText(value, lang, 'es');
}

export function bi(es: string, en: string): Bi {
  return { es, en };
}
