import { bi } from '../i18n';

// One spelling per field, whatever the dossier says.
const FIELDS: Record<string, string> = {
  ml: 'Machine learning', 'machine learning': 'Machine learning',
  'computer vision': 'Computer vision', 'computer visión': 'Computer vision',
};

export const sentenceCase = (text: string) => {
  const known = FIELDS[text.trim().toLowerCase()];
  if (known) return known;
  return text === text.toUpperCase() ? text.charAt(0) + text.slice(1).toLowerCase() : text;
};

// Results named in the corresponding dossier. A dash denotes an unspecified rank.
// Placings as each dossier tells them. `rank` 1 is a win; no entry means the
// dossier names no placing.
export type CompetitionResult = { label: ReturnType<typeof bi>; rank: 1 | 2 | 3 | 'final' | 'other' };
export const COMPETITION_RESULTS: Record<string, CompetitionResult> = {
  'algosoup-hackathon': { label: bi('1.º · +30 equipos', '1st · 30+ teams'), rank: 1 },
  'le-chonk-mistral-vibe-hackathon': { label: bi('1.º · +70 equipos', '1st · 70+ teams'), rank: 1 },
  'g-research-quant-challenge': { label: bi('1.º · +50 equipos', '1st · 50+ teams'), rank: 1 },
  'google-deepmind-hackathon': { label: bi('1.º · +100 equipos', '1st · 100+ teams'), rank: 1 },
  'nvidia-and-spacex-hackathon': { label: bi('Finalista · +150 equipos', 'Finalist · 150+ teams'), rank: 'final' },
  'fc-barcelona-more-than-a-hack': { label: bi('23.º de +760', '23rd of 760+'), rank: 'other' },
  'huawei-tech-arena': { label: bi('24.º de +200', '24th of 200+'), rank: 'other' },
  'hackathon-de-cabify': { label: bi('Finalista', 'Finalist'), rank: 'final' },
  'hack-malaga': { label: bi('2.º', '2nd'), rank: 2 },
  'hack-madrid': { label: bi('4.º de +60 proyectos', '4th of 60+ projects'), rank: 'other' },
  'hack-accenture': { label: bi('Finalista', 'Finalist'), rank: 'final' },
  'lse-generate-hackathon': { label: bi('Finalista', 'Finalist'), rank: 'final' },
  'hack-diputacion': { label: bi('Finalista', 'Finalist'), rank: 'final' },
  'photo-prize': { label: bi('2.º y 3.º', '2nd and 3rd'), rank: 2 },
  'mvp-hidro': { label: bi('2.º', '2nd'), rank: 2 },
};
