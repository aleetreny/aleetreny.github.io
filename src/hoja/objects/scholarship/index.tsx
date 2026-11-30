import '../passport/object-style.css';
import { useCallback, useEffect, useRef, useState } from 'react';
import { tx, type Lang } from '../../i18n';
import { FONT, INK, MM, PAPER, SPRING, TINT, pt } from '../../tokens';
import { TABLE_SHADOW, shadowOffset } from '../kit/shadow';
import type { ObjectProps } from '../types';
import {
  ENV_H,
  ENV_W,
  PANEL_H,
  SCHOLARSHIP_CARDS,
  SHEET_W,
  buildWaxPuddlePath,
  envelopeKinematics,
  stepSpring,
  type ScholarshipRecord,
  type SpringState,
} from './letters';

const WAX_OUTER_PATH = buildWaxPuddlePath(11.6, 11, 72);
const WAX_INNER_RIM = buildWaxPuddlePath(9.9, 9, 64);

/** Ultramarine sealing wax relief with an ORIGINAL academic/origami signet.
 *  Lit strictly by LIGHT (top-left) using only INK.blue, TINT.blueSoft, TINT.blueHover, INK.navy. */
function WaxSeal({ cx, cy }: { cx: number; cy: number }) {
  const sh = shadowOffset(2.6);
  return (
    <g transform={`translate(${cx}, ${cy})`}>
      {/* Cast shadow of the 2.6 mm thick wax relief down-right */}
      <path d={WAX_OUTER_PATH} fill={INK.navy} opacity={0.22} transform={`translate(${sh.dx.toFixed(2)}, ${sh.dy.toFixed(2)})`} />

      {/* Base poured ultramarine wax mass */}
      <path d={WAX_OUTER_PATH} fill={TINT.blueHover} stroke={INK.navy} strokeWidth={0.25} />

      {/* Top-left lit outer bevel (light catches upper-left shoulder of the poured wax) */}
      <path d={WAX_INNER_RIM} fill={INK.blue} transform="translate(-0.35, -0.4)" />

      {/* Raised toroidal wax rim pressed out around the signet stamp */}
      <circle cx={-0.35} cy={-0.35} r={8.6} fill="none" stroke={TINT.blueSoft} strokeWidth={1.1} opacity={0.7} />
      <circle cx={0.35} cy={0.35} r={8.6} fill="none" stroke={INK.navy} strokeWidth={1.0} opacity={0.45} />
      <circle cx={0} cy={0} r={8.5} fill={INK.blue} stroke={TINT.blueHover} strokeWidth={0.4} />

      {/* Recessed circular impression basin */}
      <circle cx={0} cy={0} r={7.3} fill={TINT.blueHover} />
      <circle cx={0.35} cy={0.35} r={7.0} fill={INK.blue} />
      <circle cx={0} cy={0} r={7.3} fill="none" stroke={INK.navy} strokeWidth={0.28} opacity={0.55} />
      {/* Rim highlight catching bottom-right inner wall */}
      <path d="M5.1,5.1 A7.2,7.2 0 0,1 -5.1,5.1" fill="none" stroke={TINT.blueSoft} strokeWidth={0.35} opacity={0.55} />

      {/* ORIGINAL embossed signet: beaded border + folded-sheet diamond + laurel arcs */}
      <circle cx={0} cy={0} r={5.9} fill="none" stroke={TINT.blueSoft} strokeWidth={0.25} strokeDasharray="0.7 0.7" opacity={0.75} />

      {/* Embossed relief shadow (offset +0.35, +0.35 toward bottom-right) */}
      <g transform="translate(0.35, 0.35)" fill="none" stroke={INK.navy} opacity={0.55}>
        <polygon points="0,-4.4 3.4,0 0,4.4 -3.4,0" strokeWidth={0.55} />
        <line x1={0} y1={-4.4} x2={0} y2={4.4} strokeWidth={0.35} />
        <line x1={-3.4} y1={0} x2={3.4} y2={0} strokeWidth={0.35} />
        <path d="M-4.6,-2.2 Q-5.4,0 -4.2,2.6 M4.6,-2.2 Q5.4,0 4.2,2.6" strokeWidth={0.45} strokeLinecap="round" />
      </g>

      {/* Embossed relief highlight (offset -0.22, -0.22 toward top-left LIGHT) */}
      <g transform="translate(-0.22, -0.22)" fill="none" stroke={TINT.blueSoft} opacity={0.85}>
        <polygon points="0,-4.4 3.4,0 0,4.4 -3.4,0" strokeWidth={0.5} />
        <line x1={0} y1={-4.4} x2={0} y2={4.4} strokeWidth={0.32} />
        <line x1={-3.4} y1={0} x2={3.4} y2={0} strokeWidth={0.32} />
        <path d="M-4.6,-2.2 Q-5.4,0 -4.2,2.6 M4.6,-2.2 Q5.4,0 4.2,2.6" strokeWidth={0.42} strokeLinecap="round" />
      </g>

      {/* Raised ultramarine top ridge + crisp top-left wax catchlight */}
      <g fill="none" stroke={INK.blue}>
        <polygon points="0,-4.4 3.4,0 0,4.4 -3.4,0" strokeWidth={0.32} />
        <circle cx={0} cy={0} r={1.05} fill={TINT.blueSoft} stroke={INK.navy} strokeWidth={0.25} />
      </g>
      <path
        d="M-8.8,-2.2 A9.1,9.1 0 0,1 -2.2,-8.8"
        fill="none"
        stroke={PAPER}
        strokeWidth={0.65}
        strokeLinecap="round"
        opacity={0.45}
      />
    </g>
  );
}

