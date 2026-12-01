// Zoological specimen plate on an ISO A6 sheet (105 × 148 mm) — marine sister
// piece to the botanical herbarium sheet (`flower`).
//
// Drawn with exact Raup logarithmic spiral geometry r(θ) = a·exp(bθ), concave
// hydrostatic camerae septa, and siphuncle tube. Clicking toggles between the
// intact flame-striped exterior and an X-ray sagittal section; three printed
// tabs compare real Nautilus (W = 3.10), Ammonite (W = 1.95), and Golden spiral
// (W = φ⁴ ≈ 6.85). Under UV light, aragonite nacre bands and siphuncle fluoresce.

import '../kit/object-style.css';
import { useCallback, useMemo, useState, useSyncExternalStore } from 'react';
import { bi, tx } from '../../i18n';
import { FONT, INK, MM, PAPER, TINT, pt } from '../../tokens';
import { Card, cardLayout } from '../kit/Card';
import type { ObjectProps } from '../types';
import { SHELL_MORPHS, buildShellGeometry, type ShellMorphId } from './model';

const LAYOUT = cardLayout('A6', false);
const FIG_W = LAYOUT.figure.w; // 97 mm
const FIG_H = LAYOUT.figure.h; // 123 mm
const SHELL_CX = 48.5;
const SHELL_CY = 46.5;

const MORPH_LIST: ReadonlyArray<{ id: ShellMorphId; es: string; en: string }> = [
  { id: 'nautilus', es: 'Nautilus', en: 'Nautilus' },
  { id: 'ammonite', es: 'Ammonite', en: 'Ammonite' },
  { id: 'golden', es: 'Áurea φ⁴', en: 'Golden φ⁴' },
];

