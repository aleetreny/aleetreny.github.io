import { cardById, cardsOnPlate, entryBySlug, imageSource, photoOf, type Card } from '../content/model';
import kareemaLogo from './assets/fundacion-kareema.svg';
import telefonicaLogo from './assets/fundacion-telefonica.svg';
import { plateOf, type Plate } from '../content/imposition';
import { bi, tx, type Bi, type Lang } from '../i18n';
import type { CSSProperties, ReactNode } from 'react';
import { RECTO_FACES } from '../sheet/ids';
import { Arrow, Podcast as PodcastMark } from '../pictograms';
import { INK, PAPER as SHEET_PAPER, SHEET, TINT } from '../tokens';
import { ReadTitle } from './Furniture';
import type { FaceProps } from './types';

type PlateProps = FaceProps & { plate: Plate };

export function ownerIdentity(card: Card, lang: Lang) {
  return card.tags?.map((tag) => tx(tag && typeof tag === 'object' && 'label' in tag ? tag.label : tag, lang)).join(' · ') ?? '';
}

export function CoverPlate({ lang, onGo }: PlateProps) {
  const hero = cardById('hero')!;
  return <div className="hf-cover" data-board-card={hero.id}>
    <div className="hf-cover-mast"><span>{tx(bi('Carta de presentación', 'Cover letter'), lang)}</span><p className="hf-cover-folio" aria-hidden="true"><strong>01</strong><small>/16</small></p></div>
    <h1>{tx(hero.name, lang)}</h1>
    <p className="hf-identity">{ownerIdentity(hero, lang)}</p>
    {hero.intro && <p className="hf-cover-intro">{tx(hero.intro, lang)}</p>}
    <nav className="hf-cover-index" aria-label={tx(bi('Índice de pliegues', 'Fold index'), lang)}>
      <div className="hf-fold-width"><code>{SHEET.w} mm</code></div>
      <div className="hf-fold-height"><code>{SHEET.h} mm</code></div>
      <ol>
        {RECTO_FACES.map((face) => <li key={face}>
          <button type="button" aria-current={face === 'A1' ? 'page' : undefined} data-nodrag onClick={() => onGo(face)}>
            <code>{face}</code><span>{tx(plateOf(face)?.title, lang)}</span>
          </button>
        </li>)}
      </ol>
      <p>{tx(bi('Elige un panel para ir a él. Pulsa un título para leer su dossier.', 'Choose a panel to go to it. Select a title to read its dossier.'), lang)}</p>
    </nav>
  </div>;
}

const amount = (card: Card) => Number(tx(card.barCaption, 'en').replace(/[^\d]/g, '')) || 0;

// What each award is, from the funders' own terms (fguma.es/becas-talento,
// fundaciontelefonica.com/becas), and the year it was won.
const AWARDS: Record<string, { logo: string; year: string; programme: Bi; line: Bi }> = {
  'kareema-scholarship': {
    logo: kareemaLogo,
    year: '2025',
    programme: bi('Becas Talento · Fundación Kareema y Universidad de Málaga', 'Talent Scholarships · Fundación Kareema and University of Málaga'),
    line: bi(
      'Un máster a tiempo completo en cualquier universidad del mundo para graduados de la UMA menores de 25. Dan tres al año y una fue a parar aquí.',
      'A full-time master’s at any university in the world for University of Málaga graduates under 25. They award three a year, and one landed here.',
    ),
  },
  'telefonica-scholarship': {
    logo: telefonicaLogo,
    year: '2026',
    programme: bi('Becas Fundación Telefónica · primera edición', 'Fundación Telefónica Scholarships · first edition'),
    line: bi(
      'Cincuenta becas en toda España para especializarse en tecnología con un máster en un centro de prestigio internacional. Una de ellas lleva mi nombre.',
      'Fifty grants across Spain to specialise in technology through a master’s at a leading international institution. One of them has my name on it.',
    ),
  },
};

