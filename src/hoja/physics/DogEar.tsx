import { useLayoutEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import type { Lang } from '../i18n';
import type { FaceId } from '../sheet/ids';
import { INK, LIGHT, MM, PAPER, SHEET, SPRING } from '../tokens';
import { CreaseMark } from './CreaseMark';
import { loadFolds, saveFolds, type Bookmark } from './bookmarks';
import { BOOKMARK_MM, CORNERS, cornerOf, dogEarAngle, dogEarBasis, dogEarGeometry, projectCorner, type Corner } from './dogEarMath';
import { clamp, lambert, type Point, type Vector } from './geometry';
import { pointerMap } from './pointer';
import './physics.css';

export { listBookmarks } from './bookmarks';

export type DogEarProps = {
  /** Material dimensions in mm. The verso is authored as seen from its
   * own side, with its x axis reversed relative to the recto. */
  w: number;
  h: number;
  front: ReactNode;
  back: ReactNode;
  faceId: FaceId;
  /** Called on save, replacement and removal. Use listBookmarks for the
   * initial state. Each face supports one kept corner. */
  onBookmarkChange?: (bookmark: Bookmark | null) => void;
  lang?: Lang;
  light?: Vector;
  active?: boolean;
};
type Pose = { corner: Corner; target: Point; theta: number };
type Drag = {
  pointerId: number; corner: Corner; start: Point; base: Point;
  map: NonNullable<ReturnType<typeof pointerMap>>; previous: Pose | null; moved: boolean; reduced: boolean;
};

const names = {
  es: ['superior izquierda', 'superior derecha', 'inferior derecha', 'inferior izquierda'],
  en: ['top left', 'top right', 'bottom right', 'bottom left'],
} as const;

const bookmarkedPose = (bookmark: Bookmark | null): Pose | null =>
  bookmark && { corner: bookmark.corner, target: bookmark.target, theta: Math.PI };
const cssPolygon = (polygon: Point[], mirrorWidth?: number) => `polygon(${polygon.map(({ x, y }) =>
  `${(mirrorWidth === undefined ? x : mirrorWidth - x) * MM}px ${y * MM}px`).join(',')})`;

export function DogEar(props: DogEarProps) {
  return <DogEarFace key={props.faceId} {...props} />;
}

function DogEarFace({ w, h, front, back, faceId, onBookmarkChange, lang = 'es', light = LIGHT, active = true }: DogEarProps) {
  const [folds, setFolds] = useState(() => loadFolds(faceId));
  const [pose, setPose] = useState<Pose | null>(() => bookmarkedPose(folds.bookmark));
  const poseRef = useRef(pose);
  const foil = useRef<HTMLDivElement>(null);
  const probes = useRef<(HTMLSpanElement | null)[]>([]);
  const gesture = useRef<Drag | null>(null);
  const frame = useRef(0);
  const velocity = useRef(0);
  const visible = useRef(true);
  const intent = useRef<Pose | null>(null);
  const display = (value: Pose | null) => {
    poseRef.current = value;
    setPose(value);
  };
  const cancelFrame = () => cancelAnimationFrame(frame.current);

  useLayoutEffect(() => {
    if (!active || !foil.current) return;
    const observer = new IntersectionObserver(([entry]) => { visible.current = entry.isIntersecting; });
    observer.observe(foil.current);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame.current);
    };
  }, [active]);
  useLayoutEffect(() => {
    if (active) return;
    cancelAnimationFrame(frame.current);
    gesture.current = null;
    // Reset to the saved physical state when the face is handed back to the engine.
    poseRef.current = bookmarkedPose(loadFolds(faceId).bookmark);
    const request = requestAnimationFrame(() => setPose(poseRef.current));
    return () => cancelAnimationFrame(request);
  }, [active, faceId]);

  function settle(next: Pose | null) {
    cancelFrame();
    const current = poseRef.current;
    if (!current || !visible.current || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      display(next);
      velocity.current = 0;
      return;
    }
    const goal = next?.theta ?? 0;
    const omega = Math.sqrt(SPRING.fold.stiffness / SPRING.fold.mass);
    const decay = SPRING.fold.damping / (2 * SPRING.fold.mass);
    const frequency = Math.sqrt(omega * omega - decay * decay);
    let start: number | null = null;
    const displacement = current.theta - goal;
    const coefficient = (velocity.current + decay * displacement) / frequency;
    const step = (time: number) => {
      start ??= time;
      const t = (time - start) / 1000;
      const envelope = Math.exp(-decay * t);
      const sin = Math.sin(frequency * t);
      const cos = Math.cos(frequency * t);
      const mode = displacement * cos + coefficient * sin;
      velocity.current = envelope * (frequency * (-displacement * sin + coefficient * cos) - decay * mode);
      if (!visible.current || (Math.abs(mode * envelope) < 0.001 && Math.abs(velocity.current) < 0.01)) {
        velocity.current = 0;
        display(next);
        return;
      }
      display({ ...current, theta: clamp(goal + envelope * mode, 0, Math.PI) });
      frame.current = requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);
  }

  function record(next: Pose | null, crease?: Pose) {
    const bookmark = next && { faceId, corner: next.corner, target: next.target };
    const creases = { ...folds.creases };
    if (crease) {
      const count = creases[crease.corner]?.folds ?? 0;
      creases[crease.corner] = { target: crease.target, folds: count + 1 };
    }
    const updated = { bookmark, creases };
    saveFolds(faceId, updated);
    setFolds(updated);
    if (folds.bookmark !== null || bookmark !== null) onBookmarkChange?.(bookmark);
  }

  function toggle(corner: Corner) {
    if (folds.bookmark?.corner === corner) {
      record(null);
      settle(null);
      return;
    }
    const c = cornerOf(w, h, corner);
    const x = Math.min(w, 34);
    const y = Math.min(h, 34);
    const target = { x: c.x === 0 ? x : w - x, y: c.y === 0 ? y : h - y };
    const geometry = dogEarGeometry(w, h, corner, target);
    if (!geometry || geometry.depth < BOOKMARK_MM) return;
    const next = { corner, target, theta: Math.PI };
    velocity.current = 0;
    display({ ...next, theta: 0 });
    record(next, next);
    settle(next);
  }

  function pointerDown(event: PointerEvent<HTMLButtonElement>, corner: Corner) {
    if (event.button !== 0 || gesture.current) return;
    const points = probes.current.map((probe) => probe?.getBoundingClientRect());
    if (points.length !== 4 || !points[0] || !points[1] || !points[2] || !points[3]) return;
    const map = pointerMap([points[0], points[1], points[2], points[3]], w, h);
    if (!map) return;
    intent.current = poseRef.current;
    cancelFrame();
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    const previous = poseRef.current;
    gesture.current = {
      pointerId: event.pointerId, corner, start: map({ x: event.clientX, y: event.clientY }),
      base: previous?.corner === corner ? previous.target : cornerOf(w, h, corner),
      map, previous, moved: false, reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
    };
  }

  function pointerMove(event: PointerEvent<HTMLButtonElement>) {
    const drag = gesture.current;
    if (drag?.pointerId !== event.pointerId) return;
    event.stopPropagation();
    const point = drag.map({ x: event.clientX, y: event.clientY });
    const dx = point.x - drag.start.x;
    const dy = point.y - drag.start.y;
    if (!drag.moved && Math.hypot(dx, dy) < 1) return;
    drag.moved = true;
    const target = projectCorner(w, h, { x: drag.base.x + dx, y: drag.base.y + dy });
    const c = cornerOf(w, h, drag.corner);
    const angle = dogEarAngle(Math.hypot(target.x - c.x, target.y - c.y) / 2);
    // When picking up a spring in flight, retain its pose at the first
    // instant and give the pointer full control over the next few mm.
    const prior = drag.previous?.corner === drag.corner ? drag.previous : null;
    const initial = dogEarAngle(Math.hypot(drag.base.x - c.x, drag.base.y - c.y) / 2);
    const carried = prior ? (prior.theta - initial) * Math.max(0, 1 - Math.hypot(dx, dy) / 8) : 0;
    intent.current = { corner: drag.corner, target, theta: drag.reduced ? 0 : clamp(angle + carried, 0, Math.PI) };
    velocity.current = 0;
    cancelFrame();
    frame.current = requestAnimationFrame(() => display(intent.current));
  }

  function finish(event: PointerEvent<HTMLButtonElement>, cancelled = false) {
    const drag = gesture.current;
    if (drag?.pointerId !== event.pointerId) return;
    event.stopPropagation();
    gesture.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    if (!drag.moved && !cancelled) {
      toggle(drag.corner);
      return;
    }
    const current = intent.current;
    const c = cornerOf(w, h, drag.corner);
    const depth = current ? Math.hypot(current.target.x - c.x, current.target.y - c.y) / 2 : 0;
    if (cancelled) {
      const saved = bookmarkedPose(folds.bookmark);
      if (saved?.corner !== current?.corner || saved?.target !== drag.previous?.target) {
        cancelFrame();
        display(saved);
      } else settle(saved);
      return;
    }
    display(current);
    const next = current && depth >= BOOKMARK_MM ? { ...current, theta: Math.PI } : null;
    record(next, depth >= 4 && current ? current : undefined);
    settle(next);
  }

  const geometry = active && pose && dogEarGeometry(w, h, pose.corner, pose.target);
  const theta = pose?.theta ?? 0;
  const verso = theta >= Math.PI / 2;
  const basis = geometry && dogEarBasis(geometry.normal, theta);
  const width = w * MM;
  const height = h * MM;
  const paperLift = SHEET.thickness * (1 - Math.cos(theta)) / 2;
  let flap;
  if (basis && geometry) {
    const { x, y, z } = basis;
    const m = geometry.midpoint;
    const offset = verso ? w : 0;
    const xx = verso ? -1 : 1;
    const tx = m.x + x.x * (offset - m.x) - y.x * m.y;
    const ty = m.y + x.y * (offset - m.x) - y.y * m.y;
    const tz = paperLift + x.z * (offset - m.x) - y.z * m.y;
    const transform = `matrix3d(${[xx * x.x, xx * x.y, xx * x.z, 0, y.x, y.y, y.z, 0,
      xx * z.x, xx * z.y, xx * z.z, 0, tx * MM, ty * MM, tz * MM, 1].join(',')})`;
    const shade = 0.29 * (1 - lambert({ x: xx * z.x, y: xx * z.y, z: xx * z.z }, light));
    const shadow = geometry.flap.map((p) => {
      const px = p.x - m.x;
      const py = p.y - m.y;
      const pz = paperLift + x.z * px + y.z * py;
      const zLight = Math.max(0.1, light.z);
      return [
        MM * (m.x + x.x * px + y.x * py - pz * light.x / zLight),
        MM * (m.y + x.y * px + y.y * py - pz * light.y / zLight),
      ].join(',');
    }).join(' ');
    flap = (
      <>
        <div className="hoja-fold-layer" style={{ clipPath: cssPolygon(geometry.stationary) }} aria-hidden="true">
          <svg width={width} height={height}>
            <polygon points={shadow} fill={INK.navy} opacity={0.22 * Math.sin(theta / 2)}
              style={{ filter: `blur(${MM * (0.5 + geometry.depth * Math.sin(theta) * 0.07)}px)` }} />
          </svg>
        </div>
        <div className="hoja-fold-layer" aria-hidden="true" inert
          style={{ background: PAPER, clipPath: cssPolygon(geometry.flap, verso ? w : undefined), transform }}>
          {verso ? back : front}
          <div className="hoja-fold-layer" style={{ background: INK.navy, opacity: shade, mixBlendMode: 'multiply' }} />
        </div>
      </>
    );
  }

  return (
    <div ref={foil} className="hoja-dog-ear" style={{ width, height }} lang={lang}>
      <div className="hoja-fold-print" style={{ clipPath: geometry ? cssPolygon(geometry.stationary) : undefined }}>
        {front}
        <svg className="hoja-fold-layer" width={width} height={height} aria-hidden="true">
          {CORNERS.map((corner) => {
            const crease = folds.creases[corner];
            if (!crease) return null;
            const line = dogEarGeometry(w, h, corner, crease.target)?.hinge;
            return line?.length === 2 && <CreaseMark key={corner} from={line[0]} to={line[1]} folds={crease.folds} light={light} />;
          })}
        </svg>
      </div>
      {flap}
      {active && CORNERS.map((corner, i) => {
        const { x, y } = cornerOf(w, h, corner);
        const kept = folds.bookmark?.corner === corner;
        const folded = pose?.corner === corner && !!geometry && theta > 0;
        const marker = folded && geometry && basis && theta >= Math.PI / 2 ? (() => {
          const { midpoint, depth, normal } = geometry;
          const distance = Math.max(0, depth - 4);
          const handleInsetX = x === 0 ? 6 : -6;
          const handleInsetY = y === 0 ? 6 : -6;
          const z = distance * Math.sin(theta) + paperLift;
          const dx = midpoint.x - distance * normal.x * Math.cos(theta) - x - handleInsetX;
          const dy = midpoint.y - distance * normal.y * Math.cos(theta) - y - handleInsetY;
          return `translate3d(${dx * MM}px, ${dy * MM}px, ${z * MM}px)`;
        })() : undefined;
        const label = lang === 'es'
          ? `${kept ? 'Quitar marca de la esquina' : 'Doblar esquina'} ${names.es[i]}`
          : `${kept ? 'Remove bookmark at' : 'Fold'} ${names.en[i]} corner`;
        return (
          <span key={corner} className="hoja-fold-probe" style={{ left: x * MM, top: y * MM }}
            ref={(element) => { probes.current[i] = element; }}>
            <button type="button" className="hoja-fold-handle" data-corner={corner} aria-label={label}
              aria-pressed={kept} data-fold-lifted={folded && (!kept || theta < Math.PI - 0.001) ? '' : undefined}
              style={{ transform: marker }}
              onClick={(event) => { event.stopPropagation(); if (event.detail === 0) toggle(corner); }}
              onPointerDown={(event) => pointerDown(event, corner)} onPointerMove={pointerMove}
              onPointerUp={(event) => finish(event)} onPointerCancel={(event) => finish(event, true)}
              onLostPointerCapture={(event) => finish(event, true)} />
          </span>
        );
      })}
    </div>
  );
}
