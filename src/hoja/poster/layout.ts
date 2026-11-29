import { anchors, notes, photos, stamps, type Region } from './data';
import { degreeMarks, insetRegions, maps, scaleLength } from './geography';
import { CLEARANCE, boxAt, clearOfCrease, contains, faceAt, overlaps, posterCell, type Box, type Point } from './geometry';
import { tx } from '../i18n';
import { pt, SHEET } from '../tokens';

export const frame = { x: 22, y: 28, w: SHEET.w - 44, h: SHEET.h - 56 };
export const mapTitle: Box = { x: 34, y: 162, w: 168, h: 19 };
export const northArrow: Box = { x: 758, y: 171, w: 37, h: 49 };
export const scaleBox: Box = { x: 53, y: 414, w: 106, h: 25 };
export const symbolKey: Box = { x: 53, y: 447, w: 140, h: 27 };
export const oceanText: Box = { x: 54, y: 354, w: 139, h: 12 };

export const noteBoxes: Box[] = [
  { x: 54, y: 219, w: 128, h: 31 },
  { x: 54, y: 504, w: 140, h: 60 },
  { x: 648, y: 264, w: 143, h: 24 },
  { x: 53, y: 607, w: 112, h: 64 },
  { x: 236, y: 109, w: 157, h: 29 },
  { x: 448, y: 109, w: 156, h: 29 },
];

export const printedNotes = notes.map((note, i) => ({ note, box: noteBoxes[i] }));

export const photoTiles = photos.map((photo, index) => {
  const col = Math.floor(index / 4);
  const row = Math.floor((index % 4) / 2);
  const left = col === 0 ? 34 : col * SHEET.faceW + 14;
  const box = { x: left + (index % 2) * 86, y: 944 + row * 93, w: 75, h: 71 };
  return { photo, box, index, face: faceAt([box.x, box.y]), slug: `photo:${photo.id}` };
});

export const insetTitles = insetRegions.map((region) => {
  const { frame } = maps[region];
  return { region, box: { x: frame.x + 4, y: 712, w: frame.w - 8, h: 18 } };
});

export const insetScales = insetRegions.map((region) => {
  const { frame } = maps[region];
  return { region, box: { x: frame.x + 6, y: 850, w: scaleLength(region) + 9, h: 16 } };
});

export const showDegrees = degreeMarks
  .map((mark) => ({ ...mark, box: boxAt(mark.point, 19, 7) }))
  .filter(({ box }) => clearOfCrease(box) && contains(maps.europe.frame, box, 3) &&
    ![northArrow, mapTitle, ...noteBoxes].some((obstacle) => overlaps(box, obstacle, 3)));

const obstacles = [
  ...noteBoxes, ...showDegrees.map(({ box }) => box),
  mapTitle, northArrow, scaleBox, symbolKey, oceanText, ...insetScales.map(({ box }) => box),
];

export const markSize = 8;
export const labelType = 11;
const labelHeight = 10;

function stampNames(stamp: (typeof stamps)[number]) {
  const anchor = anchors[stamp.id];
  const name = (lang: 'es' | 'en') => tx(anchor?.name, lang) || tx(stamp.city, lang) || tx(stamp.place, lang);
  return { es: name('es'), en: name('en') };
}

export const projected = stamps.map((stamp) => {
  const anchor = anchors[stamp.id];
  if (!anchor) throw new Error(`Missing poster coordinates for ${stamp.id}`);
  const name = stampNames(stamp);
  return {
    stamp, anchor, name, origin: maps[anchor.region].projection(anchor.point),
    // Barlow Condensed 600 has a maximum advance below 1 em for these
    // names. Reserve 0.68 em per character plus an explicit margin.
    labelWidth: Math.max(20, Math.ceil(Math.max(name.es.length, name.en.length) * pt(labelType) * 0.68 + 6)),
  };
});

type ProjectedStamp = (typeof projected)[number];

function feasible(box: Box, region: Region, blocked: readonly Box[]) {
  return clearOfCrease(box) && contains(maps[region].frame, box, 3) &&
    !blocked.some((other) => overlaps(box, other, 1.25));
}

function nearby([x, y]: Point, step: number, reach: number): Point[] {
  const candidates: Point[] = [[x, y]];
  for (let dy = -reach; dy <= reach; dy += step) {
    for (let dx = -reach; dx <= reach; dx += step) {
      if (dx || dy) candidates.push([x + dx, y + dy]);
    }
  }
  return candidates;
}

