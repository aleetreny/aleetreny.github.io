import type { ReactNode } from 'react';
import { cardById, cardsOnPlate, describeEntry, entriesForGroup, entryBySlug, photoOf, type Card } from '../content/model';
import { plateOf, type Plate } from '../content/imposition';
import { bi, tx, type Lang } from '../i18n';
import { RECTO_FACES } from '../sheet/ids';
import { Cover as CoverMark, Arrow, Podcast as PodcastMark } from '../pictograms';
import { INK, SHEET } from '../tokens';
import { ContactLinks, EntryPhoto } from './Furniture';
import type { FaceProps } from './types';

type PlateProps = FaceProps & { plate: Plate };

export function ownerIdentity(card: Card, lang: Lang) {
  return card.tags?.map((tag) => tx(tag && typeof tag === 'object' && 'label' in tag ? tag.label : tag, lang)).join(' · ') ?? '';
}

function ReadTitle({ slug, children, onRead }: {
  slug: string | undefined; children: ReactNode; onRead: FaceProps['onRead'];
}) {
  return slug
    ? <button className="hf-read-title" type="button" data-nodrag onClick={() => onRead(slug)}>
        <span data-read-title={slug}>{children}</span>
      </button>
    : <span>{children}</span>;
}

function PairLink({ pair, lang }: { pair: [unknown, string]; lang: Lang }) {
  return <a href={pair[1]} target="_blank" rel="noreferrer" data-nodrag>{tx(pair[0], lang)}</a>;
}

export function CoverPlate({ lang, onGo }: PlateProps) {
  const hero = cardById('hero')!;
  const now = cardById('now')!;
  return <div className="hf-cover" data-board-card={hero.id}>
    <div className="hf-cover-mast"><span>{tx(bi('Una hoja', 'One sheet'), lang)}</span><CoverMark size={12} /><code>A0 → A4</code></div>
    <h1>{tx(hero.name, lang)}</h1>
    <p className="hf-identity">{ownerIdentity(hero, lang)}</p>
    <button className="hf-cover-now" type="button" data-nodrag onClick={() => onGo('A2')}>
      <span>{tx(now.label, lang)}</span> {tx(now.currentTitle, lang).replace(/\n/g, ' ')} <Arrow size={4.5} ink={INK.navy} />
    </button>
    <nav className="hf-cover-index" aria-label={tx(bi('Índice de pliegues', 'Fold index'), lang)}>
      <p>{tx(bi('Elige un panel para abrirlo. Pulsa un título para leer su dossier.', 'Choose a panel to unfold to it. Select a title to open its dossier.'), lang)}</p>
      <ol>
        {RECTO_FACES.map((face) => <li key={face}>
          <button type="button" aria-current={face === 'A1' ? 'page' : undefined} data-nodrag onClick={() => onGo(face)}>
            <code>{face}</code><span>{tx(plateOf(face)?.title, lang)}</span>
          </button>
        </li>)}
      </ol>
    </nav>
  </div>;
}

const featuredImages: Partial<Record<Plate['face'], string>> = {
  B2: 'accenture', A3: 'hack-malaga',
};

function SectionPhoto({ plate, lang }: { plate: Plate; lang: Lang }) {
  const featured = featuredImages[plate.face];
  const selected = featured ? entryBySlug(featured) : entriesForGroup(plate.group!).find(
    (entry) => entry.blocks.some(({ type }) => type === 'image'),
  );
  const image = selected?.blocks.find(({ type }) => type === 'image');
  if (!selected || !image) return null;
  const photo = photoOf(image, lang);
  return <div className="hf-section-photo">
    <EntryPhoto photo={{ ...photo, alt: photo.alt || tx(selected.title, lang) }} lang={lang} duotone />
  </div>;
}

