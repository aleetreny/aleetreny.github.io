import { useContext, useId, useLayoutEffect, useRef, useState, type ReactNode, type Ref } from 'react';
import type { ContentBlock, StoredPortfolioEntry } from '../../types/content';
import { articleSlug, normaliseExternalHref, linksForLanguage, linksForLanguageAt, type TextLink } from '../../lib/rich-text';
import { FACE_GRID, mm } from '../tokens';
import { describeEntry, entryBySlug, faceForEntry, photoOf } from '../content/model';
import type { FaceProps } from '../faces/types';
import type { RectoFaceId } from '../sheet/ids';
import { EntryPhoto, Locator } from '../faces/Furniture';
import { bi, tx, type Lang } from '../i18n';
import { NativeReading, Scroller } from './Scroller';
import './reader.css';

type BlockProps = Pick<FaceProps, 'lang' | 'onRead'>;
type LinkProps = { href: string; children: ReactNode; onRead: FaceProps['onRead'] };

function DossierLink({ href, children, onRead }: LinkProps) {
  const slug = articleSlug(href);
  if (slug) {
    const target = faceForEntry(slug);
    return target ? <a href={`#/${target}/${slug}`} data-nodrag onClick={(event) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      onRead(slug);
    }}>{children}</a> : <>{children}</>;
  }
  const external = normaliseExternalHref(href);
  return external ? <a href={external} target="_blank" rel="noreferrer" data-nodrag>{children}</a> : <>{children}</>;
}

function InlineWords({ text, links, onRead }: { text: string; links: TextLink[]; onRead: FaceProps['onRead'] }) {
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
    typeof fields[code] === 'string' && fields[code].trim(),
  ) ?? lang;
}

function ReaderBlock({ block, lang, onRead, lede = false }: BlockProps & { block: ContentBlock; lede?: boolean }) {
  const { props } = block;
  const items = Array.isArray(props.items) ? props.items : [];
  switch (block.type) {
    case 'divider':
      return <hr data-ink-line />;
    case 'image': {
      const photo = photoOf(block, lang);
      return photo.url ? <div data-ink-line><EntryPhoto photo={photo} lang={lang} /></div> : null;
    }
    case 'list':
      return <ul>{items.map((raw: unknown, i) => {
        const text = tx(raw, lang);
        const links = linksForLanguageAt(props.itemTextLinks, localeOf(raw, lang), i, text.length);
        return <li key={i} data-ink-line data-ink-prose><span className="hf-prose-text"><InlineWords text={text} links={links} onRead={onRead} /></span></li>;
      })}</ul>;
    case 'links':
      return <ul className="hf-dossier-links">{items.map((item: unknown, i) => {
        if (!Array.isArray(item) || typeof item[1] !== 'string') return null;
        return <li key={i} data-ink-line><DossierLink href={item[1]} onRead={onRead}>{tx(item[0], lang)}</DossierLink></li>;
      })}</ul>;
    case 'text': {
      const text = tx(props.text, lang);
      const links = linksForLanguage(props.textLinks, localeOf(props.text, lang), text.length);
      return <p className={lede ? "hf-lede" : undefined} data-ink-line data-ink-prose><span className="hf-prose-text"><InlineWords text={text} links={links} onRead={onRead} /></span></p>;
    }
    default:
      return null;
  }
}

function Step({ slug, lang, forward, onRead }: BlockProps & { slug?: string; forward: boolean }) {
  const target = slug && entryBySlug(slug);
  if (!target) return null;
  return <button data-nodrag type="button" onClick={() => onRead(target.slug)}>
    <span>{forward ? tx(bi('Siguiente →', 'Next →'), lang) : tx(bi('← Anterior', '← Previous'), lang)}</span>
    <strong>{tx(target.title, lang)}</strong>
  </button>;
}

export function Dossier({
  entry, lang, entries, face, onRead, open, region,
}: BlockProps & {
  entry: StoredPortfolioEntry; entries: string[]; face: RectoFaceId; open: boolean; region: Ref<HTMLElement>;
}) {
  const titleId = useId();
  const native = useContext(NativeReading);
  const { title, kicker, when, where, blocks } = describeEntry(entry, lang);
  const index = entries.indexOf(entry.slug);
  const lede = blocks.find(({ type }) => type === 'text');
  const body = useRef<HTMLDivElement>(null);
  const baseline = FACE_GRID.baseline;
  const [height, setHeight] = useState(baseline * 41);
  useLayoutEffect(() => {
    const element = body.current;
    if (!element || native) return;
    const observer = new ResizeObserver(() => {
      setHeight(Math.floor(element.clientHeight / mm(baseline)) * baseline);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [baseline, native]);
  return <article className="hf-dossier" ref={region} tabIndex={-1} aria-labelledby={titleId}
    inert={!open} onKeyDown={(event) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      event.stopPropagation();
      event.preventDefault();
      onRead(null);
    }}>
    <header className="hf-dossier-head">
      <div className="hf-dossier-kicker" data-ink-line>
        <code>{face} / {String(index + 1).padStart(2, '0')}</code>
        <span>{kicker}</span>
        <Locator face={face} />
      </div>
      <h2 id={titleId}><span data-dossier-title>{title}</span></h2>
      {(when || where) && <p className="hf-dossier-meta" data-ink-line><span>{when}</span><span>{where}</span></p>}
    </header>
    <div className="hf-dossier-body" ref={body}>
      <Scroller key={entry.slug} height={height} lang={lang} native={native}>
        {lede && <ReaderBlock block={lede} lang={lang} onRead={onRead} lede />}
        {blocks.filter((block) => block !== lede).map((block) =>
          <ReaderBlock key={block.id} block={block} lang={lang} onRead={onRead} />,
        )}
        <div className="hf-dossier-end" data-ink-line role="img" aria-label={tx(bi('Fin del dossier', 'End of dossier'), lang)}>
          <span aria-hidden="true" />
        </div>
      </Scroller>
    </div>
    <footer className="hf-dossier-nav" data-ink-line>
      <nav aria-label={tx(bi('Dossieres de este panel', 'Dossiers on this panel'), lang)}>
        <Step slug={entries[index - 1]} lang={lang} forward={false} onRead={onRead} />
        <Step slug={entries[index + 1]} lang={lang} forward onRead={onRead} />
      </nav>
      <button type="button" data-nodrag onClick={() => onRead(null)}>{tx(bi('Cerrar', 'Close'), lang)} <span aria-hidden="true">×</span></button>
    </footer>
  </article>;
}
