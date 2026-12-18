import { useState } from 'react';
import { plateOf } from '../../content/imposition';
import {
  cardsOnPlate, describeEntry, entriesForGroup, entryBySlug, imageSource, marginalia, photoOf,
} from '../../content/model';
import { bi, tx, type Lang } from '../../i18n';
import { CabinetGlyph } from '../../pictograms/Specimens';
import type { RectoFaceId } from '../../sheet/ids';
import type { Light } from '../../table/types';
import { ArrowUpRight, ChevronRight, CopyIcon, UvIcon } from '../icons';
import { entryThumbnail, formatSocialLabel } from '../navigation';

export type MoreTabProps = {
  lang: Lang;
  light: Light;
  onRead: (face: RectoFaceId, slug: string) => void;
  onOpenCv: () => void;
  onToggleUv: () => void;
};

export function MoreTab({ lang, light, onRead, onOpenCv, onToggleUv }: MoreTabProps) {
  const [copied, setCopied] = useState(false);

  // Podcast (C4)
  const [podCard, spotifyCard] = cardsOnPlate(plateOf('C4')!);
  const podEntry = podCard?.open ? entryBySlug(podCard.open) : undefined;
  const podImg = podEntry?.blocks.find((b) => b.type === 'image');
  const podOriginal = podImg && photoOf(podImg, lang);
  const podCover = podOriginal ? { ...podOriginal, url: imageSource(podOriginal.url, 'small') } : undefined;
  const spotifyUrl = spotifyCard?.spotifyUrl?.replace(/^spotify:track:(\w+)$/, 'https://open.spotify.com/track/$1');
  const [listens, stars] = Array.isArray(podCard?.footer) ? podCard.footer.map((v) => tx(v, lang)) : [];

  // Off the CV (B4) & Volunteering (C3)
  const cabinet = entriesForGroup('random').map((e) => describeEntry(e, lang));
  const volunteering = entriesForGroup('vol').map((e) => describeEntry(e, lang));

  // Contact (D4)
  const [contactCard] = cardsOnPlate(plateOf('D4')!);
  const [[mailLabel, mailHref], ...others] = contactCard?.links ?? [];
  const mailText = mailLabel ? tx(mailLabel, lang) : '';

  const copyMail = () => {
    if (!mailText) return;
    void navigator.clipboard?.writeText(mailText).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }, () => undefined);
  };

  return (
    <div className="ma-stack">
      {/* Podcast media card (C4) */}
      {podCard && (
        <section className="ma-card ma-podcast-card">
          <div className="ma-podcast-top">
            {podCover && (
              <img className="ma-podcast-art" src={podCover.url} alt={podCover.alt || tx(podCard.title, lang)} decoding="async" />
            )}
            <div className="ma-podcast-meta">
              <span className="ma-inline-tag ma-inline-tag--muted">
                {tx(bi('Podcast · Filosofía y Tecnología', 'Podcast · Philosophy & Tech'), lang)}
              </span>
              <h2>{tx(podCard.title, lang).replace(/\n/g, ' ')}</h2>
            </div>
          </div>

          <p className="ma-spotlight-blurb">{tx(podCard.blurb, lang)}</p>

          {listens && (
            <dl className="ma-metrics-2x2 ma-metrics-2x2--pair">
              <div className="ma-metric-cell">
                <dd>{listens.split('/')[0].trim()}</dd>
                <dt>{tx(bi('escuchas / episodio', 'listens / episode'), lang)}</dt>
              </div>
              <div className="ma-metric-cell">
                <dd className="ma-stars">{stars}</dd>
                <dt>{tx(bi('valoración', 'rating'), lang)}</dt>
              </div>
            </dl>
          )}

          <div className="ma-grid-2">
            {spotifyUrl && (
              <a className="ma-btn ma-btn--primary" href={spotifyUrl} target="_blank" rel="noreferrer">
                <span>Spotify</span>
                <ArrowUpRight size={14} />
              </a>
            )}
            {podCard.open && (
              <button
                type="button"
                className="ma-btn ma-btn--secondary"
                onClick={() => onRead('C4', podCard.open!)}
              >
                <span>{tx(bi('La historia', 'The story'), lang)}</span>
                <ChevronRight size={15} />
              </button>
            )}
          </div>
        </section>
      )}

      {/* Fuera del CV (B4 — 5 uniform native rows) */}
      <section className="ma-section">
        <div className="ma-section-head">
          <h2>{tx(bi('Fuera del CV', 'Off the CV'), lang)}</h2>
          <code className="ma-count">{cabinet.length}</code>
        </div>
        <div className="ma-card ma-list-card">
          {cabinet.map((entry) => {
            const thumb = entryThumbnail(entry, lang);
            return (
              <button
                key={entry.slug}
                type="button"
                className="ma-list-row"
                onClick={() => onRead('B4', entry.slug)}
              >
                <span className="ma-row-thumb ma-row-thumb--glyph">
                  {thumb ? (
                    <>
                      <img src={thumb.url} alt={thumb.alt} loading="lazy" decoding="async" />
                      <span className="ma-glyph-corner" aria-hidden="true">
                        <CabinetGlyph slug={entry.slug} />
                      </span>
                    </>
                  ) : (
                    <span className="ma-glyph-full" aria-hidden="true">
                      <CabinetGlyph slug={entry.slug} />
                    </span>
                  )}
                </span>
                <span className="ma-row-copy">
                  <strong>{entry.title}</strong>
                  {entry.summary && <span className="ma-row-summary">{entry.summary}</span>}
                </span>
                <ChevronRight />
              </button>
            );
          })}
        </div>
      </section>

      {/* Voluntariado (C3 — 6 real-photo cards in symmetric 3x2 grid) */}
      <section className="ma-section">
        <div className="ma-section-head">
          <h2>{tx(bi('Voluntariado', 'Volunteering'), lang)}</h2>
          <code className="ma-count">{volunteering.length}</code>
        </div>
        <div className="ma-grid-2">
          {volunteering.map((entry) => {
            const thumb = entryThumbnail(entry, lang);
            const city = entry.where.split(',')[0].trim();
            return (
              <button
                key={entry.slug}
                type="button"
                className="ma-card ma-media-card"
                onClick={() => onRead('C3', entry.slug)}
              >
                <div className="ma-media-box ma-media-box--photo">
                  {thumb && <img src={thumb.url} alt={thumb.alt} loading="lazy" decoding="async" />}
                  <span className="ma-pill-badge">{entry.when}</span>
                </div>
                <div className="ma-media-body">
                  <span className="ma-media-kicker">{city}</span>
                  <strong className="ma-media-title">{entry.title}</strong>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Contacto y CV (D4) */}
      <section className="ma-section">
        <div className="ma-section-head">
          <h2>{tx(bi('Contacto', 'Contact'), lang)}</h2>
        </div>
        <div className="ma-card ma-contact-card">
          {contactCard?.note && <p className="ma-contact-note">{tx(contactCard.note, lang)}</p>}

          {mailHref && (
            <div className="ma-contact-strip-top">
              <a className="ma-contact-email" href={mailHref}>{mailText}</a>
              <button
                type="button"
                className="ma-pill-action"
                data-done={copied ? '' : undefined}
                onClick={copyMail}
              >
                <CopyIcon done={copied} />
                <span>{copied ? tx(bi('Copiado', 'Copied'), lang) : tx(bi('Copiar', 'Copy'), lang)}</span>
              </button>
            </div>
          )}

          <div className="ma-grid-2">
            {others.map(([label, href]) => (
              <a key={href} className="ma-social-pill" href={href} target="_blank" rel="noreferrer">
                <span>{formatSocialLabel(tx(label, lang), href)}</span>
                <ArrowUpRight size={14} />
              </a>
            ))}
          </div>

          <button type="button" className="ma-btn ma-btn--primary" onClick={onOpenCv}>
            <span>{tx(bi('Abrir currículum (PDF · 2 págs)', 'Open resume (PDF · 2 pages)'), lang)}</span>
            <ChevronRight size={15} />
          </button>
        </div>
      </section>

      {/* UV Mode & invisible-ink marginalia deck (6 notes = symmetric 3x2 grid) */}
      <section className="ma-card ma-uv-card">
        <div className="ma-uv-card-head">
          <div>
            <strong>{tx(bi('Luz ultravioleta', 'Ultraviolet light'), lang)}</strong>
            <p>
              {tx(bi(
                light === 'uv'
                  ? 'Tinta invisible encendida: 6 notas escondidas.'
                  : 'Enciende la lámpara para revelar las 6 notas invisibles.',
                light === 'uv'
                  ? 'Invisible ink on: 6 hidden notes revealed.'
                  : 'Switch on the lamp to reveal the 6 hidden notes.',
              ), lang)}
            </p>
          </div>
          <button
            type="button"
            className="ma-uv-switch"
            aria-pressed={light === 'uv'}
            onClick={onToggleUv}
          >
            <UvIcon on={light === 'uv'} />
            <span>{light === 'uv' ? 'ON' : 'OFF'}</span>
          </button>
        </div>

        {light === 'uv' && (
          <div className="ma-grid-2 ma-uv-grid">
            {marginalia.map((note) => (
              <p key={note.id} className="ma-uv-tile">
                {tx(note.text, lang)}
              </p>
            ))}
          </div>
        )}
      </section>

      <footer className="ma-colophon">
        <code>A0 · 1 m² · 3 {tx(bi('tintas', 'inks'), lang)} · Barlow</code>
      </footer>
    </div>
  );
}
