import { useState } from 'react';
import { type Lang } from '../i18n';
import { PosterSheet } from '../poster/faces';
import { POSTER } from '../poster/landscape';
import { MM } from '../tokens';

export const title = 'Lo demás · Póster horizontal';

/** The landscape verso at 1 mm = 1 px (?scale=world: 1 mm = 4 px). */
export default function PosterLab() {
  const [lang, setLang] = useState<Lang>('es');
  const [read, setRead] = useState<string | null>(null);
  const world = new URLSearchParams(location.search).get('scale') === 'world';
  const zoom = world ? 1 : 1 / MM;
  return <main style={{ padding: 24, background: 'var(--table)', minHeight: '100vh' }}>
    <p style={{ font: '500 12px var(--font-code)', display: 'flex', gap: 12 }}>
      <button type="button" onClick={() => setLang(lang === 'es' ? 'en' : 'es')}>{lang.toUpperCase()}</button>
      <span>{POSTER.w} × {POSTER.h} mm · {read ?? '—'}</span>
    </p>
    <div style={{ zoom, boxShadow: '0 10px 40px #17295933', width: 'max-content' }}>
      <PosterSheet lang={lang} onRead={setRead} />
    </div>
  </main>;
}
