import type { ReactNode } from 'react';
import { INK, mm } from '../tokens';

export type PictogramProps = { size: number; ink?: string };

function mark(drawing: ReactNode) {
  return function Pictogram({ size, ink = INK.blue }: PictogramProps) {
    return <svg aria-hidden="true" width={mm(size)} height={mm(size)} viewBox="0 0 24 24"
      fill="none" stroke={ink} strokeWidth="2" strokeLinecap="square" strokeLinejoin="miter">
      {drawing}
    </svg>;
  };
}

export const Cover = mark(<path d="M3 4h18v16H3zM12 4v16M3 12h18M7 8h1m8 8h1" />);
export const Curriculum = mark(<path d="M5 2h9l5 5v15H5zM13 2v6h6M8 12h8m-8 4h8" />);
export const Now = mark(<><circle cx="12" cy="12" r="9" /><path d="M12 7v5h5" /></>);
export const Work = mark(<path d="M2 8h20v12H2zM8 8V4h8v4M2 13l10 3 10-3M12 13v4" />);
export const Studies = mark(<path d="M2 6l10-3 10 3v13l-10 3-10-3zM12 3v19M5 10l4-1m6 0 4 1m-14 4 4-1m6 0 4 1" />);
export const Research = mark(<><circle cx="10" cy="10" r="6" /><path d="M14.5 14.5 21 21M7 11l2-3 2 2 2-2" /></>);
export const Lab = mark(<path d="M9 3h6M10 3v7l-6 9v2h16v-2l-6-9V3M7 16h10m-5 2h1" />);
export const Projects = mark(<path d="M3 5h18v14H3zM7 9l3 3-3 3m6 0h4" />);
export const Competitions = mark(<path d="M7 3h10v6a5 5 0 0 1-10 0zm0 2H3v3a4 4 0 0 0 4 4m10-7h4v3a4 4 0 0 1-4 4m-5 2v6m-5 1h10" />);
export const Entrepreneurship = mark(<path d="M12 21v-9c0-5 3-8 8-8 0 5-3 8-8 8-5 0-8-3-8-8 5 0 8 3 8 8M6 21h12" />);
export const Volunteering = mark(<path d="M2 14l4-5 4 2 4-2 3 2 5 3-5 7-5-2-3 1zM10 11l-2 3 3 1 3-3 6 5M4 9l2-3m14 4-2-4" />);
export const Mobility = mark(<path d="M3 17h18M3 21h18M4 14l4-4 4 2 7-8m-5 0h5v5" />);
export const Languages = mark(<path d="M2 3h15v10H8l-4 3v-3H2zm7 14v2h7l4 3v-3h2V9h-2M6 8h7" />);
export const OffCv = mark(<path d="M12 2v5m0 10v5M2 12h5m10 0h5M5 5l3 3m8 8 3 3M5 19l3-3m8-8 3-3" />);
export const Podcast = mark(<><rect x="9" y="2" width="6" height="13" rx="3" /><path d="M5 11v1a7 7 0 0 0 14 0v-1m-7 8v3m-4 0h8" /></>);
export const Contact = mark(<path d="M2 5h20v14H2zM3 6l9 7 9-7M3 18l6-6m12 6-6-6" />);

export const Arrow = mark(<path d="M3 12h17m-6-6 6 6-6 6" />);
export const Coffee = mark(<path d="M4 9h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zm13 1h4v2a4 4 0 0 1-4 4M2 22h17M8 5V2m5 3V2" />);
export const Spiral = mark(<path d="M12 12h4V8H8v8h12V4H4v16h16" />);
export const Bulb = mark(<path d="M8 17v-2a7 7 0 1 1 8 0v2zM9 21h6m-3-4v-6l-2-2m2 2 2-2" />);
export const Star = mark(<path d="m12 3 2.7 5.7 6.3.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.3-.9z" />);
export const Wave = mark(<path d="M2 12c3 0 3-6 6-6s3 12 7 12 4-6 7-6" />);
export const Leaf = mark(<path d="M5 19C1 10 9 5 20 4 20 14 15 22 5 19zm-2 2L15 9" />);
export const Bracket = mark(<path d="M8 3H4v18h4m8-18h4v18h-4" />);
export const Circle = mark(<circle cx="12" cy="12" r="8" />);
export const Cross = mark(<path d="m5 5 14 14M5 19 19 5" />);
export const Die = mark(<><rect x="4" y="4" width="16" height="16" /><circle cx="8" cy="8" r=".5" /><circle cx="12" cy="12" r=".5" /><circle cx="16" cy="16" r=".5" /></>);

export const SECTION_MARKS = {
  A1: Cover, B1: Curriculum, C1: Studies, D1: Research,
  A2: Now, B2: Work, C2: Lab, D2: Projects,
  A3: Competitions, B3: Entrepreneurship, C3: Volunteering, D3: Mobility,
  A4: Languages, B4: OffCv, C4: Podcast, D4: Contact,
};

export const DOODLES = {
  arrow: Arrow, coffee: Coffee, spiral: Spiral, bulb: Bulb, star: Star, wave: Wave,
  leaf: Leaf, bracket: Bracket, circle: Circle, cross: Cross, die: Die,
};
