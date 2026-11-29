import { useCallback, useEffect, useRef, useState } from 'react';
import type { Lang } from '../../i18n';
import { FONT, INK, MM, PAPER, SPRING, TINT, pt } from '../../tokens';
import { BODY_SHADOW_FILTER, TABLE_SHADOW, shadowOffset } from '../kit/shadow';
import type { ObjectProps } from '../types';
import {
  BOOK_H,
  BOOK_W,
  LEAF_H,
  LEAF_W,
  MAX_SPREAD,
  PAGE_COUNT,
  edgeThicknessMm,
  lambertTurnLight,
  pageSpec,
  readSessionRibbon,
  spreadPages,
  stepSpring,
  writeSessionRibbon,
  type SpringState,
} from './pages';

const SPREAD_W = BOOK_W * 2;
const BOARD_Y = (BOOK_H - LEAF_H) / 2; // 3 mm top & bottom squares

type ActiveTurn = {
  dir: 1 | -1;
  fromSpread: number;
  toSpread: number;
  spring: SpringState;
  target: 0 | 1;
  dragging: boolean;
};

/** Closed cloth-bound hardcover (102 × 148 mm) in woven ultramarine buckram
 *  with blind-tooled French joint, recessed paper title plate, and silk ribbon. */
function ClosedClothCover({ lang, ribbonSpread }: { lang: Lang; ribbonSpread: number }) {
  const ribbonAtTitle = ribbonSpread === 0;
  return (
    <svg
      width={BOOK_W * MM}
      height={(BOOK_H + 11) * MM}
      viewBox={`0 0 ${BOOK_W} ${BOOK_H + 11}`}
      style={{ display: 'block', overflow: 'visible' }}
      aria-hidden="true"
    >
      <defs>
        {/* True staggered warp-and-weft linen bookcloth micro-weave (crisp at 10 px/mm) */}
        <pattern id="book-cloth-weave" width="0.9" height="0.9" patternUnits="userSpaceOnUse">
          <path d="M0,0.22 H0.45 M0.45,0.67 H0.9" stroke={PAPER} strokeWidth="0.14" opacity="0.08" />
          <path d="M0.22,0.45 V0.9 M0.67,0 V0.45" stroke={PAPER} strokeWidth="0.12" opacity="0.06" />
          <path d="M0.45,0.22 H0.9 M0,0.67 H0.45" stroke={INK.navy} strokeWidth="0.14" opacity="0.14" />
        </pattern>
      </defs>

      {/* Silk bookmark ribbon tail peeking cleanly at bottom-right (clear of OBJ caption on left) */}
      <g transform="translate(76, 146.5)">
        <path
          d="M0,0 L3.8,0 L4.5,7.2 L2.3,5.5 L0.1,7.2 Z"
          fill={ribbonAtTitle ? INK.navy : INK.lime}
          stroke={INK.navy}
          strokeWidth={0.25}
        />
        <line x1={0.7} y1={0} x2={0.8} y2={6.2} stroke={PAPER} strokeWidth={0.14} opacity={0.35} />
        <line x1={3.1} y1={0} x2={3.7} y2={6.2} stroke={INK.navy} strokeWidth={0.14} opacity={0.35} />
      </g>

      <g style={{ filter: BODY_SHADOW_FILTER }}>
        {/* Stacked page block peeking 2.4 mm at the fore-edge */}
        <rect
          x={BOOK_W - 2.6}
          y={2.6}
          width={2.6}
          height={BOOK_H - 5.2}
          fill={PAPER}
          stroke={INK.navy}
          strokeWidth={0.25}
        />
        {[2.0, 1.4, 0.8].map((off) => (
          <line
            key={off}
            x1={BOOK_W - off}
            y1={2.8}
            x2={BOOK_W - off}
            y2={BOOK_H - 2.8}
            stroke={TINT.line}
            strokeWidth={0.18}
          />
        ))}

        {/* Woven cotton headband & tailband hints at top/bottom of spine */}
        <rect x={2} y={0.8} width={9.5} height={1.3} fill={TINT.paperSoft} stroke={INK.navy} strokeWidth={0.2} />
        {[3.4, 5.2, 7.0, 8.8, 10.4].map((x) => (
          <line key={`hb-${x}`} x1={x} y1={0.8} x2={x} y2={2.1} stroke={INK.blue} strokeWidth={0.35} />
        ))}
        <rect x={2} y={BOOK_H - 2.1} width={9.5} height={1.3} fill={TINT.paperSoft} stroke={INK.navy} strokeWidth={0.2} />
        {[3.4, 5.2, 7.0, 8.8, 10.4].map((x) => (
          <line key={`tb-${x}`} x1={x} y1={BOOK_H - 2.1} x2={x} y2={BOOK_H - 0.8} stroke={INK.blue} strokeWidth={0.35} />
        ))}

        {/* Hardcover cloth board */}
        <rect
          x={0}
          y={0}
          width={BOOK_W - 2.2}
          height={BOOK_H}
          rx={1.1}
          fill={INK.blue}
          stroke={INK.navy}
          strokeWidth={0.28}
        />
        <rect
          x={0}
          y={0}
          width={BOOK_W - 2.2}
          height={BOOK_H}
          rx={1.1}
          fill="url(#book-cloth-weave)"
        />

        {/* Navy quarter-cloth spine cap & French-joint hinge groove */}
        <path
          d={`M1.1,0 H13 V${BOOK_H} H1.1 Q0,${BOOK_H} 0,${BOOK_H - 1.1} V1.1 Q0,0 1.1,0 Z`}
          fill={INK.navy}
        />
        <rect x={0} y={0} width={13} height={BOOK_H} fill="url(#book-cloth-weave)" opacity={0.85} />
        <line x1={13} y1={0} x2={13} y2={BOOK_H} stroke={INK.navy} strokeWidth={0.55} />
        <line x1={13.55} y1={0.5} x2={13.55} y2={BOOK_H - 0.5} stroke={TINT.blueSoft} strokeWidth={0.28} opacity={0.6} />

        {/* Blind-debossed perimeter rule on cloth board */}
        <rect
          x={18.5}
          y={7}
          width={BOOK_W - 26.5}
          height={BOOK_H - 14}
          fill="none"
          stroke={INK.navy}
          strokeWidth={0.25}
          opacity={0.45}
        />

        {/* Recessed tipped-in white paper title plate */}
        <g transform="translate(26, 26)">
          {/* Recessed bevel shadow */}
          <rect x={0.4} y={0.5} width={60} height={42} fill={INK.navy} opacity={0.3} />
          <rect x={0} y={0} width={60} height={42} fill={PAPER} stroke={INK.navy} strokeWidth={0.3} />
          <rect x={2} y={2} width={56} height={38} fill="none" stroke={INK.navy} strokeWidth={0.18} />
          <text
            x={30}
            y={12}
            textAnchor="middle"
            fontFamily={FONT.code}
            fontSize={pt(5.5)}
            letterSpacing={0.6}
            fill={TINT.muted}
          >
            UNA HOJA · T1
          </text>
          <text
            x={30}
            y={23.2}
            textAnchor="middle"
            fontFamily={FONT.display}
            fontWeight={700}
            fontSize={pt(18)}
            letterSpacing={0.4}
            fill={INK.navy}
          >
            {lang === 'es' ? 'CUADERNO' : 'NOTEBOOK'}
          </text>
          <line x1={12} y1={27.5} x2={48} y2={27.5} stroke={INK.navy} strokeWidth={0.22} />
          <text
            x={30}
            y={34.5}
            textAnchor="middle"
            fontFamily={FONT.code}
            fontSize={pt(5.5)}
            fill={TINT.muted}
          >
            102 × 148 mm · {PAGE_COUNT} pp.
          </text>
        </g>

        {/* Minimal blind-tooled bookbinder device at lower center */}
        <g transform="translate(56, 114)" fill="none" stroke={PAPER} opacity={0.75}>
          <rect x={-4.5} y={-4.5} width={9} height={9} transform="rotate(45)" strokeWidth={0.28} />
          <circle cx={0} cy={0} r={1.8} strokeWidth={0.28} />
        </g>

        {/* Spine vertical catalogue stamp */}
        <text
          x={6.8}
          y={BOOK_H / 2}
          textAnchor="middle"
          transform={`rotate(-90 6.8 ${BOOK_H / 2})`}
          fontFamily={FONT.code}
          fontSize={pt(5.5)}
          letterSpacing={1.1}
          fill={TINT.paperSoft}
          opacity={0.75}
        >
          DUODÉCIMO · 102×148
        </text>
      </g>
    </svg>
  );
}

