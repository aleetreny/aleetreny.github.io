// The night crew's sketchbook: every doodle the UV lamp can find.
//
// Each drawing lives in a box of about 100 × 100 units centred on the origin
// and is scaled to its width in millimetres where it is placed. Plain SVG
// geometry, so it stays sharp at every fold level and costs one paint.
// Classes pick the ink (see graffiti.css): no class is the lime marker,
// `f` adds a spray fill, `u` is ultramarine, `w` is the white-hot core and
// `d` is a dashed stroke.

import type { ReactNode } from 'react';

export const DOODLES = {
  halo: <>
    <ellipse cx="0" cy="0" rx="40" ry="11" />
    <path className="w" d="M-50-12l6 6m-12 8h8M50-12l-6 6m12 8h-8" />
  </>,
  check: <path d="M-44 2l12 14 26-34M-8 6l12 14 26-34" />,
  smiley: <>
    <circle className="f" r="34" />
    <path d="M-12-14v8M12-14v8M-20 6q20 20 40 0" />
  </>,
  eye: <>
    <path className="f" d="M-46 0Q0-36 46 0Q0 36-46 0Z" />
    <circle className="u" r="12" />
    <circle className="w" cx="-4" cy="-4" r="2" />
    <path d="M-32-15l-6-10M0-23v-12M32-15l6-10" />
  </>,
  gradcap: <>
    <path className="f" d="M-46-6L0-26L46-6L0 14Z" />
    <path d="M-26 4v15q26 14 52 0V4M46-6v28l-6 9" />
  </>,
  loss: <>
    <path d="M-50-24C-36-24-34 18-20 18C-8 18-8-8 2-8C12-8 14 30 28 30C40 30 44-12 50-26" />
    <circle className="f" cx="-36" cy="-6" r="6" />
    <path className="w" d="M-48-14h-6M-47-6h-9M-48 2h-6" />
    <path className="u" d="M22 34l12-12M22 22l12 12" />
  </>,
  galaxy: <>
    <path d="M0 0C8-6 16 4 8 14C-4 26-26 12-22-6C-18-30 14-38 30-18C44 0 36 30 10 40" />
    <path className="u" d="M-42 28A48 48 0 0 1-46-12M-46-12l-6 10M-46-12l9 6" />
    <circle className="w" r="3" />
  </>,
  coinWings: <>
    <circle className="f" r="18" />
    <path className="w" d="M8-9a11 11 0 1 0 0 18M-12-3h13M-12 3h13" />
    <path className="u" d="M-19-4C-40-26-52-14-46 4C-38-6-30-8-20-1ZM19-4C40-26 52-14 46 4C38-6 30-8 20-1Z" />
  </>,
  cashUp: <>
    <path d="M-46 30L-22 6L-6 16L28-20" />
    <path d="M28-20l-15 1M28-20l-1 15" />
    <path className="u" d="M-46 34h92" />
  </>,
  magnifier: <>
    <circle className="f" cx="-8" cy="-8" r="22" />
    <path className="w" d="M-20-16q6-8 14-8" />
    <path d="M8 8L34 34" style={{ strokeWidth: 'calc(var(--sw) * 1.8)' }} />
  </>,
  burst: <>
    <path className="f" d="M0-40L8-12L36-24L16 0L40 16L10 12L4 40L-6 14L-34 28L-16 2L-40-14L-10-12Z" />
    <path className="u" d="M0 0Q22-30 52-38M0 0Q-30 10-52-8M0 0Q8 30 30 48" />
  </>,
  spots: <>
    <path className="f" d="M-30-20c6-6 16-2 14 6s-14 8-16 2-2-4 2-8zM6-30c8-2 12 6 6 10s-12 0-10-4 0-5 4-6zM26-8c6 0 8 8 2 10s-10-2-8-6 2-4 6-4zM-10 6c8-4 16 2 12 10s-14 6-14 0 0-8 2-10zM-38 16c4-2 10 2 8 6s-8 4-10 0 0-5 2-6zM24 20c6-2 10 4 6 8s-10 2-10-2 1-5 4-6z" />
    <path className="u" d="M-16-30q2 4 0 6M18 4q3 3 1 7M-26 4q3 2 2 6" />
  </>,
  flame: <>
    <path className="f" d="M0 40C-30 40-34 10-18-8C-16 6-8 8-6 0C-10-20 0-34 6-44C8-26 30-14 28 12C26 30 14 40 0 40Z" />
    <path className="w" d="M0 34C-12 32-11 18-4 8C0 18 10 16 8 25C7 31 4 34 0 34Z" />
  </>,
  bubbles: <>
    <ellipse className="f" cx="-20" cy="-14" rx="24" ry="15" />
    <path d="M-30 0l-8 13 16-9" />
    <ellipse cx="22" cy="10" rx="24" ry="15" />
    <path d="M30 24l8 12-17-7" />
    <path className="w" d="M-31-14h1M-21-14h1M-11-14h1M20 3v7M20 16v1" />
  </>,
  trophy: <>
    <path className="f" d="M-22-34h44v14C22 2 10 12 0 12C-10 12-22 2-22-20Z" />
    <path d="M-22-27c-16 0-16 18 0 18M22-27c16 0 16 18 0 18M0 12v13M-17 34h34M-11 25h22" />
    <path className="w" d="M-4-23l5-4v18" />
  </>,
  football: <>
    <circle className="f" r="30" />
    <path className="u" d="M0-11L10-3L6 9H-6L-10-3Z" />
    <path d="M0-11V-30M10-3L28-10M6 9L17 25M-6 9L-17 25M-10-3L-28-10" />
    <path className="w" d="M-40-20h-12M-42 0h-14M-40 20h-12" />
  </>,
  mangoRocket: <>
    <path className="f" d="M0-37C27-34 30-6 7 19C-17 31-31 5-19-17C-13-29-8-36 0-37Z" />
    <path d="M0-37q8-15 21-13M-14 22l-9 19 18-11M11 18l14 17-18-7" />
    <path className="w" d="M-6 31L0 53L7 30" />
  </>,
  mango: <>
    <path className="f" d="M0-30C22-30 30 0 14 22C2 36-24 30-24 8C-24-12-14-30 0-30Z" />
    <path d="M0-30q10-14 26-12q-8 12-26 12" />
  </>,
  clapper: <>
    <path className="f" d="M-34-6h68v38h-68Z" />
    <path d="M-34-6l-4-16 66-14 4 16Z" />
    <path className="w" d="M-26-18l10 8M-10-22l10 8M6-25l10 8" />
  </>,
  plane: <>
    <path className="f" d="M-44 4L44-24L8 30L-2 10Z" />
    <path d="M-2 10L44-24M-2 10L2 26" />
  </>,
  towel: <>
    <path className="f" d="M-26-38h40l8 70h-40Z" />
    <path className="u" d="M-22-26h40M-18 18h40" />
    <path d="M-14 32v8M-6 32v8M2 32v8M10 32v8" />
  </>,
  dice: <>
    <rect className="f" x="-40" y="-18" width="32" height="32" rx="5" transform="rotate(-16 -24 -2)" />
    <rect x="6" y="-14" width="32" height="32" rx="5" transform="rotate(14 22 2)" />
    <path className="w" d="M-31-10h1M-20 0h1M-26-5h1M14-6h1M28 9h1M14 9h1M28-6h1" />
  </>,
  saturn: <>
    <circle className="f" r="17" />
    <path className="u" d="M-14-10q14-6 28 2" />
    <path d="M-17 4C-48 12-46 24-14 16C10 10 40-2 44-12C47-20 30-18 17-8" />
  </>,
  mic: <>
    <rect className="f" x="-12" y="-42" width="24" height="40" rx="12" />
    <path d="M-20-16v6a20 20 0 0 0 40 0v-6M0 14v18M-14 32h28" />
    <path className="u" d="M28-32q10 11 0 22M36-38q17 17 0 34" />
  </>,
  coffee: <>
    <path className="f" d="M-26-10h44v20c0 16-10 24-22 24s-22-8-22-24Z" />
    <path d="M18-4c14 0 14 18 0 18" />
    <path className="w" d="M-14-18q-8-9 0-18t0-18M2-18q-8-9 0-18t0-18" />
    <ellipse className="u d" cy="42" rx="36" ry="6" />
  </>,
  ufo: <>
    <path className="u" d="M-30-31L-47 55H47L30-31Z" style={{ fill: 'rgb(116 139 255 / .18)' }} />
    <ellipse className="f" cy="-41" rx="47" ry="13" />
    <path d="M-20-43q20-28 40 0M-34-35q34 13 68 0" />
    <path className="w" d="M-25-36h1M0-31h1M25-36h1" />
  </>,
  house: <>
    <path className="f" d="M-22 0v28h44V0L0-20Z" />
    <path d="M-32 8L0-24L32 8M-6 28v-14h12v14" />
    <path className="w" d="M0-40c-5-8-15-2-9 5l9 8 9-8c6-7-4-13-9-5Z" />
  </>,
  penguin: <>
    <path className="f" d="M0-36c14 0 20 14 20 34s-8 30-20 30-20-10-20-30 6-34 20-34Z" />
    <path className="w" d="M0-18c9 0 12 12 12 24s-5 18-12 18-12-6-12-18 3-24 12-24Z" />
    <path d="M-6-26h1M6-26h1M-4-20l4 5 4-5M-20-4l-10 16M20-4l10 16M-10 28h-8M10 28h8" />
  </>,
  sparkle: <path className="w f" d="M0-24Q3-3 24 0Q3 3 0 24Q-3 3-24 0Q-3-3 0-24Z" />,
  star: <path className="f" d="M0-30L8-10H30L12 4L18 26L0 12L-18 26L-12 4L-30-10H-8Z" />,
  crown: <>
    <path className="f" d="M-36 13L-40-25L-17-8L0-35L17-8L40-25L36 13Z" />
    <path className="u" d="M-36 13Q0 23 36 13" />
    <circle className="w" cy="-10" r="4" />
  </>,
  bell: <>
    <path d="M-50 28C-22 28-16-30 0-30C16-30 22 28 50 28" />
    <path className="u" d="M-50 32h100M0-36v68" />
  </>,
  heart: <path className="f" d="M0 30C-40 4-34-30 0-14C34-30 40 4 0 30Z" />,
  sun: <>
    <circle className="f" r="14" />
    <path className="w" d="M0-22v-12M0 22v12M-22 0h-12M22 0h12M-16-16l-8-8M16 16l8 8M16-16l8-8M-16 16l-8 8" />
  </>,
  bolt: <path className="f" d="M6-40L-14 4H0L-6 40L16-6H2Z" />,
  stamp: <>
    <circle r="40" />
    <circle className="u d" r="33" />
    <path className="w" d="M-20 2l12 12 28-30" />
  </>,
  shades: <>
    <path className="f" d="M-42-15h34v20h-34zM8-15h34v20H8zM-8-8H8" />
    <path className="w" d="M-36-10l8-2M14-10l8-2" />
  </>,
  pi: <>
    <path d="M-30-22h60M-14-22c0 20-2 34-10 44M12-22c0 24 0 40 14 40" />
  </>,
  robot: <>
    <rect className="f" x="-24" y="-20" width="48" height="38" rx="8" />
    <path d="M0-20v-12M-6-36h12M-24-2h-10M24-2h10M-12 30v-12M12 30v-12" />
    <circle className="w" cx="-10" cy="-4" r="5" />
    <circle className="w" cx="10" cy="-4" r="5" />
    <path className="u" d="M-10 9h20" />
  </>,
  cat: <>
    <path className="f" d="M-30 30C-34 0-26-20-22-36L-8-20C-3-22 3-22 8-20L22-36C26-20 34 0 30 30Z" />
    <path className="w" d="M-12-6h1M11-6h1M-3 4l3 3 3-3" />
    <path className="u" d="M-8 6L-40 0M-8 9L-40 12M8 6L40 0M8 9L40 12" />
  </>,
  cloud: <>
    <path className="f" d="M-36 6C-46 6-46-12-32-12C-32-28-10-32-4-18C2-32 26-30 26-12C42-14 44 6 30 6Z" />
    <path className="u" d="M-26 16l-5 12M-10 16l-5 12M6 16l-5 12M22 16l-5 12" />
  </>,
  needle: <path className="u" d="M-40 20L40-20M-34 30L30-30M-40-10L40 10" />,

  // What the crew draws on people, as on the original board's Polaroids.
  // These sit on a face: the origin is its centre and the face is about
  // forty units across, so a hat rises above zero and a moustache below.
  mortarboard: <>
    <path className="f" d="M-30-30L0-41L30-30L0-19Z" />
    <path d="M-15-25v8q15 7 30 0v-8M30-30v15" />
    <circle className="w" cx="30" cy="-12" r="2.5" />
  </>,
  partyHat: <>
    <path className="f" d="M-15-17L0-60L15-17Z" />
    <path className="u" d="M-10-31l9 5M-5-44l8 5M-13-21l24 0" />
    <circle className="w" cy="-62" r="4.5" />
  </>,
  pilotCap: <>
    <path className="f" d="M-22-15Q-20-38 0-39Q20-38 22-15Z" />
    <path d="M-25-14Q0-6 25-14" />
    <path className="w" d="M-8-27h16M0-31v8M-13-27q-4-4-9-3M13-27q4-4 9-3" />
  </>,
  viking: <>
    <path className="f" d="M-21-12Q-21-38 0-38Q21-38 21-12Z" />
    <path d="M-23-12h46M0-38v26" />
    <path className="w" d="M-21-22Q-40-26-38-50Q-32-36-20-32M21-22Q40-26 38-50Q32-36 20-32" />
  </>,
  beanie: <>
    <path className="f" d="M-20-12Q-20-38 0-38Q20-38 20-12Z" />
    <path className="u" d="M-22-14h44v-6h-44Z" />
    <circle className="w" cy="-42" r="5" />
  </>,
  halo3: <>
    <ellipse className="w" cy="-32" rx="17" ry="4.5" />
    <path d="M-22-38l3 3M22-38l-3 3" />
  </>,
  horns: <path className="f" d="M-12-16C-26-22-26-38-18-46C-19-36-12-30-6-22ZM12-16C26-22 26-38 18-46C19-36 12-30 6-22Z" />,
  pixelShades: <>
    <path className="w" d="M-20-7h17v8h-17ZM3-7h17v8H3ZM-3-5h6" style={{ fill: 'rgb(23 41 89 / .9)' }} />
    <path d="M-17-5h3M6-5h3" />
  </>,
  moustache: <path className="f" d="M0 9C-6 4-15 5-21 12C-13 17-5 15 0 11C5 15 13 17 21 12C15 5 6 4 0 9Z" />,
  crossEyes: <path className="w" d="M-13-9l7 7m0-7l-7 7M6-9l7 7m0-7l-7 7" />,
  googly: <>
    <circle className="w" cx="-9" cy="-6" r="7" style={{ fill: 'rgb(247 255 216 / .55)' }} />
    <circle className="w" cx="9" cy="-6" r="7" style={{ fill: 'rgb(247 255 216 / .55)' }} />
    <circle className="u" cx="-7" cy="-4" r="2.5" />
    <circle className="u" cx="11" cy="-8" r="2.5" />
    <path d="M-10 10q10 8 20 0" />
  </>,
  tears: <path className="u f" d="M-10 0q-4 7 0 10q4-3 0-10ZM10 0q-4 7 0 10q4-3 0-10ZM-12 16q-3 5 0 7q3-2 0-7Z" />,
  antennae: <>
    <path d="M-7-18l-6-18M7-18l6-18" />
    <circle className="w" cx="-13" cy="-38" r="3.5" />
    <circle className="w" cx="13" cy="-38" r="3.5" />
  </>,
  hearts: <path className="f" d="M0 2C-14-8-12-20 0-14C12-20 14-8 0 2ZM-26-14C-34-20-32-27-26-24C-20-27-18-20-26-14ZM26-20C18-26 20-33 26-30C32-33 34-26 26-20Z" />,
  questions: <path className="w" d="M-24-20q0-10 8-10t8 8q0 6-8 8v5M-16-1v1M10-34q0-8 7-8t7 7q0 5-7 7v4M17-18v1" />,
  snowflakes: <path className="w" d="M-30-20v14M-37-13h14M-35-18l10 10M-25-18l-10 10M20-34v10M15-29h10M16-33l8 8M24-33l-8 8M26 4v10M21 9h10M22 5l8 8M30 5l-8 8" />,
  nessie: <>
    <path className="f" d="M-34 12C-34 0-24-4-24-18C-24-30-12-32-10-22C-14-22-18-18-16-12C-14 0-22 4-22 12ZM-6 12C-6 4 6 4 6 12ZM14 12C14 6 24 6 24 12Z" />
    <circle className="w" cx="-15" cy="-24" r="1.5" />
    <path className="u" d="M-44 14q6-4 12 0t12 0t12 0t12 0t12 0t12 0t12 0" />
  </>,
  zzz: <path className="w" d="M-14-10h10l-10 10h10M2-24h8l-8 8h8M14-36h6l-6 6h6" />,
  chef: <>
    <path className="f" d="M-15-16h30v-8c9-2 9-17-2-15c0-10-16-10-15-1c-5-7-18-4-15 5c-9 1-8 12 2 11Z" />
    <path className="u" d="M-15-19h30" />
  </>,
  sweat: <path className="u f" d="M22-18q-5 8 0 11q5-3 0-11ZM28-4q-4 6 0 8q4-2 0-8Z" />,
  ball: <>
    <circle className="f" r="10" />
    <path className="u" d="M-9-4q9 6 18 0M-8 5q8-5 16 0" />
    <path className="w" d="M-16-14h-8M-18-6h-10M-16 2h-8" />
  </>,
  tag: <>
    <path className="f" d="M-30-12h44l16 12-16 12h-44Z" />
    <circle className="w" cx="18" r="3" />
  </>,
  postmark: <>
    <circle r="22" />
    <circle className="u d" r="17" />
    <path className="u" d="M24-10q8-6 16 0t16 0M24 0q8-6 16 0t16 0M24 10q8-6 16 0t16 0" />
  </>,
} satisfies Record<string, ReactNode>;

export type DoodleName = keyof typeof DOODLES;