export function ScholarshipsPlate({ plate, lang, onRead }: PlateProps) {
  const letters = cardsOnPlate(plate);
  const total = letters.reduce((sum, card) => sum + amount(card), 0);
  const money = (value: number) => new Intl.NumberFormat(lang === 'es' ? 'es-ES' : 'en-GB', {
    style: 'currency', currency: 'EUR', maximumFractionDigits: 0,
  }).format(value);
  return <div className="hf-plate-body hf-scholarships">
    <p className="hf-scholarship-total" data-list-line>
      <span>{tx(bi(`${letters.length} becas de posgrado`, `${letters.length} postgraduate scholarships`), lang)}</span>
      <strong>{money(total)}</strong>
    </p>
    <div className="hf-letters">
      {letters.map((card) => {
        const award = AWARDS[card.id];
        return <article key={card.id} className="hf-letter" data-board-card={card.id} data-list-line>
          {award && <img className="hf-letter-logo" src={award.logo} alt={tx(card.title, lang)} />}
          <strong>{money(amount(card))}</strong>
          <h4><ReadTitle slug={card.open} onRead={onRead}>{tx(card.title, lang)}</ReadTitle></h4>
          <p className="hf-letter-programme">{award ? tx(award.programme, lang) : tx(card.label, lang)}</p>
          <p>{award ? tx(award.line, lang) : tx(card.blurb, lang)}</p>
          <p className="hf-entry-meta">{award?.year ?? tx(card.note, lang)}</p>
        </article>;
      })}
    </div>
  </div>;
}

/** The episode's waveform: a fixed pattern, drawn once, so the sleeve looks
 *  the same on every visit. The playhead stands a little past halfway. */
const WAVE = Array.from({ length: 87 }, (_, i) => {
  const envelope = 0.35 + 0.65 * Math.abs(Math.sin(i / 5.5) * Math.cos(i / 14.5));
  const grain = (Math.sin(i * 12.9898) * 43758.5453) % 1;
  return 2 + Math.abs(grain) * 17 * envelope;
});
const PLAYHEAD = 50;

/** C4 · The podcast as a record: the sleeve with the vinyl slipping out of
 *  it, the episode's waveform, and two numbers. */
function PodcastSleeve({ card, spotify, photo, lang, onRead }: {
  card: Card; spotify: Card; photo: { url: string; alt?: string } | undefined; lang: Lang; onRead: FaceProps['onRead'];
}) {
  const track = spotify.spotifyUrl?.replace(/^spotify:track:(\w+)$/, 'https://open.spotify.com/track/$1');
  const [listens, stars] = Array.isArray(card.footer) ? card.footer.map((value) => tx(value, lang)) : [];
  return <div className="hf-plate-body hf-spotlight hf-sleeve">
    <article data-board-card={card.id}>
      <div className="hf-record" data-list-line>
        {photo && <>
          <span className="hf-record-disc" aria-hidden="true"><i /></span>
          <img className="hf-record-cover" src={photo.url} alt={photo.alt || tx(card.title, lang)} decoding="async" />
        </>}
        <div className="hf-record-copy">
          <p className="hf-record-kicker">{tx(bi('Filosofía · Tecnología', 'Philosophy · Technology'), lang)}</p>
          <h3><ReadTitle slug={card.open} onRead={onRead}>{tx(card.title, lang)}</ReadTitle></h3>
          <p className="hf-spotlight-blurb">{tx(card.blurb, lang)}</p>
        </div>
      </div>
      <div className="hf-wave" data-list-line style={{ '--playhead': `${((PLAYHEAD * 2 - .55 + 1) / 175) * 100}%` } as CSSProperties}>
        <svg viewBox="-1 -3 175 26" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 11H173" stroke={TINT.line} strokeWidth=".3" />
          {WAVE.map((h, i) => <rect key={i} x={i * 2} y={11 - h / 2} width=".9" height={h} fill={i < PLAYHEAD ? INK.blue : TINT.blueSoft} />)}
        </svg>
        {/* The playhead sits outside the stretched drawing, so its knob stays round. */}
        <i className="hf-playhead" aria-hidden="true" />
      </div>
      {listens && <dl className="hf-metrics hf-podcast-metrics" data-list-line>
        <div><dt>{tx(bi('escuchas por episodio', 'listens per episode'), lang)}</dt><dd>{listens.split('/')[0].trim()}</dd></div>
        <div><dt>{tx(bi('la nota de quienes lo escucharon', 'what listeners gave it'), lang)}</dt><dd className="hf-stars">{stars}</dd></div>
      </dl>}
    </article>
    {track && <a className="hf-track" href={track} target="_blank" rel="noreferrer" data-nodrag
      data-board-card={spotify.id} data-list-line>
      <PodcastMark size={9} /> {tx(bi('Escuchar la pista en Spotify', 'Listen to the track on Spotify'), lang)}
      <Arrow size={6} />
    </a>}
  </div>;
}

