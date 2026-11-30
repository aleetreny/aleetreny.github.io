import '../petri/instrument.css';
import { useMemo, useState } from 'react';
import { bi, tx } from '../../i18n';
import { FONT, INK, MM, PAPER, TINT, pt } from '../../tokens';
import { Card, cardLayout } from '../kit/Card';
import type { ObjectProps } from '../types';
import { meta } from './meta';
import { ROW_H, WALL_ROWS, buildCafeWallBricks, mortarSlopeDeg, type IllusionMode } from './model';

const { w, h } = cardLayout('A7', true).figure;
const FIELD_W = w;
const FIELD_H = WALL_ROWS * ROW_H; // 32.4 mm

export default function PerceptualBench({ lang }: ObjectProps) {
  const [mode, setMode] = useState<IllusionMode>('cafewall');
  const [phase, setPhase] = useState(0.36);
  const [verify, setVerify] = useState(false);
  const label = (es: string, en: string) => tx(bi(es, en), lang);

  const bricks = useMemo(() => buildCafeWallBricks(FIELD_W, phase), [phase]);

  return (
    <Card
      size="A7"
      landscape
      code="T3·06"
      title={meta.name}
      lang={lang}
      legend={
        mode === 'cafewall'
          ? label('Gregory–Heard (1979) · mortero intermedio, pendiente 0,00°.', 'Gregory–Heard (1979) · mid-tone mortar, exact 0.00° slope.')
          : label('Inhibición lateral · ambos cuadrados son #9DB4F6 (ΔL = 0 %).', 'Lateral inhibition · both squares are #9DB4F6 (ΔL = 0%).')
      }
    >
      <div
        style={{ width: w * MM, height: h * MM, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}
        onPointerDown={(e) => e.stopPropagation()}
      >
        <svg
          width={FIELD_W * MM}
          height={(FIELD_H + 6.5) * MM}
          viewBox={`0 0 ${FIELD_W} ${FIELD_H + 6.5}`}
          fontFamily={FONT.code}
          fontSize={pt(5.5)}
          role="img"
          aria-label={
            mode === 'cafewall'
              ? label('Ilusión del muro del café con líneas horizontales paralelas a 0 grados', 'Café Wall illusion with strictly parallel horizontal lines at 0 degrees')
              : label('Contraste simultáneo: dos parches de luminancia idéntica sobre fondos marino y blanco', 'Simultaneous contrast: two identical-luminance patches on navy and white surrounds')
          }
        >
          {mode === 'cafewall' ? (
            <g transform="translate(0, 1.5)">
              <rect x={0} y={0} width={FIELD_W} height={FIELD_H} fill={PAPER} stroke={INK.navy} strokeWidth={0.25} />
              {bricks.map((b, idx) => (
                <rect
                  key={idx}
                  x={b.x}
                  y={b.y}
                  width={b.w}
                  height={b.h}
                  fill={INK.navy}
                  fillOpacity={verify ? 0.14 : 1}
                />
              ))}
              {/* Strictly parallel mortar lines (slope = 0.00°) */}
              {Array.from({ length: WALL_ROWS - 1 }, (_, i) => {
                const y = (i + 1) * ROW_H;
                return (
                  <line
                    key={i}
                    x1={0}
                    y1={y}
                    x2={FIELD_W}
                    y2={y}
                    stroke={verify ? INK.blue : TINT.muted}
                    strokeWidth={verify ? 0.55 : 0.42}
                  />
                );
              })}
              {/* Single lime precision straightedge badge on verify */}
              {verify && (
                <g>
                  <line x1={0} y1={ROW_H * 3} x2={FIELD_W} y2={ROW_H * 3} stroke={INK.lime} strokeWidth={0.95} />
                  <rect x={FIELD_W - 22} y={ROW_H * 3 - 2.3} width={20.5} height={4.6} fill={INK.lime} stroke={INK.navy} strokeWidth={0.22} />
                  <text x={FIELD_W - 11.75} y={ROW_H * 3 + 0.8} textAnchor="middle" fill={INK.navy} fontWeight={600}>
                    θ = {mortarSlopeDeg().toFixed(2)}°
                  </text>
                </g>
              )}
              <rect x={0} y={0} width={FIELD_W} height={FIELD_H} fill="none" stroke={INK.navy} strokeWidth={0.25} />
            </g>
          ) : (
            <g transform="translate(0, 1.5)">
              {/* Left dark surround, right bright surround */}
              <rect x={0} y={0} width={FIELD_W / 2} height={FIELD_H} fill={INK.navy} />
              <rect x={FIELD_W / 2} y={0} width={FIELD_W / 2} height={FIELD_H} fill={PAPER} />
              <rect x={0} y={0} width={FIELD_W} height={FIELD_H} fill="none" stroke={INK.navy} strokeWidth={0.25} />

              {/* Two photometrically identical TINT.blueSoft patches */}
              <rect x={FIELD_W * 0.25 - 7.5} y={FIELD_H / 2 - 7.5} width={15} height={15} fill={TINT.blueSoft} />
              <rect x={FIELD_W * 0.75 - 7.5} y={FIELD_H / 2 - 7.5} width={15} height={15} fill={TINT.blueSoft} />

              {/* Verification bridge proving identical hue & luminance */}
              {verify && (
                <g>
                  <rect x={FIELD_W * 0.25} y={FIELD_H / 2 - 4.2} width={FIELD_W * 0.5} height={8.4} fill={TINT.blueSoft} />
                  <rect x={FIELD_W / 2 - 11} y={2.0} width={22} height={4.6} fill={INK.lime} stroke={INK.navy} strokeWidth={0.22} />
                  <text x={FIELD_W / 2} y={5.1} textAnchor="middle" fill={INK.navy} fontWeight={600}>
                    ΔL = 0.0%
                  </text>
                </g>
              )}

              <text x={FIELD_W * 0.25} y={FIELD_H - 2.2} textAnchor="middle" fill={TINT.blueSoft}>
                #9DB4F6
              </text>
              <text x={FIELD_W * 0.75} y={FIELD_H - 2.2} textAnchor="middle" fill={TINT.muted}>
                #9DB4F6
              </text>
            </g>
          )}
        </svg>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1.2 * MM, height: 7 * MM }}>
          <div style={{ display: 'flex', gap: 1.0 * MM }}>
            <button
              type="button"
              className="science-tab"
              aria-pressed={mode === 'cafewall'}
              onClick={() => { setMode('cafewall'); setVerify(false); }}
              style={{ minHeight: 4.4 * MM, cursor: 'pointer' }}
            >
              Café Wall
            </button>
            <button
              type="button"
              className="science-tab"
              aria-pressed={mode === 'contrast'}
              onClick={() => { setMode('contrast'); setVerify(false); }}
              style={{ minHeight: 4.4 * MM, cursor: 'pointer' }}
            >
              {label('Contraste', 'Contrast')}
            </button>
          </div>

          {mode === 'cafewall' && (
            <label style={{ display: 'flex', alignItems: 'center', gap: 1.0 * MM, fontFamily: FONT.code, fontSize: pt(5.5) * MM, color: INK.navy }}>
              <span>φ</span>
              <input
                type="range"
                className="science-focus"
                aria-label={label('Desfase de filas', 'Row phase offset')}
                min={0}
                max={0.5}
                step={0.02}
                value={phase}
                onChange={(e) => setPhase(Number(e.target.value))}
                style={{ width: 20 * MM, margin: 0, minHeight: 4.4 * MM }}
              />
            </label>
          )}

          <button
            type="button"
            className="science-tab"
            aria-pressed={verify}
            onClick={() => setVerify((v) => !v)}
            style={{ minHeight: 4.4 * MM, cursor: 'pointer' }}
          >
            {mode === 'cafewall' ? label('Verificar 0°', 'Verify 0°') : label('Puente', 'Bridge')}
          </button>
        </div>
      </div>
    </Card>
  );
}
