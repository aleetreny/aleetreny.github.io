import { memo, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { RECTO_FACE_DEFS } from '../../faces/registry';
import type { Bi, Lang } from '../../i18n';
import { tx } from '../../i18n';
import { OBJECTS, objectByKind } from '../../objects/registry';
import type { ClusterId, ObjectMeta } from '../../objects/types';
import { POSTER_SLUGS } from '../../poster/landscape';
import { Galley } from '../../reader/Galley';
import { RECTO_FACES, type RectoFaceId } from '../../sheet/ids';
import { COMPANIONS } from '../../shell/companions';
import { TOUR } from '../../shell/routeCore';
import { exhibitScale } from '../../table/exhibit';
import type { createStubTable } from '../../table/stub';
import { FONT, INK, MM, TINT } from '../../tokens';

export type StubTable = ReturnType<typeof createStubTable>;

export const READING_ORDER: RectoFaceId[] = TOUR.map((s) => s.face as RectoFaceId);

/** Every recto page paired with two size-matched instruments. Keeps all 14
 *  canonical pairs from COMPANIONS and adds natural pairs for B1 and A2. */
export const PAGE_OBJECTS: Record<RectoFaceId, readonly [string, string]> = {
  A1: COMPANIONS.A1!,
  B1: ['telescope', 'prism'],
  A2: ['orrery', 'garden'],
  B2: COMPANIONS.B2!,
  C1: COMPANIONS.C1!,
  D1: COMPANIONS.D1!,
  C2: COMPANIONS.C2!,
  D2: COMPANIONS.D2!,
  A3: COMPANIONS.A3!,
  B3: COMPANIONS.B3!,
  C3: COMPANIONS.C3!,
  D3: COMPANIONS.D3!,
  A4: COMPANIONS.A4!,
  B4: COMPANIONS.B4!,
  C4: COMPANIONS.C4!,
  D4: COMPANIONS.D4!,
};

/** Reverse lookup: which page pairs with a given object kind. */
export const PAGE_OF_OBJECT: Partial<Record<string, RectoFaceId>> = Object.fromEntries(
  (Object.entries(PAGE_OBJECTS) as [RectoFaceId, readonly [string, string]][]).flatMap(
    ([face, [a, b]]) => [[a, face], [b, face]],
  ),
);

export const CLUSTER_META: Record<ClusterId, { title: Bi; subtitle: Bi }> = {
  S1: {
    title: { es: 'Materia y vida', en: 'Matter & life' },
    subtitle: { es: 'Morfogénesis, colonias, fluidos y crecimiento', en: 'Morphogenesis, colonies, fluids & growth' },
  },
  S2: {
    title: { es: 'Campos y cosmos', en: 'Fields & cosmos' },
    subtitle: { es: 'Caos, resonancia, ondas y gravedad', en: 'Chaos, resonance, waves & gravity' },
  },
  S3: {
    title: { es: 'Estadística y decisión', en: 'Statistics & decision' },
    subtitle: { es: 'Paradojas, econometría, optimización y azar', en: 'Paradoxes, econometrics, optimisation & chance' },
  },
  T1: {
    title: { es: 'Papel y archivo', en: 'Paper & archive' },
    subtitle: { es: 'Documentos y registro físico', en: 'Documents & physical record' },
  },
  T2: {
    title: { es: 'Mecanismos e ingenio', en: 'Mechanisms & craft' },
    subtitle: { es: 'Cálculo, tiempo, juegos y medida', en: 'Arithmetic, time, games & measurement' },
  },
  T3: {
    title: { es: 'Luz, sentidos y señal', en: 'Light, senses & signal' },
    subtitle: { es: 'Óptica, percepción, sonido y la sala', en: 'Optics, perception, sound & the room' },
  },
};

export const CLUSTER_ORDER: ClusterId[] = ['S3', 'S2', 'S1', 'T3', 'T2'];

export function pageLabel(face: RectoFaceId, lang: Lang): string {
  const stop = TOUR.find((t) => t.face === face);
  if (stop) return tx(stop.label, lang);
  return tx(RECTO_FACE_DEFS[face].title, lang);
}

export function fitScale(meta: ObjectMeta, maxW: number, maxH: number): number {
  return Math.min(maxW / (meta.size.w * MM), maxH / (meta.size.h * MM));
}

export const LiveObject = memo(function LiveObject({
  kind,
  lang,
  active,
  interactive = false,
  pxPerMm = 2.5,
  table,
}: {
  kind: string;
  lang: Lang;
  active: boolean;
  interactive?: boolean;
  pxPerMm?: number;
  table: StubTable;
}) {
  const obj = objectByKind(kind);
  if (!obj) return null;
  const { meta, Component } = obj;
  return (
    <div style={{
      width: meta.size.w * MM,
      height: meta.size.h * MM,
      position: 'relative',
      pointerEvents: interactive ? 'auto' : 'none',
    }}>
      <Suspense fallback={null}>
        <Component lang={lang} active={active} pxPerMm={pxPerMm} reducedMotion={false} table={table} />
      </Suspense>
    </div>
  );
});

export function ExhibitModal({
  kind,
  lang,
  table,
  uv,
  onClose,
  onJumpFace,
}: {
  kind: string;
  lang: Lang;
  table: StubTable;
  uv: boolean;
  onClose: () => void;
  onJumpFace?: (face: RectoFaceId) => void;
}) {
  const obj = objectByKind(kind);
  const [view, setView] = useState({ w: window.innerWidth, h: window.innerHeight });

  useEffect(() => {
    const onResize = () => setView({ w: window.innerWidth, h: window.innerHeight });
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('resize', onResize);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  if (!obj) return null;
  const { meta, Component } = obj;
  const ppm = exhibitScale(meta.size, { w: Math.min(view.w * 0.62, 760), h: view.h * 0.78 });
  const linkedFace = PAGE_OF_OBJECT[kind];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={tx(meta.name, lang)}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 40,
        display: 'grid',
        placeItems: 'center',
        background: uv ? 'rgba(6, 12, 34, 0.84)' : 'rgba(23, 41, 89, 0.54)',
        backdropFilter: 'blur(4px)',
        padding: 24,
      }}
    >
      <div style={{
        display: 'flex',
        gap: 32,
        alignItems: 'center',
        flexWrap: 'wrap',
        justifyContent: 'center',
        maxWidth: '94vw',
        maxHeight: '90vh',
      }}>
        <div style={{
          position: 'relative',
          width: meta.size.w * ppm,
          height: meta.size.h * ppm,
          filter: 'drop-shadow(0 18px 40px rgba(10, 20, 50, 0.35))',
        }}>
          <div style={{
            position: 'absolute',
            width: meta.size.w * MM,
            height: meta.size.h * MM,
            transform: `scale(${ppm / MM})`,
            transformOrigin: '0 0',
          }}>
            <Suspense fallback={null}>
              <Component lang={lang} active pxPerMm={ppm} reducedMotion={false} table={table} />
            </Suspense>
          </div>
        </div>
        <aside style={{
          width: 288,
          background: uv ? '#101d47' : '#ffffff',
          color: uv ? '#ffffff' : INK.navy,
          padding: '18px 20px',
          border: `1px solid ${uv ? 'rgba(218,239,55,.4)' : TINT.line}`,
          borderTop: `3px solid ${INK.lime}`,
          boxShadow: '0 20px 48px rgba(0, 0, 0, 0.25)',
        }}>
          <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            font: `10px ${FONT.code}`,
            letterSpacing: '.06em',
            color: uv ? INK.lime : INK.blue,
            marginBottom: 8,
            textTransform: 'uppercase',
          }}>
            <span>{tx(CLUSTER_META[meta.cluster].title, lang)}</span>
            <span>{meta.size.w}×{meta.size.h} mm</span>
          </div>
          <h2 style={{ margin: '0 0 10px', font: `600 30px/1 ${FONT.display}` }}>{tx(meta.name, lang)}</h2>
          <p style={{ margin: '0 0 10px', font: `14px/1.48 ${FONT.text}` }}>{tx(meta.info.what, lang)}</p>
          <p style={{ margin: 0, font: `13px/1.45 ${FONT.text}`, opacity: 0.74 }}>{tx(meta.info.how, lang)}</p>
          {linkedFace && onJumpFace && (
            <button
              type="button"
              onClick={() => { onClose(); onJumpFace(linkedFace); }}
              style={{
                marginTop: 14,
                width: '100%',
                padding: '7px 10px',
                border: `1px solid ${uv ? INK.lime : INK.blue}`,
                background: 'transparent',
                color: uv ? INK.lime : INK.blue,
                font: `600 11px ${FONT.code}`,
                cursor: 'pointer',
                textAlign: 'left',
              }}
            >
              {lang === 'es'
                ? `→ Ir a ${linkedFace} · ${pageLabel(linkedFace, lang)}`
                : `→ Open ${linkedFace} · ${pageLabel(linkedFace, lang)}`}
            </button>
          )}
        </aside>
      </div>
      <button
        type="button"
        onClick={onClose}
        style={{
          position: 'fixed',
          top: 18,
          right: 20,
          padding: '6px 12px',
          border: `1px solid ${INK.lime}`,
          background: INK.navy,
          color: INK.lime,
          font: `600 11px ${FONT.code}`,
          cursor: 'pointer',
        }}
      >
        {lang === 'es' ? 'Cerrar · esc' : 'Close · esc'}
      </button>
    </div>
  );
}