export function SpotlightPlate({ plate, lang, onRead }: PlateProps) {
  const [card, spotify] = cardsOnPlate(plate);
  const entry = card.open && entryBySlug(card.open);
  const image = entry && entry.blocks.find(({ type }) => type === 'image');
  const original = image && photoOf(image, lang);
  if (spotify) {
    const cover = original ? { ...original, url: imageSource(original.url, 'large') } : undefined;
    return <PodcastSleeve card={card} spotify={spotify} photo={cover} lang={lang} onRead={onRead} />;
  }
  const photo = original && { ...original, url: imageSource(original.url, 'small') };
  return <div className="hf-plate-body hf-spotlight hf-market">
    <article data-board-card={card.id}>
      <div data-list-line>
        <h3><ReadTitle slug={card.open} onRead={onRead}>{tx(card.title, lang)}</ReadTitle></h3>
        <p className="hf-spotlight-blurb">{tx(card.blurb, lang)}</p>
      </div>
      {card.grid && <dl className="hf-metrics" data-list-line>
        {card.grid.map(([value, label], i) => <div key={i}><dt>{tx(label, lang)}</dt><dd>{tx(value, lang)}</dd></div>)}
      </dl>}
      {photo && <div className="hf-photo-row hf-market-band" style={{ '--n': 2 } as CSSProperties} data-list-line>
        <figure><span className="hf-photo-frame hf-photo-frame--logo"><img src={photo.url} alt={photo.alt || tx(card.title, lang)} /></span>
          <figcaption>{tx(card.title, lang)}</figcaption></figure>
        <figure><span className="hf-photo-frame"><img src={`${import.meta.env.BASE_URL}hoja/img/frulogy-avocado-s.jpg`} alt="" loading="lazy" decoding="async" /></span>
          <figcaption>{tx(bi('Aguacate hass', 'Hass avocado'), lang)}</figcaption></figure>
      </div>}
    </article>
  </div>;
}

export function LanguagesPlate({ plate, lang, onRead }: PlateProps) {
  const [card] = cardsOnPlate(plate);
  return <div className="hf-plate-body hf-languages" data-board-card={card.id}>
    <h3><ReadTitle slug={card.open} onRead={onRead}>{tx(card.title, lang)}</ReadTitle></h3>
    <ul>
      {card.langs?.map(([code, level, marks], index) => <li key={index}>
        <code>{tx(code, lang)}</code><span>{tx(level, lang)}</span>
        <span className="hf-language-marks" aria-hidden="true">
          {Array.from({ length: 5 }, (_, i) => <i key={i} data-filled={i < marks || undefined} />)}
        </span>
      </li>)}
    </ul>
    <p>{tx(card.note, lang)}</p>
  </div>;
}

function InkStrip({ lang }: { lang: Lang }) {
  return <div className="hf-ink-strip" aria-label={tx(bi('Tira de control de impresión', 'Print control strip'), lang)}>
    {[
      [bi('Marino', 'Navy'), INK.navy],
      [bi('Ultramar', 'Ultramarine'), INK.blue],
      [bi('Lima', 'Lime'), INK.lime],
      [bi('Sobreimpresión', 'Overprint'), null],
    ].map(([label, ink], index) => <div key={index}>
      <span>{tx(label, lang)}</span>
      <div>{[100, 60, 30, 12].map((tint) => <span key={tint}>
        <i style={{ backgroundColor: typeof ink === 'string' ? ink : INK.lime, opacity: tint / 100 }}>
          {ink === null && <b />}
        </i>
        <code>{tint}</code>
      </span>)}</div>
    </div>)}
  </div>;
}

/** D4 · An airmail envelope addressed to him: the email as the address,
 *  the other ways to reach him under it, a "par avion" stamp with a paper
 *  plane folded from the sheet, and the last page's postmark. */
