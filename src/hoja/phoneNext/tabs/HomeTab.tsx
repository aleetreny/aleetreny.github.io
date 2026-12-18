import { useState } from 'react';
import {
  cardById, describeEntry, entriesForGroup, entryBySlug, marginalia,
} from '../../content/model';
import { ownerIdentity } from '../../faces/awards';
import { COMPETITION_RESULTS } from '../../faces/sectionData';
import { bi, tx, type Lang } from '../../i18n';
import { PhoneSplitFlap } from '../../phone/PhoneSplitFlap';
import { CITIES } from '../../poster/cities';
import type { RectoFaceId } from '../../sheet/ids';
import type { Light } from '../../table/types';
import { ArrowUpRight, ChevronRight, CopyIcon } from '../icons';
import {
  entryMonogram, entryThumbnail, formatSocialLabel, isLogoThumb, type AppLocation,
} from '../navigation';

export type HomeTabProps = {
  lang: Lang;
  light: Light;
  reduced: boolean;
  onRead: (face: RectoFaceId, slug: string) => void;
  onOpenCv: () => void;
  onJump: (target: Partial<AppLocation>) => void;
};

const CITY_COUNT = CITIES.length;
const COUNTRY_COUNT = new Set(CITIES.map((city) => city.code)).size;

const FEATURED_SPEC: readonly {
  slug: string;
  face: RectoFaceId;
  kicker: { es: string; en: string };
  badge?: { es: string; en: string };
}[] = [
  { slug: 'diary', face: 'B3', kicker: bi('Emprendimiento', 'Entrepreneurship') },
  { slug: 'arraigo', face: 'D2', kicker: bi('Proyecto', 'Project') },
  {
    slug: 'le-chonk-mistral-vibe-hackathon',
    face: 'A3',
    kicker: bi('Hackathon', 'Hackathon'),
    badge: COMPETITION_RESULTS['le-chonk-mistral-vibe-hackathon']?.label,
  },
  { slug: 'podcast', face: 'C4', kicker: bi('Podcast', 'Podcast') },
];

