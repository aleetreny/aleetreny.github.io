import { useEffect, useRef, useState, type CSSProperties, type TouchEvent } from 'react';
import { tx, type Lang } from '../i18n';
import type { RectoFaceId } from '../sheet/ids';
import { LANG_NAMES, type Route, type VersoSection } from '../shell/routes';
import type { Light } from '../table/types';
import { PhoneFace } from './PhoneFaces';
import { PhoneIndex } from './PhoneIndex';
import { PhoneVerso } from './PhoneVerso';
import { PHONE_TOUR, phoneStep, phoneStopIndex } from './tour';
import './phone.css';

export type PhoneShellProps = {
  route: Route;
  lang: Lang;
  light: Light;
  reduced: boolean;
  reading: boolean;
  onGo: (path: string) => void;
  onRead: (face: RectoFaceId, slug: string) => void;
  onReadStamp: (slug: string) => void;
  onSetLang: (lang: Lang) => void;
  onToggleUv: () => void;
};

function FolioMark() {
  return (
    <svg className="pm-brand-icon" aria-hidden="true" viewBox="0 0 30 34" fill="none">
      <path d="M3 1.5h17L27.5 9v23.5H3z M20 1.5V9h7.5" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M9 15h13m-13 5h13m-13 5h6" stroke="currentColor" strokeWidth="1.3" />
    </svg>
  );
}

function NavArrow({ back = false }: { back?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none">
      <path d={back ? 'M19 12H5m6-6-6 6 6 6' : 'M5 12h14m-6-6 6 6-6 6'} stroke="currentColor" strokeWidth="2" strokeLinecap="square" />
    </svg>
  );
}

type Gesture = {
  x0: number;
  y0: number;
  t0: number;
  dx: number;
  locked: 'x' | 'y' | null;
};