function Envelope({ card, lang }: { card: Card; lang: Lang }) {
  const [[mailLabel, mail], ...others] = card.links ?? [];
  return <div className="hf-envelope" data-board-card={card.id}>
    <svg className="hf-envelope-flap" viewBox="0 0 100 50" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0 0 50 27 100 0" />
    </svg>
    <svg className="hf-envelope-stamp" viewBox="0 0 76 92" aria-hidden="true">
      <defs><mask id="hf-perforation"><rect width="76" height="92" fill="#fff" />
        {Array.from({ length: 11 }, (_, i) => 4 + i * 6.8).map((x) => <g key={x} fill="#000">
          <circle cx={x} cy="0" r="2.2" /><circle cx={x} cy="92" r="2.2" /></g>)}
        {Array.from({ length: 13 }, (_, i) => 4 + i * 7).map((y) => <g key={y} fill="#000">
          <circle cx="0" cy={y} r="2.2" /><circle cx="76" cy={y} r="2.2" /></g>)}
      </mask></defs>
      <rect width="76" height="92" fill={SHEET_PAPER} mask="url(#hf-perforation)" />
      <rect x="6" y="6" width="64" height="80" fill={INK.lime} />
      <path d="M14 66c10-2 18-8 24-16" fill="none" stroke={INK.navy} strokeWidth="1.1" strokeDasharray="2.4 2.4" />
      <g stroke={INK.navy} strokeWidth="1.4" strokeLinejoin="round" fill="none">
        <path d="M60 18 22 37l14 5z" fill={SHEET_PAPER} />
        <path d="M60 18 36 42l3 13 6-9z" fill={SHEET_PAPER} />
        <path d="M60 18 45 46l10 5z" fill={SHEET_PAPER} />
      </g>
      <text x="38" y="80" textAnchor="middle" fontFamily="JetBrains Mono, monospace" fontSize="7.2" fontWeight="700" letterSpacing=".6" fill={INK.navy}>PAR AVION</text>
    </svg>
    <svg className="hf-envelope-postmark" viewBox="0 0 150 60" aria-hidden="true">
      <circle cx="30" cy="30" r="24" /><circle cx="30" cy="30" r="18.5" strokeWidth=".6" />
      <text x="30" y="27.5" textAnchor="middle">{tx(bi('ÚLTIMA', 'LAST'), lang)}</text>
      <text x="30" y="37" textAnchor="middle">{tx(bi('PÁGINA', 'PAGE'), lang)}</text>
      <path d="M60 18q8-5 16 0t16 0 16 0 16 0 16 0M60 30q8-5 16 0t16 0 16 0 16 0 16 0M60 42q8-5 16 0t16 0 16 0 16 0 16 0" />
    </svg>
    <div className="hf-envelope-address">
      <p>{tx(bi('Para', 'To'), lang)}</p>
      {mail && <a className="hf-envelope-mail" href={mail} rel="noreferrer" data-nodrag>{tx(mailLabel, lang)}</a>}
      <ul>{others.map(([label, href]) => <li key={href}>
        <a href={href} target="_blank" rel="noreferrer" data-nodrag>{tx(label, lang)}</a></li>)}</ul>
    </div>
  </div>;
}

export function ContactPlate({ plate, lang }: PlateProps) {
  const [card] = cardsOnPlate(plate);
  // Only the ways to reach him: nothing here opens a dossier.
  return <div className="hf-plate-body hf-contact">
    <div className="hf-contact-top">
      <Envelope card={card} lang={lang} />
      <p className="hf-envelope-note">{tx(card.note, lang)}</p>
    </div>
    <section className="hf-colophon">
      <h3>{tx(bi('Colofón', 'Colophon'), lang)}</h3>
      <dl>
        <dt>{tx(bi('Papel', 'Paper'), lang)}</dt><dd><code>A0</code> · 1 m² · {SHEET.grammage} g/m²</dd>
        <dt>{tx(bi('Impresión', 'Print'), lang)}</dt><dd>{tx(bi('Tres tintas, dos caras', 'Three inks, two sides'), lang)}</dd>
        <dt>{tx(bi('Tipos', 'Type'), lang)}</dt><dd>Barlow / Barlow Condensed / JetBrains Mono</dd>
        <dt>{tx(bi('Pliegues', 'Folds'), lang)}</dt>
        <dd><code>A0 → A1 → A2 → A3 → A4</code><br />
          {tx(bi('Mitad inferior, mitad derecha, fila 2, columna B. Siempre por debajo.', 'Lower half, right half, row 2, column B. Each folds underneath.'), lang)}</dd>
      </dl>
      <InkStrip lang={lang} />
    </section>
  </div>;
}

/** B1 · How to read this sheet: the owner's note on the board, then the
 *  six-step manual, drawn like the leaflet in a seat pocket. */
