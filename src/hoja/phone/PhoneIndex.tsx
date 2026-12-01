import { useEffect, useRef } from 'react';
import { bi, tx, type Lang } from '../i18n';
import type { Light } from '../table/types';
import { PHONE_RECTO_STOPS, PHONE_TOUR, PHONE_VERSO_STOPS } from './tour';

export type PhoneIndexProps = {
  open: boolean;
  currentIndex: number;
  visitedIds: ReadonlySet<string>;
  lang: Lang;
  light: Light;
  onSelect: (path: string) => void;
  onOpenCv: () => void;
  onToggleUv: () => void;
  onClose: () => void;
};

export function PhoneIndex({
  open, currentIndex, visitedIds, lang, light, onSelect, onOpenCv, onToggleUv, onClose,
}: PhoneIndexProps) {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return undefined;
    closeRef.current?.focus({ preventScroll: true });
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open, onClose]);

  if (!open) return null;

  const currentId = PHONE_TOUR[currentIndex]?.id;

  return (
    <div
      className="pm-index-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={tx(bi('Índice del recorrido', 'Tour index'), lang)}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
    >
      <div className="pm-index-sheet">
        <header className="pm-index-head">
          <div>
            <code>{tx(bi('ÍNDICE', 'INDEX'), lang)} · {PHONE_TOUR.length}</code>
            <h2>{tx(bi('Saltar a una página', 'Jump to a page'), lang)}</h2>
          </div>
          <button
            ref={closeRef}
            type="button"
            className="pm-icon-btn"
            onClick={onClose}
            aria-label={tx(bi('Cerrar índice', 'Close index'), lang)}
          >
            <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
              <path d="M3 3l10 10M13 3 3 13" stroke="currentColor" strokeWidth="1.6" />
            </svg>
          </button>
        </header>

        <div className="pm-index-scroll" data-native-scroll="">
          <section className="pm-index-group">
            <h3>
              <span>{tx(bi('Anverso · La hoja profesional', 'Front · The professional sheet'), lang)}</span>
              <code>01–16</code>
            </h3>
            <ol className="pm-index-grid">
              {PHONE_RECTO_STOPS.map((stop, idx) => {
                const active = stop.id === currentId;
                const seen = visitedIds.has(stop.id);
                return (
                  <li key={stop.id}>
                    <button
                      type="button"
                      className="pm-index-tile"
                      aria-current={active ? 'page' : undefined}
                      data-visited={seen ? '' : undefined}
                      onClick={() => { onClose(); onSelect(stop.path); }}
                    >
                      <span className="pm-index-codes">
                        <code>{String(idx + 1).padStart(2, '0')}</code>
                        <small>{stop.code}</small>
                      </span>
                      <strong>{tx(stop.title, lang)}</strong>
                    </button>
                  </li>
                );
              })}
            </ol>
          </section>

          <section className="pm-index-group">
            <h3>
              <span>{tx(bi('Reverso · Lo demás', 'Back · The rest'), lang)}</span>
              <code>17–19</code>
            </h3>
            <ol className="pm-index-list">
              {PHONE_VERSO_STOPS.map((stop, idx) => {
                const folio = PHONE_RECTO_STOPS.length + idx + 1;
                const active = stop.id === currentId;
                const seen = visitedIds.has(stop.id);
                return (
                  <li key={stop.id}>
                    <button
                      type="button"
                      className="pm-index-row"
                      aria-current={active ? 'page' : undefined}
                      data-visited={seen ? '' : undefined}
                      onClick={() => { onClose(); onSelect(stop.path); }}
                    >
                      <span className="pm-index-codes">
                        <code>{String(folio).padStart(2, '0')}</code>
                        <small>{stop.code}</small>
                      </span>
                      <strong>{tx(stop.title, lang)}</strong>
                      <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true" fill="none">
                        <path d="M6 3.5 10.5 8 6 12.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="square" />
                      </svg>
                    </button>
                  </li>
                );
              })}
            </ol>
          </section>
        </div>

        <footer className="pm-index-foot">
          <button
            type="button"
            className="pm-btn pm-btn--primary"
            onClick={() => { onClose(); onOpenCv(); }}
          >
            {tx(bi('Ver CV (PDF)', 'Open CV (PDF)'), lang)}
          </button>
          <button
            type="button"
            className="pm-btn pm-btn--outline"
            aria-pressed={light === 'uv'}
            onClick={onToggleUv}
          >
            {light === 'uv'
              ? tx(bi('Apagar luz UV', 'Switch off UV'), lang)
              : tx(bi('Luz UV · tinta invisible', 'UV light · invisible ink'), lang)}
          </button>
        </footer>
      </div>
    </div>
  );
}
