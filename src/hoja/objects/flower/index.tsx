// Pressed botanical specimen on an ISO A6 herbarium sheet (105 × 148 mm).
//
// Drawn with botanical ink precision (*Cistus chartaceus*, sp. fict. — explicitly
// labelled as an invented specimen for this portfolio, locality Málaga, collector
// A.T.O.). Clicking unpresses the specimen on a damped spring into a living
// bloom via parametric petals and golden-angle stamens, and presses it back.
// Under UV light, bee-visible nectar guides fluoresce lime at the petal claws.

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { tx } from '../../i18n';
import { FONT, INK, MM, OVERPRINT, PAPER, TINT, pt } from '../../tokens';
import { Card, cardLayout } from '../kit/Card';
import { shadowOffset } from '../kit/shadow';
import type { ObjectProps } from '../types';
import { buildCorolla } from './botany';

const LAYOUT = cardLayout('A6', false);
const FIG_W = LAYOUT.figure.w; // 97 mm
const FIG_H = LAYOUT.figure.h; // 123 mm
const COROLLA_CX = 48.5;
const COROLLA_CY = 41.5;

export default function Flower({ lang, active, reducedMotion, table }: ObjectProps) {
  const subscribeLight = useCallback(
    (onChange: () => void) => table.on('light', onChange),
    [table],
  );
  const light = useSyncExternalStore(subscribeLight, () => table.light);
  const isUv = light === 'uv';

  const [open, setOpen] = useState(false);
  const [bloom, setBloom] = useState(0); // 0 = pressed flat, 1 = living bloom
  const springRef = useRef({ pos: 0, vel: 0, target: 0 });
  const rafRef = useRef<number | null>(null);

  const stopLoop = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  useEffect(() => {
    const target = open ? 1 : 0;
    springRef.current.target = target;

    if (reducedMotion || !active) {
      stopLoop();
      springRef.current.pos = target;
      springRef.current.vel = 0;
      return;
    }

    if (rafRef.current !== null) return;
    let last = performance.now();
    const step = (now: number) => {
      const dt = Math.min(0.032, Math.max(0.001, (now - last) / 1000));
      last = now;
      const s = springRef.current;
      // Organic botanical unfurling spring (ζ ≈ 0.82: subtle natural breath at apex).
      const acc = 115 * (s.target - s.pos) - 17.5 * s.vel;
      s.vel += acc * dt;
      s.pos += s.vel * dt;
      const clamped = Math.max(0, Math.min(1.04, s.pos));
      setBloom(clamped);
      if (Math.abs(s.target - s.pos) < 0.0015 && Math.abs(s.vel) < 0.008) {
        s.pos = s.target;
        s.vel = 0;
        setBloom(s.target);
        rafRef.current = null;
        return;
      }
      rafRef.current = requestAnimationFrame(step);
    };
    rafRef.current = requestAnimationFrame(step);
  }, [active, open, reducedMotion, stopLoop]);

  useEffect(() => () => stopLoop(), [stopLoop]);

  const effectiveBloom = reducedMotion || !active ? (open ? 1 : 0) : bloom;
  const corolla = useMemo(() => buildCorolla(Math.min(1, effectiveBloom)), [effectiveBloom]);

  // Dynamic top-left-lit shadow as the unpressed bloom lifts up to 6 mm off the sheet.
  const liftMm = Math.max(0, effectiveBloom) * 5.8;
  const sh = shadowOffset(liftMm);
  const tapeOpacity = Math.max(0.18, 1 - effectiveBloom * 0.82);
  const leafLift = effectiveBloom * 6;

  const toggle = useCallback(() => setOpen((v) => !v), []);

  const ariaLabel = tx(
    {
      es: open
        ? 'Pliego de herbario, flor viva desplegada (Cistus chartaceus, especimen ficticio, Málaga). Pulsa para prensar de nuevo.'
        : 'Pliego de herbario, flor prensada (Cistus chartaceus, especimen ficticio, Málaga). Pulsa para desplegar la flor.',
      en: open
        ? 'Herbarium sheet, bloom unpressed (Cistus chartaceus, fictitious specimen, Málaga). Press to flatten back.'
        : 'Herbarium sheet, pressed flower (Cistus chartaceus, fictitious specimen, Málaga). Press to unpress into bloom.',
    },
    lang,
  );

  return (
    <div
      role="button"
      tabIndex={0}
      aria-pressed={open}
      aria-label={ariaLabel}
      onClick={(e) => {
        e.stopPropagation();
        toggle();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          toggle();
        }
      }}
      style={{ cursor: 'pointer', userSelect: 'none', borderRadius: 0.6 * MM }}
    >
      <Card
        size="A6"
        code="T3·05"
        title={{ es: 'Pliego de herbario', en: 'Herbarium sheet' }}
        lang={lang}
        legend={
          <div
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              fontFamily: FONT.code,
              fontSize: pt(5.5) * MM,
            }}
          >
            <span>
              {open
                ? tx({ es: 'FLOR VIVA · 5+8+34', en: 'LIVING BLOOM · 5+8+34' }, lang)
                : tx({ es: 'PRENSADA · A6 · FICCIÓN', en: 'PRESSED · A6 · FICTITIOUS' }, lang)}
            </span>
            <span
              style={{
                padding: `${0.3 * MM}px ${1.8 * MM}px`,
                borderRadius: 0.4 * MM,
                background: open ? INK.lime : TINT.paperSoft,
                color: open ? OVERPRINT.navyOnLime : INK.navy,
                border: `${0.2 * MM}px solid ${INK.navy}`,
              }}
            >
              {open ? tx({ es: 'PRENSAR', en: 'PRESS' }, lang) : tx({ es: 'DESPLEGAR', en: 'BLOOM' }, lang)}
            </span>
          </div>
        }
      >
        <svg
          viewBox={`0 0 ${FIG_W} ${FIG_H}`}
          width={FIG_W * MM}
          height={FIG_H * MM}
          aria-hidden="true"
          style={{ display: 'block', background: isUv ? INK.navy : PAPER }}
        >
          {/* Fine archival mounting frame */}
          <rect
            x={0.4}
            y={0.4}
            width={FIG_W - 0.8}
            height={FIG_H - 0.8}
            fill="none"
            stroke={isUv ? TINT.blueSoft : TINT.line}
            strokeWidth={0.22}
          />

          {/* Subtle registration hairlines on the herbarium sheet */}
          <path
            d={`M3,3 H6.5 M3,3 V6.5 M${FIG_W - 3},3 H${FIG_W - 6.5} M${FIG_W - 3},3 V6.5`}
            fill="none"
            stroke={isUv ? INK.lime : TINT.fieldLine}
            strokeWidth={0.22}
          />

          {/* Herbarium top-right accession stamp */}
          <text
            x={FIG_W - 5}
            y={8.4}
            textAnchor="end"
            fontFamily={FONT.code}
            fontSize={pt(5)}
            fill={isUv ? TINT.limePale : TINT.muted}
          >
            HERB. HOJA · 05/26
          </text>

          {/* ---- Specimen cast shadow when lifting off the paper ---- */}
          {liftMm > 0.15 && (
            <g transform={`translate(${COROLLA_CX + sh.dx} ${COROLLA_CY + sh.dy})`} opacity={0.14 * Math.min(1, effectiveBloom)}>
              {corolla.outerPetals.map((p) => (
                <path key={`sh-${p.id}`} d={p.outline} fill={INK.navy} />
              ))}
            </g>
          )}

          {/* ---- Woody stem, root collar & opposite botanical leaves ---- */}
          <g>
            {/* Primary stem routed clearly left of the herbarium specimen label */}
            <path
              d={`M30.5,111.5 C34,97 38,83 41.5,69 C44,59 46.5,51 ${COROLLA_CX},${COROLLA_CY + 5}`}
              fill="none"
              stroke={isUv ? PAPER : INK.navy}
              strokeWidth={1.15}
              strokeLinecap="round"
            />
            <path
              d={`M30.8,111.5 C34.3,97 38.3,83 41.8,69 C44.3,59 46.7,51 ${COROLLA_CX + 0.3},${COROLLA_CY + 5}`}
              fill="none"
              stroke={isUv ? TINT.blueSoft : TINT.paperSoft}
              strokeWidth={0.32}
            />
            {/* Root fibres at base */}
            <path
              d="M30.5,111.5 C27.5,114.5 23.5,115.8 20.5,116.5 M30.5,111.5 C29.5,115.5 28.5,118 26.5,120 M30.5,111.5 C33.5,114.8 36,117 38.5,119.5"
              fill="none"
              stroke={isUv ? TINT.blueSoft : INK.navy}
              strokeWidth={0.35}
              strokeLinecap="round"
            />

            {/* Left botanical leaf (rotates gently outward as specimen comes alive) */}
            <g transform={`translate(40.2 75.5) rotate(${-36 - leafLift})`}>
              <path
                d="M0,0 C-5,-4.2 -16,-5.2 -25.5,-1 C-16,4.2 -6,5.2 0,0 Z"
                fill={isUv ? INK.blue : TINT.paperSoft}
                stroke={isUv ? PAPER : INK.navy}
                strokeWidth={0.26}
              />
              <path
                d="M-0.5,0 C-7,-0.4 -15,-0.8 -24.2,-1 M-5.5,-0.3 L-10.5,-3 M-11,-0.5 L-17,-2.7 M-16.5,-0.7 L-21,-2.1 M-6.5,0.1 L-11.5,3 M-12.5,-0.1 L-18,2.4"
                fill="none"
                stroke={isUv ? INK.lime : INK.blue}
                strokeWidth={0.18}
              />
            </g>

            {/* Right botanical leaf */}
            <g transform={`translate(41.8 69.5) rotate(${22 + leafLift})`}>
              <path
                d="M0,0 C6,-5.2 17,-6.2 27.5,-1 C18,5.2 7,5.2 0,0 Z"
                fill={isUv ? INK.blue : TINT.selectedSoft}
                stroke={isUv ? PAPER : INK.navy}
                strokeWidth={0.26}
              />
              <path
                d="M0.5,0 C8,-0.5 16,-0.8 26,-1 M6,-0.2 L12,-3.3 M13,-0.5 L19,-2.8 M19,-0.7 L23.5,-2.1 M7,0.2 L13,3 M14,0 L20,2.4"
                fill="none"
                stroke={isUv ? INK.lime : INK.blue}
                strokeWidth={0.18}
              />
            </g>

            {/* Lower secondary lateral shoot leaf, well clear of specimen label */}
            <g transform={`translate(36.2 89) rotate(${-44 - leafLift * 0.6})`}>
              <path
                d="M0,0 C-4,-2.6 -10.5,-3.2 -16.5,-0.5 C-10.5,2.6 -4,3 0,0 Z"
                fill={isUv ? INK.navy : PAPER}
                stroke={isUv ? TINT.blueSoft : INK.navy}
                strokeWidth={0.24}
              />
              <path
                d="M-0.5,0 L-15,-0.5 M-5,-0.2 L-9,-1.8 M-9.5,-0.3 L-13,-1.5 M-5.5,0.1 L-9.5,1.8"
                fill="none"
                stroke={isUv ? INK.lime : INK.blue}
                strokeWidth={0.16}
              />
            </g>

            {/* Archival linen herbarium mounting strips strapping bare stem internodes */}
            <g opacity={tapeOpacity}>
              <g transform="translate(44.2 61.5) rotate(13)">
                <rect x={-7.5} y={-1.6} width={15} height={3.2} fill={isUv ? INK.navy : PAPER} stroke={isUv ? TINT.blueSoft : INK.navy} strokeWidth={0.22} fillOpacity={0.94} />
                <line x1={-6.5} y1={0} x2={6.5} y2={0} stroke={TINT.line} strokeWidth={0.16} strokeDasharray="0.8 0.8" />
              </g>
              <g transform="translate(33.4 100.5) rotate(-11)">
                <rect x={-7.2} y={-1.6} width={14.4} height={3.2} fill={isUv ? INK.navy : PAPER} stroke={isUv ? TINT.blueSoft : INK.navy} strokeWidth={0.22} fillOpacity={0.94} />
                <line x1={-6.2} y1={0} x2={6.2} y2={0} stroke={TINT.line} strokeWidth={0.16} strokeDasharray="0.8 0.8" />
              </g>
            </g>
          </g>

          {/* ---- Corolla: sepals, outer petals (5), inner petals (8), golden-angle stamens (34) ---- */}
          <g transform={`translate(${COROLLA_CX} ${COROLLA_CY})`}>
            {/* 5 Calyx sepals behind petals */}
            {corolla.sepals.map((s) => (
              <g key={s.id}>
                <path
                  d={s.outline}
                  fill={isUv ? INK.blue : TINT.paperSoft}
                  stroke={isUv ? TINT.blueSoft : INK.navy}
                  strokeWidth={0.25}
                />
                {s.veins.map((v, vi) => (
                  <path key={vi} d={v} fill="none" stroke={isUv ? PAPER : INK.navy} strokeWidth={0.16} strokeOpacity={0.6} />
                ))}
              </g>
            ))}

            {/* 5 Outer obovate petals */}
            {corolla.outerPetals.map((p) => (
              <g key={p.id}>
                <path
                  d={p.outline}
                  fill={isUv ? INK.navy : PAPER}
                  fillOpacity={isUv ? 0.92 : 0.96}
                  stroke={isUv ? TINT.blueSoft : INK.navy}
                  strokeWidth={0.26}
                />
                {p.veins.map((v, vi) => (
                  <path
                    key={vi}
                    d={v}
                    fill="none"
                    stroke={isUv ? INK.blue : INK.blue}
                    strokeWidth={vi === 0 ? 0.22 : 0.14}
                    strokeOpacity={vi === 0 ? 0.72 : 0.42}
                  />
                ))}
                {/* UV bee nectar guides revealed under 365 nm light */}
                {isUv && p.nectarGuides.map((ng, ni) => (
                  <path
                    key={`ng-${ni}`}
                    d={ng}
                    fill="none"
                    stroke={INK.lime}
                    strokeWidth={0.34}
                    strokeLinecap="round"
                  />
                ))}
              </g>
            ))}

            {/* 8 Inner cupped petals */}
            {corolla.innerPetals.map((p) => (
              <g key={p.id}>
                <path
                  d={p.outline}
                  fill={isUv ? INK.navy : TINT.selectedSoft}
                  fillOpacity={0.94}
                  stroke={isUv ? PAPER : INK.navy}
                  strokeWidth={0.24}
                />
                {p.veins.map((v, vi) => (
                  <path
                    key={vi}
                    d={v}
                    fill="none"
                    stroke={isUv ? TINT.blueSoft : INK.blue}
                    strokeWidth={vi === 0 ? 0.2 : 0.13}
                    strokeOpacity={vi === 0 ? 0.75 : 0.45}
                  />
                ))}
                {isUv && p.nectarGuides.map((ng, ni) => (
                  <path
                    key={`ngi-${ni}`}
                    d={ng}
                    fill="none"
                    stroke={INK.lime}
                    strokeWidth={0.3}
                    strokeLinecap="round"
                  />
                ))}
              </g>
            ))}

            {/* 34 Golden-angle stamens & living pollen anthers */}
            {corolla.stamens.map((st) => (
              <g key={st.index}>
                <line
                  x1={st.x0}
                  y1={st.y0}
                  x2={st.x1}
                  y2={st.y1}
                  stroke={isUv ? TINT.limePale : INK.navy}
                  strokeWidth={0.18}
                />
                <circle
                  cx={st.x1}
                  cy={st.y1}
                  r={st.antherR}
                  fill={effectiveBloom > 0.35 || isUv ? INK.lime : INK.blue}
                  stroke={INK.navy}
                  strokeWidth={0.16}
                />
              </g>
            ))}

            {/* Central carpel / gynoecium receptacle */}
            <circle
              cx={0}
              cy={0}
              r={1.7 + effectiveBloom * 0.4}
              fill={effectiveBloom > 0.5 || isUv ? INK.lime : PAPER}
              stroke={INK.navy}
              strokeWidth={0.25}
            />
            <circle cx={0} cy={0} r={0.65} fill={INK.navy} />
          </g>

          {/* ---- Printed 10 mm botanical scale bar (bottom-left) ---- */}
          <g transform="translate(5 113.5)">
            <rect x={0} y={0} width={5} height={1.3} fill={isUv ? INK.lime : INK.navy} />
            <rect x={5} y={0} width={5} height={1.3} fill={PAPER} stroke={isUv ? INK.lime : INK.navy} strokeWidth={0.2} />
            <rect x={0} y={0} width={10} height={1.3} fill="none" stroke={isUv ? INK.lime : INK.navy} strokeWidth={0.2} />
            <text x={0} y={4.2} fontFamily={FONT.code} fontSize={pt(4.5)} fill={isUv ? TINT.limePale : TINT.muted}>0</text>
            <text x={10} y={4.2} textAnchor="end" fontFamily={FONT.code} fontSize={pt(4.5)} fill={isUv ? TINT.limePale : TINT.muted}>10 mm</text>
          </g>

          {/* ---- Formal Herbarium Specimen Label (bottom-right, 49 × 29 mm) ---- */}
          <g transform="translate(44.5 91.5)">
            <rect
              x={0}
              y={0}
              width={49.5}
              height={28.5}
              fill={isUv ? INK.navy : PAPER}
              stroke={isUv ? INK.lime : INK.navy}
              strokeWidth={0.32}
            />
            <rect
              x={1.1}
              y={1.1}
              width={47.3}
              height={26.3}
              fill="none"
              stroke={isUv ? TINT.blueSoft : INK.navy}
              strokeWidth={0.16}
            />
            {/* Label institution rule */}
            <text
              x={24.75}
              y={4.8}
              textAnchor="middle"
              fontFamily={FONT.code}
              fontSize={pt(4.8)}
              fill={isUv ? INK.lime : INK.navy}
              letterSpacing="0.06em"
            >
              HERBARIUM UNA HOJA
            </text>
            <line x1={3} y1={6.2} x2={46.5} y2={6.2} stroke={isUv ? INK.blue : TINT.line} strokeWidth={0.2} />

            {/* Taxon (invented, explicitly marked sp. fict.) */}
            <text
              x={3.2}
              y={10.8}
              fontFamily={FONT.text}
              fontStyle="italic"
              fontWeight={600}
              fontSize={pt(7.2)}
              fill={isUv ? PAPER : INK.navy}
            >
              Cistus chartaceus
            </text>
            <text
              x={46.3}
              y={10.8}
              textAnchor="end"
              fontFamily={FONT.code}
              fontSize={pt(4.8)}
              fill={isUv ? INK.lime : INK.blue}
            >
              sp. fict.
            </text>

            {/* Locality */}
            <text
              x={3.2}
              y={15.4}
              fontFamily={FONT.text}
              fontSize={pt(5.6)}
              fill={isUv ? TINT.limePale : INK.navy}
            >
              Loc. Málaga · 36°46′N 04°23′W
            </text>

            {/* Date & Collector */}
            <text
              x={3.2}
              y={19.6}
              fontFamily={FONT.code}
              fontSize={pt(5.2)}
              fill={isUv ? TINT.blueSoft : TINT.muted}
            >
              14 IV 2026 · Leg. A.T.O.
            </text>

            <line x1={3} y1={21.6} x2={46.5} y2={21.6} stroke={isUv ? INK.blue : TINT.line} strokeWidth={0.18} />

            {/* Explicit invented-specimen disclosure */}
            <text
              x={24.75}
              y={25.2}
              textAnchor="middle"
              fontFamily={FONT.code}
              fontSize={pt(4.5)}
              fill={isUv ? INK.lime : TINT.muted}
            >
              {tx({ es: 'ESPECIMEN FICTICIO · INVENTADO', en: 'FICTITIOUS SPECIMEN · INVENTED' }, lang)}
            </text>
          </g>
        </svg>
      </Card>
    </div>
  );
}
