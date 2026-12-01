// "Hello" in as many languages as the board can spell.
//
// `flap` is what the paddles show: the native word when its script can be cut
// into one character per paddle (Latin, Greek, Cyrillic, kana, hangul, han),
// a common romanisation when it cannot (Arabic and Hebrew join their letters,
// Devanagari and Thai stack them). `native` is the language's own name for
// itself, printed under the paddles, so every script still shows up.

import type { Bi } from '../../i18n';

export type Greeting = { flap: string; language: Bi; native: string };

const g = (flap: string, es: string, en: string, native: string): Greeting => ({ flap, language: { es, en }, native });

export const GREETINGS: Greeting[] = [
  g('HOLA', 'ESPAÑOL', 'SPANISH', 'Español'),
  g('BONJOUR', 'FRANCÉS', 'FRENCH', 'Français'),
  g('HELLO', 'INGLÉS', 'ENGLISH', 'English'),
  g('OLÁ', 'PORTUGUÉS', 'PORTUGUESE', 'Português'),
  g('CIAO', 'ITALIANO', 'ITALIAN', 'Italiano'),
  g('HALLO', 'ALEMÁN', 'GERMAN', 'Deutsch'),
  g('HOI', 'NEERLANDÉS', 'DUTCH', 'Nederlands'),
  g('BON DIA', 'CATALÁN', 'CATALAN', 'Català'),
  g('OLA', 'GALLEGO', 'GALICIAN', 'Galego'),
  g('KAIXO', 'EUSKERA', 'BASQUE', 'Euskara'),
  g('HEJ', 'SUECO', 'SWEDISH', 'Svenska'),
  g('HEI', 'NORUEGO', 'NORWEGIAN', 'Norsk'),
  g('GODDAG', 'DANÉS', 'DANISH', 'Dansk'),
  g('MOI', 'FINÉS', 'FINNISH', 'Suomi'),
  g('HALLÓ', 'ISLANDÉS', 'ICELANDIC', 'Íslenska'),
  g('CZEŚĆ', 'POLACO', 'POLISH', 'Polski'),
  g('AHOJ', 'CHECO', 'CZECH', 'Čeština'),
  g('SZIA', 'HÚNGARO', 'HUNGARIAN', 'Magyar'),
  g('SALUT', 'RUMANO', 'ROMANIAN', 'Română'),
  g('BOK', 'CROATA', 'CROATIAN', 'Hrvatski'),
  g('LABAS', 'LITUANO', 'LITHUANIAN', 'Lietuvių'),
  g('SVEIKI', 'LETÓN', 'LATVIAN', 'Latviešu'),
  g('TERE', 'ESTONIO', 'ESTONIAN', 'Eesti'),
  g('ΓΕΙΑ ΣΟΥ', 'GRIEGO', 'GREEK', 'Ελληνικά'),
  g('ПРИВЕТ', 'RUSO', 'RUSSIAN', 'Русский'),
  g('ПРИВІТ', 'UCRANIANO', 'UKRAINIAN', 'Українська'),
  g('ЗДРАВО', 'SERBIO', 'SERBIAN', 'Српски'),
  g('MERHABA', 'TURCO', 'TURKISH', 'Türkçe'),
  g('GAMARJOBA', 'GEORGIANO', 'GEORGIAN', 'ქართული'),
  g('BAREV', 'ARMENIO', 'ARMENIAN', 'Հայերեն'),
  g('MARHABA', 'ÁRABE', 'ARABIC', 'العربية'),
  g('SHALOM', 'HEBREO', 'HEBREW', 'עברית'),
  g('NAMASTE', 'HINDI', 'HINDI', 'हिन्दी'),
  g('こんにちは', 'JAPONÉS', 'JAPANESE', '日本語'),
  g('你好', 'CHINO', 'CHINESE', '中文'),
  g('안녕하세요', 'COREANO', 'KOREAN', '한국어'),
  g('SAWASDEE', 'TAILANDÉS', 'THAI', 'ภาษาไทย'),
  g('XIN CHÀO', 'VIETNAMITA', 'VIETNAMESE', 'Tiếng Việt'),
  g('HALO', 'INDONESIO', 'INDONESIAN', 'Bahasa Indonesia'),
  g('JAMBO', 'SUAJILI', 'SWAHILI', 'Kiswahili'),
  g('SAWUBONA', 'ZULÚ', 'ZULU', 'isiZulu'),
  g('ALOHA', 'HAWAIANO', 'HAWAIIAN', 'ʻŌlelo Hawaiʻi'),
  g('KIA ORA', 'MAORÍ', 'MĀORI', 'Te reo Māori'),
  g('DIA DHUIT', 'IRLANDÉS', 'IRISH', 'Gaeilge'),
  g('HELO', 'GALÉS', 'WELSH', 'Cymraeg'),
  g('SALVE', 'LATÍN', 'LATIN', 'Latina'),
  g('SALUTON', 'ESPERANTO', 'ESPERANTO', 'Esperanto'),
];

/** One paddle per user-perceived character. */
export function paddles(text: string): string[] {
  const Segmenter = (Intl as { Segmenter?: typeof Intl.Segmenter }).Segmenter;
  if (Segmenter) return [...new Segmenter(undefined, { granularity: 'grapheme' }).segment(text)].map(({ segment }) => segment);
  return Array.from(text);
}

/** Centre `text` on a row of `cells` paddles, blank paddles either side. */
export function onRow(text: string, cells: number): string[] {
  const chars = paddles(text).slice(0, cells);
  const left = Math.floor((cells - chars.length) / 2);
  return Array.from({ length: cells }, (_, i) => chars[i - left] ?? ' ');
}

/** A different greeting from the one showing, at random. */
export function nextGreeting(current: number, random: () => number = Math.random): number {
  if (GREETINGS.length < 2) return 0;
  const step = 1 + Math.floor(random() * (GREETINGS.length - 1));
  return (current + step + GREETINGS.length) % GREETINGS.length;
}
