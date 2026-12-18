import '../petri/instrument.css';
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { bi, tx } from '../../i18n';
import { FONT, INK, MM, PAPER, TINT, pt } from '../../tokens';
import { Card, cardLayout } from '../kit/Card';
import { useInstrumentActivity } from '../petri/useInstrumentActivity';
import { canvasPainted } from '../kit/canvasPaint';
import type { ObjectProps } from '../types';
import { meta } from './meta';
import {
  CASSINI_RESONANCE_RS,
  MIMAS_RADIUS_RS,
  RING_BANDS,
  ROCHE_LIMIT_RS,
  createMoonFragments,
  createRingParticles,
  keplerOmega,
  orbitalPeriodHours,
  tidalDisruption,
} from './model';
import { cancelAmbientFrame, requestAmbientFrame } from '../kit/ambientFrames';
import { useAwake } from '../kit/useAwake';

const { w, h } = cardLayout('A6', false).figure; // 97 × 123 mm
const VIEW_W = w;
const VIEW_H = 88;
const CX = VIEW_W / 2;
const CY = VIEW_H / 2;
const RS_MM = 14.2; // 1 Saturn radius in mm

export default function SaturnPlate({ lang, active: enabled, pxPerMm, reducedMotion, table }: ObjectProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const active = useInstrumentActivity(canvasRef, enabled);
  const awake = useAwake('saturn', active);
  const subscribeLight = useCallback((onChange: () => void) => table.on('light', onChange), [table]);
  const isUv = useSyncExternalStore(subscribeLight, () => table.light) === 'uv';

  const particles = useMemo(() => createRingParticles(460), []);
  const fragments = useMemo(() => createMoonFragments(26), []);

  const [moonR, setMoonR] = useState(2.65); // starts outside the fluid Roche limit
  const [tiltDeg, setTiltDeg] = useState(32); // 26.7° realistic axial view up to 78° polar
  const [running, setRunning] = useState(true);
  const timeRef = useRef(0);
  const label = (es: string, en: string) => tx(bi(es, en), lang);

  const disruption = tidalDisruption(moonR);
  const periodH = orbitalPeriodHours(moonR);

  const draw = useCallback(
    (t: number) => {
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (!canvas || !ctx) return;

      const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
      const scale = Math.min(26, Math.max(4, pxPerMm * dpr));
      const targetW = Math.round(VIEW_W * scale);
      const targetH = Math.round(VIEW_H * scale);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.fillStyle = isUv ? INK.navy : PAPER;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);

      const sinTilt = Math.sin((tiltDeg * Math.PI) / 180);
      const obliquity = -0.22; // crisp astronomical drafting slant

      ctx.save();
      ctx.translate(CX, CY);
      ctx.rotate(obliquity);

      const drawRingGuides = (front: boolean) => {
        const startA = front ? 0 : Math.PI;
        const endA = front ? Math.PI : Math.PI * 2;
        const bands: Array<[number, number, string, number]> = [
          [RING_BANDS.cInner, RING_BANDS.cOuter, isUv ? INK.blue : TINT.paperSoft, 0.42],
          [RING_BANDS.bInner, RING_BANDS.bOuter, isUv ? TINT.blueSoft : TINT.selectedSoft, isUv ? 0.25 : 0.9],
          [RING_BANDS.aInner, RING_BANDS.aOuter, isUv ? INK.blue : TINT.paperSoft, isUv ? 0.35 : 0.78],
        ];
        for (const [rIn, rOut, fill, alpha] of bands) {
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.beginPath();
          ctx.ellipse(0, 0, rOut * RS_MM, rOut * RS_MM * sinTilt, 0, startA, endA);
          ctx.ellipse(0, 0, rIn * RS_MM, rIn * RS_MM * sinTilt, 0, endA, startA, true);
          ctx.closePath();
          ctx.fillStyle = fill;
          ctx.fill();
          ctx.restore();
        }

        // Cassini Division 2:1 resonance dashed hairline (only lime in UV when moonlet is intact)
        ctx.save();
        ctx.setLineDash([1.1, 1.0]);
        ctx.beginPath();
        ctx.ellipse(0, 0, CASSINI_RESONANCE_RS * RS_MM, CASSINI_RESONANCE_RS * RS_MM * sinTilt, 0, startA, endA);
        ctx.strokeStyle = isUv ? (disruption > 0.02 ? PAPER : INK.lime) : INK.navy;
        ctx.lineWidth = 0.24;
        ctx.stroke();

        // Fluid Roche limit dashed ring
        ctx.setLineDash([0.7, 0.9]);
        ctx.beginPath();
        ctx.ellipse(0, 0, ROCHE_LIMIT_RS * RS_MM, ROCHE_LIMIT_RS * RS_MM * sinTilt, 0, startA, endA);
        ctx.strokeStyle = isUv ? TINT.blueSoft : INK.blue;
        ctx.lineWidth = 0.28;
        ctx.stroke();
        ctx.restore();
      };

      const drawParticlesHalf = (front: boolean) => {
        for (let i = 0; i < particles.length; i += 1) {
          const p = particles[i];
          const theta = p.theta0 + p.omega * t;
          const sy = Math.sin(theta);
          if (front ? sy < 0 : sy >= 0) continue;
          const x = Math.cos(theta) * p.r * RS_MM;
          const y = sy * p.r * RS_MM * sinTilt;
          ctx.fillStyle = isUv
            ? p.band === 'B' ? PAPER : TINT.blueSoft
            : p.band === 'B' ? INK.navy : p.band === 'A' ? INK.blue : TINT.muted;
          ctx.beginPath();
          ctx.arc(x, y, p.size, 0, Math.PI * 2);
          ctx.fill();
        }

        // Mimas (outer 2:1 resonance sculptor)
        const mTheta = 0.7 + keplerOmega(MIMAS_RADIUS_RS) * t;
        const mSy = Math.sin(mTheta);
        if (front ? mSy >= 0 : mSy < 0) {
          const mx = Math.cos(mTheta) * MIMAS_RADIUS_RS * RS_MM;
          const my = mSy * MIMAS_RADIUS_RS * RS_MM * sinTilt;
          ctx.beginPath();
          ctx.arc(mx, my, 1.15, 0, Math.PI * 2);
          ctx.fillStyle = PAPER;
          ctx.fill();
          ctx.strokeStyle = isUv ? TINT.blueSoft : INK.navy;
          ctx.lineWidth = 0.28;
          ctx.stroke();
        }

        // Interactive icy moonlet / Roche-disrupted tidal stream
        const baseTheta = 2.15 + keplerOmega(moonR) * t;
        if (disruption <= 0.02) {
          const sy = Math.sin(baseTheta);
          if (front ? sy >= 0 : sy < 0) {
            const mx = Math.cos(baseTheta) * moonR * RS_MM;
            const my = sy * moonR * RS_MM * sinTilt;
            ctx.beginPath();
            ctx.arc(mx, my, 1.75, 0, Math.PI * 2);
            ctx.fillStyle = isUv ? TINT.blueSoft : INK.blue;
            ctx.fill();
            ctx.strokeStyle = isUv ? PAPER : INK.navy;
            ctx.lineWidth = 0.28;
            ctx.stroke();
          }
        } else {
          // Differential Keplerian shear tears the moonlet into an elongated ringlet!
          const shearSpan = 0.35 + disruption * 1.9;
          for (let i = 0; i < fragments.length; i += 1) {
            const f = fragments[i];
            const fr = Math.max(RING_BANDS.cInner, moonR + f.dr * disruption);
            const diffOmega = keplerOmega(fr) - keplerOmega(moonR);
            const th = baseTheta + f.dTheta + diffOmega * (1.8 + t * 0.55) * shearSpan;
            const sy = Math.sin(th);
            if (front ? sy < 0 : sy >= 0) continue;
            const fx = Math.cos(th) * fr * RS_MM;
            const fy = sy * fr * RS_MM * sinTilt;
            ctx.beginPath();
            ctx.arc(fx, fy, f.size * (1.15 - disruption * 0.35), 0, Math.PI * 2);
            ctx.fillStyle = INK.lime;
            ctx.fill();
            ctx.strokeStyle = INK.navy;
            ctx.lineWidth = 0.2;
            ctx.stroke();
          }
        }
      };

      // 1. Back half of rings behind Saturn
      drawRingGuides(false);
      drawParticlesHalf(false);

      // 2. Oblate Saturn globe (polar flattening ~0.90) with subtle atmospheric bands
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(0, 0, RS_MM, RS_MM * 0.902, 0, 0, Math.PI * 2);
      ctx.fillStyle = isUv ? INK.navy : TINT.paperSoft;
      ctx.fill();
      ctx.clip();

      // Atmospheric zonal bands
      const bandYs = [-0.55, -0.22, 0.14, 0.45];
      for (let i = 0; i < bandYs.length; i += 1) {
        ctx.fillStyle = isUv ? INK.blue : i % 2 === 0 ? TINT.selectedSoft : TINT.line;
        ctx.globalAlpha = isUv ? 0.32 : 0.7;
        ctx.fillRect(-RS_MM, bandYs[i] * RS_MM, RS_MM * 2, 2.2);
      }
      ctx.globalAlpha = 1;

      // Top-left solar lighting crescent shadow on lower-right limb
      ctx.beginPath();
      ctx.arc(RS_MM * 0.28, RS_MM * 0.25, RS_MM * 0.95, 0, Math.PI * 2);
      ctx.fillStyle = INK.navy;
      ctx.globalAlpha = isUv ? 0.28 : 0.12;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.restore();

      ctx.beginPath();
      ctx.ellipse(0, 0, RS_MM, RS_MM * 0.902, 0, 0, Math.PI * 2);
      ctx.strokeStyle = isUv ? PAPER : INK.navy;
      ctx.lineWidth = 0.35;
      ctx.stroke();

      // 3. Front half of rings crossing in front of Saturn
      drawRingGuides(true);
      drawParticlesHalf(true);

      ctx.restore();

      // Outer drafting border
      ctx.strokeStyle = isUv ? TINT.blueSoft : INK.navy;
      ctx.lineWidth = 0.25;
      ctx.strokeRect(0.125, 0.125, VIEW_W - 0.25, VIEW_H - 0.25);
      canvasPainted(canvas);
    },
    [disruption, fragments, isUv, moonR, particles, pxPerMm, tiltDeg],
  );

  useEffect(() => {
    draw(timeRef.current);
  }, [draw]);

  useEffect(() => {
    if (!awake || reducedMotion || !running) return;
    let id = 0;
    let last = 0;
    let lastDraw = 0;
    const minInterval = pxPerMm < 1.2 ? 48 : 0;
    const step = (now: number) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
      last = now;
      timeRef.current += dt;
      if (now - lastDraw >= minInterval) {
        lastDraw = now;
        draw(timeRef.current);
      }
      id = requestAmbientFrame(step);
    };
    id = requestAmbientFrame(step);
    return () => cancelAmbientFrame(id);
  }, [awake, draw, pxPerMm, reducedMotion, running]);

  return (
    <Card
      size="A6"
      code="S2·06"
      title={meta.name}
      lang={lang}
      legend={label(
        `Cassini 2:1 (${CASSINI_RESONANCE_RS.toFixed(2)} Rₛ) · Roche ${ROCHE_LIMIT_RS.toFixed(2)} Rₛ`,
        `Cassini 2:1 (${CASSINI_RESONANCE_RS.toFixed(2)} Rₛ) · Roche ${ROCHE_LIMIT_RS.toFixed(2)} Rₛ`,
      )}
    >
      <div
        style={{ width: w * MM, height: h * MM, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}
        onPointerDown={(e) => e.stopPropagation()}
      >
        <div style={{ position: 'relative', width: VIEW_W * MM, height: VIEW_H * MM }}>
          <canvas
            ref={canvasRef}
            aria-label={label(
              `Saturno con luna en ${moonR.toFixed(2)} radios de Saturno. ${disruption > 0 ? 'Desgarrada en el límite de Roche.' : 'Intacta fuera del límite de Roche.'}`,
              `Saturn with moonlet at ${moonR.toFixed(2)} Saturn radii. ${disruption > 0 ? 'Torn apart inside the Roche limit.' : 'Intact outside the Roche limit.'}`,
            )}
            style={{ width: VIEW_W * MM, height: VIEW_H * MM, display: 'block' }}
          />
          <div
            style={{
              position: 'absolute',
              left: 3 * MM,
              top: 2.5 * MM,
              pointerEvents: 'none',
              fontFamily: FONT.code,
              fontSize: pt(9.5) * MM,
              color: isUv ? TINT.blueSoft : TINT.muted,
            }}
          >
            {disruption > 0.02
              ? label('DESGARRO DE MAREA', 'TIDAL DISRUPTION')
              : label('LUNA INTACTA', 'INTACT MOONLET')}
          </div>
        </div>

        {/* Tabular astrophysical telemetry readout (≥ 9.5 pt) */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontFamily: FONT.code, fontSize: pt(9.5) * MM, color: INK.navy }}>
          <span>r {moonR.toFixed(2)}{'\u2009'}Rₛ</span>
          <span style={{ color: TINT.muted }}>T {periodH.toFixed(1)}{'\u2009'}h</span>
          <span style={{ color: disruption > 0.02 ? INK.blue : TINT.muted }}>
            r/dᵣ {(moonR / ROCHE_LIMIT_RS).toFixed(2)}
          </span>
        </div>

        {/* Physical controls (height ≥ 7.5 mm = ≥ 25.5 px at 1280×720) */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2 * MM }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: 1.5 * MM, flex: 1, fontFamily: FONT.code, fontSize: pt(9.5) * MM, color: INK.navy }}>
            <span>r</span>
            <input
              type="range"
              className="science-focus"
              aria-label={label('Radio orbital de la luna en radios de Saturno', 'Moonlet orbital radius in Saturn radii')}
              min={1.65}
              max={3.05}
              step={0.05}
              value={moonR}
              onChange={(e) => setMoonR(Number(e.target.value))}
              style={{ flex: 1, margin: 0, minHeight: 7.5 * MM }}
            />
          </label>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2 * MM }}>
          <button
            type="button"
            className="science-tab"
            aria-pressed={tiltDeg > 50}
            onClick={() => setTiltDeg((d) => (d === 32 ? 72 : d === 72 ? 12 : 32))}
            style={{ minHeight: 7.5 * MM, fontSize: pt(9.5) * MM, cursor: 'pointer' }}
          >
            {label(`Plano ${tiltDeg}°`, `Tilt ${tiltDeg}°`)}
          </button>

          <button
            type="button"
            className="science-tab"
            aria-pressed={reducedMotion ? undefined : running}
            onClick={() => {
              if (!active) return;
              if (reducedMotion) {
                timeRef.current += 0.5;
                draw(timeRef.current);
              } else setRunning((value) => !value);
            }}
            style={{ minHeight: 7.5 * MM, fontSize: pt(9.5) * MM, cursor: 'pointer' }}
          >
            {reducedMotion ? label('Avanzar', 'Step') : running ? label('Pausar', 'Pause') : label('Órbita', 'Orbit')}
          </button>
        </div>
      </div>
    </Card>
  );
}
