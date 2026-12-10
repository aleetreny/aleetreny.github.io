import { useEffect, useState } from 'react';
import type { Lang } from '../i18n';
import { createStubTable, useStubLight } from '../table/stub';
import { FONT, INK, PAPER, TINT } from '../tokens';
import { AparatoConcept } from './conceptos/Aparato';
import { CuadernoConcept } from './conceptos/Cuaderno';
import { FrecuenciasConcept } from './conceptos/Frecuencias';

export const title = 'Conceptos de portfolio: Frecuencias · Cuaderno vivo · El Aparato';

type ConceptId = 'frecuencias' | 'cuaderno' | 'aparato';

const CONCEPTS: { id: ConceptId; num: string; es: string; en: string; hintEs: string; hintEn: string }[] = [
  {
    id: 'frecuencias',
    num: '1',
    es: 'Frecuencias',
    en: 'Frequencies',
    hintEs: '3 dimensiones en la misma coordenada',
    hintEn: '3 dimensions at the same coordinate',
  },
  {
    id: 'cuaderno',
    num: '2',
    es: 'Cuaderno vivo',
    en: 'Live notebook',
    hintEs: 'Página + banco jugable 50/50',
    hintEn: 'Page + playable bench 50/50',
  },
  {
    id: 'aparato',
    num: '3',
    es: 'El Aparato',
    en: 'The Apparatus',
    hintEs: 'Plano óptico + Lente Rayos-X',
    hintEn: 'Optical plane + X-Ray Lens',
  },
];

function readInitialConcept(): ConceptId {
  const q = new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('c');
  return q === 'cuaderno' || q === 'aparato' ? q : 'frecuencias';
}

export default function ConceptosLab() {
  const [concept, setConcept] = useState<ConceptId>(readInitialConcept);
  const [lang, setLang] = useState<Lang>('es');
  const [table] = useState(() => createStubTable());
  const light = useStubLight(table);
  const uv = light === 'uv';

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const selectConcept = (next: ConceptId) => {
    setConcept(next);
    const nextHash = `#/lab/conceptos?c=${next}`;
    if (window.location.hash !== nextHash) {
      window.history.replaceState(null, '', nextHash);
    }
  };

  const bg = uv ? '#0f1f4a' : PAPER;
  const fg = uv ? '#ffffff' : INK.navy;
  const hairline = uv ? 'rgba(157,180,246,.24)' : TINT.line;
  const muted = uv ? 'rgba(255,255,255,.65)' : TINT.muted;

  return (
    <main
      className="conceptos-root"
      data-light={light}
      style={{
        position: 'fixed',
        inset: 0,
        display: 'grid',
        gridTemplateRows: '52px 1fr',
        background: bg,
        color: fg,
        fontFamily: FONT.text,
      }}
    >
      <header style={{
        position: 'relative',
        zIndex: 30,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 14,
        padding: '0 18px',
        background: bg,
        borderBottom: `1px solid ${hairline}`,
      }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, minWidth: 0 }}>
          <strong style={{ font: `600 20px/1 ${FONT.display}`, letterSpacing: '.01em', whiteSpace: 'nowrap' }}>
            Alejandro Treny Ortega
          </strong>
          <a
            href="#/"
            style={{
              font: `10px ${FONT.code}`,
              color: muted,
              textDecoration: 'none',
              whiteSpace: 'nowrap',
            }}
          >
            {lang === 'es' ? '← Una hoja (actual)' : '← Current sheet'}
          </a>
        </div>

        <nav
          aria-label={lang === 'es' ? 'Elegir concepto' : 'Choose concept'}
          style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}
        >
          {CONCEPTS.map((c) => {
            const on = concept === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => selectConcept(c.id)}
                title={lang === 'es' ? c.hintEs : c.hintEn}
                style={{
                  padding: '6px 12px',
                  border: `1px solid ${on ? (uv ? INK.lime : INK.navy) : hairline}`,
                  background: on ? INK.lime : 'transparent',
                  color: on ? INK.navy : fg,
                  font: `600 12px ${FONT.code}`,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <span style={{ opacity: on ? 0.7 : 0.45 }}>{c.num}</span>
                <span>{lang === 'es' ? c.es : c.en}</span>
              </button>
            );
          })}
        </nav>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <button
            type="button"
            onClick={() => table.setLight(uv ? 'day' : 'uv')}
            style={{
              padding: '5px 10px',
              border: `1px solid ${uv ? INK.lime : hairline}`,
              background: uv ? INK.lime : 'transparent',
              color: uv ? INK.navy : fg,
              font: `600 11px ${FONT.code}`,
              cursor: 'pointer',
            }}
          >
            UV
          </button>
          <button
            type="button"
            onClick={() => setLang((l) => (l === 'es' ? 'en' : 'es'))}
            style={{
              padding: '5px 10px',
              border: `1px solid ${hairline}`,
              background: 'transparent',
              color: fg,
              font: `600 11px ${FONT.code}`,
              cursor: 'pointer',
            }}
          >
            {lang.toUpperCase()}
          </button>
        </div>
      </header>

      <div style={{ position: 'relative', minHeight: 0, overflow: 'hidden' }}>
        {concept === 'frecuencias' && <FrecuenciasConcept lang={lang} uv={uv} table={table} />}
        {concept === 'cuaderno' && <CuadernoConcept lang={lang} uv={uv} table={table} />}
        {concept === 'aparato' && <AparatoConcept lang={lang} uv={uv} table={table} />}
      </div>

      <style>{`
        .concept-galley .hg-paper { animation: none !important; }
        .concept-hit { position: absolute; inset: 0; background: transparent; border: 0; cursor: pointer; z-index: 2; }
      `}</style>
    </main>
  );
}
