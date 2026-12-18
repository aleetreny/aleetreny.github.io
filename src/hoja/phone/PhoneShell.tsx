import { Suspense, lazy, useEffect, useRef, useState, type TouchEvent } from 'react';
import { tx, type Lang } from '../i18n';
import type { RectoFaceId } from '../sheet/ids';
import { LANG_NAMES, type Route, type VersoSection } from '../shell/routeCore';
import { loadPhoneVerso, prefetchCv, prefetchPhoneVerso } from '../shell/prefetch';
import type { Light } from '../table/types';
import { PhoneFace } from './PhoneFaces';
import { PhoneIndex } from './PhoneIndex';
import { PHONE_TOUR, phoneStep, phoneStopIndex } from './tour';
import './phone.css';

const PhoneVerso = lazy(() => loadPhoneVerso().then((m) => ({ default: m.PhoneVerso })));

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
  const [transition, setTransition] = useState<{ index: number; dir: 1 | -1 | 0 }>({ index: 0, dir: 0 });
  const stageRef = useRef<HTMLDivElement>(null);
  const screenRef = useRef<HTMLDivElement>(null);
  const gestureRef = useRef<Gesture | null>(null);

  const setDragOffset = (px: number) => {
    const el = screenRef.current;
    if (!el) return;
    if (px === 0) {
      if (el.hasAttribute('data-dragging')) el.removeAttribute('data-dragging');
      if (el.style.transform) el.style.transform = '';
    } else {
      if (!el.hasAttribute('data-dragging')) el.setAttribute('data-dragging', '');
      el.style.transform = `translate3d(${px}px, 0, 0)`;
    }
  };

  const stopIndex = phoneStopIndex(route, { fallbackIndex: lastIndex, fallbackVerso: lastVerso });
  const stop = PHONE_TOUR[stopIndex];
  const prevStop = phoneStep(stopIndex, -1);
  const nextStop = phoneStep(stopIndex, 1);

  if (route.kind === 'verso' && route.section !== lastVerso) setLastVerso(route.section);
  if (route.kind !== 'cv' && stopIndex !== lastIndex) setLastIndex(stopIndex);
  if (transition.index !== stopIndex) {
    setTransition({ index: stopIndex, dir: stopIndex > transition.index ? 1 : -1 });
  }
  const direction = transition.dir;

  useEffect(() => {
    stageRef.current?.scrollTo({ top: 0, behavior: 'instant' });
  }, [stopIndex]);

  const navigate = (path: string) => {
    setDragOffset(0);
    onGo(path);
  };

  const onTouchStart = (event: TouchEvent<HTMLDivElement>) => {
    if (event.touches.length !== 1 || indexOpen || reading) return;
    const target = event.target instanceof Element ? event.target : null;
    if (target?.closest('[data-no-swipe], input, textarea, select')) return;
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
    const damped = blocked ? dx * 0.2 : dx * 0.42;
    setDragOffset(Math.max(-88, Math.min(88, damped)));
  };

  const endGesture = () => {
    const gesture = gestureRef.current;
    gestureRef.current = null;
    if (!gesture || gesture.locked !== 'x') {
      setDragOffset(0);
      return;
    }
    const dt = Math.max(1, performance.now() - gesture.t0);
    const velocity = gesture.dx / dt;
    setDragOffset(0);
    if ((gesture.dx < -54 || (gesture.dx < -26 && velocity < -0.32)) && nextStop) {
      navigate(nextStop.path);
    } else if ((gesture.dx > 54 || (gesture.dx > 26 && velocity > 0.32)) && prevStop) {
      navigate(prevStop.path);
    }
  };

  const es = lang === 'es';
  const nextLang: Lang = es ? 'en' : 'es';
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
          Alejandro Treny Ortega
        </button>

        <div className="pm-head-actions">
          <button
            type="button"
            className="pm-head-btn pm-head-cv"
            aria-current={route.kind === 'cv' ? 'page' : undefined}
            onPointerEnter={prefetchCv}
            onTouchStart={prefetchCv}
            onClick={() => navigate('/cv')}
          >
            CV
          </button>
          <button
            type="button"
            className="pm-head-btn pm-head-uv"
            aria-pressed={light === 'uv'}
            aria-label={es ? 'Luz ultravioleta' : 'Ultraviolet light'}
            onClick={onToggleUv}
          >
            UV
          </button>
          <button
            type="button"
            className="pm-head-btn pm-head-lang"
            lang={nextLang}
            aria-label={es ? `Cambiar a ${LANG_NAMES.en}` : `Switch to ${LANG_NAMES.es}`}
            onClick={() => onSetLang(nextLang)}
          >
            <span data-active={es ? '' : undefined}>ES</span>
            <i aria-hidden="true">/</i>
            <span data-active={!es ? '' : undefined}>EN</span>
          </button>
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
          ref={screenRef}
          className="pm-screen"
          data-dir={reduced ? undefined : direction > 0 ? 'next' : direction < 0 ? 'prev' : undefined}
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
            <Suspense fallback={null}>
              <PhoneVerso
                section={stop.section}
                order={stopIndex + 1}
                lang={lang}
                light={light}
                onReadStamp={onReadStamp}
              />
            </Suspense>
          )}
        </div>
      </div>

      <nav className="pm-foot" inert={inert} aria-label={es ? 'Navegación del recorrido' : 'Tour navigation'}>
        <div className="pm-progress" aria-hidden="true">
          <i style={{ transform: `scaleX(${progress})` }} />
        </div>

        <button
          type="button"
          className="pm-foot-step pm-foot-prev"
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
          className="pm-foot-index"
          onPointerEnter={prefetchPhoneVerso}
          onClick={() => { prefetchPhoneVerso(); setIndexOpen(true); }}
          aria-haspopup="dialog"
          aria-expanded={indexOpen}
          aria-label={es
            ? `Abrir índice · página ${stopIndex + 1} de ${PHONE_TOUR.length}: ${tx(stop.title, lang)}`
            : `Open index · page ${stopIndex + 1} of ${PHONE_TOUR.length}: ${tx(stop.title, lang)}`}
        >
          <span className="pm-foot-meta">
            <code>{String(stopIndex + 1).padStart(2, '0')}/{PHONE_TOUR.length} · {stop.code}</code>
          </span>
          <strong>{tx(stop.title, lang)}</strong>
        </button>

        <button
          type="button"
          className="pm-foot-step pm-foot-next"
          disabled={!nextStop}
          onClick={() => nextStop && navigate(nextStop.path)}
          aria-label={nextStop
            ? `${es ? 'Siguiente' : 'Next'}: ${tx(nextStop.title, lang)}`
            : (es ? 'Fin del recorrido' : 'End of tour')}
        >
          <NavArrow />
        </button>
      </nav>

      <PhoneIndex
        open={indexOpen}
        currentIndex={stopIndex}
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