export function SectionPlate({ plate, lang, onRead }: PlateProps) {
  const card = cardsOnPlate(plate)[0];
  const group = plate.group!;
  const entries = entriesForGroup(group).map((entry) => describeEntry(entry, lang));
  return <>
    <div className="hf-intro" data-board-card={card.id}>
      <h3>{tx(card.title, lang)}</h3>
      <p>{tx(card.subtitle, lang).trim()}</p>
    </div>
    <div className="hf-plate-body">
      <div className="hf-timetable-label" aria-hidden="true">
        <span>{tx(bi('Cuándo', 'When'), lang)}</span>
        <span>{tx(bi('Dossier', 'Dossier'), lang)}</span>
        <span>{tx(bi('Dónde / ámbito', 'Where / field'), lang)}</span>
      </div>
      <ol className={`hf-timetable${entries.length > 6 ? ' hf-timetable--dense' : ''}`}>
        {entries.map(({ slug, title, summary, when, where }) =>
          <li key={slug} className="hf-row" data-list-line>
            <span className="hf-row-when">{when}</span>
            <div className="hf-row-main">
              <h3><ReadTitle slug={slug} onRead={onRead}>{title}</ReadTitle></h3>
              {summary && <p>{summary}</p>}
            </div>
            <span className="hf-row-where">{where}</span>
          </li>)}
      </ol>
      {card.intro && <p className="hf-drawer-note">{tx(card.intro, lang)}</p>}
      {card.footer && !Array.isArray(card.footer) && <p className="hf-drawer-note">{tx(card.footer, lang)}</p>}
      {(entries.length <= 6 || featuredImages[plate.face]) && <SectionPhoto plate={plate} lang={lang} />}
      {card.footerLink && <p className="hf-drawer-note"><PairLink pair={card.footerLink} lang={lang} /></p>}
    </div>
  </>;
}

export function NowPlate({ plate, lang, onRead }: PlateProps) {
  const [now, ...letters] = cardsOnPlate(plate);
  return <div className="hf-plate-body">
    <div className="hf-dispatches" data-board-card={now.id}>
      {([
        [now.label, now.current, now.currentTitle, now.currentSub],
        [now.nextLabel, now.next, now.nextTitle, now.nextSub],
      ] as const).map(([label, slug, title, sub], index) => <div className="hf-dispatch" key={index} data-list-line>
        <p className={index === 0 ? 'hf-current-label' : undefined}>{tx(label, lang)}</p>
        <h3><ReadTitle slug={slug} onRead={onRead}>{tx(title, lang).replace(/\n/g, ' ')}</ReadTitle></h3>
        <p>{tx(sub, lang)}</p>
      </div>)}
    </div>
    <h3 className="hf-body-label">{tx(bi('Becas de posgrado', 'Postgraduate scholarships'), lang)}</h3>
    <div className="hf-letters">
      {letters.map((card) => <article key={card.id} className="hf-letter" data-board-card={card.id} data-list-line>
        <code>{tx(card.glyph, lang)}</code>
        <h4><ReadTitle slug={card.open} onRead={onRead}>{tx(card.title, lang)}</ReadTitle></h4>
        <strong>{tx(card.barCaption, lang)}</strong>
        <p>{tx(card.label, lang)}</p>
        <p>{tx(card.blurb, lang)}</p>
        {card.note && <p>{tx(card.note, lang)}</p>}
      </article>)}
    </div>
  </div>;
}

export function SpotlightPlate({ plate, lang, onRead }: PlateProps) {
  const [card, spotify] = cardsOnPlate(plate);
  const entry = card.open && entryBySlug(card.open);
  const image = entry && entry.blocks.find(({ type }) => type === 'image');
  const photo = image && photoOf(image, lang);
  const track = spotify?.spotifyUrl?.replace(/^spotify:track:(\w+)$/, 'https://open.spotify.com/track/$1');
  return <div className="hf-plate-body hf-spotlight">
    <article data-board-card={card.id}>
      <div data-list-line>
        <h3><ReadTitle slug={card.open} onRead={onRead}>{tx(card.title, lang).replace(/\n/g, ' ')}</ReadTitle></h3>
        <p className="hf-spotlight-blurb">{tx(card.blurb, lang)}</p>
      </div>
      {card.grid && <dl className="hf-metrics" data-list-line>
        {card.grid.map(([value, label], i) => <div key={i}><dt>{tx(label, lang)}</dt><dd>{tx(value, lang)}</dd></div>)}
      </dl>}
      {Array.isArray(card.footer) && <p className="hf-spotlight-meta" data-list-line>
        {card.footer.slice(0, -1).map((value) => tx(value, lang)).join(' · ')}
      </p>}
      {photo && <div className="hf-spotlight-photo" data-list-line><EntryPhoto photo={photo} lang={lang} duotone /></div>}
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
        <span className="hf-language-marks" aria-hidden="true">{Array.from({ length: 5 }, (_, i) =>
          <i key={i} data-filled={i < marks || undefined} />,
        )}</span>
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

export function ContactPlate({ plate, lang }: PlateProps) {
  const [card] = cardsOnPlate(plate);
  return <div className="hf-plate-body hf-contact">
    <div data-board-card={card.id}>
      <h3>{tx(card.title, lang)}</h3>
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
