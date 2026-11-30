import { cardById, cardsOnPlate, entriesForGroup, entryBySlug, imageSource, photoOf, type Card } from '../content/model';
import kareemaLogo from './assets/fundacion-kareema.svg';
import telefonicaLogo from './assets/fundacion-telefonica.svg';
import { plateOf, type Plate } from '../content/imposition';
import { bi, tx, type Bi, type Lang } from '../i18n';
import type { CSSProperties } from 'react';
import { RECTO_FACES, type RectoFaceId } from '../sheet/ids';
import { Cover as CoverMark, Arrow, Podcast as PodcastMark } from '../pictograms';
import { INK, SHEET } from '../tokens';
import { ContactLinks, EntryPhoto, ReadTitle } from './Furniture';
import type { FaceProps } from './types';

type PlateProps = FaceProps & { plate: Plate };

export function ownerIdentity(card: Card, lang: Lang) {
  return card.tags?.map((tag) => tx(tag && typeof tag === 'object' && 'label' in tag ? tag.label : tag, lang)).join(' · ') ?? '';
}

export function CoverPlate({ lang, onGo }: PlateProps) {
  const hero = cardById('hero')!;
  return <div className="hf-cover" data-board-card={hero.id}>
    <div className="hf-cover-mast"><span>{tx(bi('Una hoja', 'One sheet'), lang)}</span><CoverMark size={12} /><code>A0 → A4</code></div>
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

export function SpotlightPlate({ plate, lang, onRead }: PlateProps) {
  const [card, spotify] = cardsOnPlate(plate);
  const entry = card.open && entryBySlug(card.open);
  const image = entry && entry.blocks.find(({ type }) => type === 'image');
  const original = image && photoOf(image, lang);
  const photo = original && { ...original, url: imageSource(original.url, 'small') };
  const track = spotify?.spotifyUrl?.replace(/^spotify:track:(\w+)$/, 'https://open.spotify.com/track/$1');
  return <div className={spotify ? "hf-plate-body hf-spotlight hf-sleeve" : "hf-plate-body hf-spotlight hf-market"}>
    <article data-board-card={card.id}>
      <div data-list-line>
        <h3><ReadTitle slug={card.open} onRead={onRead}>{tx(card.title, lang)}</ReadTitle></h3>
        <p className="hf-spotlight-blurb">{tx(card.blurb, lang)}</p>
      </div>
      {card.grid && <dl className="hf-metrics" data-list-line>
        {card.grid.map(([value, label], i) => <div key={i}><dt>{tx(label, lang)}</dt><dd>{tx(value, lang)}</dd></div>)}
      </dl>}
      {Array.isArray(card.footer) && <p className="hf-spotlight-meta" data-list-line>
        {card.footer.slice(0, -1).map((value) => tx(value, lang)).join(' · ')}
      </p>}
      {photo && (spotify
        ? <div className="hf-spotlight-photo" data-list-line><EntryPhoto photo={photo} lang={lang} /></div>
        : <div className="hf-photo-row hf-market-band" style={{ '--n': 2 } as CSSProperties} data-list-line>
          <figure><span className="hf-photo-frame hf-photo-frame--logo"><img src={photo.url} alt={photo.alt || tx(card.title, lang)} /></span>
            <figcaption>{tx(card.title, lang)}</figcaption></figure>
          <figure><span className="hf-photo-frame"><img src={`${import.meta.env.BASE_URL}hoja/img/frulogy-avocado-s.jpg`} alt="" loading="lazy" decoding="async" /></span>
            <figcaption>{tx(bi('Aguacate hass', 'Hass avocado'), lang)}</figcaption></figure>
        </div>)}
    </article>
    {track && <a className="hf-track" href={track} target="_blank" rel="noreferrer" data-nodrag
      data-board-card={spotify.id} data-list-line>
      <PodcastMark size={9} /> {tx(bi('Escuchar la pista en Spotify', 'Listen to the track on Spotify'), lang)}
      <Arrow size={6} />
    </a>}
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

export function ContactPlate({ plate, lang, onRead }: PlateProps) {
  const [card] = cardsOnPlate(plate);
  return <div className="hf-plate-body hf-contact">
    <div data-board-card={card.id}>
      <h3><ReadTitle slug={card.open} onRead={onRead}>{tx(card.title, lang)}</ReadTitle></h3>
      <ContactLinks card={card} lang={lang} />
      <p>{tx(card.note, lang)}</p>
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

/** B1 · At a glance: the sheet's own contents, counted, each a way in. */
export function GlancePlate({ lang, onGo }: PlateProps) {
  const hero = cardById('hero')!;
  const counts: { face: RectoFaceId; value: string; label: Bi }[] = [
    { face: 'B2', value: String(entriesForGroup('work').length), label: bi('trabajos', 'jobs') },
    { face: 'C1', value: String(entriesForGroup('edu').length), label: bi('titulaciones', 'degrees') },
    { face: 'D1', value: String(entriesForGroup('research').length), label: bi('investigaciones', 'research works') },
    { face: 'D2', value: String(entriesForGroup('repos').length), label: bi('proyectos de código', 'code projects') },
    { face: 'C2', value: String(entriesForGroup('lab').length), label: bi('experimentos', 'experiments') },
    { face: 'A3', value: String(entriesForGroup('hack').length), label: bi('competiciones', 'competitions') },
    { face: 'A2', value: '125k', label: bi('euros en becas', 'euros in scholarships') },
    { face: 'D3', value: String(entriesForGroup('experiencias-internacionales').length), label: bi('estancias fuera', 'stays abroad') },
    { face: 'A4', value: '3', label: bi('idiomas', 'languages') },
  ];
  return <div className="hf-glance">
    <div className="hf-cover-mast"><span>{tx(bi('De un vistazo', 'At a glance'), lang)}</span></div>
    {hero.hint && <p className="hf-glance-lede">{tx(hero.hint, lang)}</p>}
    <ol className="hf-glance-grid">
      {counts.map(({ face, value, label }) => <li key={face}>
        <button type="button" data-nodrag onClick={() => onGo(face)}>
          <strong>{value}</strong><span>{tx(label, lang)}</span><code>{face}</code>
        </button>
      </li>)}
    </ol>
  </div>;
}