/** One scholarship entry printed cleanly onto a panel of the tri-fold letter
 *  using strictly the real card text from fixtures/site-settings.json. */
function ScholarshipPanelContent({
  card,
  lang,
  selected,
  onSelect,
}: {
  card: ScholarshipRecord;
  lang: Lang;
  selected: boolean;
  onSelect: () => void;
}) {
  const title = tx(card.title, lang);
  const label = tx(card.label, lang);
  const blurb = tx(card.blurb, lang);
  const amount = card.barCaption ? tx(card.barCaption, lang) : '';
  const note = card.note ? tx(card.note, lang) : '';

  return (
    <div
      data-scholarship-card={card.id}
      role="button"
      tabIndex={0}
      aria-label={title}
      aria-pressed={selected}
      onKeyDown={(event) => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        event.stopPropagation();
        onSelect();
      }}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        padding: `${5.5 * MM}px ${9 * MM}px`,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        boxSizing: 'border-box',
        cursor: 'pointer',
      }}
    >
      {/* Left selected lime edge bar (L3: lime strictly for selected state) */}
      {selected && (
        <span
          aria-hidden="true"
          style={{
            position: 'absolute',
            left: 0,
            top: 4 * MM,
            bottom: 4 * MM,
            width: 1.4 * MM,
            background: INK.blue,
          }}
        />
      )}

      {/* Top row: monogram seal + institution title + awarded amount */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 4 * MM }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 3.5 * MM }}>
          <span
            aria-hidden="true"
            style={{
              width: 10.5 * MM,
              height: 10.5 * MM,
              borderRadius: '50%',
              border: `${0.3 * MM}px solid ${INK.navy}`,
              background: TINT.paperSoft,
              color: INK.navy,
              display: 'grid',
              placeItems: 'center',
              fontFamily: FONT.display,
              fontWeight: 700,
              fontSize: pt(11) * MM,
              flexShrink: 0,
            }}
          >
            {card.glyph}
          </span>
          <div>
            <div
              style={{
                fontFamily: FONT.display,
                fontWeight: 700,
                fontSize: pt(14) * MM,
                lineHeight: 1.05,
                color: INK.navy,
              }}
            >
              {title}
            </div>
            <div
              style={{
                marginTop: 0.8 * MM,
                fontFamily: FONT.code,
                fontSize: pt(7.5) * MM,
                color: TINT.muted,
                letterSpacing: '0.03em',
              }}
            >
              {label}
            </div>
          </div>
        </div>

        {amount && (
          <div
            style={{
              fontFamily: FONT.display,
              fontWeight: 700,
              fontSize: pt(24) * MM,
              lineHeight: 0.95,
              color: INK.blue,
              fontVariantNumeric: 'tabular-nums',
              letterSpacing: '-0.01em',
            }}
          >
            {amount}
          </div>
        )}
      </div>

      {/* Hairline divider + real fixture blurb & optional note */}
      <div
        style={{
          borderTop: `${0.25 * MM}px solid ${TINT.line}`,
          paddingTop: 3.2 * MM,
          display: 'flex',
          alignItems: 'baseline',
          justifyContent: 'space-between',
          gap: 4 * MM,
        }}
      >
        <p
          style={{
            margin: 0,
            fontFamily: FONT.text,
            fontSize: pt(9) * MM,
            lineHeight: 1.35,
            color: INK.navy,
          }}
        >
          {blurb}
        </p>
        {note && (
          <span
            style={{
              fontFamily: FONT.code,
              fontSize: pt(7.5) * MM,
              color: TINT.muted,
              whiteSpace: 'nowrap',
            }}
          >
            {note}
          </span>
        )}
      </div>
    </div>
  );
}