export function PhoneShell({
  route, lang, light, reduced, reading, onGo, onRead, onReadStamp, onSetLang, onToggleUv,
}: PhoneShellProps) {
  const [indexOpen, setIndexOpen] = useState(false);
  const [lastIndex, setLastIndex] = useState(0);
  const [lastVerso, setLastVerso] = useState<VersoSection | undefined>(undefined);
  const [visitedIds, setVisitedIds] = useState<Set<string>>(() => new Set([PHONE_TOUR[0].id]));
  const [transition, setTransition] = useState<{ index: number; dir: 1 | -1 | 0 }>({ index: 0, dir: 0 });
  const [dragX, setDragX] = useState(0);
  const stageRef = useRef<HTMLDivElement>(null);
  const gestureRef = useRef<Gesture | null>(null);

  const stopIndex = phoneStopIndex(route, { fallbackIndex: lastIndex, fallbackVerso: lastVerso });
  const stop = PHONE_TOUR[stopIndex];
  const prevStop = phoneStep(stopIndex, -1);
  const nextStop = phoneStep(stopIndex, 1);

  if (route.kind === 'verso' && route.section !== lastVerso) setLastVerso(route.section);
  if (route.kind !== 'cv' && stopIndex !== lastIndex) setLastIndex(stopIndex);
  if (!visitedIds.has(stop.id)) setVisitedIds(new Set([...visitedIds, stop.id]));
  if (transition.index !== stopIndex) {
    setTransition({ index: stopIndex, dir: stopIndex > transition.index ? 1 : -1 });
  }
  const direction = transition.dir;

  useEffect(() => {
    stageRef.current?.scrollTo({ top: 0, behavior: 'instant' });
  }, [stopIndex]);

  const navigate = (path: string) => {
    setDragX(0);
    onGo(path);
  };

  const onTouchStart = (event: TouchEvent<HTMLDivElement>) => {
    if (event.touches.length !== 1 || indexOpen || reading) return;
    const target = event.target instanceof Element ? event.target : null;
    if (target?.closest('[data-phone-hscroll], [data-no-swipe], input, textarea, select')) return;
    const touch = event.touches[0];
    gestureRef.current = { x0: touch.clientX, y0: touch.clientY, t0: performance.now(), dx: 0, locked: null };
  };

  const onTouchMove = (event: TouchEvent<HTMLDivElement>) => {
    const gesture = gestureRef.current;
    if (!gesture || event.touches.length !== 1) return;
    const touch = event.touches[0];
    const dx = touch.clientX - gesture.x0;
    const dy = touch.clientY - gesture.y0;
    if (gesture.locked === null) {
      if (Math.abs(dx) < 12 && Math.abs(dy) < 12) return;
      gesture.locked = Math.abs(dx) > Math.abs(dy) * 1.25 ? 'x' : 'y';
    }
    if (gesture.locked !== 'x') return;
    gesture.dx = dx;
    const blocked = (dx > 0 && !prevStop) || (dx < 0 && !nextStop);
    const damped = blocked ? dx * 0.22 : dx * 0.45;
    setDragX(Math.max(-96, Math.min(96, damped)));
  };

  const endGesture = () => {
    const gesture = gestureRef.current;
    gestureRef.current = null;
    if (!gesture || gesture.locked !== 'x') {
      if (dragX !== 0) setDragX(0);
      return;
    }
    const dt = Math.max(1, performance.now() - gesture.t0);
    const velocity = gesture.dx / dt;
    setDragX(0);
    if ((gesture.dx < -54 || (gesture.dx < -26 && velocity < -0.32)) && nextStop) {
      navigate(nextStop.path);
    } else if ((gesture.dx > 54 || (gesture.dx > 26 && velocity > 0.32)) && prevStop) {
      navigate(prevStop.path);
    }
  };

  const es = lang === 'es';
  const progress = (stopIndex + 1) / PHONE_TOUR.length;
  const inert = reading || indexOpen || route.kind === 'cv';

  return (
    <div className="pm-shell" data-light={light}>
      <header className="pm-head" inert={inert}>
        <button
          type="button"
          className="pm-brand"
          onClick={() => navigate('/')}
          aria-label={es ? 'Ir a la portada' : 'Go to cover'}
        >
          <FolioMark />
          <span>Alejandro Treny Ortega</span>
        </button>

        <div className="pm-head-actions">
          <button
            type="button"
            className="pm-top-btn pm-top-cv"
            aria-current={route.kind === 'cv' ? 'page' : undefined}
            onClick={() => navigate('/cv')}
          >
            CV
          </button>
          <button
            type="button"
            className="pm-top-btn pm-top-uv"
            aria-pressed={light === 'uv'}
            aria-label={es ? 'Luz ultravioleta' : 'Ultraviolet light'}
            onClick={onToggleUv}
          >
            UV
          </button>
          <div className="pm-lang" role="group" aria-label={es ? 'Idioma' : 'Language'}>
            {(['es', 'en'] as const).map((code) => (
              <button
                key={code}
                type="button"
                lang={code}
                aria-label={LANG_NAMES[code]}
                aria-pressed={code === lang}
                onClick={() => onSetLang(code)}
              >
                {code.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
      </header>

      <div
        ref={stageRef}
        className="pm-stage"
        inert={inert}
        data-native-scroll=""
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={endGesture}
        onTouchCancel={endGesture}
      >
        <div
          key={stop.id}
          className="pm-page-frame"
          data-dir={reduced ? undefined : direction > 0 ? 'next' : direction < 0 ? 'prev' : undefined}
          data-dragging={dragX !== 0 ? '' : undefined}
          style={dragX !== 0 ? ({ transform: `translate3d(${dragX}px, 0, 0)` } as CSSProperties) : undefined}
        >
          {stop.group === 'recto' ? (
            <PhoneFace
              face={stop.face}
              order={stopIndex + 1}
              lang={lang}
              light={light}
              reduced={reduced}
              onRead={onRead}
              onGo={navigate}
              onOpenIndex={() => setIndexOpen(true)}
            />
          ) : (
            <PhoneVerso
              section={stop.section}
              order={stopIndex + 1}
              lang={lang}
              light={light}
              onReadStamp={onReadStamp}
              onGo={navigate}
            />
          )}
        </div>
      </div>

      <nav className="pm-foot" inert={inert} aria-label={es ? 'Navegación del recorrido' : 'Tour navigation'}>
        <div className="pm-progress" aria-hidden="true">
          <i style={{ transform: `scaleX(${progress})` }} />
        </div>

        <button
          type="button"
          className="pm-foot-prev"
          disabled={!prevStop}
          onClick={() => prevStop && navigate(prevStop.path)}
          aria-label={prevStop
            ? `${es ? 'Anterior' : 'Previous'}: ${tx(prevStop.title, lang)}`
            : (es ? 'Anterior' : 'Previous')}
        >
          <NavArrow back />
        </button>

        <button
          type="button"
          className="pm-foot-center"
          onClick={() => setIndexOpen(true)}
          aria-haspopup="dialog"
          aria-expanded={indexOpen}
          aria-label={es
            ? `Abrir índice · página ${stopIndex + 1} de ${PHONE_TOUR.length}: ${tx(stop.title, lang)}`
            : `Open index · page ${stopIndex + 1} of ${PHONE_TOUR.length}: ${tx(stop.title, lang)}`}
        >
          <span className="pm-foot-meta">
            <code>{String(stopIndex + 1).padStart(2, '0')}/{PHONE_TOUR.length} · {stop.code}</code>
            <svg viewBox="0 0 14 14" width="12" height="12" aria-hidden="true" fill="none">
              <path d="M2 3.5h10M2 7h10M2 10.5h6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" />
            </svg>
          </span>
          <strong>{tx(stop.title, lang)}</strong>
        </button>

        <button
          type="button"
          className="pm-foot-next"
          disabled={!nextStop}
          onClick={() => nextStop && navigate(nextStop.path)}
          aria-label={nextStop
            ? `${es ? 'Siguiente' : 'Next'}: ${tx(nextStop.title, lang)}`
            : (es ? 'Fin del recorrido' : 'End of tour')}
        >
          <span>{stopIndex === 0 ? (es ? 'Empezar' : 'Start') : nextStop ? (es ? 'Siguiente' : 'Next') : (es ? 'Fin' : 'End')}</span>
          <NavArrow />
        </button>
      </nav>

      <PhoneIndex
        open={indexOpen}
        currentIndex={stopIndex}
        visitedIds={visitedIds}
        lang={lang}
        light={light}
        onSelect={navigate}
        onOpenCv={() => navigate('/cv')}
        onToggleUv={onToggleUv}
        onClose={() => setIndexOpen(false)}
      />
    </div>
  );
}
