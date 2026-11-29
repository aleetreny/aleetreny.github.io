import { useEffect, useState } from 'react';
import { RECTO_FACE_DEFS } from '../faces/registry';
import { RECTO_FACES, type RectoFaceId } from '../sheet/ids';
import { bi, tx, type Lang } from '../i18n';
import { describeEntry, faceForEntry, publishedEntries } from '../content/model';
import { DOODLES, SECTION_MARKS } from '../pictograms';
import { INK, MM, mm, SHEET } from '../tokens';
import { printCv } from '../cv';
import './faces-lab.css';

export const title = 'Recto · Caras, lectura y CV';

type View = 'atlas' | 'crease' | 'single' | 'pictograms';
const views = {
  atlas: bi('Imposición', 'Imposition'),
  crease: bi('Pliegues a testa', 'Abutted creases'),
  single: bi('Una cara', 'Single face'),
  pictograms: bi('Pictogramas', 'Pictograms'),
};

const doodleNames = {
  arrow: bi('Flecha', 'Arrow'), coffee: bi('Café', 'Coffee'), spiral: bi('Espiral', 'Spiral'),
  bulb: bi('Bombilla', 'Bulb'), star: bi('Estrella', 'Star'), wave: bi('Onda', 'Wave'),
  leaf: bi('Hoja', 'Leaf'), bracket: bi('Corchete', 'Bracket'), circle: bi('Círculo', 'Circle'),
  cross: bi('Cruz', 'Cross'), die: bi('Dado', 'Die'),
};

function Specimen({ lang }: { lang: Lang }) {
  return <section className="hf-specimen" aria-label={tx(views.pictograms, lang)}>
    {RECTO_FACES.map((face) => {
      const Symbol = SECTION_MARKS[face];
      return <div key={face}><Symbol size={12} /><strong>{tx(RECTO_FACE_DEFS[face].title, lang)}</strong><code>{face}</code></div>;
    })}
    {(Object.keys(DOODLES) as Array<keyof typeof DOODLES>).map((kind) => {
      const Symbol = DOODLES[kind];
      return <div key={kind}><Symbol size={12} ink={INK.navy} /><strong>{tx(doodleNames[kind], lang)}</strong></div>;
    })}
  </section>;
}

const query = new URLSearchParams(window.location.search);
const initialFace = RECTO_FACES.find((id) => id === query.get('face')) ?? 'A1';
const initialRead = query.get('read');
// At world scale a screenshot at DPR 2.5 records exactly 10 px/mm.
const proofScale = query.get('scale') === 'world';
const initialView = (Object.keys(views) as View[]).find((key) => key === query.get('view')) ?? 'atlas';

export default function FacesLab() {
  const [face, setFace] = useState(initialRead ? faceForEntry(initialRead) ?? initialFace : initialFace);
  const [view, setView] = useState<View>(initialRead ? 'single' : initialView);
  const [reading, setReading] = useState<string | null>(initialRead);
  const [lang, setLang] = useState<Lang>(query.get('lang') === 'en' ? 'en' : 'es');
  const [uv, setUv] = useState(query.has('uv'));
  const [width, setWidth] = useState(window.innerWidth);
  useEffect(() => {
    const resize = () => setWidth(window.innerWidth);
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, []);

  function go(id: RectoFaceId) {
    setFace(id);
    setReading(null);
    setView('single');
  }
  function read(slug: string | null, origin?: RectoFaceId) {
    const destination = slug && origin && RECTO_FACE_DEFS[origin].entries.includes(slug)
      ? origin : slug && faceForEntry(slug);
    if (destination) {
      setFace(destination);
      setView('single');
    }
    setReading(slug);
  }

  const single = view === 'single';
  const gap = view === 'atlas' ? mm(3) : 0;
  const gridSide = single ? 1 : SHEET.cols;
  const worldWidth = gridSide * mm(SHEET.faceW) + (gridSide - 1) * gap;
  const worldHeight = gridSide * mm(SHEET.faceH) + (gridSide - 1) * gap;
  const physical = 96 / 25.4 / MM;
  const scale = Math.min(single ? (proofScale ? 1 : physical) : .28, (width - 32) / worldWidth);
  const visibleFaces = single ? [face] : RECTO_FACES;

  return <main className="hf-lab" lang={lang} data-lab-light={uv ? 'uv' : 'day'}>
    <header className="hf-lab-controls">
      <h1>{tx(bi('Una hoja · Recto', 'One sheet · Recto'), lang)}</h1>
      <label>{tx(bi('Vista', 'View'), lang)}
        <select name="view" value={view} onChange={(event) => { setView(event.target.value as View); setReading(null); }}>
          {(Object.keys(views) as View[]).map((key) => <option key={key} value={key}>{tx(views[key], lang)}</option>)}
        </select>
      </label>
      <label>{tx(bi('Cara', 'Face'), lang)}
        <select name="face" value={face} onChange={(event) => go(event.target.value as RectoFaceId)}>
          {RECTO_FACES.map((id) => <option key={id} value={id}>{id} · {tx(RECTO_FACE_DEFS[id].title, lang)}</option>)}
        </select>
      </label>
      <label>{tx(bi('Lectura', 'Reading'), lang)}
        <select name="reading" value={reading ?? ''} onChange={(event) => read(event.target.value || null, face)}>
          <option value="">{tx(bi('Elegir dossier', 'Choose a dossier'), lang)}</option>
          {publishedEntries.map((entry) => <option key={entry.slug} value={entry.slug}>
            {faceForEntry(entry.slug)} · {describeEntry(entry, lang).title}
          </option>)}
        </select>
      </label>
      <fieldset aria-label={tx(bi('Idioma', 'Language'), lang)}>
        <button type="button" aria-pressed={lang === 'es'} onClick={() => setLang('es')}>ES</button>
        <button type="button" aria-pressed={lang === 'en'} onClick={() => setLang('en')}>EN</button>
      </fieldset>
      <button type="button" aria-pressed={uv} onClick={() => setUv(!uv)}>UV</button>
      {single && face === 'B1' && <button type="button" onClick={() => { void printCv(lang); }}>
        {tx(bi('Imprimir CV', 'Print CV'), lang)}
      </button>}
    </header>
    {view === 'pictograms' ? <Specimen lang={lang} />
      : <div className="hf-lab-paper" data-view={view} style={{ width: worldWidth * scale, height: worldHeight * scale }}>
        <div className="hf-lab-world" style={{
          gridTemplateColumns: `repeat(${gridSide}, ${mm(SHEET.faceW)}px)`,
          gap, width: worldWidth, height: worldHeight, transform: `scale(${scale})`,
        }}>
          {visibleFaces.map((id) => {
            const { Component } = RECTO_FACE_DEFS[id];
            const active = single && reading !== null;
            return <Component key={id} id={id} lang={lang} state={active ? 'reading' : single ? 'focus' : 'rest'}
              reading={active ? reading : null} onRead={(slug) => read(slug, id)}
              onGo={(target) => { if (target in RECTO_FACE_DEFS) go(target as RectoFaceId); }} light={uv ? 'uv' : 'day'} />;
          })}
        </div>
      </div>}
  </main>;
}
