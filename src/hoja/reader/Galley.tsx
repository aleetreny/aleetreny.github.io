// Reading is a galley proof: one long strip of paper, set in reading type,
// fed out beside the face it belongs to. It scrolls natively (wheel, trackpad
// inertia, keys, touch); the only ornament is a millimetre rule on its edge
// that shows how much of the strip has been pulled through.

import { useEffect, useId, useLayoutEffect, useRef, type ReactNode } from 'react';
import type { ContentBlock, StoredPortfolioEntry } from '../../types/content';
import { articleSlug, linksForLanguage, linksForLanguageAt, normaliseExternalHref, type TextLink } from '../../lib/rich-text';
import entryBodies from 'virtual:hoja-entries-bodies';
import { describeEntry, entryBySlug, faceForEntry, imageSource, imageSrcSet, photoOf } from '../content/model';
import { bi, tx, type Lang } from '../i18n';
import { COUNTRY_SLUGS, countryBySlug, PLACE_SLUGS, placeMarks, POSTER_SLUGS, stampMarks } from '../poster/landscape';
import { GALLEY_NOTE, GALLEY_STAMP_NOTE } from '../uv/notes';
import './galley.css';
// The UV stamp and closing note on the galley (desktop and phone) are styled
// in graffiti.css; it also keeps the note hidden in daylight.
import '../uv/graffiti.css';

type Read = (slug: string | null) => void;

function DossierLink({ href, children, onRead }: { href: string; children: ReactNode; onRead: Read }) {
  const slug = articleSlug(href);
  if (slug) {
    return entryBySlug(slug) ? <a href={`#/${faceForEntry(slug) ?? 'abierta'}/${slug}`} onClick={(event) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      onRead(slug);
    }}>{children}</a> : <>{children}</>;
  }
  const external = normaliseExternalHref(href);
  return external ? <a href={external} target="_blank" rel="noreferrer">{children}</a> : <>{children}</>;
}

function InlineWords({ text, links, onRead }: { text: string; links: TextLink[]; onRead: Read }) {
  const nodes = links.map(({ start, end, href }, index) => {
    const before = text.slice(links[index - 1]?.end ?? 0, start);
    return <span key={start}>{before}<DossierLink href={href} onRead={onRead}>{text.slice(start, end)}</DossierLink></span>;
  });
  return <>{nodes}{text.slice(links.at(-1)?.end ?? 0)}</>;
}

function localeOf(value: unknown, lang: Lang) {
  if (typeof value === 'string') return 'es';
  const fields = typeof value === 'object' && value !== null ? value as Record<string, unknown> : {};
  return [lang, 'es', ...Object.keys(fields)].find((code) =>
    typeof fields[code] === 'string' && (fields[code] as string).trim(),
  ) ?? lang;
}

const unavailable = bi('Imagen no disponible', 'Image unavailable');

function Block({ block, lang, onRead, lede = false }: { block: ContentBlock; lang: Lang; onRead: Read; lede?: boolean }) {
  const { props } = block;
  const items = Array.isArray(props.items) ? props.items : [];
  switch (block.type) {
    case 'divider':
      return <hr />;
    case 'image': {
      const photo = photoOf(block, lang);
      if (!photo.url) return null;
      return <figure className="hg-figure">
        <img src={imageSource(photo.url, 'large')} srcSet={imageSrcSet(photo.url)} sizes="(max-width: 720px) 94vw, 540px"
          alt={photo.alt || photo.caption} loading="lazy" decoding="async"
          onError={(event) => { event.currentTarget.hidden = true; }} />
        <span className="hg-figure-fallback">{tx(unavailable, lang)}</span>
        {photo.caption && <figcaption>{photo.caption}</figcaption>}
      </figure>;
    }
    case 'list':
      return <ul>{items.map((raw: unknown, i) => {
        const text = tx(raw, lang);
        const links = linksForLanguageAt(props.itemTextLinks, localeOf(raw, lang), i, text.length);
        return <li key={i}><InlineWords text={text} links={links} onRead={onRead} /></li>;
      })}</ul>;
    case 'links':
      return <ul className="hg-links">{items.map((item: unknown, i) => {
        if (!Array.isArray(item) || typeof item[1] !== 'string') return null;
        return <li key={i}><DossierLink href={item[1]} onRead={onRead}>{tx(item[0], lang)}</DossierLink></li>;
      })}</ul>;
    case 'text': {
      const text = tx(props.text, lang);
      if (!text.trim()) return null;
      const links = linksForLanguage(props.textLinks, localeOf(props.text, lang), text.length);
      const leadIn = tx(props.leadIn, lang);
      return <p className={lede ? 'hg-lede' : undefined}>
        {leadIn && <><strong>{leadIn}</strong>{' '}</>}
        <InlineWords text={text} links={links} onRead={onRead} />
      </p>;
    }
    default:
      return null;
  }
}