/** One physical leaf (or endpaper) of the 102 × 148 mm cloth-bound book. */
function BookLeaf({
  folio,
  side,
  lang,
  shade,
  sheen,
}: {
  folio: number;
  side: 'left' | 'right';
  lang: Lang;
  shade?: number;
  sheen?: number;
}) {
  const spec = pageSpec(folio);
  const isEndpaper = spec.kind === 'front-endpaper' || spec.kind === 'back-endpaper';

  return (
    <div
      data-book-folio={folio}
      style={{
        position: 'relative',
        width: LEAF_W * MM,
        height: LEAF_H * MM,
        background: isEndpaper ? TINT.paperSoft : PAPER,
        boxSizing: 'border-box',
        border: `${0.25 * MM}px solid ${INK.navy}`,
        borderRight: side === 'left' ? `${0.18 * MM}px solid ${TINT.line}` : undefined,
        borderLeft: side === 'right' ? `${0.18 * MM}px solid ${TINT.line}` : undefined,
        overflow: 'hidden',
      }}
    >
      <svg
        width={LEAF_W * MM}
        height={LEAF_H * MM}
        viewBox={`0 0 ${LEAF_W} ${LEAF_H}`}
        style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
        aria-hidden="true"
      >
        {/* Endpaper geometric bookbinder paste-down */}
        {isEndpaper && (
          <>
            <defs>
              <pattern id={`book-endpaper-${side}`} width="6" height="6" patternUnits="userSpaceOnUse">
                <path d="M0,3 H6 M3,0 V6" stroke={TINT.line} strokeWidth="0.18" />
                <circle cx="3" cy="3" r="0.35" fill={TINT.fieldLine} />
              </pattern>
            </defs>
            <rect x={0} y={0} width={LEAF_W} height={LEAF_H} fill={`url(#book-endpaper-${side})`} />
            {spec.kind === 'front-endpaper' && (
              <g transform="translate(22, 46)">
                <rect x={0} y={0} width={52} height={34} fill={PAPER} stroke={INK.navy} strokeWidth={0.25} />
                <rect x={2} y={2} width={48} height={30} fill="none" stroke={TINT.fieldLine} strokeWidth={0.18} />
                <text x={26} y={13} textAnchor="middle" fontFamily={FONT.code} fontSize={pt(5.5)} fill={TINT.muted}>
                  EX LIBRIS
                </text>
                <line x1={10} y1={17} x2={42} y2={17} stroke={INK.navy} strokeWidth={0.2} />
                <text x={26} y={24.5} textAnchor="middle" fontFamily={FONT.display} fontWeight={600} fontSize={pt(11)} fill={INK.navy}>
                  A. TRENY ORTEGA
                </text>
              </g>
            )}
          </>
        )}

        {/* Title leaf (Page 1) — clean typography, zero copyrighted text */}
        {spec.kind === 'title' && (
          <g>
            <rect x={11} y={13} width={LEAF_W - 22} height={LEAF_H - 26} fill="none" stroke={TINT.line} strokeWidth={0.2} />
            <text
              x={LEAF_W / 2}
              y={34}
              textAnchor="middle"
              fontFamily={FONT.code}
              fontSize={pt(6)}
              letterSpacing={0.9}
              fill={TINT.muted}
            >
              UNA HOJA · OBJETO T1
            </text>
            <text
              x={LEAF_W / 2}
              y={52}
              textAnchor="middle"
              fontFamily={FONT.display}
              fontWeight={700}
              fontSize={pt(24)}
              letterSpacing={0.3}
              fill={INK.navy}
            >
              {lang === 'es' ? 'CUADERNO' : 'NOTEBOOK'}
            </text>
            <text
              x={LEAF_W / 2}
              y={61}
              textAnchor="middle"
              fontFamily={FONT.text}
              fontSize={pt(9)}
              fill={TINT.muted}
            >
              {lang === 'es' ? 'Cuarenta y ocho hojas en blanco' : 'Forty-eight blank leaves'}
            </text>
            <line x1={30} y1={69} x2={LEAF_W - 30} y2={69} stroke={INK.navy} strokeWidth={0.25} />
            {/* Original printer's mark */}
            <g transform={`translate(${LEAF_W / 2}, 90)`} fill="none" stroke={INK.blue}>
              <rect x={-5.5} y={-5.5} width={11} height={11} transform="rotate(45)" strokeWidth={0.32} />
              <rect x={-3.5} y={-3.5} width={7} height={7} strokeWidth={0.25} />
              <circle cx={0} cy={0} r={1.1} fill={INK.navy} stroke="none" />
            </g>
            <text
              x={LEAF_W / 2}
              y={116}
              textAnchor="middle"
              fontFamily={FONT.code}
              fontSize={pt(5.5)}
              letterSpacing={0.6}
              fill={TINT.muted}
            >
              MÁLAGA · 102 × 148 mm
            </text>
          </g>
        )}

        {/* Blank leaf (Pages 2..47): Tschichold margins, corner ticks & folio */}
        {spec.kind === 'blank' && (
          <g>
            {/* Subtle corner crop/margin ticks defining the classic reading area */}
            {(() => {
              const x0 = side === 'left' ? 14 : 11;
              const x1 = side === 'left' ? LEAF_W - 11 : LEAF_W - 14;
              const y0 = 15;
              const y1 = LEAF_H - 19;
              const tick = 2.2;
              return (
                <path
                  d={`M${x0},${y0 + tick} V${y0} H${x0 + tick}
                      M${x1 - tick},${y0} H${x1} V${y0 + tick}
                      M${x0},${y1 - tick} V${y1} H${x0 + tick}
                      M${x1 - tick},${y1} H${x1} V${y1 - tick}`}
                  fill="none"
                  stroke={TINT.line}
                  strokeWidth={0.22}
                />
              );
            })()}
            {/* Folio number in bottom outer corner */}
            <text
              x={side === 'left' ? 14 : LEAF_W - 14}
              y={LEAF_H - 10}
              textAnchor={side === 'left' ? 'start' : 'end'}
              fontFamily={FONT.code}
              fontSize={pt(6)}
              fill={spec.hasFleuron ? INK.blue : TINT.muted}
            >
              {String(folio).padStart(2, '0')}
            </text>
            {/* Subtle blank-page fleuron on folio 42 */}
            {spec.hasFleuron && (
              <g transform={`translate(${LEAF_W / 2}, ${LEAF_H / 2})`} fill="none" stroke={TINT.fieldLine}>
                <circle cx={0} cy={0} r={2.2} strokeWidth={0.22} />
                <circle cx={0} cy={0} r={0.55} fill={INK.blue} stroke="none" />
              </g>
            )}
          </g>
        )}

        {/* Colophon leaf (Page 48) */}
        {spec.kind === 'colophon' && (
          <g>
            <line x1={14} y1={42} x2={LEAF_W - 11} y2={42} stroke={INK.navy} strokeWidth={0.25} />
            <text
              x={14}
              y={38}
              fontFamily={FONT.code}
              fontSize={pt(6)}
              letterSpacing={0.8}
              fill={INK.navy}
            >
              {lang === 'es' ? 'COLOFÓN' : 'COLOPHON'}
            </text>
            <text x={14} y={53} fontFamily={FONT.text} fontSize={pt(7.5)} fill={INK.navy}>
              {lang === 'es' ? 'Formato: 102 × 148 mm (duodécimo)' : 'Trim size: 102 × 148 mm (duodecimo)'}
            </text>
            <text x={14} y={61} fontFamily={FONT.text} fontSize={pt(7.5)} fill={INK.navy}>
              {lang === 'es' ? 'Papel: offset blanco 90 g/m² · 48 pp.' : 'Stock: 90 g/m² uncoated white · 48 pp.'}
            </text>
            <text x={14} y={69} fontFamily={FONT.text} fontSize={pt(7.5)} fill={INK.navy}>
              {lang === 'es' ? 'Encuadernación: tela cosida y cinta.' : 'Binding: sewn cloth with silk ribbon.'}
            </text>
            <text x={14} y={81} fontFamily={FONT.text} fontStyle="italic" fontSize={pt(7.5)} fill={TINT.muted}>
              {lang === 'es' ? 'Hojas deliberadamente en blanco.' : 'Leaves intentionally left blank.'}
            </text>
            <line x1={14} y1={92} x2={LEAF_W - 11} y2={92} stroke={TINT.line} strokeWidth={0.2} />
            <text x={14} y={100} fontFamily={FONT.code} fontSize={pt(5.5)} fill={TINT.muted}>
              UNA HOJA · T1 · 48/48
            </text>
            <text x={14} y={LEAF_H - 10} fontFamily={FONT.code} fontSize={pt(6)} fill={TINT.muted}>
              48
            </text>
          </g>
        )}

        {/* Bowed-page gutter curvature shading (lit by top-left LIGHT) */}
        <defs>
          <linearGradient id={`book-gutter-${side}`} x1={side === 'left' ? '0' : '1'} y1="0" x2={side === 'left' ? '1' : '0'} y2="0">
            <stop offset="0%" stopColor={INK.navy} stopOpacity="0" />
            <stop offset="82%" stopColor={INK.navy} stopOpacity="0" />
            <stop offset="94%" stopColor={INK.navy} stopOpacity={side === 'left' ? '0.07' : '0.05'} />
            <stop offset="100%" stopColor={INK.navy} stopOpacity={side === 'left' ? '0.16' : '0.13'} />
          </linearGradient>
        </defs>
        <rect x={0} y={0} width={LEAF_W} height={LEAF_H} fill={`url(#book-gutter-${side})`} />
        {side === 'right' && (
          <rect x={5} y={0} width={10} height={LEAF_H} fill={PAPER} opacity={0.35} />
        )}
      </svg>

      {shade !== undefined && shade > 0.002 && (
        <div
          aria-hidden="true"
          style={{ position: 'absolute', inset: 0, background: INK.navy, opacity: shade, pointerEvents: 'none' }}
        />
      )}
      {sheen !== undefined && sheen > 0.002 && (
        <div
          aria-hidden="true"
          style={{ position: 'absolute', inset: 0, background: PAPER, opacity: sheen, pointerEvents: 'none' }}
        />
      )}
    </div>
  );
}

