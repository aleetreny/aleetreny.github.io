import { useState } from 'react';
import { demoEntries } from '../../content/demo';
import { pickText } from '../../lib/i18n';
import { bi, tx, type Lang } from '../i18n';
import { CreaseMark } from '../physics/CreaseMark';
import { DogEar } from '../physics/DogEar';
import { PopUp } from '../physics/PopUp';
import { Roller } from '../physics/Roller';
import { restAngle } from '../physics/crease';
import { visibleLambert, type PopUpSpec } from '../physics/popUpMath';
import { FACE_GRID, INK, LIGHT, MM, SHEET } from '../tokens';

import '../physics/lab.css';

export const title = 'Física del papel / Paper physics';

const front = demoEntries.find((entry) => entry.slug === 'siemens')!;
const back = demoEntries.find((entry) => entry.slug === 'vexillology')!;
const dossier = demoEntries.find((entry) => entry.slug === 'tropical')!;
const spec: PopUpSpec = { glueAngles: [Math.PI / 4, Math.PI / 4], lengthMm: 31 };

function paragraphs(entry: typeof front, lang: Lang) {
  return (entry.blocks ?? []).filter((block) => block.type === 'text')
    .flatMap((block) => pickText(block.props.text, lang, 'es').split(/\n\s*\n/u).filter(Boolean));
}

function FacePrint({ lang, verso }: { lang: Lang; verso?: boolean }) {
  const entry = verso ? back : front;
  const code = verso ? 'G2' : 'B2';
  const { top, right, bottom, left } = FACE_GRID.margin;
  return (
    <article className={`f3-face${verso ? ' f3-verso' : ''}`} style={{ padding: `${top * MM}px ${right * MM}px ${bottom * MM}px ${left * MM}px` }}>
      <div className="f3-face-masthead">
        <span>{tx(bi('Alejandro Treny Ortega', 'Alejandro Treny Ortega'), lang)}</span><code>{code}</code>
      </div>
      <h3>{pickText(entry.title, lang, 'es')}</h3>
      <div className="f3-face-summary">{pickText(entry.summary, lang, 'es')}</div>
      <div className="f3-face-body">{paragraphs(entry, lang).slice(0, 2).map((part, i) => <p key={i}>{part}</p>)}</div>
      <footer><code>{code} · {SHEET.faceW} × {SHEET.faceH} mm</code><span>{verso ? tx(bi('Verso', 'Verso'), lang) : tx(bi('Recto', 'Recto'), lang)}</span></footer>
    </article>
  );
}

function VFold({ degrees }: { degrees: number }) {
  const phi = degrees * Math.PI / 180;
  const half = phi / 2;
  const s = Math.sin(half);
  const c = Math.cos(half);
  const panelWidth = 34 * MM;
  const panelHeight = 58 * MM;
  const size = spec.lengthMm * MM;
  return (
    <div className="f3-pop-stage" aria-hidden="true">
      <div className="f3-pop-camera">
        {([-1, 1] as const).map((side) => {
          const transform = side === -1
            ? `matrix3d(${s},0,${-c},0,0,1,0,0,${c},0,${s},0,0,0,0,1)`
            : `matrix3d(${s},0,${c},0,0,1,0,0,${-c},0,${s},0,0,0,0,1)`;
          const shade = 0.14 * (1 - visibleLambert({ x: -side * c, y: 0, z: s }, LIGHT));
          return (
            <div className="f3-pop-panel" key={side} style={{ transform, width: panelWidth, height: panelHeight,
              left: side < 0 ? -panelWidth : 0, transformOrigin: side < 0 ? '100% 0' : '0 0',
              background: `color-mix(in srgb, var(--ink-navy) ${shade * 100}%, var(--paper))` }}>
              <svg width={panelWidth} height={panelHeight}>
                <path d={side < 0 ? `M${panelWidth},0 l-${size / Math.SQRT2},${size / Math.SQRT2}`
                  : `M0,0 l${size / Math.SQRT2},${size / Math.SQRT2}`} fill="none" stroke="var(--ink-blue)" strokeDasharray="2 3" />
                <path d={`M12,${panelHeight - 28}H${panelWidth - 12} M12,${panelHeight - 22}H${panelWidth - 12}`}
                  fill="none" stroke="var(--tint-field-line)" />
              </svg>
            </div>
          );
        })}
        <PopUp phi={phi} spec={spec}>
          <svg width={size} height={size * 2} viewBox="0 -100 100 200" className="f3-pop-art">
            <path d="M 13 0 57 -56 91 -17 73 0 91 17 57 56 Z" fill={INK.blue} />
            <path d="M 35 0 57 -56 63 -18 91 -17 73 0 91 17 63 18 57 56 Z" fill={INK.navy} />
            <path d="M 18 0 58 -22 54 0 58 22 Z" fill="var(--tint-blue-soft)" />
            <path d="M 25 0 H 91" stroke="var(--paper)" strokeWidth="0.7" />
          </svg>
        </PopUp>
      </div>
    </div>
  );
}

