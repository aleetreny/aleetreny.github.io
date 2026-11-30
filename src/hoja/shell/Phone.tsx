import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type RefObject } from 'react';
import { lambert } from '../engine/lighting';
import { clamp } from '../engine/spring';
import { vec } from '../engine/geometry';
import type { Lang } from '../i18n';
import type { RegisteredObject } from '../objects/registry';
import { NativeReading } from '../reader/Scroller';
import { RECTO_FACES, VERSO_FACES, type FaceId } from '../sheet/ids';
import { DETAIL_ATTRIBUTE, objectDetail } from '../table/detail';
import { PhoneObject } from '../table/ObjectLayer';
import { MM, SHEET } from '../tokens';
import { artOn, BoundArtwork, FaceArtwork, type ArtProps } from './Paper';
import { faceLabel, pathOf, titleOf, type Route } from './routes';
import type { Scene } from './scene';

const LEPORELLO = [0, 1, 2, 3].flatMap((row) => {
  const line = RECTO_FACES.slice(row * 4, row * 4 + 4);
  return row % 2 === 0 ? line : line.reverse();
});
const PHONE_OBJECT_ZOOM = 0.47;

function Poster({
  art, section, focus, opening,
}: { art: ArtProps; section: RefObject<HTMLElement | null>; focus?: FaceId; opening: boolean }) {
  const [whole, setWhole] = useState(!focus || opening);
  const port = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const es = art.lang === 'es';
  useLayoutEffect(() => {
    const view = port.current!;
    const poster = sheet.current!;
    let zoom = 1;
    let fit = 1;
    let distance = 0;
    let previousCentre: { x: number; y: number } | undefined;
    const resize = () => {
      const width = view.clientWidth / ((whole ? SHEET.w : SHEET.faceW * 2) * MM);
      fit = whole ? Math.min(width, view.clientHeight / (SHEET.h * MM)) : width;
      zoom = fit;
      poster.style.zoom = String(zoom);
      const tile = focus && poster.querySelector(`[data-poster-face="${focus}"]`);
      if (tile) {
        const box = tile.getBoundingClientRect();
        const port = view.getBoundingClientRect();
        view.scrollTop += box.y + box.height / 2 - port.y - port.height / 2;
        view.scrollLeft += box.x + box.width / 2 - port.x - port.width / 2;
      }
    };
    const observer = new ResizeObserver(resize);
    observer.observe(view);
    resize();
    const adjust = (factor: number, x: number, y: number) => {
      const rect = view.getBoundingClientRect();
      const locX = x - rect.x;
      const locY = y - rect.y;
      const u = (view.scrollLeft + locX) / zoom;
      const v = (view.scrollTop + locY) / zoom;
      zoom = clamp(zoom * factor, view.clientWidth / (SHEET.w * MM), fit * 5);
      poster.style.zoom = String(zoom);
      view.scrollLeft = u * zoom - locX;
      view.scrollTop = v * zoom - locY;
    };
    const touch = (event: TouchEvent) => {
      if (event.touches.length !== 2) {
        distance = 0;
        previousCentre = undefined;
        return;
      }
      event.preventDefault();
      const [a, b] = [event.touches[0], event.touches[1]];
      const current = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
      const centre = { x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 };
      if (distance > 5) {
        adjust(current / distance, centre.x, centre.y);
        if (previousCentre) {
          view.scrollLeft -= centre.x - previousCentre.x;
          view.scrollTop -= centre.y - previousCentre.y;
        }
      }
      previousCentre = centre;
      distance = current;
    };
    const wheel = (event: WheelEvent) => {
      if (!event.ctrlKey) return;
      event.preventDefault();
      adjust(Math.exp(-event.deltaY * 0.006), event.clientX, event.clientY);
    };
    view.addEventListener('touchstart', touch, { passive: false });
    view.addEventListener('touchmove', touch, { passive: false });
    view.addEventListener('touchend', touch, { passive: false });
    view.addEventListener('touchcancel', touch, { passive: false });
    view.addEventListener('wheel', wheel, { passive: false });
    return () => {
      observer.disconnect();
      view.removeEventListener('touchstart', touch);
      view.removeEventListener('touchmove', touch);
      view.removeEventListener('touchend', touch);
      view.removeEventListener('touchcancel', touch);
      view.removeEventListener('wheel', wheel);
    };
  }, [focus, whole]);

  return (
    <section ref={section} className="phone-poster" aria-label={es ? 'Póster del reverso' : 'Verso poster'}>
      <header className="phone-section-header">
        <h2>{es ? 'Reverso' : 'Verso'}</h2>
        <button type="button" className="hoja-control" aria-pressed={whole} onClick={() => {
          setWhole(!whole);
          requestAnimationFrame(() => section.current?.scrollIntoView({ block: 'start', behavior: 'instant' }));
        }}>
          {whole ? (es ? 'Ampliar' : 'Zoom in') : (es ? 'Ajustar A0' : 'Fit A0')}
        </button>
      </header>
      <div ref={port} className="phone-poster-port" tabIndex={0} aria-label={es ? 'Desplazar el póster' : 'Pan the poster'}>
        <div ref={sheet} className="phone-poster-grid" data-fitted={whole ? '' : undefined}>
          {VERSO_FACES.map((id) => <div key={id} data-poster-face={id}><FaceArtwork id={id} {...art} /></div>)}
        </div>
      </div>
    </section>
  );
}