export default function ScholarshipObject({ lang, active, reducedMotion }: ObjectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<ScholarshipRecord['id'] | null>(null);
  const [openP, setOpenP] = useState(0);

  const springRef = useRef<SpringState>({ value: 0, velocity: 0 });
  const targetRef = useRef<0 | 1>(0);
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
      const next = stepSpring(springRef.current, targetRef.current, SPRING.fold, dt);
      springRef.current = { value: next.value, velocity: next.velocity };
      setOpenP(next.value);
      if (!next.settled) {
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
    if (Math.abs(springRef.current.value - targetRef.current) > 0.0008) {
      ensureLoop();
    }
    return stopLoop;
  }, [active, ensureLoop, stopLoop]);

  const setEnvelopeOpen = useCallback(
    (next: boolean) => {
      setIsOpen(next);
      targetRef.current = next ? 1 : 0;
      if (!next) setSelectedId(null);
      if (reducedMotion || !active) {
        springRef.current = { value: next ? 1 : 0, velocity: 0 };
        setOpenP(next ? 1 : 0);
        return;
      }
      ensureLoop();
    },
    [active, ensureLoop, reducedMotion],
  );

  const kin = envelopeKinematics(openP);
  const showLetter = openP > 0.14 || isOpen;
  const kareema = SCHOLARSHIP_CARDS[0];
  const telefonica = SCHOLARSHIP_CARDS[1];
  const sheetLeftMm = (ENV_W - SHEET_W) / 2; // 7 mm inset each side

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (!isOpen && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      setEnvelopeOpen(true);
    } else if (isOpen && event.key === 'Escape') {
      event.preventDefault();
      setEnvelopeOpen(false);
    } else if (isOpen && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      event.preventDefault();
      setSelectedId((prev) =>
        prev === 'kareema-scholarship' ? 'telefonica-scholarship' : 'kareema-scholarship',
      );
    }
  };

  return (
    <div
      role="region"
      tabIndex={0}
      aria-label={
        isOpen
          ? lang === 'es'
            ? 'Sobre C6 abierto con pliego en tres de las becas Fundación Kareema y Fundación Telefónica.'
            : 'Open C6 envelope with tri-fold sheet carrying the Fundación Kareema and Fundación Telefónica scholarships.'
          : lang === 'es'
            ? 'Sobre C6 de 162 × 114 mm sellado con lacre azul ultramar. Pulsa para abrir.'
            : 'C6 envelope (162 × 114 mm) sealed with ultramarine wax. Press to open.'
      }
      data-scholarship-open={isOpen ? 'true' : 'false'}
      data-table-detail={isOpen ? `0 -32 ${ENV_W} ${32 + envelopeKinematics(1).sheetCenterTopMm + 2 * PANEL_H}` : undefined}
      data-table-lifted={showLetter ? '' : undefined}
      onKeyDown={handleKeyDown}
      style={{
        position: 'relative',
        width: ENV_W * MM,
        height: ENV_H * MM,
        zIndex: showLetter ? 25 : 1,
        perspective: 1400 * MM,
        userSelect: 'none',
      }}
    >
      {/* Back interior of the C6 envelope pocket (revealed when top flap lifts) */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: TINT.paperSoft,
          border: `${0.25 * MM}px solid ${INK.navy}`,
          boxShadow: TABLE_SHADOW,
          overflow: 'hidden',
        }}
      >
        {/* Fine security envelope interior lining pattern */}
        <svg width={ENV_W * MM} height={ENV_H * MM} viewBox={`0 0 ${ENV_W} ${ENV_H}`} aria-hidden="true">
          <defs>
            <pattern id="schol-lining" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <line x1="0" y1="0" x2="0" y2="4" stroke={TINT.fieldLine} strokeWidth={0.25} />
            </pattern>
          </defs>
          <rect x={0} y={0} width={ENV_W} height={ENV_H} fill="url(#schol-lining)" opacity={0.7} />
        </svg>
      </div>

      {/* Hinged triangular top flap (rotates open upward around y = 0) */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: ENV_W * MM,
          height: 66 * MM,
          transformOrigin: '50% 0%',
          transformStyle: 'preserve-3d',
          transform: `rotateX(${kin.flapDeg.toFixed(2)}deg)`,
          zIndex: kin.flapDeg > 82 ? 2 : 9,
          pointerEvents: isOpen ? 'none' : 'auto',
        }}
      >
        {/* Front (outside) of the sealed top flap with ultramarine wax relief */}
        <button
          type="button"
          data-scholarship-seal
          aria-label={lang === 'es' ? 'Romper lacre y abrir sobre C6' : 'Open C6 wax-sealed envelope'}
          onClick={() => setEnvelopeOpen(true)}
          style={{
            position: 'absolute',
            inset: 0,
            padding: 0,
            border: 'none',
            background: 'transparent',
            cursor: 'pointer',
            backfaceVisibility: 'hidden',
          }}
        >
          <svg
            width={ENV_W * MM}
            height={78 * MM}
            viewBox={`0 0 ${ENV_W} 78`}
            style={{ display: 'block', overflow: 'visible' }}
            aria-hidden="true"
          >
            <defs>
              <pattern id="schol-flap-laid" width="12" height="2.4" patternUnits="userSpaceOnUse">
                <line x1="0" y1="1.2" x2="12" y2="1.2" stroke={TINT.line} strokeWidth={0.25} opacity="0.5" />
              </pattern>
            </defs>
            {/* Subtle cast shadow beneath triangular flap onto envelope body */}
            <path
              d={`M0,0 L${ENV_W},0 L${ENV_W / 2 + 3.5},61.5 Q${ENV_W / 2},64.8 ${ENV_W / 2 - 3.5},61.5 Z`}
              fill={INK.navy}
              opacity={0.12}
              transform="translate(0.9, 1.4)"
            />
            {/* Triangular top flap */}
            <path
              d={`M0.125,0.125 L${ENV_W - 0.125},0.125 L${ENV_W / 2 + 3.5},61.2 Q${ENV_W / 2},64.4 ${ENV_W / 2 - 3.5},61.2 Z`}
              fill={PAPER}
              stroke={INK.navy}
              strokeWidth={0.25}
            />
            <path
              d={`M0.125,0.125 L${ENV_W - 0.125},0.125 L${ENV_W / 2 + 3.5},61.2 Q${ENV_W / 2},64.4 ${ENV_W / 2 - 3.5},61.2 Z`}
              fill="url(#schol-flap-laid)"
            />
            {/* Delicate inner deckle/crease border */}
            <path
              d={`M4,2 L${ENV_W - 4},2 L${ENV_W / 2},59.2 Z`}
              fill="none"
              stroke={TINT.line}
              strokeWidth={0.25}
            />
            {/* Ultramarine sealing wax sitting right on the flap apex */}
            <WaxSeal cx={ENV_W / 2} cy={58.5} />
          </svg>
        </button>

        {/* Back (inside lined surface) of the top flap, visible once folded open */}
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            backfaceVisibility: 'hidden',
            transform: 'rotateX(180deg)',
          }}
        >
          <svg width={ENV_W * MM} height={66 * MM} viewBox={`0 0 ${ENV_W} 66`} style={{ display: 'block' }}>
            <path
              d={`M0.125,0.125 L${ENV_W - 0.125},0.125 L${ENV_W / 2 + 3.5},61.2 Q${ENV_W / 2},64.4 ${ENV_W / 2 - 3.5},61.2 Z`}
              fill={TINT.paperSoft}
              stroke={INK.navy}
              strokeWidth={0.25}
            />
            <path
              d={`M4,2 L${ENV_W - 4},2 L${ENV_W / 2},59.2 Z`}
              fill="none"
              stroke={TINT.fieldLine}
              strokeWidth={0.25}
              strokeDasharray="1.2 1.2"
            />
            {kin.flapShade > 0.004 && (
              <path
                d={`M0,0 L${ENV_W},0 L${ENV_W / 2 + 3.5},61.2 Q${ENV_W / 2},64.4 ${ENV_W / 2 - 3.5},61.2 Z`}
                fill={INK.navy}
                opacity={kin.flapShade}
              />
            )}
          </svg>
        </div>
      </div>

      {/* Front gusset & lower pocket of the C6 envelope (sits in front of tucked sheet,
          behind the sheet once slid out) */}
      <button
        type="button"
        aria-label={isOpen ? (lang === 'es' ? 'Cerrar sobre' : 'Close envelope') : (lang === 'es' ? 'Abrir sobre de becas' : 'Open scholarship envelope')}
        onClick={() => setEnvelopeOpen(!isOpen)}
        style={{
          position: 'absolute',
          inset: 0,
          padding: 0,
          border: 'none',
          background: 'transparent',
          cursor: 'pointer',
          zIndex: 4,
        }}
      >
        <svg width={ENV_W * MM} height={ENV_H * MM} viewBox={`0 0 ${ENV_W} ${ENV_H}`} style={{ display: 'block' }} aria-hidden="true">
          <defs>
            {/* Fine cotton laid-paper micro-lines */}
            <pattern id="schol-laid-paper" width="12" height="2.4" patternUnits="userSpaceOnUse">
              <line x1="0" y1="1.2" x2="12" y2="1.2" stroke={TINT.line} strokeWidth={0.25} opacity="0.5" />
            </pattern>
          </defs>
          {/* Left & right folded triangular side gussets */}
          <polygon points={`0,0 76,56 0,${ENV_H}`} fill={PAPER} stroke={INK.navy} strokeWidth={0.25} />
          <polygon points={`${ENV_W},0 ${ENV_W - 76},56 ${ENV_W},${ENV_H}`} fill={PAPER} stroke={INK.navy} strokeWidth={0.25} />
          <polygon points={`0,0 76,56 0,${ENV_H}`} fill="url(#schol-laid-paper)" />
          <polygon points={`${ENV_W},0 ${ENV_W - 76},56 ${ENV_W},${ENV_H}`} fill="url(#schol-laid-paper)" />

          {/* Lower trapezoidal envelope pocket overlapping the side gussets */}
          <path
            d={`M0,${ENV_H} L64,52 Q81,46 98,52 L${ENV_W},${ENV_H} Z`}
            fill={PAPER}
            stroke={INK.navy}
            strokeWidth={0.25}
          />
          <path d={`M0,${ENV_H} L64,52 Q81,46 98,52 L${ENV_W},${ENV_H} Z`} fill="url(#schol-laid-paper)" />
          {/* Subtle top-left paper bevel line along the bottom pocket seam */}
          <path d="M4,111 L65,54 Q81,48.5 97,54 L158,111" fill="none" stroke={TINT.line} strokeWidth={0.25} />

          {/* Crisp understated stationery imprint along bottom edge */}
          <text
            x={10}
            y={ENV_H - 6.5}
            fontFamily={FONT.code}
            fontSize={pt(7.5)}
            letterSpacing={0.5}
            fill={TINT.muted}
          >
            A. TRENY ORTEGA · C6
          </text>
          <text
            x={ENV_W - 10}
            y={ENV_H - 6.5}
            textAnchor="end"
            fontFamily={FONT.code}
            fontSize={pt(7.5)}
            letterSpacing={0.5}
            fill={TINT.muted}
          >
            K · FT · 162×114 mm
          </text>
        </svg>
      </button>

      {/* Tri-folded A5 letter sheet (148 × 210 mm = 3 × 70 mm panels) sliding out and unfolding */}
      {showLetter && (
        <div
          data-scholarship-sheet
          style={{
            position: 'absolute',
            left: sheetLeftMm * MM,
            top: kin.sheetCenterTopMm * MM,
            width: SHEET_W * MM,
            height: PANEL_H * MM,
            transformStyle: 'preserve-3d',
            zIndex: kin.slide > 0.35 ? 12 : 3,
            pointerEvents: openP > 0.7 ? 'auto' : 'none',
          }}
        >
          {/* PANEL 2 (Center panel, 70..140 mm): Fundación Kareema */}
          <div
            style={{
              position: 'relative',
              width: SHEET_W * MM,
              height: PANEL_H * MM,
              background: PAPER,
              border: `${0.25 * MM}px solid ${INK.navy}`,
              boxShadow: TABLE_SHADOW,
              boxSizing: 'border-box',
              zIndex: 2,
            }}
          >
            {kareema && (
              <ScholarshipPanelContent
                card={kareema}
                lang={lang}
                selected={selectedId === kareema.id}
                onSelect={() => setSelectedId((prev) => (prev === kareema.id ? null : kareema.id))}
              />
            )}

            {/* Horizontal fold crease shadow strips top & bottom */}
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                top: 0,
                height: 2.2 * MM,
                background: 'linear-gradient(180deg, rgba(23,41,89,0.08), rgba(23,41,89,0))',
                pointerEvents: 'none',
              }}
            />
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                bottom: 0,
                height: 2.2 * MM,
                background: 'linear-gradient(0deg, rgba(23,41,89,0.08), rgba(23,41,89,0))',
                pointerEvents: 'none',
              }}
            />
          </div>

          {/* PANEL 1 (Top third, hinges upward around y = 0 of the center panel) */}
          <div
            style={{
              position: 'absolute',
              left: 0,
              top: -PANEL_H * MM,
              width: SHEET_W * MM,
              height: PANEL_H * MM,
              transformOrigin: '50% 100%',
              transformStyle: 'preserve-3d',
              transform: `rotateX(${kin.topPanelDeg.toFixed(2)}deg)`,
              zIndex: 3,
            }}
          >
            {/* Front face (letterhead) */}
            <div
              style={{
                position: 'absolute',
                inset: 0,
                background: PAPER,
                border: `${0.25 * MM}px solid ${INK.navy}`,
                borderBottom: `${0.25 * MM}px dashed ${TINT.fieldLine}`,
                boxShadow: openP > 0.7 ? TABLE_SHADOW : undefined,
                backfaceVisibility: 'hidden',
                padding: `${6.5 * MM}px ${9 * MM}px`,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                boxSizing: 'border-box',
              }}
            >
              {/* Wire paperclip clipped cleanly left of the Close button */}
              <svg
                aria-hidden="true"
                width={10 * MM}
                height={20 * MM}
                viewBox="0 0 10 20"
                style={{
                  position: 'absolute',
                  right: 30 * MM,
                  top: -3.2 * MM,
                  pointerEvents: 'none',
                }}
              >
                <path
                  d="M3.2,4.5 V15.2 A1.8,1.8 0 0,0 6.8,15.2 V3.4 A2.6,2.6 0 0,0 1.6,3.4 V13.5"
                  fill="none"
                  stroke={INK.navy}
                  strokeWidth={0.55}
                  strokeLinecap="round"
                />
              </svg>

              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 3.5 * MM }}>
                  {/* Dry-embossed original twin academic emblem */}
                  <svg width={12 * MM} height={12 * MM} viewBox="-6 -6 12 12" aria-hidden="true">
                    <circle cx={0} cy={0} r={5.4} fill="none" stroke={INK.navy} strokeWidth={0.28} />
                    <circle cx={0} cy={0} r={4.2} fill="none" stroke={TINT.fieldLine} strokeWidth={0.2} strokeDasharray="0.7 0.7" />
                    <polygon points="0,-3.2 2.4,0 0,3.2 -2.4,0" fill="none" stroke={INK.blue} strokeWidth={0.35} />
                    <circle cx={0} cy={0} r={0.85} fill={INK.navy} />
                  </svg>
                  <div>
                    <div style={{ fontFamily: FONT.code, fontSize: pt(7.5) * MM, color: TINT.muted, letterSpacing: '0.08em' }}>
                      UNA HOJA · C6 · 2 {lang === 'es' ? 'BECAS' : 'AWARDS'}
                    </div>
                    <div
                      style={{
                        fontFamily: FONT.display,
                        fontWeight: 700,
                        fontSize: pt(18) * MM,
                        lineHeight: 1.02,
                        color: INK.navy,
                        marginTop: 0.6 * MM,
                      }}
                    >
                      {lang === 'es' ? 'Becas de posgrado' : 'Postgraduate Scholarships'}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  data-scholarship-close
                  onClick={(e) => {
                    e.stopPropagation();
                    setEnvelopeOpen(false);
                  }}
                  aria-label={lang === 'es' ? 'Doblar y cerrar sobre' : 'Fold and close envelope'}
                  style={{
                    border: `${0.25 * MM}px solid ${INK.navy}`,
                    background: PAPER,
                    color: INK.navy,
                    borderRadius: 0.6 * MM,
                    minHeight: 5.6 * MM,
                    padding: `${0.8 * MM}px ${2.2 * MM}px`,
                    fontFamily: FONT.code,
                    fontSize: pt(7.5) * MM,
                    lineHeight: 1.1,
                    cursor: 'pointer',
                  }}
                >
                  {lang === 'es' ? 'Cerrar ×' : 'Close ×'}
                </button>
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  borderTop: `${0.25 * MM}px solid ${INK.navy}`,
                  paddingTop: 2.5 * MM,
                  fontFamily: FONT.code,
                  fontSize: pt(7.5) * MM,
                  color: TINT.muted,
                }}
              >
                <span>A. TRENY ORTEGA</span>
                <div style={{ display: 'flex', gap: 2 * MM }}>
                  {SCHOLARSHIP_CARDS.map((card) => {
                    const activeCard = selectedId === card.id;
                    return (
                      <button
                        key={card.id}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedId(activeCard ? null : card.id);
                        }}
                        style={{
                          border: `${0.25 * MM}px solid ${activeCard ? INK.navy : TINT.fieldLine}`,
                          background: activeCard ? TINT.selectedSoft : PAPER,
                          color: INK.navy,
                          borderRadius: 0.5 * MM,
                          minHeight: 5.6 * MM,
                          padding: `${0.4 * MM}px ${1.8 * MM}px`,
                          fontFamily: FONT.code,
                          fontSize: pt(7.5) * MM,
                          cursor: 'pointer',
                        }}
                      >
                        {card.glyph} · {tx(card.barCaption, lang)}
                      </button>
                    );
                  })}
                </div>
              </div>

              {kin.topShade > 0.004 && (
                <div
                  aria-hidden="true"
                  style={{ position: 'absolute', inset: 0, background: INK.navy, opacity: kin.topShade, pointerEvents: 'none' }}
                />
              )}
            </div>

            {/* Back face of top panel while folded closed */}
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                inset: 0,
                background: TINT.paperSoft,
                border: `${0.25 * MM}px solid ${INK.navy}`,
                backfaceVisibility: 'hidden',
                transform: 'rotateX(180deg)',
              }}
            />
          </div>

          {/* PANEL 3 (Bottom third, hinges downward around y = PANEL_H of the center panel): Fundación Telefónica */}
          <div
            style={{
              position: 'absolute',
              left: 0,
              top: PANEL_H * MM,
              width: SHEET_W * MM,
              height: PANEL_H * MM,
              transformOrigin: '50% 0%',
              transformStyle: 'preserve-3d',
              transform: `rotateX(${kin.bottomPanelDeg.toFixed(2)}deg)`,
              zIndex: 1,
            }}
          >
            {/* Front face: Fundación Telefónica */}
            <div
              style={{
                position: 'absolute',
                inset: 0,
                background: PAPER,
                border: `${0.25 * MM}px solid ${INK.navy}`,
                borderTop: `${0.25 * MM}px dashed ${TINT.fieldLine}`,
                boxShadow: openP > 0.7 ? TABLE_SHADOW : undefined,
                backfaceVisibility: 'hidden',
              }}
            >
              {telefonica && (
                <ScholarshipPanelContent
                  card={telefonica}
                  lang={lang}
                  selected={selectedId === telefonica.id}
                  onSelect={() => setSelectedId((prev) => (prev === telefonica.id ? null : telefonica.id))}
                />
              )}

              {/* Subtle dry-embossed blind ring at bottom-right */}
              <svg
                aria-hidden="true"
                width={15 * MM}
                height={15 * MM}
                viewBox="-8 -8 16 16"
                style={{ position: 'absolute', right: 7 * MM, bottom: 13 * MM, pointerEvents: 'none', opacity: 0.45 }}
              >
                <circle cx={0} cy={0} r={6.8} fill="none" stroke={TINT.fieldLine} strokeWidth={0.28} />
                <circle cx={0} cy={0} r={5.4} fill="none" stroke={TINT.line} strokeWidth={0.25} strokeDasharray="0.8 0.8" />
                <text x={0} y={1.1} textAnchor="middle" fontFamily={FONT.code} fontSize={pt(8)} fill={TINT.muted}>
                  C6 · 3×60
                </text>
              </svg>

              {kin.bottomShade > 0.004 && (
                <div
                  aria-hidden="true"
                  style={{ position: 'absolute', inset: 0, background: INK.navy, opacity: kin.bottomShade, pointerEvents: 'none' }}
                />
              )}
            </div>

            {/* Back face of bottom panel while folded closed */}
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                inset: 0,
                background: TINT.paperSoft,
                border: `${0.25 * MM}px solid ${INK.navy}`,
                backfaceVisibility: 'hidden',
                transform: 'rotateX(180deg)',
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