export default function PhysicsLab() {
  const [lang, setLang] = useState<Lang>('es');
  const [degrees, setDegrees] = useState(90);
  const [progress, setProgress] = useState(0);
  const t = (es: string, en: string) => tx(bi(es, en), lang);
  return (
    <main className="f3-lab" lang={lang}>
      <header className="f3-header">
        <div>
          <a href="#/lab" className="f3-back">{t('Alejandro Treny Ortega / Laboratorios', 'Alejandro Treny Ortega / Labs')}</a>
          <h1>{t('Física del papel', 'Paper physics')}</h1>
        </div>
        <button className="f3-lang" type="button" onClick={() => setLang(lang === 'es' ? 'en' : 'es')}
          aria-label={t('Cambiar a inglés', 'Switch to Spanish')}>{lang === 'es' ? 'EN' : 'ES'}</button>
      </header>
      <div className="f3-exhibits">
        <section className="f3-exhibit f3-dog-exhibit" aria-labelledby="f3-dog">
          <div className="f3-section-head"><h2 id="f3-dog">{t('Esquinas', 'Dog-ears')}</h2><code>B2 / G2</code></div>
          <div className="f3-sheet-stage">
            <DogEar w={SHEET.faceW} h={SHEET.faceH} faceId="B2" lang={lang}
              front={<FacePrint lang={lang} />} back={<FacePrint lang={lang} verso />} />
          </div>
          <p className="f3-caption">{t('Arrastra una esquina. Un doblez de 18 mm se guarda como marca.', 'Drag a corner. A fold 18 mm deep stays as a bookmark.')}</p>
        </section>
        <section className="f3-exhibit f3-pop-exhibit" aria-labelledby="f3-pop">
          <div className="f3-section-head"><h2 id="f3-pop">{t('Pliegue en V', 'V-fold')}</h2><code>45° / 45°</code></div>
          <VFold degrees={degrees} />
          <label className="f3-angle"><span>{t('Apertura', 'Opening')}</span><output htmlFor="f3-angle-value">{degrees}°</output>
            <input id="f3-angle-value" type="range" min="0" max="180" value={degrees}
              onChange={(event) => setDegrees(event.currentTarget.valueAsNumber)} /></label>
          <div className="f3-angle-scale" aria-hidden="true"><code>0°</code><code>90°</code><code>180°</code></div>
        </section>
        <section className="f3-exhibit f3-roller-exhibit" aria-labelledby="f3-roller">
          <div className="f3-section-head"><h2 id="f3-roller">{t('Rodillo', 'Roller')}</h2><code>R 8 mm · {Math.round(progress * 100)}%</code></div>
          <div className="f3-roller-paper">
            <Roller heightMm={120} radiusMm={8} lang={lang} onProgress={setProgress}
              label={pickText(dossier.title, lang, 'es')}>
              <article className="f3-dossier">
                <h3>{pickText(dossier.title, lang, 'es')}</h3>
                {paragraphs(dossier, lang).map((part, i) => <p key={i}>{part}</p>)}
              </article>
            </Roller>
          </div>
          <p className="f3-caption">{t('Desliza, usa la rueda o arrastra desde el margen derecho.', 'Swipe, use the wheel or drag from the right margin.')}</p>
        </section>
      </div>
      <section className="f3-wear" aria-labelledby="f3-wear">
        <div className="f3-section-head"><h2 id="f3-wear">{t('Memoria del papel', 'Crease memory')}</h2><code>n = 0–20</code></div>
        <div className="f3-wear-strip">
          {Array.from({ length: 21 }, (_, folds) => (
            <div className="f3-wear-sample" key={folds}
              aria-label={t(`${folds} pliegues`, `${folds} folds`)} title={`${(restAngle(folds) * 180 / Math.PI).toFixed(2)}°`}>
              <svg viewBox="0 0 40 44" aria-hidden="true">
                <CreaseMark from={{ x: 2, y: 9.25 }} to={{ x: 8, y: 1.75 }} folds={folds} />
              </svg>
              <code>{folds.toString().padStart(2, '0')}</code>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