export function GalleyDrawer({
  slug,
  face,
  lang,
  onRead,
}: {
  slug: string;
  face: RectoFaceId | 'E1';
  lang: Lang;
  onRead: (next: string | null) => void;
}) {
  const siblings = face === 'E1' ? POSTER_SLUGS : RECTO_FACE_DEFS[face].entries;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onRead(null); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onRead]);

  return (
    <div
      className="concept-galley"
      style={{
        position: 'fixed',
        top: 52,
        right: 0,
        bottom: 0,
        width: 'min(580px, 92vw)',
        zIndex: 35,
        ['--galley-right' as string]: '0px',
        ['--galley-width' as string]: '100%',
        boxShadow: '-16px 0 48px rgba(15, 28, 68, 0.22)',
      }}
    >
      <Galley slug={slug} siblings={siblings} face={face} lang={lang} onRead={onRead} />
    </div>
  );
}

/** Tiny 44×44 kinetic 4D tesseract compass: preserves the hypercube topology
 *  as a pocket instrument instead of consuming half the viewport. */
const GRAY = [0, 1, 3, 2];
const COLS = ['A', 'B', 'C', 'D'];
type V4 = [number, number, number, number];
const COMPASS_VERTS: Record<RectoFaceId, V4> = Object.fromEntries(
  RECTO_FACES.map((f) => {
    const g = GRAY[COLS.indexOf(f[0])];
    const h = GRAY[Number(f[1]) - 1];
    return [f, [((g >> 1) & 1) ? 1 : -1, (g & 1) ? 1 : -1, ((h >> 1) & 1) ? 1 : -1, (h & 1) ? 1 : -1] as V4];
  }),
) as Record<RectoFaceId, V4>;
const COMPASS_EDGES: [RectoFaceId, RectoFaceId][] = [];
RECTO_FACES.forEach((a, i) => RECTO_FACES.slice(i + 1).forEach((b) => {
  const d = COMPASS_VERTS[a].reduce((n, x, k) => n + (x !== COMPASS_VERTS[b][k] ? 1 : 0), 0);
  if (d === 1) COMPASS_EDGES.push([a, b]);
}));