const distance = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);

function placeMarks() {
  const marks = new Map<string, Point>();
  const used = [...obstacles];
  const trueAnchors = projected.map(({ origin }) => boxAt(origin, 2));

  // Reserve unambiguous true positions first. Repeated, crowded or folded
  // locations then get the nearest available stamp position on the print.
  for (const [i, { stamp, anchor, origin }] of projected.entries()) {
    const box = boxAt(origin, markSize);
    if (!feasible(box, anchor.region, used) ||
      trueAnchors.some((other, j) => i !== j && overlaps(box, other) && distance(origin, projected[j].origin) > 0.01)) continue;
    marks.set(stamp.id, origin);
    used.push(box);
  }

  for (const [i, { stamp, anchor, origin }] of projected.entries()) {
    if (marks.has(stamp.id)) continue;
    const nearbyMarks = nearby(origin, 2, 28).sort((a, b) => distance(a, origin) - distance(b, origin));
    const point = nearbyMarks.find((candidate) => feasible(boxAt(candidate, markSize), anchor.region, used) &&
      !trueAnchors.some((other, j) => i !== j && overlaps(boxAt(candidate, markSize), other)));
    if (!point) throw new Error(`No clear stamp position for ${stamp.id}`);
    marks.set(stamp.id, point);
    used.push(boxAt(point, markSize));
  }
  return marks;
}

function labelCandidates(stamp: ProjectedStamp, [x, y]: Point, blocked: Box[]) {
  const { labelWidth: w, anchor } = stamp;
  const positions: Box[] = [];
  const offsetX = w / 2 + markSize / 2 + 3;
  const offsetY = labelHeight / 2 + markSize / 2 + 3;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, -1], [0, 1], [1, -1], [-1, -1], [1, 1], [-1, 1]]) {
    for (const reach of [0, 5, 10, 17, 25, 35, 50, 65]) {
      const box = boxAt([x + dx * (offsetX + reach), y + dy * (offsetY + reach)], w, labelHeight);
      if (contains(posterCell(faceAt([x, y])), box, CLEARANCE) && feasible(box, anchor.region, blocked)) positions.push(box);
    }
  }
  return positions.sort((a, b) => {
    const cost = (box: Box) => distance([x, y], nearestEdge(box, [x, y])) + (box.x > x ? 0 : 0.5);
    return cost(a) - cost(b);
  });
}

export function nearestEdge(box: Box, [x, y]: Point): Point {
  return [
    Math.min(Math.max(x, box.x), box.x + box.w),
    Math.min(Math.max(y, box.y), box.y + box.h),
  ];
}

function placeLabels(marks: Map<string, Point>) {
  const blocked = [...obstacles, ...[...marks.values()].map((point) => boxAt(point, markSize)),
    ...projected.map(({ origin }) => boxAt(origin, 2))];
  const choices = projected.map((stamp) => ({
    id: stamp.stamp.id,
    candidates: labelCandidates(stamp, marks.get(stamp.stamp.id)!, blocked),
  }));

  // Solve the finite candidate problem by selecting the most constrained
  // stamp first, propagating occupied boxes, and backtracking on dead ends.
  const labels = new Map<string, Box>();
  let steps = 0;
  function search(remaining: typeof choices): boolean {
    if (++steps > 5000) throw new Error('Poster label search exceeded 5000 steps');
    if (!remaining.length) return true;
    const [next, ...rest] = remaining.sort((a, b) => a.candidates.length - b.candidates.length);
    for (const box of next.candidates) {
      labels.set(next.id, box);
      const available = rest.map(({ id, candidates }) => ({ id, candidates: candidates.filter((candidate) => !overlaps(box, candidate, 1.7)) }));
      if (search(available)) return true;
      labels.delete(next.id);
    }
    return false;
  }
  if (!search(choices)) throw new Error('Unable to place all poster labels');
  return labels;
}

const marks = placeMarks();
const labels = placeLabels(marks);

export const stampTiles = projected.map((record) => {
  const { id } = record.stamp;
  const point = marks.get(id)!;
  const label = labels.get(id)!;
  return {
    ...record, point, label, slug: `stamp:${id}`,
    face: faceAt(point),
  };
});