/** The millimetre rule on the strip's edge (desktop), or a flush horizontal
 *  reading bar under the sticky header on phone. */
function Rule({ strip, horizontal = false }: { strip: React.RefObject<HTMLDivElement | null>; horizontal?: boolean }) {
  const barRef = useRef<HTMLDivElement>(null);
  const knobRef = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const element = strip.current;
    if (!element) return;
    let frame = 0;
    let prevRead = -1;
    let prevTrack = -1;
    const measure = () => {
      frame = 0;
      const length = Math.max(1, element.scrollHeight);
      const read = Math.min(1, (element.scrollTop + element.clientHeight) / length);
      if (horizontal) {
        if (knobRef.current && read !== prevRead) {
          prevRead = read;
          knobRef.current.style.transform = `scaleX(${read.toFixed(4)})`;
        }
        return;
      }
      const bar = barRef.current;
      if (!bar) return;
      const track = Math.max(0, bar.clientHeight - 40);
      if (read === prevRead && track === prevTrack) return;
      prevRead = read;
      prevTrack = track;
      bar.style.setProperty('--read', read.toFixed(4));
      if (knobRef.current) {
        knobRef.current.style.transform = `translate3d(0,${(track * read).toFixed(2)}px,0)`;
      }
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(measure); };
    measure();
    element.addEventListener('scroll', schedule, { passive: true });
    const observer = new ResizeObserver(schedule);
    observer.observe(element);
    if (element.firstElementChild) observer.observe(element.firstElementChild);
    return () => {
      element.removeEventListener('scroll', schedule);
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [horizontal, strip]);
  if (horizontal) {
    return <div className="hg-phone-progress" aria-hidden="true">
      <i ref={knobRef} />
    </div>;
  }
  return <div ref={barRef} className="hg-rule" aria-hidden="true">
    <i ref={knobRef} />
  </div>;
}

export type GalleyProps = {
  slug: string;
  /** The other dossiers printed on the same face, in order, for ← →. */
  siblings: string[];
  /** Face code the dossier belongs to, as a running head (B2, F3…). */
  face: string;
  lang: Lang;
  onRead: Read;
  phone?: boolean;
};

export function Galley({ slug, siblings: rawSiblings, face, lang, onRead, phone = false }: GalleyProps) {
  const entry = entryBySlug(slug);
  const strip = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useEffect(() => {
    strip.current?.scrollTo({ top: 0 });
    strip.current?.focus({ preventScroll: true });
  }, [slug]);
  const poster = !entry && /^(stamp|photo|place|country):/.test(slug);
  if (!entry && !poster) return null;
  const siblings = slug.startsWith('country:') ? COUNTRY_SLUGS : slug.startsWith('place:') ? PLACE_SLUGS
    : rawSiblings.length > 0 ? rawSiblings : poster ? POSTER_SLUGS : rawSiblings;
  const siblingIndex = siblings.indexOf(slug);
  return <aside className="hg-galley" data-phone={phone ? '' : undefined} role={phone ? 'dialog' : undefined}
    aria-modal={phone ? true : undefined} aria-labelledby={titleId}
    onKeyDown={(event) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      event.preventDefault();
      event.stopPropagation();
      onRead(null);
    }}>
    <div className="hg-paper" key={slug}>
      {phone ? (
        <header className="hg-phone-bar">
          <button type="button" className="hg-phone-back" onClick={() => onRead(null)}>
            <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true" fill="none">
              <path d="M12.5 4.5 7 10l5.5 5.5" stroke="currentColor" strokeWidth="1.9" strokeLinecap="square" />
            </svg>
            <span>{tx(bi('Volver', 'Back'), lang)}</span>
          </button>
          <code className="hg-phone-pos">
            {entry ? face : slug.startsWith('country:') ? tx(bi('País', 'Country'), lang) : slug.startsWith('place:') ? tx(bi('Ciudad', 'City'), lang) : tx(bi('Sello', 'Stamp'), lang)}
            {siblingIndex >= 0 ? ` · ${String(siblingIndex + 1).padStart(2, '0')}/${String(siblings.length).padStart(2, '0')}` : ''}
          </code>
          <button type="button" className="hg-phone-x" onClick={() => onRead(null)}
            aria-label={tx(bi('Cerrar la lectura', 'Close reading'), lang)}>
            <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
              <path d="M3 3l10 10M13 3 3 13" stroke="currentColor" strokeWidth="1.6" />
            </svg>
          </button>
          <Rule strip={strip} horizontal />
        </header>
      ) : (
        <Rule strip={strip} />
      )}
      <div className="hg-strip" ref={strip} tabIndex={-1} data-native-scroll>
        {entry
          ? <Proof entry={entry} siblings={siblings} face={face} lang={lang} onRead={onRead} titleId={titleId} />
          : slug.startsWith('country:') ? <CountryProof slug={slug} siblings={siblings} lang={lang} onRead={onRead} titleId={titleId} />
          : <PosterProof slug={slug} siblings={siblings} lang={lang} onRead={onRead} titleId={titleId} />}
      </div>
      {!phone && (
        <button type="button" className="hg-close" onClick={() => onRead(null)}
          aria-label={tx(bi('Cerrar la lectura', 'Close reading'), lang)}>
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M3 3l10 10M13 3 3 13" stroke="currentColor" strokeWidth="1.5" /></svg>
        </button>
      )}
    </div>
  </aside>;
}