function StripObject({
  object, i, scene, art, reduced, covered,
}: { object: RegisteredObject; i: number; scene: Scene; art: ArtProps; reduced: boolean; covered: boolean }) {
  const [active, setActive] = useState(false);
  const [zoom, setZoom] = useState(PHONE_OBJECT_ZOOM);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let inView = false;
    const report = () => setActive(inView && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      report();
    });
    observer.observe(ref.current!);
    document.addEventListener('visibilitychange', report);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', report);
    };
  }, []);
  useLayoutEffect(() => {
    const tile = ref.current!;
    const strip = tile.parentElement!;
    const observer = new MutationObserver(() => {
      const detail = objectDetail(tile);
      if (!detail) {
        if (tile.querySelector('[data-table-lifted]')) return;
        tile.style.removeProperty('--detail-width');
        tile.style.removeProperty('--detail-height');
        tile.style.removeProperty('--detail-top');
        setZoom(PHONE_OBJECT_ZOOM);
        return;
      }
      const fit = Math.min(PHONE_OBJECT_ZOOM, (strip.clientWidth - 20) / (detail.w * MM));
      tile.style.setProperty('--detail-width', `${detail.w * MM}px`);
      tile.style.setProperty('--detail-height', `${(detail.h + 14) * MM}px`);
      tile.style.setProperty('--detail-top', `${-detail.y * MM}px`);
      setZoom(fit);
      requestAnimationFrame(() => tile.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'instant' }));
    });
    observer.observe(tile, { subtree: true, attributes: true, attributeFilter: [DETAIL_ATTRIBUTE, 'data-table-lifted'] });
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={ref} className="phone-object-tile" style={{ zoom, '--float-phase': `${-i * 173}ms` } as CSSProperties}>
      <div className="phone-object-body">
        <PhoneObject object={object} i={i} lang={art.lang} visible={active} active={active && !covered} pxPerMm={zoom * MM}
          marks={art.marks} table={scene.table} reduced={reduced} />
      </div>
    </div>
  );
}

