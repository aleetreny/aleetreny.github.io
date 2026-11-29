// Decision die — a real 16 mm machined cube tumbling inside a 52 × 36 mm
// calibration tray, plus a printed paper slip that suggests a sheet face
// without ever teleporting the visitor.

import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { plateOf } from '../../content/imposition';
import { tx } from '../../i18n';
import type { RectoFaceId } from '../../sheet/ids';
import { FONT, INK, LIGHT, MM, PAPER, SPRING, TINT, pt } from '../../tokens';
import { TABLE_SHADOW, shadowOffset } from '../kit/shadow';
import type { ObjectProps } from '../types';
import {
  DIE_FACES,
  DIE_HALF,
  TRAY_H,
  TRAY_W,
  createRestBody,
  launchRoll,
  projectCube,
  stepDie,
  suggestedFaceFor,
  topFaceOf,
  type DieBody,
  type DieFaceKey,
} from './physics';

function FacePictogram({ faceKey, settledWild }: { faceKey: DieFaceKey; settledWild: boolean }) {
  switch (faceKey) {
    case 'work':
      // Architectural briefcase / structured module
      return (
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          <rect x={-3.6} y={-3.4} width={7.2} height={4.6} rx={0.5} stroke={INK.navy} strokeWidth={0.42} />
          <path d="M-1.5 -3.4 V-4.6 H1.5 V-3.4" stroke={INK.blue} strokeWidth={0.46} />
          <line x1={-3.6} y1={-1.3} x2={3.6} y2={-1.3} stroke={INK.navy} strokeWidth={0.32} />
          <rect x={-0.65} y={-1.9} width={1.3} height={1.2} fill={INK.blue} stroke="none" />
        </g>
      );
    case 'math':
      // Coordinate axes + Gaussian bell curve
      return (
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M-3.8 1.2 H3.8 M0 -4.4 V1.8" stroke={INK.navy} strokeWidth={0.3} />
          <path
            d="M-3.6 1.0 C-2.2 1.0, -1.6 -3.8, 0 -3.8 C1.6 -3.8, 2.2 1.0, 3.6 1.0"
            stroke={INK.blue}
            strokeWidth={0.5}
          />
          <circle cx={0} cy={-3.8} r={0.55} fill={INK.navy} stroke="none" />
        </g>
      );
    case 'travel':
      // Precision compass rose / north pointer
      return (
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          <circle cx={0} cy={-1.4} r={3.1} stroke={INK.navy} strokeWidth={0.35} />
          <polygon points="0,-4.1 1.05,-1.4 0,-0.6 -1.05,-1.4" fill={INK.blue} stroke="none" />
          <polygon points="0,1.3 0.9,-1.4 0,-2.0 -0.9,-1.4" fill="none" stroke={INK.navy} strokeWidth={0.32} />
          <circle cx={0} cy={-1.4} r={0.48} fill={PAPER} stroke={INK.navy} strokeWidth={0.28} />
        </g>
      );
    case 'chaos':
      // Double-lobe Lorenz butterfly loop
      return (
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path
            d="M0 -1.4 C-1.3 -4.2, -4.1 -3.6, -3.5 -1.1 C-3.0 1.2, -0.7 1.1, 0 -1.4 C0.7 -3.9, 3.0 -4.0, 3.5 -1.7 C4.1 0.8, 1.3 1.4, 0 -1.4"
            stroke={INK.blue}
            strokeWidth={0.44}
          />
          <circle cx={-1.9} cy={-1.4} r={0.42} fill={INK.navy} stroke="none" />
          <circle cx={1.9} cy={-1.4} r={0.42} fill={INK.navy} stroke="none" />
        </g>
      );
    case 'project':
      // Isometric technical drafting cube
      return (
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          <polygon points="0,-4.4 3.0,-2.7 0,-1.0 -3.0,-2.7" fill={TINT.selectedSoft} stroke={INK.blue} strokeWidth={0.4} />
          <path d="M-3.0 -2.7 V0.7 L0 2.3 L3.0 0.7 V-2.7 M0 -1.0 V2.3" stroke={INK.navy} strokeWidth={0.38} />
        </g>
      );
    case 'wild':
      // Bold geometric question mark with lime pip when settled
      return (
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path
            d="M-1.8 -3.0 C-1.8 -4.4, 1.8 -4.5, 1.8 -2.8 C1.8 -1.6, 0 -1.6, 0 -0.3"
            stroke={INK.blue}
            strokeWidth={0.72}
          />
          <circle
            cx={0}
            cy={1.15}
            r={0.65}
            fill={settledWild ? INK.lime : INK.navy}
            stroke={INK.navy}
            strokeWidth={0.25}
          />
        </g>
      );
  }
}

