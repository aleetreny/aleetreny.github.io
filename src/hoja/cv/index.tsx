import { createPortal } from 'react-dom';
import { bi, tx, type Lang } from '../i18n';
import pdf from './assets/Alejandro-Treny-Ortega-CV.pdf?url';
import page1 from './assets/page-1.webp';
import page2 from './assets/page-2.webp';
import './print.css';

/** The owner's own CV: the original PDF (what is downloaded) and its two pages
 *  rendered at 1600 px wide by scripts/hoja/cv-pages.swift (what is shown). */
export const CV = {
  pdf,
  fileName: 'Alejandro-Treny-Ortega-CV.pdf',
  pages: [page1, page2] as const,
  /** Page aspect, height / width: ISO A4. */
  aspect: 297 / 210,
};

export const cvLabels = {
  download: bi('Descargar PDF', 'Download PDF'),
  print: bi('Imprimir', 'Print'),
  page: bi('Página', 'Page'),
  alt: bi('Currículum de Alejandro Treny Ortega, página', 'CV of Alejandro Treny Ortega, page'),
};

/** B1 carries the first page of the CV, edge to edge: an A4 face is an A4 page. */
export function CvFace({ lang }: { lang: Lang }) {
  return <div className="hf-cv-face" lang={lang}>
    <img src={CV.pages[0]} alt={`${tx(cvLabels.alt, lang)} 1`} decoding="async" draggable={false} />
  </div>;
}

/** A browser print shortcut prints the two pages of the CV from anywhere. */
export function CvPrint({ lang }: { lang: Lang }) {
  return createPortal(
    <div className="hf-cv-print" aria-hidden="true">
      {CV.pages.map((src, i) => <img key={src} src={src} alt={`${tx(cvLabels.alt, lang)} ${i + 1}`} />)}
    </div>,
    document.body,
  );
}

export async function printCv() {
  await Promise.all([...document.querySelectorAll<HTMLImageElement>('.hf-cv-print img')]
    .map((image) => image.decode().catch(() => undefined)));
  window.print();
}
