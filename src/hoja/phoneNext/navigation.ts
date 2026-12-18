import { describeEntry, imageSource, photoOf } from '../content/model';
import { bi, type Bi, type Lang } from '../i18n';
import { cellOf } from '../sheet/ids';
import type { Route } from '../shell/routeCore';

export type AppTab = 'inicio' | 'perfil' | 'obra' | 'viajes' | 'mas';
export type ProfileFilter = 'all' | 'work' | 'edu' | 'scholarships' | 'mobility';
export type WorkCategory = 'projects' | 'competitions' | 'research' | 'lab';
export type TravelView = 'postcards' | 'tiers' | 'cities';

export type AppLocation = {
  tab: AppTab;
  profileFilter: ProfileFilter;
  workCategory: WorkCategory;
  travelView: TravelView;
};

export type TabDef = {
  id: AppTab;
  label: Bi;
  path: string;
};

export const APP_TABS: readonly TabDef[] = [
  { id: 'inicio', label: bi('Inicio', 'Home'), path: '/' },
  { id: 'perfil', label: bi('Perfil', 'Profile'), path: '/B2' },
  { id: 'obra', label: bi('Obra', 'Work'), path: '/D2' },
  { id: 'viajes', label: bi('Viajes', 'Travel'), path: '/reverso' },
  { id: 'mas', label: bi('Más', 'More'), path: '/B4' },
];

export const DEFAULT_LOCATION: AppLocation = {
  tab: 'inicio',
  profileFilter: 'all',
  workCategory: 'projects',
  travelView: 'postcards',
};

/** Resolve any portfolio hash route to the right native tab + sub-section.
 *  Preserves the caller's last tab while the CV overlay is open. */
export function locationForRoute(
  route: Route,
  previous: AppLocation = DEFAULT_LOCATION,
): AppLocation {
  if (route.kind === 'cv') return previous;
  if (route.kind === 'packet' || route.kind === 'recto') {
    return { ...previous, tab: 'inicio' };
  }
  if (route.kind === 'table') {
    return { ...previous, tab: 'viajes', travelView: 'postcards' };
  }
  if (route.kind === 'verso') {
    return {
      ...previous,
      tab: 'viajes',
      travelView: route.section === 'mapa' ? 'cities' : 'postcards',
    };
  }
  if (route.kind === 'spread') {
    if (route.size === 'A3') return { ...previous, tab: 'inicio' };
    if (route.size === 'A2') return { ...previous, tab: 'perfil', profileFilter: 'all' };
    if (route.size === 'A1') return { ...previous, tab: 'obra', workCategory: 'projects' };
    return { ...previous, tab: 'mas' };
  }

  // Face routes (A1..D4 and E1..H4)
  if (route.kind !== 'face') return previous;
  if (cellOf(route.face).side === 'verso') {
    return { ...previous, tab: 'viajes' };
  }

  switch (route.face) {
    case 'A1':
    case 'B1':
      return { ...previous, tab: 'inicio' };
    case 'B2':
      return { ...previous, tab: 'perfil', profileFilter: 'all' };
    case 'C1':
      return { ...previous, tab: 'perfil', profileFilter: 'edu' };
    case 'A2':
      return { ...previous, tab: 'perfil', profileFilter: 'scholarships' };
    case 'D3':
      return { ...previous, tab: 'perfil', profileFilter: 'mobility' };
    case 'A4':
      return { ...previous, tab: 'perfil', profileFilter: 'all' };
    case 'D2':
    case 'B3':
      return { ...previous, tab: 'obra', workCategory: 'projects' };
    case 'A3':
      return { ...previous, tab: 'obra', workCategory: 'competitions' };
    case 'D1':
      return { ...previous, tab: 'obra', workCategory: 'research' };
    case 'C2':
      return { ...previous, tab: 'obra', workCategory: 'lab' };
    case 'B4':
    case 'C4':
    case 'C3':
    case 'D4':
      return { ...previous, tab: 'mas' };
    default:
      return { ...previous, tab: 'inicio' };
  }
}

export function pathForWorkCategory(category: WorkCategory): string {
  switch (category) {
    case 'projects': return '/D2';
    case 'competitions': return '/A3';
    case 'research': return '/D1';
    case 'lab': return '/C2';
  }
}

export function pathForProfileFilter(filter: ProfileFilter): string {
  switch (filter) {
    case 'all':
    case 'work':
      return '/B2';
    case 'edu':
      return '/C1';
    case 'scholarships':
      return '/A2';
    case 'mobility':
      return '/D3';
  }
}

export type DescribedEntry = ReturnType<typeof describeEntry>;

/** First local WebP thumbnail on a dossier (already present in entries-lite). */
export function entryThumbnail(entry: DescribedEntry, lang: Lang): { url: string; alt: string } | undefined {
  const image = entry.blocks.find((block) => block.type === 'image');
  if (!image) return undefined;
  const photo = photoOf(image, lang);
  if (!photo.url) return undefined;
  return {
    url: imageSource(photo.url, 'small'),
    alt: photo.alt || photo.caption || entry.title,
  };
}

/** Deterministic crisp badge monogram for entries without a photograph. */
export function entryMonogram(title: string): string {
  const acronym = /,\s*([A-Z0-9]{2,5})$/.exec(title.trim());
  if (acronym) return acronym[1];
  const words = title.replace(/[^\p{L}\p{N}\s]+/gu, ' ').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '·';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

const LOGO_SLUGS = new Set(['siemens', 'diary']);
export const isLogoThumb = (slug: string) => LOGO_SLUGS.has(slug);

export function formatSocialLabel(rawLabel: string, href: string): string {
  if (/github\.com/i.test(href)) return 'GitHub';
  if (/linkedin\.com/i.test(href)) return 'LinkedIn';
  return rawLabel.replace(/^https?:\/\//, '');
}
