// ISO A6 landscape (148 × 105 mm) anatomical optical plate of the human eye.
//
// Two interactive modes:
//   1. OPTICS: real paraxial refraction through cornea + elastic crystalline lens
//      (with visible ciliary bulge), Normal / Myopia / Hyperopia profiles, snap-on
//      concave/convex glasses, and an inverted retinal image that sharpens or blurs.
//   2. BLIND SPOT: working calibrated Mariotte experiment (cover left eye, stare at
//      the cross, slide the dot until it disappears onto your own optic disc!).
// Under UV light, retinal cone/rod photoreceptor density fluoresces along the
// retina—showing the dense foveal peak and zero-sensor blind-spot notch.

import '../kit/object-style.css';
import './eye.css';
import { useCallback, useMemo, useState, useSyncExternalStore } from 'react';
import { bi, tx } from '../../i18n';
import { FONT, INK, MM, PAPER, TINT, pt } from '../../tokens';
import { Card, cardLayout } from '../kit/Card';
import type { ObjectProps } from '../types';
import {
  blindSpotAngleDeg,
  isInBlindSpot,
  solveEyeOptics,
  type EyeCondition,
  type EyeMode,
  type SpectacleLens,
} from './model';

const LAYOUT = cardLayout('A6', true);
const FIG_W = LAYOUT.figure.w; // 140 mm
const FIG_H = LAYOUT.figure.h; // 80 mm

// Eye diagram anchor geometry (mm inside figure box)
const AXIS_Y = 33;
const LENS_X = 76;
const EYE_CX = 95;
const BASE_EYE_R = 24;

