import { createRoot } from 'react-dom/client';
import { createPortal, flushSync } from 'react-dom';
import { cardById, describeEntry, entriesForGroup } from '../content/model';
import { plateOf, type Plate } from '../content/imposition';
import { bi, tx, type Lang } from '../i18n';
import type { RectoFaceId } from '../sheet/ids';
import { ContactLinks, PlateNumber, RunningFoot } from '../faces/Furniture';
import { ownerIdentity } from '../faces/Plates';
import { Curriculum } from '../pictograms';
import { faceGrid } from '../faces/grid';
import './print.css';

const left: RectoFaceId[] = ['B2', 'C1', 'D1'];
const right: RectoFaceId[] = ['D2', 'A3', 'C3', 'D3'];

function CvSection({ face, lang, detailed = false }: { face: RectoFaceId; lang: Lang; detailed?: boolean }) {
  const plate = plateOf(face)!;
  const entries = entriesForGroup(plate.group!);
  return <section className={detailed ? 'hf-cv-section hf-cv-section--detail' : 'hf-cv-section'}>
    <h3>{tx(plate.title, lang)}</h3>
    <ul>
      {entries.map((entry) => {
        const { slug, title, summary, when, where } = describeEntry(entry, lang);
        return <li key={slug} className="hf-cv-entry">
          <strong>{title}</strong>
          {detailed && <p>{summary}</p>}
          <small>{[when, where].filter(Boolean).join(' · ')}</small>
        </li>;
      })}
    </ul>
  </section>;
}

export function Cv({ lang }: { lang: Lang }) {
  const hero = cardById('hero')!;
  const now = cardById('now')!;
  const contact = cardById('contact')!;
  const languages = cardById('langs')!;
  const cvPlate = plateOf('B1') as Plate;
  return <div className="hf-cv" style={faceGrid} lang={lang}>
    <PlateNumber order={2} />
    <header className="hf-cv-head">
      <div>
        <p className="hf-cv-kicker"><Curriculum size={4.5} /><code>B1</code> {tx(bi('Currículum', 'Curriculum vitae'), lang)}</p>
        <h2>{tx(hero.name, lang).replace(/\n/g, ' ')}</h2>
        <p>{ownerIdentity(hero, lang)}</p>
      </div>
      <ContactLinks card={contact} lang={lang} />
    </header>
    <div className="hf-cv-now">
      <p><strong>{tx(now.label, lang)}</strong> {tx(now.currentTitle, lang).replace(/\n/g, ' ')}</p>
      <p><strong>{tx(now.nextLabel, lang)}</strong> {tx(now.nextTitle, lang)} · {tx(now.nextSub, lang)}</p>
    </div>
    <div className="hf-cv-columns">
      <div>
        {left.map((face) => <CvSection key={face} face={face} lang={lang} detailed />)}
        <section className="hf-cv-section">
          <h3>{tx(plateOf('A4')!.title, lang)}</h3>
          <ul className="hf-cv-langs">{languages.langs?.map(([code, level], i) =>
            <li key={i}><code>{tx(code, lang)}</code> {tx(level, lang)}</li>,
          )}</ul>
        </section>
      </div>
      <div>{right.map((face) => <CvSection key={face} face={face} lang={lang} />)}</div>
    </div>
    <RunningFoot plate={cvPlate} lang={lang} />
  </div>;
}

/** A browser print shortcut can print the CV from any part of the sheet. */
export function CvPrint({ lang }: { lang: Lang }) {
  return createPortal(
    <div className="hf-cv-print" inert aria-hidden="true"><Cv lang={lang} /></div>,
    document.body,
  );
}

/** In the workbench, create the same print root for the duration of printing. */
export async function printCv(lang: Lang = document.querySelector<HTMLElement>('.hf-cv')?.lang === 'en' ? 'en' : 'es') {
  if (document.querySelector('.hf-cv-print')) {
    await document.fonts.ready;
    window.print();
    return;
  }
  const container = document.createElement('div');
  container.className = 'hf-cv-print';
  document.body.append(container);
  const root = createRoot(container);
  flushSync(() => root.render(<Cv lang={lang} />));
  function cleanup() {
    root.unmount();
    container.remove();
    window.removeEventListener('afterprint', cleanup);
  }
  window.addEventListener('afterprint', cleanup, { once: true });
  try {
    await document.fonts.ready;
    window.print();
  } catch (error) {
    cleanup();
    throw error;
  }
}
