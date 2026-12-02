import { snapshotEntries, snapshotSettings } from './snapshot';
import imageManifest from './snapshot/images.json';
import type { BoardCard, BoardGroup, Marginal, Polaroid } from '../../lib/board';
import type { Localised } from '../../lib/i18n';
import type { TourConfig, TourStop } from '../../lib/tour';
import type { ContentBlock, StoredPortfolioEntry } from '../../types/content';
import { tx, type Lang } from '../i18n';
import { RECTO_PLATES, type Plate } from './imposition';

type TextFields<T, K extends keyof T> = Omit<T, K> & { [P in K as P]: Localised | undefined };
type CardText = 'kicker' | 'title' | 'subtitle' | 'intro' | 'name' | 'hint' | 'label' |
  'currentTitle' | 'currentSub' | 'nextLabel' | 'nextTitle' | 'nextSub' | 'blurb' | 'barCaption' | 'note';
type CardTuples = 'tags' | 'stats' | 'tech' | 'footer' | 'footerLink' | 'links' | 'grid' | 'langs';
export type Card = Omit<TextFields<BoardCard, CardText>, CardTuples> & {
  tags?: (Localised | { label: Localised; accent?: boolean })[];
  stats?: [Localised, Localised][];
  tech?: Localised[];
  footer?: Localised[] | Localised;
  footerLink?: [Localised, string];
  links?: [Localised, string][];
  grid?: [Localised, Localised][];
  langs?: [Localised, Localised, number][];
};

type Board = {
  groups: TextFields<BoardGroup, 'label'>[];
  cards: Card[];
  marginalia: TextFields<Marginal, 'text'>[];
  polaroids: TextFields<Polaroid, 'caption' | 'hint' | 'placeholder'>[];
};
type Tour = Omit<TourConfig, 'stops' | 'bar'> & {
  stops: TextFields<TourStop, 'label'>[];
  bar: { [K in keyof TourConfig['bar']]: Localised };
};

const board = snapshotSettings.board as Board;
export const { groups, cards, marginalia, polaroids } = board;
export const tour = snapshotSettings['board.tour'] as Tour;
export const tourStops = (lang: Lang) => tour.stops.map((stop) => ({ ...stop, label: tx(stop.label, lang) }));
export const boardGroups = (lang: Lang) => groups.map((group) => ({ ...group, label: tx(group.label, lang) }));
export const boardNotes = (lang: Lang) => marginalia.map((note) => ({ ...note, text: tx(note.text, lang) }));
export const boardPhotos = (lang: Lang) => polaroids.map((photo) => ({
  ...photo, caption: tx(photo.caption, lang), hint: tx(photo.hint, lang), placeholder: tx(photo.placeholder, lang),
}));

/** Dossiers the sheet does not open. D4 is only the ways to reach him; its
 *  dossier repeats them, so it stays on the board and off the sheet. */
const OFF_SHEET = new Set(['contact']);
export const publishedEntries = snapshotEntries.filter(({ status, slug }) => status === 'published' && !OFF_SHEET.has(slug));
const entriesBySlug = new Map(publishedEntries.map((entry) => [entry.slug, entry]));
const cardsById = new Map(cards.map((card) => [card.id, card]));
export const entryBySlug = (slug: string) => entriesBySlug.get(slug);
export const cardById = (id: string) => cardsById.get(id);

function orderOf(entry: StoredPortfolioEntry) {
  const order = entry.metadata.order;
  return typeof order === 'number' && Number.isFinite(order) ? order : Infinity;
}

export function entriesForGroup(group: string) {
  return publishedEntries.filter((entry) => entry.metadata.group === group)
    .sort((a, b) => orderOf(a) - orderOf(b));
}