export default function HumanEyePlate({ lang, table }: ObjectProps) {
  const subscribeLight = useCallback((onChange: () => void) => table.on('light', onChange), [table]);
  const isUv = useSyncExternalStore(subscribeLight, () => table.light) === 'uv';

  const [mode, setMode] = useState<EyeMode>('optics');
  const [condition, setCondition] = useState<EyeCondition>('myopia');
  const [glasses, setGlasses] = useState<SpectacleLens>(0);
  const [distSlider, setDistSlider] = useState(0.72); // 0 = near (0.20 m), 1 = far (3.6 m)
  const [spotPos, setSpotPos] = useState(0.58); // 0..1 across blind-spot rail

  const label = (es: string, en: string) => tx(bi(es, en), lang);

  // Exponential distance mapping so near accommodation feels smooth and responsive
  const objectDistM = 0.2 * Math.pow(18, distSlider);
  const optics = useMemo(
    () => solveEyeOptics(objectDistM, condition, glasses, true),
    [condition, glasses, objectDistM],
  );

  // Axial eye elongation in myopia vs shortening in hyperopia (visually authentic!)
  const axialStretch = condition === 'myopia' ? 3.2 : condition === 'hyperopia' ? -2.2 : 0;
  const eyeRx = BASE_EYE_R + axialStretch * 0.55;
  const eyeRy = BASE_EYE_R;
  const retinaX = EYE_CX + eyeRx - 1.5;

  // Object arrow x-position on left optical bench (far = left edge, near = closer to cornea)
  const objX = 48 - distSlider * 36;
  const objTopY = AXIS_Y - 11.5;
  const objBotY = AXIS_Y + 11.5;
  const glassX = 60.5;

  // Compute exact ray refraction through spectacle lens & ocular lens onto image plane
  const focalX = LENS_X + (retinaX - LENS_X) * optics.focalRatio;
  const imgHeight = 11.5 * ((focalX - LENS_X) / Math.max(24, LENS_X - objX)) * 0.78;
  const imgTipY = AXIS_Y + Math.max(4.5, Math.min(12.5, imgHeight)); // inverted on retina!

  // Evaluate ray y at retinaX to show crisp intersection or defocus blur circle
  const rayAtRetina = (lensY: number) => {
    const slope = (imgTipY - lensY) / Math.max(4, focalX - LENS_X);
    return lensY + slope * (retinaX - LENS_X);
  };
  const topRetY = rayAtRetina(AXIS_Y - 7.5);
  const midRetY = rayAtRetina(AXIS_Y);
  const botRetY = rayAtRetina(AXIS_Y + 7.5);

  // Crystalline lens biconvex bulge driven by accommodation
  const lensHalfThick = 2.6 + optics.lensBulge * 2.1;

  // Blind-spot Mariotte coordinates (cross at x=22, sliding dot at x=56..126)
  const crossX = 22;
  const dotX = 56 + spotPos * 70;
  // Map plate separation (34..104 mm) to realistic 6°..21° visual angle at desktop viewing distance
  const blindAngle = blindSpotAngleDeg((dotX - crossX) * 1.18, 340);
  const hitBlindSpot = isInBlindSpot(blindAngle);

  const bg = isUv ? INK.navy : PAPER;
  const inkMain = isUv ? PAPER : INK.navy;
  const inkSoft = isUv ? TINT.blueSoft : TINT.muted;
  const strokeSub = isUv ? TINT.blueSoft : TINT.fieldLine;

  const cycleGlasses = () => {
    setGlasses((prev) => (prev === 0 ? -3 : prev === -3 ? 2.5 : 0));
  };

  return (
    <Card
      size="A6"
      landscape
      code="T3·08"
      title={{ es: 'Óptica del ojo', en: 'Human eye optics' }}
      lang={lang}
      legend={
        <div
          className="hoja-card-readout"
          style={{
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontFamily: FONT.code,
            fontSize: pt(7.2) * MM,
          }}
        >
          <span>
            {mode === 'optics'
              ? `${optics.totalPowerD.toFixed(1)}\u2009D · ${
                  optics.inFocus
                    ? label('ENFOCADO', 'IN FOCUS')
                    : optics.defocusD > 0
                      ? label('FOCO DELANTE', 'FRONT FOCUS')
                      : label('FOCO DETRÁS', 'BACK FOCUS')
                }`
              : `${label('Ángulo', 'Angle')} ${blindAngle.toFixed(1)}° · ${
                  hitBlindSpot ? label('DISCO ÓPTICO', 'OPTIC DISC') : label('RETINA ACTIVA', 'ACTIVE RETINA')
                }`}
          </span>
          <button
            type="button"
            className="hoja-printed-tab hoja-eye-focus"
            aria-pressed={mode === 'blindspot'}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => setMode((m) => (m === 'optics' ? 'blindspot' : 'optics'))}
            style={{
              minHeight: 5.6 * MM,
              fontSize: pt(7.2) * MM,
              background: mode === 'blindspot' ? INK.lime : 'transparent',
              color: mode === 'blindspot' ? INK.navy : INK.navy,
            }}
          >
            {mode === 'optics' ? label('PUNTO CIEGO', 'BLIND SPOT') : label('VER ÓPTICA', 'SHOW OPTICS')}
          </button>
        </div>
      }
    >
      <div
        data-nodrag
        onPointerDown={(e) => e.stopPropagation()}
        style={{
          position: 'relative',
          width: FIG_W * MM,
          height: FIG_H * MM,
          background: bg,
          color: inkMain,
          userSelect: 'none',
        }}
      >
        <svg viewBox={`0 0 ${FIG_W} ${FIG_H}`} width={FIG_W * MM} height={FIG_H * MM} style={{ display: 'block' }}>
          {/* Fine optical-bench hairline frame */}
          <rect x="0.3" y="0.3" width={FIG_W - 0.6} height={FIG_H - 0.6} fill="none" stroke={strokeSub} strokeWidth="0.24" />

          {mode === 'optics' ? (
            <g>
              {/* Optical axis dashed line */}
              <line
                x1="4"
                y1={AXIS_Y}
                x2="134"
                y2={AXIS_Y}
                stroke={strokeSub}
                strokeWidth="0.22"
                strokeDasharray="1.4 1.2"
              />

              {/* Luminous target arrow on optical bench (object at distance d_o) */}
              <g>
                <line x1={objX} y1={objBotY} x2={objX} y2={objTopY} stroke={inkMain} strokeWidth="0.85" />
                <path
                  d={`M ${objX} ${objTopY - 2.2} L ${objX - 2} ${objTopY + 1.4} L ${objX + 2} ${objTopY + 1.4} Z`}
                  fill={isUv ? INK.lime : INK.blue}
                  stroke={inkMain}
                  strokeWidth="0.25"
                />
                <text
                  x={objX}
                  y={objBotY + 4.4}
                  textAnchor="middle"
                  fontFamily={FONT.code}
                  fontSize={pt(7.2)}
                  fill={inkSoft}
                >
                  {objectDistM < 1 ? `${Math.round(objectDistM * 100)} cm` : `${objectDistM.toFixed(1)} m`}
                </text>
              </g>

              {/* Optional corrective spectacle lens in front of the cornea */}
              {glasses !== 0 && (
                <g>
                  {glasses < 0 ? (
                    // Biconcave diverging lens (-3 D for myopia)
                    <path
                      d={`M ${glassX - 2} ${AXIS_Y - 12.5} L ${glassX + 2} ${AXIS_Y - 12.5} Q ${glassX + 0.4} ${AXIS_Y} ${glassX + 2} ${AXIS_Y + 12.5} L ${glassX - 2} ${AXIS_Y + 12.5} Q ${glassX - 0.4} ${AXIS_Y} ${glassX - 2} ${AXIS_Y - 12.5} Z`}
                      fill={isUv ? 'rgba(157,180,246,0.28)' : TINT.selectedSoft}
                      stroke={isUv ? INK.lime : INK.blue}
                      strokeWidth="0.38"
                    />
                  ) : (
                    // Biconvex converging lens (+2.5 D for hyperopia)
                    <path
                      d={`M ${glassX} ${AXIS_Y - 12.5} Q ${glassX + 2.8} ${AXIS_Y} ${glassX} ${AXIS_Y + 12.5} Q ${glassX - 2.8} ${AXIS_Y} ${glassX} ${AXIS_Y - 12.5} Z`}
                      fill={isUv ? 'rgba(157,180,246,0.28)' : TINT.selectedSoft}
                      stroke={isUv ? INK.lime : INK.blue}
                      strokeWidth="0.38"
                    />
                  )}
                  <text
                    x={glassX}
                    y={AXIS_Y - 14.2}
                    textAnchor="middle"
                    fontFamily={FONT.code}
                    fontSize={pt(7.2)}
                    fill={isUv ? INK.lime : INK.blue}
                  >
                    {glasses > 0 ? `+${glasses} D` : `${glasses} D`}
                  </text>
                </g>
              )}

              {/* Sagittal anatomical human eyeball cutaway */}
              <g>
                {/* Optic nerve sheath exiting at 15° below axis (anatomical optic disc!) */}
                <path
                  d={`M ${retinaX - 1.5} ${AXIS_Y + 5.5} L 136 ${AXIS_Y + 11.5} L 136 ${AXIS_Y + 18.2} L ${retinaX - 3.2} ${AXIS_Y + 12.2} Z`}
                  fill={isUv ? '#15285f' : TINT.paperSoft}
                  stroke={inkMain}
                  strokeWidth="0.35"
                />

                {/* Outer sclera & choroid shell */}
                <ellipse
                  cx={EYE_CX}
                  cy={AXIS_Y}
                  rx={eyeRx + 1.6}
                  ry={eyeRy + 1.6}
                  fill={isUv ? '#132457' : TINT.paperSoft}
                  stroke={inkMain}
                  strokeWidth="0.38"
                />

                {/* Vitreous chamber interior */}
                <ellipse
                  cx={EYE_CX}
                  cy={AXIS_Y}
                  rx={eyeRx}
                  ry={eyeRy}
                  fill={isUv ? '#0a1433' : PAPER}
                  stroke={inkMain}
                  strokeWidth="0.28"
                />

                {/* Protruding transparent cornea dome on the left */}
                <path
                  d={`M ${EYE_CX - eyeRx + 3.5} ${AXIS_Y - 12.2} C ${EYE_CX - eyeRx - 6.5} ${AXIS_Y - 8}, ${EYE_CX - eyeRx - 6.5} ${AXIS_Y + 8}, ${EYE_CX - eyeRx + 3.5} ${AXIS_Y + 12.2}`}
                  fill={isUv ? 'rgba(157,180,246,0.16)' : TINT.selectedSoft}
                  stroke={inkMain}
                  strokeWidth="0.4"
                />

                {/* Upper & lower iris curtains framing the pupil */}
                <path
                  d={`M ${LENS_X - 3.2} ${AXIS_Y - 12.5} L ${LENS_X - 2.6} ${AXIS_Y - 6.6} L ${LENS_X - 4.2} ${AXIS_Y - 6.6} L ${LENS_X - 4.8} ${AXIS_Y - 12.5} Z`}
                  fill={isUv ? TINT.blueSoft : INK.navy}
                />
                <path
                  d={`M ${LENS_X - 3.2} ${AXIS_Y + 12.5} L ${LENS_X - 2.6} ${AXIS_Y + 6.6} L ${LENS_X - 4.2} ${AXIS_Y + 6.6} L ${LENS_X - 4.8} ${AXIS_Y + 12.5} Z`}
                  fill={isUv ? TINT.blueSoft : INK.navy}
                />

                {/* Ciliary zonule suspension fibers attaching lens to eyeball wall */}
                <path
                  d={`M ${LENS_X} ${AXIS_Y - 15} L ${LENS_X} ${AXIS_Y - 9.2} M ${LENS_X - 1.2} ${AXIS_Y - 14.5} L ${LENS_X} ${AXIS_Y - 9.2} M ${LENS_X + 1.2} ${AXIS_Y - 14.5} L ${LENS_X} ${AXIS_Y - 9.2} M ${LENS_X} ${AXIS_Y + 15} L ${LENS_X} ${AXIS_Y + 9.2} M ${LENS_X - 1.2} ${AXIS_Y + 14.5} L ${LENS_X} ${AXIS_Y + 9.2} M ${LENS_X + 1.2} ${AXIS_Y + 14.5} L ${LENS_X} ${AXIS_Y + 9.2}`}
                  stroke={inkSoft}
                  strokeWidth="0.24"
                />

                {/* Elastic biconvex crystalline lens — visibly bulges with near accommodation! */}
                <path
                  d={`M ${LENS_X} ${AXIS_Y - 9.4} Q ${LENS_X + lensHalfThick} ${AXIS_Y} ${LENS_X} ${AXIS_Y + 9.4} Q ${LENS_X - lensHalfThick} ${AXIS_Y} ${LENS_X} ${AXIS_Y - 9.4} Z`}
                  fill={isUv ? 'rgba(12,74,234,0.45)' : TINT.selectedSoft}
                  stroke={isUv ? PAPER : INK.blue}
                  strokeWidth="0.4"
                />

                {/* Inner retinal arc with fovea notch and blind-spot optic disc gap */}
                <path
                  d={`M ${EYE_CX + 2} ${AXIS_Y - eyeRy + 1.2} A ${eyeRx - 1.2} ${eyeRy - 1.2} 0 0 1 ${retinaX - 0.6} ${AXIS_Y + 6.2}`}
                  fill="none"
                  stroke={isUv ? INK.lime : INK.blue}
                  strokeWidth={isUv ? '1.1' : '0.65'}
                  strokeLinecap="round"
                />
                <path
                  d={`M ${retinaX - 2.8} ${AXIS_Y + 11.4} A ${eyeRx - 1.2} ${eyeRy - 1.2} 0 0 1 ${EYE_CX + 2} ${AXIS_Y + eyeRy - 1.2}`}
                  fill="none"
                  stroke={isUv ? INK.lime : INK.blue}
                  strokeWidth={isUv ? '1.1' : '0.65'}
                  strokeLinecap="round"
                />

                {/* UV photoreceptor density comb: dense lime cone peak right at fovea, ZERO at optic disc! */}
                {isUv &&
                  Array.from({ length: 19 }, (_, idx) => {
                    const angDeg = -62 + idx * 7;
                    if (angDeg > 10 && angDeg < 26) return null; // zero photoreceptors at optic disc!
                    const rad = (angDeg * Math.PI) / 180;
                    const isFovea = Math.abs(angDeg) < 9;
                    const len = isFovea ? 3.8 : 1.7 + Math.exp(-Math.pow(angDeg / 38, 2)) * 1.1;
                    const x1 = EYE_CX + Math.cos(rad) * (eyeRx - 1.3);
                    const y1 = AXIS_Y + Math.sin(rad) * (eyeRy - 1.3);
                    const x2 = EYE_CX + Math.cos(rad) * (eyeRx - 1.3 - len);
                    const y2 = AXIS_Y + Math.sin(rad) * (eyeRy - 1.3 - len);
                    return (
                      <line
                        key={idx}
                        x1={x1}
                        y1={y1}
                        x2={x2}
                        y2={y2}
                        stroke={isFovea ? INK.lime : TINT.blueSoft}
                        strokeWidth={isFovea ? '0.62' : '0.35'}
                      />
                    );
                  })}

                {/* Fovea marker & Optic Disc blind-spot marker */}
                <circle cx={retinaX} cy={AXIS_Y} r="1.15" fill={optics.inFocus ? INK.lime : PAPER} stroke={inkMain} strokeWidth="0.25" />
                <text x={retinaX + 2.8} y={AXIS_Y + 0.9} fontFamily={FONT.code} fontSize={pt(7.2)} fill={inkSoft}>
                  {label('Fóvea', 'Fovea')}
                </text>
                <text x={retinaX + 1.5} y={AXIS_Y + 21.8} fontFamily={FONT.code} fontSize={pt(7.2)} fill={isUv ? INK.lime : inkSoft}>
                  {label('Nervio 15°', 'Nerve 15°')}
                </text>
              </g>

              {/* Paraxial light rays from arrow tip refracting through glasses, lens, and focal point */}
              <g fill="none" strokeWidth="0.42" strokeLinejoin="round">
                {[-7.5, 0, 7.5].map((dy, idx) => {
                  const lensY = AXIS_Y + dy;
                  const glassY = objTopY + ((lensY - objTopY) * (glassX - objX)) / Math.max(8, LENS_X - objX);
                  const retY = idx === 0 ? topRetY : idx === 1 ? midRetY : botRetY;
                  const rayCol = idx === 1 ? (isUv ? INK.lime : INK.navy) : isUv ? TINT.blueSoft : INK.blue;
                  return (
                    <path
                      key={idx}
                      d={
                        glasses !== 0
                          ? `M ${objX} ${objTopY} L ${glassX} ${glassY} L ${LENS_X} ${lensY} L ${focalX} ${imgTipY} L ${retinaX} ${retY}`
                          : `M ${objX} ${objTopY} L ${LENS_X} ${lensY} L ${focalX} ${imgTipY} L ${retinaX} ${retY}`
                      }
                      stroke={rayCol}
                      strokeOpacity={idx === 1 ? 0.85 : 0.78}
                    />
                  );
                })}
              </g>

              {/* Focus crossing dot + inverted retinal image blur band */}
              <circle
                cx={focalX}
                cy={imgTipY}
                r={optics.inFocus ? 1.5 : 1.15}
                fill={optics.inFocus ? INK.lime : isUv ? PAPER : INK.blue}
                stroke={inkMain}
                strokeWidth="0.26"
              />
              {/* Blur disc on retina when out of focus */}
              {!optics.inFocus && (
                <line
                  x1={retinaX - 0.5}
                  y1={Math.min(topRetY, botRetY)}
                  x2={retinaX - 0.5}
                  y2={Math.max(topRetY, botRetY)}
                  stroke={isUv ? INK.lime : INK.blue}
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeOpacity="0.65"
                />
              )}
            </g>
          ) : (
            /* ---- MODE 2: REAL INTERACTIVE MARIOTTE BLIND-SPOT EXPERIMENT ---- */
            <g>
              {/* Instruction banner inside optical test strip */}
              <text
                x={FIG_W / 2}
                y="8.4"
                textAnchor="middle"
                fontFamily={FONT.text}
                fontWeight={500}
                fontSize={pt(7.4)}
                fill={inkMain}
              >
                {label(
                  'Tapa tu ojo izquierdo · mira la cruz + · mueve el punto hasta que desaparezca',
                  'Cover your left eye · stare at the + cross · slide the dot until it vanishes',
                )}
              </text>

              {/* High-contrast white/dark Mariotte test window */}
              <rect
                x="6"
                y="12"
                width={FIG_W - 12}
                height="24"
                fill={isUv ? '#0a1433' : TINT.paperSoft}
                stroke={inkMain}
                strokeWidth="0.32"
              />

              {/* Left fixation cross (+) */}
              <path
                d={`M ${crossX - 4.2} 24 H ${crossX + 4.2} M ${crossX} 19.8 V 28.2`}
                stroke={inkMain}
                strokeWidth="1.15"
                strokeLinecap="round"
              />

              {/* Sliding target disc (●) — vanishes in visitor's real optic disc near ~15°! */}
              <circle
                cx={dotX}
                cy="24"
                r="4.2"
                fill={hitBlindSpot ? INK.lime : isUv ? TINT.blueSoft : INK.blue}
                stroke={inkMain}
                strokeWidth="0.38"
              />

              {/* Live anatomical mini-diagram showing the 15° ray hitting the optic disc */}
              <g transform="translate(0 38)">
                <text x="8" y="8" fontFamily={FONT.code} fontSize={pt(7.2)} fill={inkSoft}>
                  {label('PROYECCIÓN RETINIANA', 'RETINAL PROJECTION')}
                </text>
                <text x="8" y="14.5" fontFamily={FONT.text} fontSize={pt(7.2)} fill={inkMain}>
                  {hitBlindSpot
                    ? label('¡Justo en el disco óptico (~15°)! Cero conos ni bastones.', 'Right on your optic disc (~15°)! Zero photoreceptors.')
                    : label('Aléjate ~30 cm de la pantalla y busca los ~15°.', 'Sit ~30 cm from the screen and sweep near ~15°.')}
                </text>
                {/* Mini eyeball cross-section on the right illustrating angle α → optic nerve */}
                <g transform="translate(114 11)">
                  <circle cx="0" cy="0" r="10.5" fill={isUv ? '#0a1433' : PAPER} stroke={inkMain} strokeWidth="0.32" />
                  <path d="M 9.8 2.4 L 18 5.2 L 18 8.4 L 9.1 5.6 Z" fill={isUv ? '#15285f' : TINT.paperSoft} stroke={inkMain} strokeWidth="0.28" />
                  <line x1="-18" y1="0" x2="10.4" y2="0" stroke={strokeSub} strokeWidth="0.22" strokeDasharray="1 1" />
                  {/* Incoming ray angled by blindAngle */}
                  {(() => {
                    const rad = (Math.min(24, blindAngle) * Math.PI) / 180;
                    const rx = Math.cos(rad) * 10.2;
                    const ry = Math.sin(rad) * 10.2;
                    return (
                      <>
                        <line
                          x1={-16}
                          y1={-Math.tan(rad) * 16}
                          x2={rx}
                          y2={ry}
                          stroke={hitBlindSpot ? INK.lime : INK.blue}
                          strokeWidth="0.52"
                        />
                        <circle
                          cx={rx}
                          cy={ry}
                          r="1.3"
                          fill={hitBlindSpot ? INK.lime : INK.blue}
                          stroke={inkMain}
                          strokeWidth="0.22"
                        />
                      </>
                    );
                  })()}
                </g>
              </g>
            </g>
          )}
        </svg>

        {/* Bottom tactile controls inside the figure area */}
        {mode === 'optics' ? (
          <div
            style={{
              position: 'absolute',
              left: 3.5 * MM,
              right: 3.5 * MM,
              bottom: 2.2 * MM,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 1.8 * MM,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 1.2 * MM }}>
              {(['normal', 'myopia', 'hyperopia'] as const).map((c) => {
                const selected = condition === c;
                return (
                  <button
                    key={c}
                    type="button"
                    className="hoja-printed-tab hoja-eye-focus"
                    aria-pressed={selected}
                    onClick={() => setCondition(c)}
                    style={{
                      minHeight: 5.8 * MM,
                      padding: `0 ${1.4 * MM}px`,
                      fontSize: pt(7.2) * MM,
                      background: selected ? (isUv ? INK.blue : TINT.selectedSoft) : 'transparent',
                      borderColor: selected ? (isUv ? INK.lime : INK.blue) : inkMain,
                      color: selected ? (isUv ? INK.lime : INK.blue) : inkMain,
                    }}
                  >
                    {c === 'normal'
                      ? label('NORMAL', 'NORMAL')
                      : c === 'myopia'
                        ? label('MIOPÍA', 'MYOPIA')
                        : label('HIPER.', 'HYPER.')}
                  </button>
                );
              })}

              <button
                type="button"
                className="hoja-printed-tab hoja-eye-focus"
                aria-pressed={glasses !== 0}
                onClick={cycleGlasses}
                style={{
                  minHeight: 5.8 * MM,
                  padding: `0 ${1.5 * MM}px`,
                  fontSize: pt(7.2) * MM,
                  background: glasses !== 0 ? INK.lime : 'transparent',
                  borderColor: glasses !== 0 ? INK.navy : inkMain,
                  color: glasses !== 0 ? INK.navy : inkMain,
                }}
              >
                {glasses === 0
                  ? label('GAFAS: NO', 'GLASSES: OFF')
                  : glasses < 0
                    ? label('GAFAS −3 D', 'LENS −3 D')
                    : label('GAFAS +2.5 D', 'LENS +2.5 D')}
              </button>
            </div>

            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 1.4 * MM,
                fontFamily: FONT.code,
                fontSize: pt(7.2) * MM,
                color: inkSoft,
              }}
            >
              <span>{label('DIST.', 'DIST.')}</span>
              <input
                type="range"
                className="hoja-eye-slider hoja-eye-focus"
                data-uv={isUv ? '' : undefined}
                aria-label={label('Distancia del objeto', 'Object distance')}
                aria-valuetext={objectDistM < 1 ? `${Math.round(objectDistM * 100)} cm` : `${objectDistM.toFixed(1)} m`}
                min={0}
                max={1}
                step={0.02}
                value={distSlider}
                onChange={(e) => setDistSlider(Number(e.target.value))}
                style={{ width: 26 * MM, minHeight: 5.8 * MM }}
              />
            </label>
          </div>
        ) : (
          <div
            style={{
              position: 'absolute',
              left: 6 * MM,
              right: 6 * MM,
              bottom: 3 * MM,
              display: 'flex',
              alignItems: 'center',
              gap: 2.5 * MM,
            }}
          >
            <label
              style={{
                flex: 1,
                display: 'flex',
                alignItems: 'center',
                gap: 2 * MM,
                fontFamily: FONT.code,
                fontSize: pt(7.2) * MM,
                color: inkMain,
              }}
            >
              <span>{label('POSICIÓN DEL PUNTO ●', 'DOT POSITION ●')}</span>
              <input
                type="range"
                className="hoja-eye-slider hoja-eye-focus"
                data-uv={isUv ? '' : undefined}
                aria-label={label('Posición del punto de prueba', 'Blind spot test dot position')}
                aria-valuetext={`${blindAngle.toFixed(1)}°`}
                min={0}
                max={1}
                step={0.01}
                value={spotPos}
                onChange={(e) => setSpotPos(Number(e.target.value))}
                style={{ flex: 1, minHeight: 6 * MM }}
              />
            </label>
          </div>
        )}
      </div>
    </Card>
  );
}