function PhoneStrip({
  scene, route, art, reduced, ending, onActive,
}: { scene: Scene; route: Route; art: ArtProps; reduced: boolean; ending: boolean; onActive: (face: FaceId | undefined) => void }) {
  const scroller = useRef<HTMLDivElement>(null);
  const poster = useRef<HTMLElement>(null);
  const objects = useRef<HTMLElement>(null);
  const lastPath = useRef('');
  const es = art.lang === 'es';
  const path = pathOf(route);
  const section: FaceId | undefined = route.kind === 'face' ? route.face : route.kind === 'cv' ? 'B1'
    : route.kind === 'spread' ? ({ A3: 'B1', A2: 'B2', A1: 'C1', A0: 'A3' } as const)[route.size]
    : undefined;
  const toPoster = route.kind === 'verso' || (section && section[0] >= 'E');
  const toTable = route.kind === 'table';
  const opening = toTable && ending && !reduced;

  useEffect(() => {
    const strip = scroller.current!;
    const nodes = [...strip.querySelectorAll<HTMLElement>('[data-leaf]')];
    let lastFace: FaceId | undefined;
    let size = 0;
    let ticking = 0;
    let startY = 0;
    let height = 0;
    const previousAngles = new Map<number, number>();
    const draw = () => {
      ticking = 0;
      const top = strip.scrollTop;
      const snapLine = top + height * 0.34;
      const near = Math.floor((snapLine - startY) / size);
      const found = nodes[near]?.dataset.leaf as FaceId | undefined;
      if (found !== lastFace) {
        lastFace = found;
        onActive(found);
      }
      // Adjacent pleats tip about the same seam. The seam is a fixed point of
      // both transforms, while the scroll position supplies the fold angle.
      const seam = Math.max(1, Math.round((top + height * 0.52 - startY) / size));
      const seamAt = startY + seam * size - top;
      const travel = clamp(1 - Math.abs(seamAt / height - 0.52) / 0.28);
      const bend = travel ** 2 * Math.abs(Math.sin((top - startY) * Math.PI / size)) ** 1.2;
      for (const [i, node] of nodes.entries()) {
        const pleat = node.firstElementChild as HTMLElement;
        const previous = i === seam - 1;
        const incoming = i === seam;
        const sign = seam % 2 ? 1 : -1;
        const theta = !reduced && (previous || incoming) ? sign * (previous ? -1 : 1) * bend * 1.08 : 0;
        if (theta === previousAngles.get(i)) continue;
        previousAngles.set(i, theta);
        pleat.style.transformOrigin = previous ? '50% 100%' : '50% 0';
        pleat.style.transform = theta ? `perspective(1200px) rotateX(${theta}rad)` : 'none';
        pleat.style.setProperty('--pleat-shade', String(lambert(vec(0, -Math.sin(theta), Math.cos(theta)))));
      }
    };
    const schedule = () => {
      if (!ticking) ticking = requestAnimationFrame(draw);
    };
    const measure = () => {
      const width = Math.min(456, strip.clientWidth - (strip.clientWidth >= 510 ? 64 : 36));
      size = width * SHEET.faceH / SHEET.faceW;
      height = strip.clientHeight;
      strip.style.setProperty('--phone-width', `${width}px`);
      strip.style.setProperty('--phone-height', `${size}px`);
      strip.style.setProperty('--phone-zoom', String(width / (SHEET.faceW * MM)));
      startY = nodes[0].offsetTop;
      scene.setPhoneView({ x: 0, y: 0, w: SHEET.faceW, h: SHEET.faceH });
      schedule();
    };
    const observer = new ResizeObserver(measure);
    observer.observe(strip);
    strip.addEventListener('scroll', schedule, { passive: true });
    measure();
    return () => {
      observer.disconnect();
      strip.removeEventListener('scroll', schedule);
      if (ticking) cancelAnimationFrame(ticking);
    };
  }, [onActive, reduced, scene]);

  useEffect(() => {
    const parent = scroller.current!;
    if (lastPath.current === path) return;
    const initial = !lastPath.current;
    const target = toTable ? objects.current ?? poster.current : toPoster ? poster.current
      : parent.querySelector<HTMLElement>(`[data-leaf="${section ?? 'A1'}"]`);
    if (!target) return;
    let dwell: number | undefined;
    const frame = requestAnimationFrame(() => {
      lastPath.current = path;
      const scroll = (node: HTMLElement) => {
        const top = Math.max(0, node.offsetTop - (node.matches('[data-leaf]') ? 14 : 0));
        const distance = top - parent.scrollTop;
        if (!initial && !reduced && Math.abs(distance) > parent.clientHeight * 2.5) {
          // An index jump can skip a dozen folds. Preserve a short, native
          // snap into the destination without scrolling through every page.
          parent.scrollTo({ top: top - Math.sign(distance) * 235, behavior: 'instant' });
        }
        parent.scrollTo({ top, behavior: initial || reduced ? 'instant' : 'smooth' });
      };
      if (opening && poster.current) {
        scroll(poster.current);
        dwell = window.setTimeout(() => scroll(target), 1250);
      } else scroll(target);
    });
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(dwell);
    };
  }, [path, toTable, toPoster, section, reduced, opening]);

  return (
    <div className="hoja-phone" ref={scroller} data-phone-strip data-native-scroll>
      <div className="phone-accordion" aria-label={es ? 'Hoja plegada en acordeón' : 'Concertina sheet'}>
        {LEPORELLO.map((id) => (
          <section key={id} className="phone-leaf" data-leaf={id} aria-label={faceLabel(id, art.lang)}>
            <div className="phone-pleat">
              <BoundArtwork id={id} {...artOn(id, art)} />
              <div aria-hidden="true" className="phone-pleat-shade" />
            </div>
          </section>
        ))}
      </div>
      <Poster key={opening ? 'ending' : toPoster && section ? section : 'poster'}
        art={art} section={poster} focus={toPoster ? section : undefined} opening={opening} />
      <section ref={objects} className="phone-objects" aria-label={es ? 'Objetos de la mesa' : 'Table objects'}>
        <header className="phone-section-header"><h2>{es ? 'Mesa' : 'Table'}</h2></header>
        {scene.objects.length > 0 && (
          <div className="phone-object-strip" tabIndex={0} aria-label={es ? 'Desplazar los objetos' : 'Scroll objects'}>
            {scene.objects.map((object, i) => (
              <StripObject key={object.meta.kind} object={object} i={i} scene={scene} art={art} reduced={reduced}
                covered={route.kind === 'face' && !!route.slug} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export function Phone({
  scene, art, route, reduced, ending, lang, onActive, close, foldCv,
}: {
  scene: Scene; art: ArtProps; route: Route; reduced: boolean; ending: boolean; lang: Lang;
  onActive: (face: FaceId | undefined) => void; close: () => void; foldCv: () => void;
}) {
  const reading = route.kind === 'face' && route.slug;
  const closeButton = useRef<HTMLButtonElement>(null);
  const size = Math.min(456, window.innerWidth - 26);
  useEffect(() => { if (reading) closeButton.current?.focus({ preventScroll: true }); }, [reading]);
  return (
    <>
      <div className="phone-surface" inert={!!reading}>
        <PhoneStrip scene={scene} route={route} reduced={reduced} ending={ending} onActive={onActive}
          art={reading ? { ...art, state: 'rest', reading: null } : art} />
      </div>
      {reading && (
        <section className="hoja-phone-reader" role="dialog" aria-modal="true" aria-label={titleOf(route.face, lang)}>
          <header className="phone-reader-header">
            <button ref={closeButton} type="button" className="hoja-control" onClick={close}>{lang === 'es' ? '← Cerrar' : '← Close'}</button>
            <span>{faceLabel(route.face, lang)}</span>
            <button type="button" className="hoja-control hoja-cv" onClick={foldCv}
              aria-label={lang === 'es' ? 'Plegar en CV' : 'Fold to CV'}>CV</button>
          </header>
          <div className="phone-reading-scroll" data-native-scroll>
            <div className="phone-reading-page" style={{ '--reader-zoom': size / (SHEET.faceW * MM) } as CSSProperties}>
              <NativeReading.Provider value>
                <FaceArtwork {...art} id={route.face} selected={route.face} state="reading" reading={route.slug} />
              </NativeReading.Provider>
            </div>
          </div>
        </section>
      )}
    </>
  );
}