export default function Die({ lang, active, reducedMotion, table }: ObjectProps) {
  const uid = useId().replace(/:/g, '');
  const hatchId = `die-hatch-${uid}`;
  const shadeId = `die-shade-${uid}`;
  const floorClipId = `die-floor-${uid}`;

  const [body, setBody] = useState<DieBody>(() => createRestBody('work'));
  const bodyRef = useRef<DieBody>(body);
  const rollCountRef = useRef(0);
  const seedRef = useRef(4207);

  const [hasRolled, setHasRolled] = useState(false);
  const [suggestedFace, setSuggestedFace] = useState<RectoFaceId>('B2');
  const [suggestedAck, setSuggestedAck] = useState(false);

  // Damped spring state for suggestion slip extraction [0..1]
  const [slipProgress, setSlipProgress] = useState(0);
  const slipRef = useRef({ x: 0, v: 0, target: 0 });
  const rafRef = useRef<number | null>(null);
  const lastTsRef = useRef<number | null>(null);

  const stopLoop = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    lastTsRef.current = null;
  }, []);

  const ensureLoop = useCallback(() => {
    if (!active || rafRef.current !== null) return;
    lastTsRef.current = null;
    const tick = (ts: number) => {
      const prev = lastTsRef.current ?? ts;
      lastTsRef.current = ts;
      const dt = Math.min(0.05, Math.max(0.001, (ts - prev) / 1000));

      let keepGoing = false;

      // 1. Step rigid-body die physics
      if (!bodyRef.current.settled) {
        const next = stepDie(bodyRef.current, dt);
        bodyRef.current = next;
        setBody(next);
        if (next.settled) {
          const landed = topFaceOf(next.q);
          setSuggestedFace(suggestedFaceFor(landed, seedRef.current));
          slipRef.current.target = 1;
        } else {
          keepGoing = true;
        }
      }

      // 2. Step damped spring for the suggestion slip
      const sp = slipRef.current;
      const dist = sp.target - sp.x;
      if (Math.abs(dist) > 0.001 || Math.abs(sp.v) > 0.001) {
        const { stiffness, damping } = SPRING.settle;
        const accel = stiffness * dist - damping * sp.v;
        sp.v += accel * dt;
        sp.x += sp.v * dt;
        if (Math.abs(sp.target - sp.x) < 0.001 && Math.abs(sp.v) < 0.005) {
          sp.x = sp.target;
          sp.v = 0;
        } else {
          keepGoing = true;
        }
        setSlipProgress(sp.x);
      }

      if (keepGoing) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        stopLoop();
      }
    };
    rafRef.current = requestAnimationFrame(tick);
  }, [active, stopLoop]);

  // Pause immediately when off-screen or inactive
  useEffect(() => {
    if (!active) {
      stopLoop();
    } else if (!bodyRef.current.settled || Math.abs(slipRef.current.target - slipRef.current.x) > 0.001) {
      ensureLoop();
    }
    return stopLoop;
  }, [active, ensureLoop, stopLoop]);

  const roll = useCallback(() => {
    rollCountRef.current += 1;
    // Mix wall-clock entropy with counter so every throw explores new trajectories
    const nextSeed = ((Date.now() & 0xfffffff) ^ Math.imul(rollCountRef.current, 2654435761)) >>> 0;
    seedRef.current = nextSeed;
    setHasRolled(true);
    setSuggestedAck(false);

    if (reducedMotion) {
      const picked = DIE_FACES[nextSeed % DIE_FACES.length];
      const landed = createRestBody(picked.key);
      bodyRef.current = landed;
      setBody(landed);
      setSuggestedFace(suggestedFaceFor(picked, nextSeed));
      slipRef.current = { x: 1, v: 0, target: 1 };
      setSlipProgress(1);
      return;
    }

    const thrown = launchRoll(bodyRef.current, nextSeed);
    bodyRef.current = thrown;
    setBody(thrown);
    slipRef.current.target = 0;
    ensureLoop();
  }, [ensureLoop, reducedMotion]);

  const onSuggestClick = useCallback(() => {
    if (!hasRolled || !bodyRef.current.settled) return;
    table.suggest({ face: suggestedFace });
    setSuggestedAck(true);
  }, [hasRolled, suggestedFace, table]);

  const projected = useMemo(() => projectCube(body, LIGHT), [body]);
  const topFace = useMemo(() => topFaceOf(body.q), [body.q]);
  const plate = plateOf(suggestedFace);
  const suggestionText = plate ? `${suggestedFace} ${tx(plate.title, lang)}` : suggestedFace;

  // Dynamic cast shadow offset from true cube altitude
  const sh = shadowOffset(Math.max(4, body.z));
  const shadowScale = 1 + Math.max(0, body.z - DIE_HALF) * 0.005;
  const shadowOpacity = Math.max(0.08, 0.2 - Math.max(0, body.z - DIE_HALF) * 0.003);

  const ariaLabel =
    lang === 'es'
      ? `Dado de decisión. Cara superior: ${topFace.label.es}. Pulsa espacio o clic para tirar.`
      : `Decision die. Top face: ${topFace.label.en}. Press space or click to roll.`;

  const slipY = 36.2 + slipProgress * 1.4;
  const slipClipH = Math.max(0, slipProgress * 10.6);

  return (
    <div
      style={{
        position: 'relative',
        width: 52 * MM,
        height: 48 * MM,
        userSelect: 'none',
      }}
    >
      {/* Rolling tray + rigid-body 3D die */}
      <button
        type="button"
        onClick={roll}
        aria-label={ariaLabel}
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: TRAY_W * MM,
          height: TRAY_H * MM,
          padding: 0,
          border: 0,
          background: 'transparent',
          cursor: 'pointer',
          display: 'block',
          borderRadius: 1.6 * MM,
          boxShadow: TABLE_SHADOW,
        }}
      >
        <svg
          width={TRAY_W * MM}
          height={TRAY_H * MM}
          viewBox={`0 0 ${TRAY_W} ${TRAY_H}`}
          style={{ display: 'block', overflow: 'visible' }}
        >
          <defs>
            {/* Fine metallic hatching for the machined tray rim */}
            <pattern id={hatchId} width="1.2" height="1.2" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <line x1="0" y1="0" x2="0" y2="1.2" stroke={TINT.fieldLine} strokeWidth="0.16" />
            </pattern>
            {/* Subtle shading hatch for steep side faces of the tumbling die */}
            <pattern id={shadeId} width="1.1" height="1.1" patternUnits="userSpaceOnUse" patternTransform="rotate(-35)">
              <line x1="0" y1="0" x2="0" y2="1.1" stroke={TINT.muted} strokeWidth="0.14" strokeOpacity="0.45" />
            </pattern>
            <clipPath id={floorClipId}>
              <rect x={2.4} y={2.4} width={TRAY_W - 4.8} height={TRAY_H - 4.8} rx={1} />
            </clipPath>
          </defs>

          {/* Outer machined metal tray housing */}
          <rect
            x={0.125}
            y={0.125}
            width={TRAY_W - 0.25}
            height={TRAY_H - 0.25}
            rx={1.6}
            fill={TINT.paperSoft}
            stroke={INK.navy}
            strokeWidth={0.25}
          />
          <rect
            x={0.25}
            y={0.25}
            width={TRAY_W - 0.5}
            height={TRAY_H - 0.5}
            rx={1.5}
            fill={`url(#${hatchId})`}
          />

          {/* Recessed white rolling surface */}
          <rect
            x={2.4}
            y={2.4}
            width={TRAY_W - 4.8}
            height={TRAY_H - 4.8}
            rx={0.9}
            fill={PAPER}
            stroke={INK.navy}
            strokeWidth={0.25}
          />
          {/* Inner top-left bevel shadow inside tray recess */}
          <path
            d={`M3.3 ${TRAY_H - 2.6} V3.3 H${TRAY_W - 2.6}`}
            fill="none"
            stroke={TINT.line}
            strokeWidth={0.35}
          />

          {/* Engraved 16 × 16 mm calibration dock & axis ticks on the floor */}
          <g clipPath={`url(#${floorClipId})`}>
            {/* Faint centre crosshairs */}
            <line x1={TRAY_W / 2} y1={3.4} x2={TRAY_W / 2} y2={TRAY_H - 3.4} stroke={TINT.line} strokeWidth={0.14} strokeDasharray="1.2 1.2" />
            <line x1={3.4} y1={TRAY_H / 2} x2={TRAY_W - 3.4} y2={TRAY_H / 2} stroke={TINT.line} strokeWidth={0.14} strokeDasharray="1.2 1.2" />

            {/* Nominal 16 mm reference square at centre (18..34, 10..26) */}
            <path
              d="M18 12 V10 H20 M32 10 H34 V12 M34 24 V26 H32 M20 26 H18 V24"
              fill="none"
              stroke={TINT.fieldLine}
              strokeWidth={0.22}
            />

            {/* Corner micro-engravings */}
            <text
              x={4.0}
              y={5.4}
              fontFamily={FONT.code}
              fontSize={pt(5)}
              fill={TINT.muted}
            >
              D·16
            </text>
            <text
              x={TRAY_W - 4.0}
              y={5.4}
              textAnchor="end"
              fontFamily={FONT.code}
              fontSize={pt(5)}
              fill={TINT.muted}
            >
              16³ mm
            </text>

            {/* Status pip in bottom-right corner of tray */}
            <circle
              cx={TRAY_W - 4.6}
              cy={TRAY_H - 4.6}
              r={0.85}
              fill={!body.settled ? INK.lime : hasRolled ? INK.blue : TINT.line}
              stroke={INK.navy}
              strokeWidth={0.2}
            />

            {/* Dynamic cast shadow of the 16 mm cube onto the tray floor */}
            <g transform={`translate(${(body.x + sh.dx * 0.45).toFixed(2)} ${(body.y + sh.dy * 0.45).toFixed(2)}) scale(${shadowScale.toFixed(3)})`}>
              <rect
                x={-DIE_HALF + 0.5}
                y={-DIE_HALF + 0.5}
                width={DIE_HALF * 2 - 1}
                height={DIE_HALF * 2 - 1}
                rx={1.5}
                fill={INK.navy}
                fillOpacity={shadowOpacity}
              />
            </g>

            {/* Rigid-body 3D projected cube faces in painter's order */}
            {projected.map((face) => {
              const pts = face.corners.map(([cx, cy]) => `${cx.toFixed(2)},${cy.toFixed(2)}`).join(' ');
              const fill = face.light > 0.52 ? PAPER : face.light > 0.16 ? TINT.paperSoft : TINT.line;
              const isDarkSide = face.light <= 0.16;
              return (
                <g key={face.def.key}>
                  <polygon
                    points={pts}
                    fill={fill}
                    stroke={INK.navy}
                    strokeWidth={0.26}
                    strokeLinejoin="round"
                  />
                  {isDarkSide && <polygon points={pts} fill={`url(#${shadeId})`} />}
                  <g transform={face.matrix}>
                    {/* Milled inner bevel ring + top-left chamfer highlight on cube face */}
                    <rect
                      x={-6.7}
                      y={-6.7}
                      width={13.4}
                      height={13.4}
                      rx={1.3}
                      fill="none"
                      stroke={TINT.fieldLine}
                      strokeWidth={0.18}
                    />
                    <path
                      d="M-5.4 6.55 H5.4 A1.2 1.2 0 0 0 6.55 5.4 V-5.4"
                      fill="none"
                      stroke={TINT.line}
                      strokeWidth={0.22}
                    />
                    {/* Corner index digit */}
                    <text
                      x={-5.5}
                      y={-4.7}
                      fontFamily={FONT.code}
                      fontSize={pt(4.2)}
                      fill={TINT.muted}
                    >
                      {face.def.index}
                    </text>
                    {/* Geometric pictogram */}
                    <FacePictogram
                      faceKey={face.def.key}
                      settledWild={body.settled && face.def.key === 'wild'}
                    />
                    {/* Micro-engraved bilingual word */}
                    <text
                      x={0}
                      y={5.35}
                      textAnchor="middle"
                      fontFamily={FONT.display}
                      fontWeight={600}
                      fontSize={pt(5.8)}
                      letterSpacing="0.04em"
                      fill={INK.navy}
                    >
                      {tx(face.def.label, lang)}
                    </text>
                  </g>
                </g>
              );
            })}
          </g>

          {/* Front paper-slip exit slot machined into bottom lip */}
          <rect x={8} y={TRAY_H - 1.3} width={TRAY_W - 16} height={0.9} rx={0.35} fill={INK.navy} />
        </svg>
      </button>

      {/* Bottom area (y = 36..48 mm): either idle hint or printed suggestion slip */}
      {!hasRolled ? (
        <div
          style={{
            position: 'absolute',
            left: 0,
            top: 38.2 * MM,
            width: TRAY_W * MM,
            height: 8 * MM,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontFamily: FONT.code,
            fontSize: pt(5.5) * MM,
            color: TINT.muted,
            letterSpacing: '0.06em',
            pointerEvents: 'none',
          }}
        >
          {lang === 'es' ? 'PULSA PARA TIRAR' : 'CLICK TO ROLL'}
        </div>
      ) : slipProgress > 0.015 ? (
        <div
          style={{
            position: 'absolute',
            left: 3 * MM,
            top: slipY * MM,
            width: (TRAY_W - 6) * MM,
            height: slipClipH * MM,
            overflow: 'hidden',
          }}
        >
          <button
            type="button"
            disabled={!body.settled}
            onClick={onSuggestClick}
            aria-label={
              lang === 'es'
                ? `Sugerencia: ir a ${suggestionText}`
                : `Suggestion: go to ${suggestionText}`
            }
            style={{
              width: '100%',
              height: 9.8 * MM,
              padding: `0 ${2.4 * MM}px`,
              background: PAPER,
              color: INK.navy,
              border: `${0.25 * MM}px solid ${INK.navy}`,
              borderTop: `${0.22 * MM}px dashed ${TINT.muted}`,
              borderRadius: `0 0 ${0.8 * MM}px ${0.8 * MM}px`,
              boxShadow: TABLE_SHADOW,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 1.5 * MM,
              cursor: body.settled ? 'pointer' : 'default',
              fontFamily: FONT.text,
              fontSize: pt(6.5) * MM,
              lineHeight: 1,
            }}
          >
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 1.4 * MM,
                minWidth: 0,
                overflow: 'hidden',
                whiteSpace: 'nowrap',
              }}
            >
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: `${0.6 * MM}px ${1.4 * MM}px`,
                  background: suggestedAck ? INK.lime : TINT.selectedSoft,
                  color: INK.navy,
                  fontFamily: FONT.code,
                  fontSize: pt(5.8) * MM,
                  fontWeight: 500,
                  borderRadius: 0.5 * MM,
                  border: `${0.18 * MM}px solid ${suggestedAck ? INK.navy : TINT.fieldLine}`,
                }}
              >
                → {suggestedFace}
              </span>
              <span
                style={{
                  fontFamily: FONT.display,
                  fontWeight: 600,
                  fontSize: pt(7.5) * MM,
                  letterSpacing: '0.01em',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {plate ? tx(plate.title, lang) : ''}
              </span>
            </span>
            <span
              style={{
                fontFamily: FONT.code,
                fontSize: pt(5) * MM,
                color: suggestedAck ? INK.blue : TINT.muted,
                flexShrink: 0,
              }}
            >
              {suggestedAck ? '✓' : lang === 'es' ? 'IR' : 'GO'}
            </span>
          </button>
        </div>
      ) : null}
    </div>
  );
}