// Labels the board left in one language or one casing. Running prose is left
// exactly as written: an English word inside a Spanish sentence is the
// owner's own voice. Names that are only ever said in English stay English.
const LABELS: Record<Lang, Record<string, string>> = {
  es: {
    Obsessions: 'Obsesiones', Projects: 'Proyectos', Competitions: 'Competiciones', HACKATHON: 'Hackathon',
    HackatHon: 'Hackathon', CÓDIGO: 'Código', Paper: 'Artículo', 'Workshop Paper': 'Artículo de workshop',
    'Part-Time': 'Media jornada', 'Full-time': 'Jornada completa', London: 'Londres', 'COMPUTER VISION': 'Visión artificial',
    'Last day': 'Último día',
  },
  en: {
    HACKATHON: 'Hackathon', HackatHon: 'Hackathon', CODE: 'Code', 'Part-Time': 'Part-time', 'COMPUTER VISION': 'Computer vision',
    mosqueteros: 'musketeers',
  },
};
// Where the board's own data is wrong in one language.
const ENTRY_FIXES: Record<string, Partial<Record<Lang, { where?: string }>>> = {
  'firescope-3d': { en: { where: 'Computer vision' } },
};
/** Months print as three letters in both languages: «Mayo» stands alone. */
const monthsOf = (text: string) => text.replace(/\bMayo\b/g, 'May');
export const label = (text: string, lang: Lang) => LABELS[lang][text.trim()] ?? text;

export function describeEntry(entry: StoredPortfolioEntry, lang: Lang, blocksOverride?: readonly ContentBlock[]) {
  const { slug, title, summary, metadata, blocks } = entry;
  const fix = ENTRY_FIXES[slug]?.[lang];
  const sourceBlocks = blocksOverride ?? blocks;
  return {
    slug, title: tx(title, lang).trim(), summary: tx(summary, lang).trim(),
    kicker: label(tx(metadata.kicker, lang), lang), when: monthsOf(tx(metadata.when, lang)),
    where: fix?.where ?? label(tx(metadata.where, lang), lang),
    blocks: [...sourceBlocks].sort((a, b) => a.position - b.position),
    source: entry,
  };
}

export function photoOf(block: ContentBlock, lang: Lang) {
  const { url, caption, alt } = block.props;
  return {
    url: typeof url === 'string' ? url : '',
    caption: label(tx(caption, lang), lang),
    alt: tx(alt, lang),
  };
}

export function cardsOnPlate(plate: Plate) {
  return plate.cards.map((id) => {
    const card = cardById(id);
    if (!card) throw new Error(`Missing card ${id} on ${plate.face}`);
    return card;
  });
}

export function entriesOnPlate(plate: Plate) {
  const groupEntries = plate.group ? entriesForGroup(plate.group).map((entry) => entry.slug) : [];
  const targets = cardsOnPlate(plate).flatMap(({ open, current, next }) =>
    [open, current, next].filter((slug): slug is string => Boolean(slug && entriesBySlug.has(slug))));
  return [...new Set([...groupEntries, ...targets])];
}

const readingFaces = new Map(
  RECTO_PLATES.flatMap((plate) => entriesOnPlate(plate).map((slug) => [slug, plate.face] as const)),
);
/** Group impositions follow shortcut cards, so Work and Studies remain canonical. */
export const faceForEntry = (slug: string) => readingFaces.get(slug);

type ImageVariants = { w: number; h: number; small?: string; large?: string };
const images = imageManifest as Record<string, ImageVariants>;
/** A local, resized copy of a stored image (scripts/hoja/images.mjs), or the
 *  original when none has been made yet. */
/** Width over height of a stored image, so it can be shown whole. */
export function imageAspect(url: string) {
  const variants = images[url];
  return variants?.w && variants?.h ? variants.w / variants.h : 4 / 3;
}

export function imageSource(url: string, size: 'small' | 'large' = 'small') {
  const variants = images[url];
  const path = variants?.[size] ?? variants?.large ?? variants?.small;
  return path ? `${import.meta.env.BASE_URL}${path}` : url;
}

/** Responsive srcset pairing the 640px and 1280px local WebP variants when
 *  both exist, so smaller viewports avoid downloading the large copy. */
export function imageSrcSet(url: string): string | undefined {
  const variants = images[url];
  if (!variants?.small || !variants?.large) return undefined;
  const base = import.meta.env.BASE_URL;
  const maxW = variants.w && variants.h ? Math.round((variants.w / Math.max(variants.w, variants.h)) * 1280) : 1280;
  const smallW = variants.w && variants.h ? Math.round((variants.w / Math.max(variants.w, variants.h)) * 640) : 640;
  const largeW = variants.w ? Math.min(variants.w, maxW) : maxW;
  const cappedSmallW = variants.w ? Math.min(variants.w, smallW) : smallW;
  if (cappedSmallW >= largeW) return undefined;
  return `${base}${variants.small} ${cappedSmallW}w, ${base}${variants.large} ${largeW}w`;
}