export function HomeTab({ lang, light, reduced, onRead, onOpenCv, onJump }: HomeTabProps) {
  const [copied, setCopied] = useState(false);

  const hero = cardById('hero')!;
  const contact = cardById('contact')!;
  const stackedName = tx(hero.name, lang).trim().split(/\s+/).join('\n');
  const portraitSrc = `${import.meta.env.BASE_URL}hoja/img/cover-portrait-s.webp`;

  const siemens = entryBySlug('siemens');
  const ucl = entryBySlug('ucl');
  const siemensDesc = siemens ? describeEntry(siemens, lang) : undefined;
  const uclDesc = ucl ? describeEntry(ucl, lang) : undefined;

  const obraCount =
    entriesForGroup('repos').length +
    entriesForGroup('hack').length +
    entriesForGroup('research').length +
    entriesForGroup('lab').length;

  const featured = FEATURED_SPEC.flatMap((spec) => {
    const raw = entryBySlug(spec.slug);
    if (!raw) return [];
    const entry = describeEntry(raw, lang);
    return [{ ...spec, entry, thumb: entryThumbnail(entry, lang) }];
  });

  const [[mailLabel, mailHref], ...socialLinks] = contact.links ?? [];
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
      {/* Hero identity card */}
      <section className="ma-card ma-hero-card">
        <div className="ma-hero-top">
          <div className="ma-hero-copy">
            <p className="ma-hero-eyebrow">{tx(bi('Carta de presentación', 'Cover letter'), lang)}</p>
            <h1 className="ma-hero-name">{stackedName}</h1>
            <p className="ma-hero-tags">{ownerIdentity(hero, lang)}</p>
          </div>
          <div className="ma-hero-portrait-wrap">
            <img
              className="ma-hero-portrait"
              src={portraitSrc}
              width={640}
              height={640}
              alt={tx(bi('Alejandro Treny Ortega en la playa', 'Alejandro Treny Ortega at the beach'), lang)}
              fetchPriority="high"
              decoding="async"
            />
          </div>
        </div>
        <p className="ma-hero-intro">{tx(hero.intro, lang)}</p>
        <p className="ma-hero-note">
          {tx(bi(
            'Recorrido por mi vida profesional y personal. Aquí prima la transparencia sobre los textos de LinkedIn ultradepurados :)',
            'A tour through my professional and personal life. Transparency comes first here over ultra-polished LinkedIn posts :)',
          ), lang)}
        </p>
      </section>

      {/* Live status pair: Ahora / Siguiente */}
      <section className="ma-grid-2" aria-label={tx(bi('Estado actual', 'Current status'), lang)}>
        <button
          type="button"
          className="ma-card ma-status-tile ma-status-tile--now"
          onClick={() => siemensDesc && onRead('B2', siemensDesc.slug)}
        >
          <span className="ma-status-head">
            <i className="ma-dot ma-dot--lime" aria-hidden="true" />
            <span>{tx(bi('Ahora', 'Now'), lang)}</span>
          </span>
          <strong>Siemens Energy</strong>
          <span className="ma-status-sub">
            {tx(bi('Madrid · Data Scientist', 'Madrid · Data Scientist'), lang)}
          </span>
        </button>

        <button
          type="button"
          className="ma-card ma-status-tile ma-status-tile--next"
          onClick={() => uclDesc && onRead('C1', uclDesc.slug)}
        >
          <span className="ma-status-head">
            <i className="ma-dot ma-dot--blue" aria-hidden="true" />
            <span>{tx(bi('Siguiente', 'Next'), lang)}</span>
          </span>
          <strong>UCL · MSc</strong>
          <span className="ma-status-sub">
            {tx(bi('Londres · Data Science & ML', 'London · Data Science & ML'), lang)}
          </span>
        </button>
      </section>

      {/* Split-flap greetings board */}
      <section className="ma-flap-card" aria-label={tx(bi('Tablero de saludos', 'Greetings board'), lang)}>
        <PhoneSplitFlap lang={lang} light={light} reduced={reduced} />
      </section>

      {/* Quick-explore 2x2 symmetric bento */}
      <section className="ma-section">
        <div className="ma-section-head">
          <h2>{tx(bi('Explorar', 'Explore'), lang)}</h2>
          <span className="ma-section-hint">{tx(bi('Acceso directo', 'Quick jump'), lang)}</span>
        </div>

        <div className="ma-grid-2">
          <button
            type="button"
            className="ma-card ma-bento-tile"
            onClick={() => onJump({ tab: 'perfil', profileFilter: 'scholarships' })}
          >
            <div className="ma-bento-top">
              <span className="ma-bento-label">{tx(bi('Becas', 'Scholarships'), lang)}</span>
              <ChevronRight size={15} />
            </div>
            <strong className="ma-bento-num">€125k</strong>
            <span className="ma-bento-sub">{tx(bi('2 becas posgrado', '2 grad grants'), lang)}</span>
          </button>

          <button
            type="button"
            className="ma-card ma-bento-tile"
            onClick={() => onJump({ tab: 'obra', workCategory: 'projects' })}
          >
            <div className="ma-bento-top">
              <span className="ma-bento-label">{tx(bi('Obra', 'Work'), lang)}</span>
              <ChevronRight size={15} />
            </div>
            <strong className="ma-bento-num">{obraCount}</strong>
            <span className="ma-bento-sub">{tx(bi('Proyectos, papers y lab', 'Projects, papers & lab'), lang)}</span>
          </button>

          <button
            type="button"
            className="ma-card ma-bento-tile"
            onClick={() => onJump({ tab: 'viajes', travelView: 'postcards' })}
          >
            <div className="ma-bento-top">
              <span className="ma-bento-label">{tx(bi('El mundo', 'The world'), lang)}</span>
              <ChevronRight size={15} />
            </div>
            <strong className="ma-bento-num">{CITY_COUNT}</strong>
            <span className="ma-bento-sub">
              {tx(bi(`ciudades · ${COUNTRY_COUNT} países`, `cities · ${COUNTRY_COUNT} countries`), lang)}
            </span>
          </button>

          <button
            type="button"
            className="ma-card ma-bento-tile ma-bento-tile--accent"
            onClick={onOpenCv}
          >
            <div className="ma-bento-top">
              <span className="ma-bento-label">{tx(bi('Currículum', 'Resume'), lang)}</span>
              <ChevronRight size={15} />
            </div>
            <strong className="ma-bento-num">PDF</strong>
            <span className="ma-bento-sub">{tx(bi('2 páginas · A4', '2 pages · A4'), lang)}</span>
          </button>
        </div>
      </section>

      {/* Featured 2x2 visual highlights */}
      <section className="ma-section">
        <div className="ma-section-head">
          <h2>{tx(bi('Destacados', 'Highlights'), lang)}</h2>
          <button
            type="button"
            className="ma-link-btn"
            onClick={() => onJump({ tab: 'obra', workCategory: 'projects' })}
          >
            {tx(bi('Ver todo', 'See all'), lang)}
          </button>
        </div>

        <div className="ma-grid-2">
          {featured.map(({ face, kicker, badge, entry, thumb }) => (
            <button
              key={entry.slug}
              type="button"
              className="ma-card ma-media-card"
              onClick={() => onRead(face, entry.slug)}
            >
              <div className={`ma-media-box${isLogoThumb(entry.slug) ? ' ma-media-box--logo' : ''}`}>
                {thumb ? (
                  <img src={thumb.url} alt={thumb.alt} loading="lazy" decoding="async" />
                ) : (
                  <span className="ma-media-mono">{entryMonogram(entry.title)}</span>
                )}
                {badge && (
                  <span className="ma-pill-badge ma-pill-badge--lime">
                    {tx(badge, lang).split('·')[0].trim()}
                  </span>
                )}
              </div>
              <div className="ma-media-body">
                <span className="ma-media-kicker">{tx(kicker, lang)}</span>
                <strong className="ma-media-title">{entry.title}</strong>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Compact direct contact strip */}
      <section className="ma-card ma-contact-strip">
        <div className="ma-contact-strip-top">
          <div className="ma-contact-strip-copy">
            <span className="ma-contact-strip-label">{tx(bi('Contacto directo', 'Direct contact'), lang)}</span>
            {mailHref && <a className="ma-contact-email" href={mailHref}>{mailText}</a>}
          </div>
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
        <div className="ma-grid-2 ma-social-row">
          {socialLinks.map(([label, href]) => (
            <a key={href} className="ma-social-pill" href={href} target="_blank" rel="noreferrer">
              <span>{formatSocialLabel(tx(label, lang), href)}</span>
              <ArrowUpRight size={14} />
            </a>
          ))}
        </div>
      </section>

      {light === 'uv' && marginalia[0] && (
        <p className="ma-uv-note">
          <code>UV</code>
          <span>{tx(marginalia[0].text, lang)}</span>
        </p>
      )}
    </div>
  );
}