const { navy, lime } = INK;
const GUIDE: { mark: ReactNode; title: Bi; text: Bi }[] = [
  {
    mark: <><rect x="12" y="8" width="28" height="40" /><path d="M40 8h28v40H40" strokeDasharray="3 2" /><path d="M78 28h22m-6-5 6 5-6 5" stroke={navy} /></>,
    title: bi('Una hoja A0, doblada en A4', 'One A0 sheet, folded to A4'),
    text: bi('Cada → la despliega un poco más o te lleva a la página siguiente.', 'Each → unfolds it a little more or takes you to the next page.'),
  },
  {
    mark: <><rect x="30" y="6" width="34" height="48" /><path d="M36 16h22M36 22h16M36 30h22M36 36h12" /><rect x="34" y="27" width="26" height="7" fill={lime} stroke={navy} /><path d="M70 30h20m-6-5 6 5-6 5" stroke={navy} /><rect x="94" y="6" width="18" height="48" stroke={navy} /></>,
    title: bi('Los títulos se abren', 'Titles open'),
    text: bi('Pulsa cualquier título para leer su historia completa en una tira de papel.', 'Press any title to read its full story on a strip of paper.'),
  },
  {
    mark: <><rect x="44" y="6" width="32" height="48" /><rect x="12" y="20" width="22" height="20" stroke={navy} /><circle cx="98" cy="30" r="11" stroke={navy} /><path d="M18 46l6-6m0 0v4m0-4h-4" /></>,
    title: bi('Dos objetos por página', 'Two objects per page'),
    text: bi('Ciencia de bolsillo: púlsalos para acercarlos y jugar.', 'Pocket science: press them to bring them close and play.'),
  },
  {
    mark: <><rect x="14" y="14" width="40" height="30" /><path d="M60 29c10-14 26-14 34 0m0 0-6-1m6 1 1-6" stroke={navy} /><rect x="76" y="34" width="34" height="22" fill={TINT.paperSoft} /></>,
    title: bi('Dale la vuelta', 'Turn it over'),
    text: bi('El reverso es un póster horizontal: viajes, sellos y sus fotos.', 'The back is a landscape poster: travels, stamps and their photographs.'),
  },
  {
    mark: <><rect x="40" y="10" width="40" height="40" fill={navy} /><path d="M48 24h24M48 30h18" stroke={lime} strokeWidth="2" /><path d="M60 2v4M86 30h6M34 30h-6M78 12l4-4M42 12l-4-4" stroke={lime} /></>,
    title: bi('Enciende la luz UV', 'Switch on the UV light'),
    text: bi('Hay notas escritas con tinta invisible. Solo se ven con UV.', 'Some notes are written in invisible ink. Only UV shows them.'),
  },
  {
    mark: <><rect x="22" y="8" width="30" height="42" /><rect x="58" y="8" width="30" height="42" /><path d="M28 18h18M28 24h12M64 18h18M64 24h12" /><path d="M96 20v18m-6-6 6 6 6-6" stroke={navy} /></>,
    title: bi('El CV, siempre a mano', 'The CV, always at hand'),
    text: bi('Arriba a la derecha: dos páginas y el PDF para descargar.', 'Top right: two pages and the PDF to download.'),
  },
];

export function GuidePlate({ lang }: PlateProps) {
  return <div className="hf-plate-body hf-guide">
    <div className="hf-guide-intro" data-list-line>
      <p className="hf-guide-lede">{tx(bi(
        'Este tablón es un recorrido por mi vida, tanto profesional como personal. Es un enfoque diferente a los textos de LinkedIn ultradepurados: aquí prima la transparencia :)',
        'This board is a journey through my life, both professional and personal. It takes a different approach to the ultra-polished LinkedIn posts: here, transparency comes first :)',
      ), lang)}</p>
    </div>
    <ol className="hf-guide-steps">
      {GUIDE.map((step, i) => <li key={step.title.es} data-list-line>
        <svg viewBox="0 0 120 60" aria-hidden="true" fill="none" stroke={INK.blue} strokeWidth="1.3">{step.mark}</svg>
        <h3><code>{String(i + 1).padStart(2, '0')}</code>{tx(step.title, lang)}</h3>
        <p>{tx(step.text, lang)}</p>
      </li>)}
    </ol>
  </div>;
}
