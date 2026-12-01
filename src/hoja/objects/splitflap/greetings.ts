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

/** Every greeting the board can hold: up to nine paddles for the word and
 *  eleven for its language's name. Anything longer does not go on. */
const ALL: Greeting[] = [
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
  g('BONJORN', 'OCCITANO', 'OCCITAN', 'Occitan'),
  g('ALLEGRA', 'ROMANCHE', 'ROMANSH', 'Rumantsch'),
  g('BONĠU', 'MALTÉS', 'MALTESE', 'Malti'),
  g('SALVE', 'LATÍN', 'LATIN', 'Latina'),
  g('HEJ', 'SUECO', 'SWEDISH', 'Svenska'),
  g('HEI', 'NORUEGO', 'NORWEGIAN', 'Norsk'),
  g('GODDAG', 'DANÉS', 'DANISH', 'Dansk'),
  g('MOI', 'FINÉS', 'FINNISH', 'Suomi'),
  g('HALLÓ', 'ISLANDÉS', 'ICELANDIC', 'Íslenska'),
  g('HALLO', 'FEROÉS', 'FAROESE', 'Føroyskt'),
  g('DIA DHUIT', 'IRLANDÉS', 'IRISH', 'Gaeilge'),
  g('HALÒ', 'GAÉLICO', 'GAELIC', 'Gàidhlig'),
  g('HELO', 'GALÉS', 'WELSH', 'Cymraeg'),
  g('DEMAT', 'BRETÓN', 'BRETON', 'Brezhoneg'),
  g('CZEŚĆ', 'POLACO', 'POLISH', 'Polski'),
  g('AHOJ', 'CHECO', 'CZECH', 'Čeština'),
  g('AHOJ', 'ESLOVACO', 'SLOVAK', 'Slovenčina'),
  g('SZIA', 'HÚNGARO', 'HUNGARIAN', 'Magyar'),
  g('BUNĂ', 'RUMANO', 'ROMANIAN', 'Română'),
  g('BOK', 'CROATA', 'CROATIAN', 'Hrvatski'),
  g('ZDRAVO', 'BOSNIO', 'BOSNIAN', 'Bosanski'),
  g('ЗДРАВО', 'SERBIO', 'SERBIAN', 'Српски'),
  g('ЗДРАВО', 'MACEDONIO', 'MACEDONIAN', 'Македонски'),
  g('ŽIVJO', 'ESLOVENO', 'SLOVENIAN', 'Slovenščina'),
  g('ЗДРАВЕЙ', 'BÚLGARO', 'BULGARIAN', 'Български'),
  g('TUNG', 'ALBANÉS', 'ALBANIAN', 'Shqip'),
  g('ΓΕΙΑ ΣΟΥ', 'GRIEGO', 'GREEK', 'Ελληνικά'),
  g('ПРИВЕТ', 'RUSO', 'RUSSIAN', 'Русский'),
  g('ПРИВІТ', 'UCRANIANO', 'UKRAINIAN', 'Українська'),
  g('ВІТАЮ', 'BIELORRUSO', 'BELARUSIAN', 'Беларуская'),
  g('LABAS', 'LITUANO', 'LITHUANIAN', 'Lietuvių'),
  g('SVEIKI', 'LETÓN', 'LATVIAN', 'Latviešu'),
  g('TERE', 'ESTONIO', 'ESTONIAN', 'Eesti'),
  g('MERHABA', 'TURCO', 'TURKISH', 'Türkçe'),
  g('SALAM', 'AZERÍ', 'AZERBAIJANI', 'Azərbaycanca'),
  g('გამარჯობა', 'GEORGIANO', 'GEORGIAN', 'ქართული'),
  g('ԲԱՐԵՎ', 'ARMENIO', 'ARMENIAN', 'Հայերեն'),
  g('СӘЛЕМ', 'KAZAJO', 'KAZAKH', 'Қазақ тілі'),
  g('САЛАМ', 'KIRGUÍS', 'KYRGYZ', 'Кыргызча'),
  g('SALOM', 'UZBEKO', 'UZBEK', 'Oʻzbek'),
  g('САЛОМ', 'TAYIKO', 'TAJIK', 'Тоҷикӣ'),
  g('SALAM', 'TURCOMANO', 'TURKMEN', 'Türkmen'),
  g('СӘЛАМ', 'TÁRTARO', 'TATAR', 'Татар'),
  g('САЙН УУ', 'MONGOL', 'MONGOLIAN', 'Монгол'),
  g('MARHABA', 'ÁRABE', 'ARABIC', 'العربية'),
  g('SHALOM', 'HEBREO', 'HEBREW', 'עברית'),
  g('SALAM', 'PERSA', 'PERSIAN', 'فارسی'),
  g('SALAAM', 'URDU', 'URDU', 'اردو'),
  g('SILAV', 'KURDO', 'KURDISH', 'Kurdî'),
  g('ሰላም', 'AMÁRICO', 'AMHARIC', 'አማርኛ'),
  g('AKKAM', 'OROMO', 'OROMO', 'Afaan Oromoo'),
  g('JAMBO', 'SUAJILI', 'SWAHILI', 'Kiswahili'),
  g('SAWUBONA', 'ZULÚ', 'ZULU', 'isiZulu'),
  g('MOLO', 'XHOSA', 'XHOSA', 'isiXhosa'),
  g('DUMELA', 'SESOTO', 'SOTHO', 'Sesotho'),
  g('DUMELA', 'TSWANA', 'TSWANA', 'Setswana'),
  g('MHORO', 'SHONA', 'SHONA', 'chiShona'),
  g('MONI', 'CHICHEWA', 'CHICHEWA', 'Chichewa'),
  g('MURAHO', 'RUANDÉS', 'KINYARWANDA', 'Ikinyarwanda'),
  g('SANNU', 'HAUSA', 'HAUSA', 'Hausa'),
  g('BAWO', 'YORUBA', 'YORUBA', 'Yorùbá'),
  g('NDEWO', 'IGBO', 'IGBO', 'Igbo'),
  g('NANGA DEF', 'WÓLOF', 'WOLOF', 'Wolof'),
  g('SALAMA', 'MALGACHE', 'MALAGASY', 'Malagasy'),
  g('HALLO', 'AFRIKÁANS', 'AFRIKAANS', 'Afrikaans'),
  g('NAMASTE', 'HINDI', 'HINDI', 'हिन्दी'),
  g('NAMASTE', 'NEPALÍ', 'NEPALI', 'नेपाली'),
  g('NOMOSKAR', 'BENGALÍ', 'BENGALI', 'বাংলা'),
  g('VANAKKAM', 'TAMIL', 'TAMIL', 'தமிழ்'),
  g('NAMASKARA', 'CANARÉS', 'KANNADA', 'ಕನ್ನಡ'),
  g('NAMASKAR', 'MARATÍ', 'MARATHI', 'मराठी'),
  g('KEM CHO', 'GUYARATÍ', 'GUJARATI', 'ગુજરાતી'),
  g('AYUBOWAN', 'CINGALÉS', 'SINHALA', 'සිංහල'),
  g('こんにちは', 'JAPONÉS', 'JAPANESE', '日本語'),
  g('你好', 'CHINO', 'CHINESE', '中文'),
  g('NEIH HOU', 'CANTONÉS', 'CANTONESE', '粵語'),
  g('안녕하세요', 'COREANO', 'KOREAN', '한국어'),
  g('SAWASDEE', 'TAILANDÉS', 'THAI', 'ภาษาไทย'),
  g('SABAIDEE', 'LAOSIANO', 'LAO', 'ລາວ'),
  g('SUOSDEI', 'JEMER', 'KHMER', 'ខ្មែរ'),
  g('MINGALABA', 'BIRMANO', 'BURMESE', 'မြန်မာ'),
  g('XIN CHÀO', 'VIETNAMITA', 'VIETNAMESE', 'Tiếng Việt'),
  g('HALO', 'INDONESIO', 'INDONESIAN', 'Bahasa Indonesia'),
  g('SELAMAT', 'MALAYO', 'MALAY', 'Bahasa Melayu'),
  g('KUMUSTA', 'TAGALO', 'TAGALOG', 'Tagalog'),
  g('ALOHA', 'HAWAIANO', 'HAWAIIAN', 'ʻŌlelo Hawaiʻi'),
  g('KIA ORA', 'MAORÍ', 'MĀORI', 'Te reo Māori'),
  g('TALOFA', 'SAMOANO', 'SAMOAN', 'Gagana Samoa'),
  g('BULA', 'FIYIANO', 'FIJIAN', 'Vosa Vakaviti'),
  g('KAMISAKI', 'AIMARA', 'AYMARA', 'Aymar aru'),
  g('MAITEI', 'GUARANÍ', 'GUARANI', 'Avañeʼẽ'),
  g('PIYALLI', 'NÁHUATL', 'NAHUATL', 'Nāhuatl'),
  g('BON DIA', 'PAPIAMENTO', 'PAPIAMENTO', 'Papiamentu'),
  g('BONJOU', 'CRIOLLO', 'HAITIAN', 'Kreyòl ayisyen'),
  g('OSIYO', 'CHEROQUI', 'CHEROKEE', 'ᏣᎳᎩ'),
  g('SALUTON', 'ESPERANTO', 'ESPERANTO', 'Esperanto'),
  g('NUQNEH', 'KLINGON', 'KLINGON', 'tlhIngan Hol'),
];

/** The board's rows: nine paddles for the word, eleven for the language. */
export const FITS = { word: 9, language: 11 };
const fits = ({ flap, language }: Greeting) => paddles(flap).length <= FITS.word
  && paddles(language.es).length <= FITS.language && paddles(language.en).length <= FITS.language;

/** One paddle per user-perceived character. */
export function paddles(text: string): string[] {
  const Segmenter = (Intl as { Segmenter?: typeof Intl.Segmenter }).Segmenter;
  if (Segmenter) return [...new Segmenter(undefined, { granularity: 'grapheme' }).segment(text)].map(({ segment }) => segment);
  return Array.from(text);
}

export const GREETINGS: Greeting[] = ALL.filter(fits);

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
