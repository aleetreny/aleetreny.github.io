// The design contract of "Una hoja", in numbers.
//
// Everything visible is one of three inks on white paper, lying on a table.
// Everything measurable is in millimetres. Read docs/hoja/BRIEF.md before
// changing a value here: every face, object and transition is built on them.

/** The three spot inks. Navy is the key (text, hairlines), ultramarine is
 *  action and structure, lime is the one selected thing. Taken unchanged from
 *  Arraigo's design system (~/Proyectos/arraigo/DESIGN.md). */
export const INK = {
  navy: '#172959',
  blue: '#0c4aea',
  lime: '#daef37',
} as const;
export type InkName = keyof typeof INK;

/** Tints the inks are allowed to produce, and nothing else. */
export const TINT = {
  /** navy at reading weight for secondary text */
  muted: '#5b6580',
  /** structural hairline, divider */
  line: '#dce0e8',
  /** field outline */
  fieldLine: '#cbd3e3',
  /** cold paper: grouped controls, small information blocks */
  paperSoft: '#eef1f9',
  /** a chosen row, a pressed secondary control */
  selectedSoft: '#eef2ff',
  /** ultramarine under the pointer */
  blueHover: '#1a37b4',
  /** pale lime: the "no" of a yes/no, the lowest step of a lime ramp */
  limePale: '#edf5a8',
  /** soft blue: the middle step of a blue ramp */
  blueSoft: '#9db4f6',
} as const;

/** Overprint: what two inks make where they overlap (multiply). It is not a
 *  fourth ink you may choose; it is what happens when blue and lime meet. */
export const OVERPRINT = {
  blueOnLime: '#0a4532',
  navyOnLime: '#142613',
} as const;

export const PAPER = '#ffffff';
export const TABLE = '#f5f6f4';

/** The ordered ramp for continuous data drawn in ink (simulations, maps). */
export const RAMP = [TINT.limePale, INK.lime, TINT.blueSoft, INK.blue, INK.navy] as const;

// ------------------------------------------------------------------ units

/** World units: one millimetre is drawn as MM CSS pixels before the camera
 *  scales anything. Author in millimetres and multiply, or use the CSS
 *  variable `--mm` (= MM px). Four keeps 6 pt type at 8.5 px, above every
 *  browser's minimum font size, without making the world absurdly large. */
export const MM = 4;
export const mm = (value: number): number => value * MM;

/** Typographic point in millimetres (1 pt = 1/72 in). */
export const PT = 25.4 / 72;
export const pt = (value: number): number => value * PT;

/** The sheet: ISO 216 A0, exactly one square metre, folded four times to A4.
 *  841 / 4 and 1189 / 4 make each face 210.25 × 297.25 mm: an A4 with a
 *  quarter of a millimetre to spare, inside ISO's ±2 mm tolerance. */
export const SHEET = {
  w: 841,
  h: 1189,
  cols: 4,
  rows: 4,
  faceW: 841 / 4,
  faceH: 1189 / 4,
  /** 90 g/m² offset paper. */
  grammage: 90,
  /** Caliper of 90 g/m² uncoated stock. Sixteen layers make a 1.6 mm packet. */
  thickness: 0.1,
} as const;

/** ISO 216 sizes in millimetres, portrait. Printed instrument cards use A6–A8. */
export const ISO = {
  A0: [841, 1189],
  A1: [594, 841],
  A2: [420, 594],
  A3: [297, 420],
  A4: [210, 297],
  A5: [148, 210],
  A6: [105, 148],
  A7: [74, 105],
  A8: [52, 74],
} as const;

/** The face grid, in millimetres from the face's top-left corner. */
export const FACE_GRID = {
  margin: { top: 12, right: 12, bottom: 14, left: 14 },
  columns: 12,
  gutter: 4,
  /** Baseline grid. Every text baseline on a face sits on a multiple of it. */
  baseline: 4.5,
} as const;

/** The knolling grid objects snap to on the table. */
export const TABLE_GRID = { step: 5, gap: 10 } as const;

// ------------------------------------------------------------------ type

export const FONT = {
  display: '"Barlow Condensed", "Barlow", sans-serif',
  text: '"Barlow", system-ui, sans-serif',
  /** Codes and identifiers only: face codes, coordinates, dimensions, ids. */
  code: '"JetBrains Mono", ui-monospace, monospace',
} as const;

/** The type scale, in points. A face uses these and nothing in between. */
export const TYPE_PT = [6, 7.5, 9, 11, 14, 18, 24, 36, 54, 80, 120] as const;

// ------------------------------------------------------------------ light & motion

/** Direction towards the one light: top-left, above the table. */
export const LIGHT = { x: -0.42, y: -0.52, z: 0.74 } as const;

/** Damped springs drive every motion. ζ < 1 overshoots a little, as paper
 *  does when it falls open; ζ = 1 settles without a wobble. */
export const SPRING = {
  fold: { stiffness: 170, damping: 26, mass: 1 },
  camera: { stiffness: 90, damping: 19, mass: 1 },
  settle: { stiffness: 260, damping: 32, mass: 1 },
  /** The sheet itself: one crease in about a quarter of a second. */
  crease: { stiffness: 300, damping: 34.6, mass: 1 },
  /** A crease passed through on the way to another: about 0.09 s. */
  rush: { stiffness: 2000, damping: 89.4, mass: 1 },
  /** The directed camera: a glide that settles cleanly in about a third of a second. */
  glide: { stiffness: 300, damping: 34.6, mass: 1 },
  /** The turnover and quarter turn that lay the poster side landscape. */
  spin: { stiffness: 520, damping: 45.6, mass: 1 },
} as const;
