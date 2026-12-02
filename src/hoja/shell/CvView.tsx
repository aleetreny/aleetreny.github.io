import { useEffect, useRef } from 'react';
import { CV, cvLabels, printCv } from '../cv';
import { bi, tx, type Lang } from '../i18n';
import './cv.css';

/** "CV" lays the owner's two printed pages on the table, side by side, with
 *  the original PDF one click away. */
export function CvView({ lang, close }: { lang: Lang; close: () => void }) {
  const download = useRef<HTMLAnchorElement>(null);
  useEffect(() => { download.current?.focus({ preventScroll: true }); }, []);
  return <section className="hcv" role="dialog" aria-modal="true" aria-label={tx(bi('Currículum', 'Curriculum vitae'), lang)}
    onKeyDown={(event) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      close();
    }}>
    <header className="hcv-bar">
      <p><code>CV</code><span>Alejandro Treny Ortega</span><small>2 {tx(bi('páginas', 'pages'), lang)} · A4</small></p>
      <a ref={download} className="hoja-control hoja-primary" href={CV.pdf} download={CV.fileName}>
        <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><path d="M8 2v8m-3.5-3.5L8 10l3.5-3.5M3 13.5h10" fill="none" stroke="currentColor" strokeWidth="1.5" /></svg>
        {tx(cvLabels.download, lang)}
      </a>
      <button type="button" className="hoja-control" onClick={() => { void printCv(); }}>{tx(cvLabels.print, lang)}</button>
      <button type="button" className="hoja-control hcv-close" onClick={close} aria-label={tx(bi('Cerrar', 'Close'), lang)}>
        <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M3 3l10 10M13 3 3 13" stroke="currentColor" strokeWidth="1.5" /></svg>
      </button>
    </header>
    <div className="hcv-pages" data-native-scroll>
      {CV.pages.map((src, i) => <figure key={src} className="hcv-page" style={{ '--i': i } as React.CSSProperties}>
        <img src={src} alt={`${tx(cvLabels.alt, lang)} ${i + 1}`} decoding="async" />
        <figcaption><code>{i + 1} / {CV.pages.length}</code></figcaption>
      </figure>)}
    </div>
  </section>;
}