export function MiniTesseract({
  face,
  uv,
  size = 46,
}: {
  face: RectoFaceId;
  uv: boolean;
  size?: number;
}) {
  const [angle, setAngle] = useState(0.4);
  const targetRef = useRef(0.4);

  useEffect(() => {
    const idx = READING_ORDER.indexOf(face);
    targetRef.current = 0.4 + idx * 0.42;
  }, [face]);

  useEffect(() => {
    let raf = 0;
    let cur = targetRef.current;
    const tick = (now: number) => {
      cur += (targetRef.current - cur) * 0.1;
      setAngle(cur + Math.sin(now / 2600) * 0.14);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const pts = useMemo(() => {
    const c = Math.cos(angle), s = Math.sin(angle);
    const c2 = Math.cos(angle * 0.65), s2 = Math.sin(angle * 0.65);
    const out = {} as Record<RectoFaceId, { x: number; y: number }>;
    for (const f of RECTO_FACES) {
      const [x0, y0, z0, w0] = COMPASS_VERTS[f];
      const x1 = x0 * c - w0 * s;
      const w1 = x0 * s + w0 * c;
      const y1 = y0 * c2 - z0 * s2;
      const z1 = y0 * s2 + z0 * c2;
      const k4 = 2.8 / (2.8 - w1);
      const k3 = 4.5 / (4.5 - z1 * k4);
      out[f] = { x: x1 * k4 * k3 * (size * 0.16), y: y1 * k4 * k3 * (size * 0.16) };
    }
    return out;
  }, [angle, size]);

  const half = size / 2;
  return (
    <svg width={size} height={size} viewBox={`${-half} ${-half} ${size} ${size}`} aria-hidden="true">
      {COMPASS_EDGES.map(([a, b]) => {
        const hot = a === face || b === face;
        return (
          <line
            key={`${a}-${b}`}
            x1={pts[a].x} y1={pts[a].y} x2={pts[b].x} y2={pts[b].y}
            stroke={hot ? INK.lime : uv ? 'rgba(157,180,246,.42)' : 'rgba(12,74,234,.28)'}
            strokeWidth={hot ? 1.35 : 0.75}
          />
        );
      })}
      {RECTO_FACES.map((f) => (
        <circle
          key={f}
          cx={pts[f].x}
          cy={pts[f].y}
          r={f === face ? 2.8 : 1.15}
          fill={f === face ? INK.lime : uv ? '#9db4f6' : INK.navy}
          stroke={f === face ? INK.navy : 'none'}
          strokeWidth={0.7}
        />
      ))}
    </svg>
  );
}

export function objectsByCluster() {
  return CLUSTER_ORDER.map((id) => ({
    id,
    meta: CLUSTER_META[id],
    items: OBJECTS.filter((o) => o.meta.cluster === id),
  }));
}
