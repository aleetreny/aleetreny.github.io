import { useEffect, useRef } from 'react';
import { bi, tx, type Lang } from '../i18n';
import type { Light } from '../table/types';
import { PHONE_RECTO_STOPS, PHONE_TOUR, PHONE_VERSO_STOPS } from './tour';

export type PhoneIndexProps = {
  open: boolean;
  currentIndex: number;
  lang: Lang;
  light: Light;
  onSelect: (path: string) => void;
  onOpenCv: () => void;
  onToggleUv: () => void;
  onClose: () => void;
};

export function PhoneIndex({
  open, currentIndex, lang, light, onSelect, onOpenCv, onToggleUv, onClose,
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
      className="pm-overlay"
      data-light={light}
      role="dialog"
      aria-modal="true"
      aria-label={tx(bi('Índice', 'Index'), lang)}
    >
      <header className="pm-overlay-head">
        <div className="pm-overlay-title">
          <code>{tx(bi('ÍNDICE', 'INDEX'), lang)} · {PHONE_TOUR.length}</code>
        </div>
        <button
          ref={closeRef}
          type="button"
          className="pm-close-btn"
          onClick={onClose}
          aria-label={tx(bi('Cerrar índice', 'Close index'), lang)}
        >
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
            <path d="M3 3l10 10M13 3 3 13" stroke="currentColor" strokeWidth="1.75" />
          </svg>
        </button>
      </header>

      <div className="pm-overlay-body" data-native-scroll="">
        <p className="pm-kicker">{tx(bi('Anverso · 01–16', 'Front · 01–16'), lang)}</p>
        <ol className="pm-index-grid">
          {PHONE_RECTO_STOPS.map((stop, idx) => {
            const active = stop.id === currentId;
            return (
              <li key={stop.id}>
                <button
                  type="button"
                  className="pm-index-cell"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => { onClose(); onSelect(stop.path); }}
                >
                  <code>{String(idx + 1).padStart(2, '0')} · {stop.code}</code>
                  <span>{tx(stop.title, lang)}</span>
                </button>
              </li>
            );
          })}
        </ol>

        <p className="pm-kicker pm-kicker--spaced">{tx(bi('Reverso · 17–18', 'Back · 17–18'), lang)}</p>
        <ol className="pm-index-grid">
          {PHONE_VERSO_STOPS.map((stop, idx) => {
            const folio = PHONE_RECTO_STOPS.length + idx + 1;
            const active = stop.id === currentId;
            return (
              <li key={stop.id}>
                <button
                  type="button"
                  className="pm-index-cell"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => { onClose(); onSelect(stop.path); }}
                >
                  <code>{String(folio).padStart(2, '0')} · {stop.code}</code>
                  <span>{tx(stop.title, lang)}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>

      <footer className="pm-overlay-foot">
        <button
          type="button"
          className="pm-btn pm-btn--primary"
          onClick={() => { onClose(); onOpenCv(); }}
        >
          {tx(bi('Ver CV (PDF)', 'Open CV (PDF)'), lang)}
        </button>
        <button
          type="button"
          className="pm-btn pm-btn--secondary"
          aria-pressed={light === 'uv'}
          onClick={onToggleUv}
        >
          {light === 'uv'
            ? tx(bi('Apagar UV', 'UV off'), lang)
            : tx(bi('Luz UV', 'UV light'), lang)}
        </button>
      </footer>
    </div>
  );
}