function Proof({ entry, siblings, face, lang, onRead, titleId }: {
  entry: StoredPortfolioEntry; siblings: string[]; face: string; lang: Lang; onRead: Read; titleId: string;
}) {
  const { title, kicker, when, where, blocks } = describeEntry(entry, lang, entryBodies[entry.slug]);
  const index = siblings.indexOf(entry.slug);
  const lede = blocks.find(({ type, props }) => type === 'text' && tx(props.text, lang).trim());
  const before = index > 0 ? entryBySlug(siblings[index - 1]) : undefined;
  const after = index >= 0 && index < siblings.length - 1 ? entryBySlug(siblings[index + 1]) : undefined;
  return <article className="hg-proof" lang={lang}>
    <header className="hg-head">
      <p className="hg-kicker">
        <code>{face}{index >= 0 ? ` · ${String(index + 1).padStart(2, '0')}/${String(siblings.length).padStart(2, '0')}` : ''}</code>
        {kicker && <span>{kicker}</span>}
      </p>
      <h2 id={titleId}>{title}</h2>
      {(when || where) && <p className="hg-meta">{when && <span>{when}</span>}{where && <span>{where}</span>}</p>}
    </header>
    <div className="hg-body">
      {lede && <Block block={lede} lang={lang} onRead={onRead} lede />}
      {blocks.filter((block) => block !== lede).map((block) => <Block key={block.id} block={block} lang={lang} onRead={onRead} />)}
    </div>
    <footer className="hg-foot">
      {before ? <button type="button" onClick={() => onRead(before.slug)}>
        <span>{tx(bi('← Anterior', '← Previous'), lang)}</span><strong>{tx(before.title, lang)}</strong>
      </button> : <span />}
      {after ? <button type="button" className="hg-next" onClick={() => onRead(after.slug)}>
        <span>{tx(bi('Siguiente →', 'Next →'), lang)}</span><strong>{tx(after.title, lang)}</strong>
      </button> : <button type="button" className="hg-next" onClick={() => onRead(null)}>
        <span>{tx(bi('Fin del dossier', 'End of dossier'), lang)}</span><strong>{tx(bi('Volver a la hoja', 'Back to the sheet'), lang)}</strong>
      </button>}
    </footer>
    <p className="hg-uv-note" aria-hidden="true">{tx(GALLEY_NOTE, lang)}</p>
  </article>;
}