export default function BookObject({ lang, active, reducedMotion }: ObjectProps) {
  const [ribbonSpread, setRibbonSpread] = useState<number>(() => readSessionRibbon(0));
  const [spread, setSpread] = useState<number>(() => readSessionRibbon(0));
  const [isOpen, setIsOpen] = useState(false);

  const [openP, setOpenP] = useState(0);
  const [turnView, setTurnView] = useState<{
    dir: 1 | -1;
    fromSpread: number;
    toSpread: number;
    progress: number;
  } | null>(null);

  const openSpringRef = useRef<SpringState>({ value: 0, velocity: 0 });
  const openTargetRef = useRef<0 | 1>(0);
  const turnRef = useRef<ActiveTurn | null>(null);
  const dragRef = useRef<{ pointerId: number; dir: 1 | -1; startX: number; leafPx: number } | null>(null);
  const spreadBoxRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number>(0);

  const stopLoop = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const ensureLoop = useCallback(() => {
    if (!active || reducedMotion || rafRef.current !== null) return;
    lastTimeRef.current = performance.now();
    const tick = (now: number) => {
      rafRef.current = null;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTimeRef.current) / 1000));
      lastTimeRef.current = now;
      let keepGoing = false;

      // 1. Cover swing spring
      const openNext = stepSpring(openSpringRef.current, openTargetRef.current, SPRING.fold, dt);
      openSpringRef.current = { value: openNext.value, velocity: openNext.velocity };
      setOpenP(openNext.value);
      if (!openNext.settled) keepGoing = true;

      // 2. Single-leaf turn spring (when not actively corner-dragged)
      const activeTurn = turnRef.current;
      if (activeTurn && !activeTurn.dragging) {
        const turnNext = stepSpring(activeTurn.spring, activeTurn.target, SPRING.fold, dt);
        activeTurn.spring = { value: turnNext.value, velocity: turnNext.velocity };
        if (turnNext.settled) {
          const landed = activeTurn.target === 1 ? activeTurn.toSpread : activeTurn.fromSpread;
          turnRef.current = null;
          setSpread(landed);
          setTurnView(null);
        } else {
          setTurnView({
            dir: activeTurn.dir,
            fromSpread: activeTurn.fromSpread,
            toSpread: activeTurn.toSpread,
            progress: Math.min(1, Math.max(0, turnNext.value)),
          });
          keepGoing = true;
        }
      }

      if (keepGoing) {
        rafRef.current = requestAnimationFrame(tick);
      }
    };
    rafRef.current = requestAnimationFrame(tick);
  }, [active, reducedMotion]);

  useEffect(() => {
    if (!active) {
      stopLoop();
      return;
    }
    if (Math.abs(openSpringRef.current.value - openTargetRef.current) > 0.0008 || (turnRef.current && !turnRef.current.dragging)) {
      ensureLoop();
    }
    return stopLoop;
  }, [active, ensureLoop, stopLoop]);

  const setBookOpen = useCallback(
    (next: boolean) => {
      setIsOpen(next);
      openTargetRef.current = next ? 1 : 0;
      if (next) {
        // Reopening brings you right back to the session ribbon page.
        setSpread(ribbonSpread);
      } else {
        turnRef.current = null;
        setTurnView(null);
      }
      if (reducedMotion || !active) {
        openSpringRef.current = { value: next ? 1 : 0, velocity: 0 };
        setOpenP(next ? 1 : 0);
        return;
      }
      ensureLoop();
    },
    [active, ensureLoop, reducedMotion, ribbonSpread],
  );

  const turnLeaf = useCallback(
    (dir: 1 | -1) => {
      const current = turnRef.current;
      if (current) {
        // Interruptible: reversing direction retargets mid-air without position jump!
        if (dir === -current.dir) {
          current.dragging = false;
          current.target = current.target === 1 ? 0 : 1;
          ensureLoop();
          return;
        }
        const landed = current.target === 1 ? current.toSpread : current.fromSpread;
        const nextSpread = Math.min(MAX_SPREAD, Math.max(0, landed + dir));
        setSpread(landed);
        if (nextSpread === landed) {
          turnRef.current = null;
          setTurnView(null);
          return;
        }
        if (reducedMotion || !active) {
          turnRef.current = null;
          setSpread(nextSpread);
          setTurnView(null);
          return;
        }
        turnRef.current = {
          dir,
          fromSpread: landed,
          toSpread: nextSpread,
          spring: { value: dir === 1 ? 0 : 1, velocity: 0 },
          target: dir === 1 ? 1 : 0,
          dragging: false,
        };
        ensureLoop();
        return;
      }

      const nextSpread = Math.min(MAX_SPREAD, Math.max(0, spread + dir));
      if (nextSpread === spread) return;

      if (reducedMotion || !active) {
        setSpread(nextSpread);
        return;
      }

      turnRef.current = {
        dir,
        fromSpread: spread,
        toSpread: nextSpread,
        spring: { value: dir === 1 ? 0 : 1, velocity: 0 },
        target: dir === 1 ? 1 : 0,
        dragging: false,
      };
      setTurnView({
        dir,
        fromSpread: spread,
        toSpread: nextSpread,
        progress: dir === 1 ? 0 : 1,
      });
      ensureLoop();
    },
    [active, ensureLoop, reducedMotion, spread],
  );

  /** Corner-grab page turn: pull an outer corner across the gutter and let go. */
  const handleCornerDown = (dir: 1 | -1, event: React.PointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0 || turnRef.current) return;
    const nextSpread = Math.min(MAX_SPREAD, Math.max(0, spread + dir));
    if (nextSpread === spread) return;
    event.stopPropagation();
    event.preventDefault();
    if (reducedMotion || !active) {
      setSpread(nextSpread);
      return;
    }
    const box = spreadBoxRef.current?.getBoundingClientRect();
    const leafPx = Math.max(48, (box?.width ?? LEAF_W * 2 * MM) / 2);
    try { event.currentTarget.setPointerCapture?.(event.pointerId); } catch { /* synthetic pointer */ }
    dragRef.current = { pointerId: event.pointerId, dir, startX: event.clientX, leafPx };
    const startP = dir === 1 ? 0.04 : 0.96;
    turnRef.current = {
      dir,
      fromSpread: spread,
      toSpread: nextSpread,
      spring: { value: startP, velocity: 0 },
      target: dir === 1 ? 1 : 0,
      dragging: true,
    };
    setTurnView({ dir, fromSpread: spread, toSpread: nextSpread, progress: startP });
  };

  const onCornerMove = (event: React.PointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    const current = turnRef.current;
    if (!drag || !current || drag.pointerId !== event.pointerId) return;
    event.stopPropagation();
    const delta = (drag.startX - event.clientX) * drag.dir;
    const frac = Math.min(1, Math.max(0, delta / (drag.leafPx * 1.45)));
    const progress = drag.dir === 1 ? frac : 1 - frac;
    current.spring = { value: progress, velocity: 0 };
    setTurnView({ dir: current.dir, fromSpread: current.fromSpread, toSpread: current.toSpread, progress });
  };

  const onCornerUp = (event: React.PointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    const current = turnRef.current;
    if (!drag || !current || drag.pointerId !== event.pointerId) return;
    try { event.currentTarget.releasePointerCapture?.(event.pointerId); } catch { /* synthetic pointer */ }
    const moved = Math.abs(event.clientX - drag.startX);
    dragRef.current = null;
    current.dragging = false;
    // Quick click OR pulling past 42% commits the page turn; releasing earlier falls back.
    const frac = drag.dir === 1 ? current.spring.value : 1 - current.spring.value;
    const commit = moved < 5 || frac >= 0.42;
    current.target = drag.dir === 1 ? (commit ? 1 : 0) : commit ? 0 : 1;
    ensureLoop();
  };

  const placeRibbon = useCallback(
    (targetSpread: number) => {
      setRibbonSpread(targetSpread);
      writeSessionRibbon(targetSpread);
    },
    [],
  );

  const jumpToRibbon = useCallback(() => {
    turnRef.current = null;
    setTurnView(null);
    setSpread(ribbonSpread);
  }, [ribbonSpread]);

  const showSpread = openP > 0.02 || isOpen;
  const displayedSpread =
    turnView && ((turnView.dir === 1 && turnView.progress > 0.5) || (turnView.dir === -1 && turnView.progress < 0.5))
      ? turnView.toSpread
      : spread;
  const [dispL, dispR] = spreadPages(displayedSpread);

  const baseSpread = turnView ? turnView.fromSpread : spread;
  const destSpread = turnView ? turnView.toSpread : spread;
  const [baseL, baseR] = spreadPages(baseSpread);
  const [destL, destR] = spreadPages(destSpread);

  const underLeft = turnView ? (turnView.dir === 1 ? baseL : destL) : baseL;
  const underRight = turnView ? (turnView.dir === 1 ? destR : baseR) : baseR;
  const movingFront = turnView ? (turnView.dir === 1 ? baseR : destR) : 0;
  const movingBack = turnView ? (turnView.dir === 1 ? destL : baseL) : 0;

  const thickness = edgeThicknessMm(displayedSpread);
  const turnLight = turnView ? lambertTurnLight(turnView.progress) : null;
  const onRibbon = displayedSpread === ribbonSpread;

  const coverAngleDeg = -openP * 180;
  const spineShiftMm = openP * BOOK_W;
  const liftSh = shadowOffset(Math.sin(openP * Math.PI) * 6);

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (!isOpen) {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        setBookOpen(true);
      }
      return;
    }
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      turnLeaf(1);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      turnLeaf(-1);
    } else if (event.key === 'b' || event.key === 'B') {
      event.preventDefault();
      placeRibbon(displayedSpread);
    } else if (event.key === 'g' || event.key === 'G') {
      event.preventDefault();
      jumpToRibbon();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      setBookOpen(false);
    }
  };

  const formatFolioRange = (l: number, r: number) => {
    if (l <= 0) return lang === 'es' ? 'Portada · 01' : 'Title · 01';
    if (r > PAGE_COUNT) return lang === 'es' ? '48 · Colofón' : '48 · Colophon';
    return `${String(l).padStart(2, '0')}–${String(r).padStart(2, '0')} / ${PAGE_COUNT}`;
  };

  return (
    <div
      role="region"
      tabIndex={0}
      aria-label={
        isOpen
          ? lang === 'es'
            ? `Libro abierto, ${formatFolioRange(dispL, dispR)}. Flechas para pasar hojas, B para mover la cinta.`
            : `Open cloth-bound book, ${formatFolioRange(dispL, dispR)}. Arrow keys to turn leaves, B to set ribbon.`
          : lang === 'es'
            ? 'Libro encuadernado en tela de 102 × 148 mm. Pulsa para abrir.'
            : 'Cloth-bound book, 102 × 148 mm. Press to open.'
      }
      data-book-open={isOpen ? 'true' : 'false'}
      data-book-spread={displayedSpread}
      data-book-ribbon={ribbonSpread}
      onKeyDown={handleKeyDown}
      style={{
        position: 'relative',
        width: BOOK_W * MM,
        height: BOOK_H * MM,
        zIndex: showSpread ? 22 : 1,
        userSelect: 'none',
      }}
    >
      {/* Open book spread: 204 × 148 mm */}
      {showSpread && (
        <div
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width: SPREAD_W * MM,
            height: BOOK_H * MM,
            opacity: Math.min(1, openP * 2.2),
            perspective: 1500 * MM,
          }}
        >
          {/* Hardcover cloth boards lying flat open */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: INK.blue,
              borderRadius: 1.1 * MM,
              border: `${0.28 * MM}px solid ${INK.navy}`,
              boxShadow: TABLE_SHADOW,
            }}
          />
          {/* Navy spine strip running down center back */}
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              left: (BOOK_W - 4.5) * MM,
              top: 0,
              width: 9 * MM,
              height: BOOK_H * MM,
              background: INK.navy,
            }}
          />

          {/* Proportional stacked page-block edges left & right */}
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              left: (BOOK_W - LEAF_W - thickness.left) * MM,
              top: BOARD_Y * MM,
              width: thickness.left * MM,
              height: LEAF_H * MM,
              background: TINT.paperSoft,
              border: `${0.2 * MM}px solid ${INK.navy}`,
              borderRight: 'none',
            }}
          />
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              left: (BOOK_W + LEAF_W) * MM,
              top: BOARD_Y * MM,
              width: thickness.right * MM,
              height: LEAF_H * MM,
              background: TINT.paperSoft,
              border: `${0.2 * MM}px solid ${INK.navy}`,
              borderLeft: 'none',
            }}
          />

          {/* Open two-leaf block */}
          <div
            ref={spreadBoxRef}
            style={{
              position: 'absolute',
              left: (BOOK_W - LEAF_W) * MM,
              top: BOARD_Y * MM,
              width: LEAF_W * 2 * MM,
              height: LEAF_H * MM,
              display: 'flex',
              transformStyle: 'preserve-3d',
            }}
          >
            <BookLeaf folio={underLeft} side="left" lang={lang} />
            <BookLeaf folio={underRight} side="right" lang={lang} />

            {/* Cast shadow beneath moving leaf */}
            {turnView && turnLight && (
              <div
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  top: 0,
                  left: turnLight.shadowSide === 'right' ? LEAF_W * MM : 0,
                  width: LEAF_W * MM,
                  height: LEAF_H * MM,
                  background: `linear-gradient(${turnLight.shadowSide === 'right' ? '90deg' : '270deg'}, rgba(23,41,89,${turnLight.castAlpha.toFixed(3)}) 0%, rgba(23,41,89,0) 65%)`,
                  pointerEvents: 'none',
                  zIndex: 3,
                }}
              />
            )}

            {/* Turning leaf */}
            {turnView && turnLight && (
              <div
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  left: LEAF_W * MM,
                  top: 0,
                  width: LEAF_W * MM,
                  height: LEAF_H * MM,
                  transformOrigin: '0% 50%',
                  transformStyle: 'preserve-3d',
                  transform: `rotateY(${(-turnView.progress * 180).toFixed(2)}deg)`,
                  zIndex: 6,
                  pointerEvents: 'none',
                }}
              >
                <div style={{ position: 'absolute', inset: 0, backfaceVisibility: 'hidden' }}>
                  <BookLeaf folio={movingFront} side="right" lang={lang} shade={turnLight.frontShade} sheen={turnLight.sheen} />
                </div>
                <div style={{ position: 'absolute', inset: 0, backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}>
                  <BookLeaf folio={movingBack} side="left" lang={lang} shade={turnLight.backShade} sheen={turnLight.sheen} />
                </div>
              </div>
            )}

            {/* Silk bookmark ribbon: drapes over current spread if bookmarked here,
                otherwise peeks subtly at the spine gutter toward the bookmarked side */}
            <svg
              aria-hidden="true"
              width={LEAF_W * 2 * MM}
              height={(LEAF_H + 14) * MM}
              viewBox={`0 0 ${LEAF_W * 2} ${LEAF_H + 14}`}
              style={{
                position: 'absolute',
                left: 0,
                top: 0,
                pointerEvents: 'none',
                overflow: 'visible',
                zIndex: 7,
              }}
            >
              {onRibbon ? (
                <g>
                  {/* Soft organic S-curve cast shadow draping gently left of spine
                      so the V-tail sits cleanly in the gap clear of both caption and controls */}
                  <path
                    d={`M${LEAF_W + 1.4},-2 C${LEAF_W - 2.2},36 ${LEAF_W + 0.5},82 ${LEAF_W - 11.5},${LEAF_H + 9.5} L${LEAF_W - 13.4},${LEAF_H + 7.4} L${LEAF_W - 15.1},${LEAF_H + 9.5} C${LEAF_W - 3.0},82 ${LEAF_W - 5.4},36 ${LEAF_W - 1.8},-2 Z`}
                    fill={INK.navy}
                    opacity={0.14}
                    transform="translate(1.2, 1.5)"
                  />
                  {/* Active silk ribbon in lime with fine selvedge edges (L3: selected state) */}
                  <path
                    d={`M${LEAF_W + 1.4},-2 C${LEAF_W - 2.2},36 ${LEAF_W + 0.5},82 ${LEAF_W - 11.5},${LEAF_H + 9.5} L${LEAF_W - 13.4},${LEAF_H + 7.4} L${LEAF_W - 15.1},${LEAF_H + 9.5} C${LEAF_W - 3.0},82 ${LEAF_W - 5.4},36 ${LEAF_W - 1.8},-2 Z`}
                    fill={INK.lime}
                    stroke={INK.navy}
                    strokeWidth={0.25}
                  />
                  <path
                    d={`M${LEAF_W - 0.2},-2 C${LEAF_W - 3.8},36 ${LEAF_W - 1.2},82 ${LEAF_W - 13.3},${LEAF_H + 7.4}`}
                    fill="none"
                    stroke={INK.navy}
                    strokeWidth={0.14}
                    strokeDasharray="0.9 0.7"
                    opacity={0.35}
                  />
                </g>
              ) : (
                /* Ribbon tucked inside the page block on either left or right side */
                <g
                  transform={`translate(${ribbonSpread < displayedSpread ? LEAF_W - 24 : LEAF_W + 18}, ${LEAF_H - 0.5})`}
                >
                  <path
                    d="M0,0 L3.6,0 L4.1,8.8 L2.0,6.9 L0,8.8 Z"
                    fill={INK.blue}
                    stroke={INK.navy}
                    strokeWidth={0.25}
                  />
                </g>
              )}
            </svg>

            {/* Draggable outer page corners for tactile corner-pull page turning */}
            {displayedSpread > 0 && (
              <button
                type="button"
                data-book-corner-left
                onPointerDown={(e) => handleCornerDown(-1, e)}
                onPointerMove={onCornerMove}
                onPointerUp={onCornerUp}
                onPointerCancel={onCornerUp}
                aria-label={lang === 'es' ? 'Tirar de la esquina izquierda para retroceder' : 'Pull left corner to turn back'}
                style={{
                  position: 'absolute',
                  left: 0,
                  bottom: 0,
                  width: 18 * MM,
                  height: 18 * MM,
                  padding: 0,
                  border: 'none',
                  background: 'transparent',
                  cursor: 'grab',
                  zIndex: 8,
                  touchAction: 'none',
                }}
              />
            )}
            {displayedSpread < MAX_SPREAD && (
              <button
                type="button"
                data-book-corner-right
                onPointerDown={(e) => handleCornerDown(1, e)}
                onPointerMove={onCornerMove}
                onPointerUp={onCornerUp}
                onPointerCancel={onCornerUp}
                aria-label={lang === 'es' ? 'Tirar de la esquina derecha para avanzar' : 'Pull right corner to turn leaf'}
                style={{
                  position: 'absolute',
                  right: 0,
                  bottom: 0,
                  width: 18 * MM,
                  height: 18 * MM,
                  padding: 0,
                  border: 'none',
                  background: 'transparent',
                  cursor: 'grab',
                  zIndex: 8,
                  touchAction: 'none',
                }}
              />
            )}
          </div>

          {/* Crisp minimal control strip cleanly below the right leaf (never overlaps OBJ·03 caption) */}
          <div
            style={{
              position: 'absolute',
              left: (BOOK_W + 2) * MM,
              right: 0,
              top: (BOOK_H + 3.2) * MM,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 1.5 * MM,
              fontFamily: FONT.code,
              fontSize: pt(5.8) * MM,
              zIndex: 9,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 1.5 * MM }}>
              <button
                type="button"
                data-book-prev
                disabled={displayedSpread <= 0}
                onClick={(e) => {
                  e.stopPropagation();
                  turnLeaf(-1);
                }}
                aria-label={lang === 'es' ? 'Hoja anterior' : 'Previous leaf'}
                style={btnStyle(displayedSpread <= 0, false)}
              >
                ‹
              </button>
              <span style={{ minWidth: 22 * MM, textAlign: 'center', color: INK.navy, fontVariantNumeric: 'tabular-nums' }}>
                {formatFolioRange(dispL, dispR)}
              </span>
              <button
                type="button"
                data-book-next
                disabled={displayedSpread >= MAX_SPREAD}
                onClick={(e) => {
                  e.stopPropagation();
                  turnLeaf(1);
                }}
                aria-label={lang === 'es' ? 'Hoja siguiente' : 'Next leaf'}
                style={btnStyle(displayedSpread >= MAX_SPREAD, false)}
              >
                ›
              </button>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 1.5 * MM }}>
              <button
                type="button"
                data-book-ribbon-btn
                onClick={(e) => {
                  e.stopPropagation();
                  if (onRibbon) return;
                  placeRibbon(displayedSpread);
                }}
                style={btnStyle(false, onRibbon)}
              >
                {onRibbon
                  ? lang === 'es'
                    ? 'Cinta aquí'
                    : 'Ribbon here'
                  : lang === 'es'
                    ? 'Mover cinta'
                    : 'Place ribbon'}
              </button>
              {!onRibbon && (
                <button
                  type="button"
                  data-book-ribbon-go
                  onClick={(e) => {
                    e.stopPropagation();
                    jumpToRibbon();
                  }}
                  style={btnStyle(false, false)}
                >
                  {lang === 'es' ? `Ir a cinta` : `To ribbon`}
                </button>
              )}
              <button
                type="button"
                data-book-close
                onClick={(e) => {
                  e.stopPropagation();
                  setBookOpen(false);
                }}
                aria-label={lang === 'es' ? 'Cerrar libro' : 'Close book'}
                style={btnStyle(false, false)}
              >
                {lang === 'es' ? 'Cerrar ×' : 'Close ×'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Closed / swinging front hardcover */}
      {openP < 0.96 && (
        <div
          style={{
            position: 'absolute',
            left: spineShiftMm * MM,
            top: 0,
            width: BOOK_W * MM,
            height: BOOK_H * MM,
            perspective: 1500 * MM,
            pointerEvents: isOpen ? 'none' : 'auto',
            zIndex: 12,
          }}
        >
          <button
            type="button"
            data-book-cover
            aria-label={lang === 'es' ? 'Abrir libro encuadernado' : 'Open cloth-bound book'}
            onClick={() => setBookOpen(true)}
            style={{
              display: 'block',
              width: BOOK_W * MM,
              height: BOOK_H * MM,
              padding: 0,
              border: 'none',
              background: 'transparent',
              cursor: 'pointer',
              transformOrigin: '0% 50%',
              transform: `rotateY(${coverAngleDeg.toFixed(2)}deg)`,
              backfaceVisibility: 'hidden',
              filter:
                openP > 0.02
                  ? `drop-shadow(${(liftSh.dx * MM).toFixed(1)}px ${(liftSh.dy * MM).toFixed(1)}px ${(liftSh.blur * MM).toFixed(1)}px rgba(23,41,89,0.22))`
                  : undefined,
            }}
          >
            <ClosedClothCover lang={lang} ribbonSpread={ribbonSpread} />
          </button>
        </div>
      )}
    </div>
  );
}

function btnStyle(disabled: boolean, activeLime: boolean): React.CSSProperties {
  return {
    border: `${0.25 * MM}px solid ${disabled ? TINT.line : INK.navy}`,
    background: activeLime ? INK.lime : PAPER,
    color: disabled ? TINT.muted : INK.navy,
    borderRadius: 0.7 * MM,
    padding: `${0.85 * MM}px ${2.2 * MM}px`,
    fontFamily: FONT.code,
    fontSize: pt(5.8) * MM,
    lineHeight: 1.1,
    cursor: disabled ? 'default' : 'pointer',
    opacity: disabled ? 0.45 : 1,
  };
}