export default function NautilusPlate({ lang, table }: ObjectProps) {
  const subscribeLight = useCallback((onChange: () => void) => table.on('light', onChange), [table]);
  const isUv = useSyncExternalStore(subscribeLight, () => table.light) === 'uv';

  const [sectionOpen, setSectionOpen] = useState(true);
  const [morphId, setMorphId] = useState<ShellMorphId>('nautilus');
  const label = (es: string, en: string) => tx(bi(es, en), lang);

  const morph = SHELL_MORPHS[morphId];
  const geom = useMemo(() => buildShellGeometry(morph, 33.5), [morph]);

  return (
    <Card
      size="A6"
      code="T3·07"
      title={{ es: 'Lámina de Nautilus', en: 'Nautilus plate' }}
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
            fontSize: pt(9.5) * MM,
          }}
        >
          <span>
            W {morph.whorlRate.toFixed(2)} · α {geom.alphaDeg.toFixed(1)}°
          </span>
          <button
            type="button"
            className="hoja-printed-tab"
            aria-pressed={sectionOpen}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => setSectionOpen((v) => !v)}
            style={{ fontSize: pt(9.5) * MM }}
          >
            {sectionOpen ? label('SECCIÓN', 'SECTION') : label('EXTERIOR', 'EXTERIOR')}
          </button>
        </div>
      }
    >
      <div
        style={{ position: 'relative', width: FIG_W * MM, height: FIG_H * MM, background: isUv ? INK.navy : PAPER }}
        onPointerDown={(e) => e.stopPropagation()}
      >
        <svg
          viewBox={`0 0 ${FIG_W} ${FIG_H}`}
          width={FIG_W * MM}
          height={FIG_H * MM}
          style={{ display: 'block' }}
        >
          {/* Archival mounting border & corner registration marks */}
          <rect
            x={0.4}
            y={0.4}
            width={FIG_W - 0.8}
            height={FIG_H - 0.8}
            fill="none"
            stroke={isUv ? TINT.blueSoft : TINT.line}
            strokeWidth={0.25}
          />
          <path
            d={`M3,3 H6.5 M3,3 V6.5 M${FIG_W - 3},3 H${FIG_W - 6.5} M${FIG_W - 3},3 V6.5`}
            fill="none"
            stroke={isUv ? TINT.blueSoft : TINT.fieldLine}
            strokeWidth={0.25}
          />
          <text
            x={FIG_W - 4.5}
            y={8.4}
            textAnchor="end"
            fontFamily={FONT.code}
            fontSize={pt(9.5)}
            fill={isUv ? TINT.blueSoft : TINT.muted}
          >
            MALAC. HOJA · 07/26
          </text>

          {/* Subtle polar measurement reticle behind specimen */}
          <g transform={`translate(${SHELL_CX} ${SHELL_CY})`} opacity={isUv ? 0.35 : 0.55}>
            <line x1={-37} y1={0} x2={37} y2={0} stroke={isUv ? TINT.blueSoft : TINT.line} strokeWidth={0.22} strokeDasharray="1.4 1.4" />
            <line x1={0} y1={-35} x2={0} y2={35} stroke={isUv ? TINT.blueSoft : TINT.line} strokeWidth={0.22} strokeDasharray="1.4 1.4" />
            <circle cx={0} cy={0} r={22} fill="none" stroke={isUv ? TINT.blueSoft : TINT.line} strokeWidth={0.2} strokeDasharray="1.2 1.6" />
          </g>

          {/* Interactive specimen group: click to toggle sagittal cross-section vs intact shell */}
          <g
            transform={`translate(${SHELL_CX} ${SHELL_CY})`}
            role="button"
            tabIndex={0}
            aria-pressed={sectionOpen}
            aria-label={label(
              `${morph.taxon}. ${sectionOpen ? 'Sección sagital abierta' : 'Exterior de la concha'}. Pulsa para alternar.`,
              `${morph.taxon}. ${sectionOpen ? 'Sagittal cross-section open' : 'Intact shell exterior'}. Press to toggle.`,
            )}
            onClick={() => setSectionOpen((v) => !v)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setSectionOpen((v) => !v);
              }
            }}
            style={{ cursor: 'pointer' }}
          >
            {/* Generous circular hit target */}
            <circle cx={0} cy={0} r={35} fill="transparent" />

            {/* Base shell body silhouette */}
            <path
              d={geom.shellClosedOutline}
              fill={isUv ? INK.navy : sectionOpen ? TINT.paperSoft : PAPER}
              stroke={isUv ? PAPER : INK.navy}
              strokeWidth={0.36}
            />

            {!sectionOpen ? (
              /* Intact shell exterior: flame periostracum stripes + fine growth striae */
              <g>
                {geom.stripes.map((s, idx) => (
                  <path
                    key={idx}
                    d={s.path}
                    fill={isUv ? INK.blue : TINT.blueSoft}
                    fillOpacity={isUv ? 0.62 : 0.72}
                    stroke={isUv ? TINT.blueSoft : INK.navy}
                    strokeWidth={0.22}
                  />
                ))}
                <path d={geom.outerSpiral} fill="none" stroke={isUv ? PAPER : INK.navy} strokeWidth={0.42} />
                <circle cx={0} cy={0} r={2.2} fill={isUv ? TINT.blueSoft : INK.navy} />
              </g>
            ) : (
              /* Sagittal X-Ray Cross-Section: camerae septa, siphuncle, constant angle α */
              <g>
                {geom.septa.map((s) => (
                  <path
                    key={s.index}
                    d={s.path}
                    fill="none"
                    stroke={isUv ? TINT.blueSoft : INK.blue}
                    strokeWidth={0.32}
                  />
                ))}

                {/* Continuous logarithmic inner & outer spiral walls */}
                <path d={geom.innerSpiral} fill="none" stroke={isUv ? TINT.blueSoft : TINT.muted} strokeWidth={0.26} />
                <path d={geom.outerSpiral} fill="none" stroke={isUv ? PAPER : INK.navy} strokeWidth={0.44} />

                {/* Central hydrostatic siphuncle tube connecting every chamber */}
                <path
                  d={geom.siphunclePath}
                  fill="none"
                  stroke={isUv ? INK.lime : INK.navy}
                  strokeWidth={0.42}
                  strokeDasharray="1.1 0.8"
                />

                {/* Constant equiangular spiral tangent construction */}
                <line
                  x1={0}
                  y1={0}
                  x2={geom.angleMark.px}
                  y2={geom.angleMark.py}
                  stroke={isUv ? TINT.blueSoft : INK.navy}
                  strokeWidth={0.24}
                  strokeDasharray="0.9 0.9"
                />
                <line
                  x1={geom.angleMark.px}
                  y1={geom.angleMark.py}
                  x2={geom.angleMark.tx}
                  y2={geom.angleMark.ty}
                  stroke={isUv ? PAPER : INK.blue}
                  strokeWidth={0.36}
                />
                {/* Single lime protoconch origin highlight (or UV siphuncle) */}
                <circle
                  cx={0}
                  cy={0}
                  r={1.9}
                  fill={isUv ? TINT.blueSoft : INK.lime}
                  stroke={INK.navy}
                  strokeWidth={0.28}
                />
              </g>
            )}
          </g>

          {/* Printed 20 mm zoological scale bar (bottom-left) */}
          <g transform="translate(4.5, 113.5)">
            <rect x={0} y={0} width={10} height={1.3} fill={isUv ? TINT.blueSoft : INK.navy} />
            <rect x={10} y={0} width={10} height={1.3} fill={PAPER} stroke={isUv ? TINT.blueSoft : INK.navy} strokeWidth={0.2} />
            <text x={0} y={5.2} fontFamily={FONT.code} fontSize={pt(9.5)} fill={isUv ? TINT.blueSoft : TINT.muted}>0</text>
            <text x={20} y={5.2} textAnchor="end" fontFamily={FONT.code} fontSize={pt(9.5)} fill={isUv ? TINT.blueSoft : TINT.muted}>20 mm</text>
          </g>

          {/* Formal Zoological Specimen Plate Label (bottom-right) */}
          <g transform="translate(35.5, 92.5)">
            <rect
              x={0}
              y={0}
              width={58.5}
              height={27.5}
              fill={isUv ? INK.navy : PAPER}
              stroke={isUv ? TINT.blueSoft : INK.navy}
              strokeWidth={0.32}
            />
            <rect x={1.0} y={1.0} width={56.5} height={25.5} fill="none" stroke={isUv ? TINT.blueSoft : INK.navy} strokeWidth={0.22} />
            <text x={29.25} y={5.4} textAnchor="middle" fontFamily={FONT.code} fontSize={pt(9.5)} fill={isUv ? TINT.blueSoft : INK.navy}>
              ZOOLOGIA UNA HOJA
            </text>
            <line x1={3} y1={7.0} x2={55.5} y2={7.0} stroke={isUv ? INK.blue : TINT.line} strokeWidth={0.22} />
            <text x={3.2} y={12.0} fontFamily={FONT.text} fontStyle="italic" fontWeight={600} fontSize={pt(9.5)} fill={isUv ? PAPER : INK.navy}>
              {morph.taxon}
            </text>
            <text x={3.2} y={17.5} fontFamily={FONT.code} fontSize={pt(9.5)} fill={isUv ? TINT.blueSoft : INK.blue}>
              {`W ${morph.whorlRate.toFixed(2)} · b ${geom.b.toFixed(3)}`}
            </text>
            <text x={3.2} y={23.2} fontFamily={FONT.code} fontSize={pt(9.5)} fill={isUv ? TINT.blueSoft : TINT.muted}>
              {`Vₖ₊₁/Vₖ ${geom.volumeRatio.toFixed(2)} · ${geom.septa.length} ${label('cám.', 'ch.')}`}
            </text>
          </g>
        </svg>

        {/* Three tactile printed morph tabs (height ≥ 7.5 mm = ≥ 25.5 px at 1280×720) */}
        <div
          style={{
            position: 'absolute',
            left: 3.5 * MM,
            right: 3.5 * MM,
            top: 82.8 * MM,
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            gap: 1.8 * MM,
          }}
        >
          {MORPH_LIST.map((item) => {
            const activeTab = morphId === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className="hoja-printed-tab"
                aria-pressed={activeTab}
                onClick={() => setMorphId(item.id)}
                style={{
                  minHeight: 7.5 * MM,
                  fontSize: pt(9.5) * MM,
                  padding: `0 ${1 * MM}px`,
                  background: activeTab ? (isUv ? INK.blue : TINT.selectedSoft) : (isUv ? INK.navy : PAPER),
                  color: isUv ? PAPER : activeTab ? INK.blue : INK.navy,
                  borderColor: isUv ? TINT.blueSoft : activeTab ? INK.blue : INK.navy,
                }}
              >
                {lang === 'es' ? item.es : item.en}
              </button>
            );
          })}
        </div>
      </div>
    </Card>
  );
}