/** A stamp from the poster, printed large. */
function PosterProof({ slug, siblings, lang, onRead, titleId }: {
  slug: string; siblings: string[]; lang: Lang; onRead: Read; titleId: string;
}) {
  const mark = stampMarks.find((item) => item.slug === slug);
  const city = placeMarks.find((item) => item.slug === slug);
  const index = siblings.indexOf(slug);
  const step = (by: number) => siblings[(index + by + siblings.length) % siblings.length];
  const nameOf = (other: string) => {
    const place = placeMarks.find((item) => item.slug === other);
    if (place) return tx(place.name, lang);
    const stamp = stampMarks.find((item) => item.slug === other)?.stamp;
    return stamp ? tx(stamp.city, lang) || tx(stamp.place, lang) : '';
  };
  const stamp = mark?.stamp;
  const title = city ? tx(city.name, lang) : stamp ? tx(stamp.city, lang) || tx(stamp.place, lang) : nameOf(slug);
  const url = city ? city.photo : stamp?.assetUrl;
  const note = stamp ? tx(stamp.note, lang) : '';
  return <article className="hg-proof" lang={lang}>
    <header className="hg-head">
      <p className="hg-kicker">
        <code>{city ? city.code : stamp ? `${stamp.code} · ${stamp.year}` : ''}</code>
        <span>{city ? tx(city.country, lang) : tx(bi('Sello de pasaporte', 'Passport stamp'), lang)}</span>
      </p>
      <h2 id={titleId}>{title}</h2>
      {stamp && <p className="hg-meta"><span>{tx(stamp.place, lang)}</span><span>{stamp.year}</span></p>}
    </header>
    <div className="hg-body">
      {url && <figure className="hg-figure">
        <img src={imageSource(url, 'large')} srcSet={imageSrcSet(url)} sizes="(max-width: 720px) 94vw, 540px"
          alt={title} decoding="async" onError={(event) => { event.currentTarget.hidden = true; }} />
        <span className="hg-figure-fallback">{tx(unavailable, lang)}</span>
      </figure>}
      {note && <p className="hg-lede">{note}</p>}
    </div>
    <footer className="hg-foot">
      <button type="button" onClick={() => onRead(step(-1))}>
        <span>{tx(bi('← Anterior', '← Previous'), lang)}</span><strong>{nameOf(step(-1))}</strong>
      </button>
      <button type="button" className="hg-next" onClick={() => onRead(step(1))}>
        <span>{tx(bi('Siguiente →', 'Next →'), lang)}</span><strong>{nameOf(step(1))}</strong>
      </button>
    </footer>
    <p className="hg-uv-note" aria-hidden="true">{tx(GALLEY_STAMP_NOTE, lang)}</p>
  </article>;
}

/** A country from the tier list: every one of its cities, each titled, one
 *  photograph after another in a single article. */
function CountryProof({ slug, siblings, lang, onRead, titleId }: {
  slug: string; siblings: string[]; lang: Lang; onRead: Read; titleId: string;
}) {
  const country = countryBySlug(slug);
  if (!country) return null;
  const index = siblings.indexOf(slug);
  const step = (by: number) => siblings[(index + by + siblings.length) % siblings.length];
  const nameOf = (other: string) => { const item = countryBySlug(other); return item ? tx(item.name, lang) : ''; };
  const title = tx(country.name, lang);
  const count = country.cities.length;
  return <article className="hg-proof" lang={lang}>
    <header className="hg-head">
      <p className="hg-kicker">
        <code>{country.code} · {tx(bi('Tier', 'Tier'), lang)} {country.tier}</code>
        <span>{tx(country.label, lang)}</span>
      </p>
      <h2 id={titleId}>{title}</h2>
      <p className="hg-meta"><span>{count === 1 ? tx(bi('1 lugar', '1 place'), lang) : tx(bi(`${count} lugares`, `${count} places`), lang)}</span></p>
    </header>
    <div className="hg-body">
      {country.cities.map((city) => <section key={city.slug} className="hg-place">
        <h3>{tx(city.name, lang)}</h3>
        <figure className="hg-figure">
          <img src={imageSource(city.photo, 'large')} srcSet={imageSrcSet(city.photo)} sizes="(max-width: 720px) 94vw, 540px"
            alt={tx(city.name, lang)} loading="lazy" decoding="async" onError={(event) => { event.currentTarget.hidden = true; }} />
          <span className="hg-figure-fallback">{tx(unavailable, lang)}</span>
        </figure>
      </section>)}
    </div>
    <footer className="hg-foot">
      <button type="button" onClick={() => onRead(step(-1))}>
        <span>{tx(bi('← Anterior', '← Previous'), lang)}</span><strong>{nameOf(step(-1))}</strong>
      </button>
      <button type="button" className="hg-next" onClick={() => onRead(step(1))}>
        <span>{tx(bi('Siguiente →', 'Next →'), lang)}</span><strong>{nameOf(step(1))}</strong>
      </button>
    </footer>
    <p className="hg-uv-note" aria-hidden="true">{tx(GALLEY_STAMP_NOTE, lang)}</p>
  </article>;
}
