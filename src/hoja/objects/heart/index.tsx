// True-size (100 × 120 mm) anatomical cutaway of a human heart.
//
// Irregular silhouette with transparent surround and top-left BODY_SHADOW_FILTER.
// Imperatively renders four-chamber Wiggers contraction, snapping AV & semilunar
// valves, dual pulmonary/systemic corpuscle circulation, His–Purkinje electrical
// conduction (fluorescing lime in UV or Conduction mode), and a live synced ECG
// trace with zero per-frame React state updates.

import '../kit/object-style.css';
import './heart.css';
import { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import { bi, tx } from '../../i18n';
import { FONT, INK, MM, PAPER, TINT, pt } from '../../tokens';
import { canvasPainted } from '../kit/canvasPaint';
import { BODY_SHADOW_FILTER } from '../kit/shadow';
import type { ObjectProps } from '../types';
import {
  CONDUCTION_PATHS,
  DEFAULT_BPM,
  HEART_H,
  HEART_W,
  IVC_BRANCH,
  LEFT_CIRCUIT,
  MAX_BPM,
  MIN_BPM,
  RIGHT_CIRCUIT,
  cardiacOutputLpm,
  ecgAtPhase,
  evaluateCardiacCycle,
  samplePolyline,
  type Pt,
} from './model';
import { cancelAmbientFrame, requestAmbientFrame } from '../kit/ambientFrames';
import { useAwake } from '../kit/useAwake';
import { useLazyRef } from '../kit/useLazyRef';

// Anatomical cutaway outer silhouette (in mm, 0..100 × 0..96)
const OUTER_SILHOUETTE =
  'M 18 6 L 28 6 L 28.5 29 C 32 27 36 25 39 24 C 38 14 43 7 52 7 C 54 7 55 4 56.5 2 L 60 2 L 59.5 7.5 C 61 8 62.5 8.5 63.5 9.2 L 66.5 4.2 L 69.5 6 L 67 11.2 C 71 15 73 21 71 27 L 78 24.5 L 81 30.5 L 71 34.5 C 76 35 81 36 87 36.5 L 87 42.5 L 81 43.2 C 85 45 87 47.5 87 50.5 L 81 51 C 83 58 82 67 78 75 C 73 84 65 92 56.5 94.5 C 46 93 34 86 27 77 L 26.5 87 L 18 87 L 19 69 C 14 60 13 48 16 38 C 17 34 18 31 18.5 28 Z';

const AORTA_ARCH =
  'M 42 36 C 40 24 41 12 52 9.5 C 62 7.5 68 15 67 27 L 60 28 C 60.5 19 57 15.5 52 16.5 C 46.5 17.5 47 26 49 36 Z';

const PULMONARY_TRUNK =
  'M 42 52 C 42.5 42 45 34 52 29 C 59 24.5 69 24 78 25.5 L 79.5 31 C 70 30 62 31 56.5 34.5 C 51.5 37.8 50 43.5 49.5 52 Z';

const SVC_PATH = 'M 19 6.5 L 27.5 6.5 L 28 33 L 19.5 33 Z';
const IVC_PATH = 'M 19 69 L 26.2 71 L 25.8 86.5 L 18.8 86.5 Z';

// Chamber interior cavities
const RA_CAVITY = 'M 20 34 C 24 31 33 32 36.5 39 C 38.5 44 37.5 51 34 54 C 28 56 21 53 19.5 46 C 18.5 41 19 37 20 34 Z';
const RV_CAVITY = 'M 26 54.5 C 33 52 43 52 47.5 56 C 50 61 48.5 72 44.5 78.5 C 38 78 29 73 25 65 C 23.5 61 24 57 26 54.5 Z';
const LA_CAVITY = 'M 60 36.5 C 66 35 75 37 78.5 42.5 C 80 46.5 78 52 72.5 54 C 66 55.5 60 52.5 59 46.5 C 58.5 42 58.5 39 60 36.5 Z';
const LV_CAVITY = 'M 55 54 C 60 51.5 70 53 73.5 58 C 76 64 73.5 76 65.5 84.5 C 60.5 87.5 55.5 85 53.5 78.5 C 51.5 71 52 60 55 54 Z';

// Where blood may be drawn: the four cavities and the great vessels.
const LUMEN_CLIP = typeof Path2D === 'undefined'
  ? undefined as unknown as Path2D
  : new Path2D([RA_CAVITY, RV_CAVITY, LA_CAVITY, LV_CAVITY, SVC_PATH, IVC_PATH, AORTA_ARCH, PULMONARY_TRUNK].join(' '));

// ECG window coordinates inside bottom clinical strip (mm)
const ECG_BOX = { x: 7, y: 100.5, w: 46, h: 12.2 };

interface Corpuscle {
  u: number;
  jitter: number;
  side: 'right' | 'left' | 'ivc';
  radius: number;
}

function createCorpuscles(): Corpuscle[] {
  const list: Corpuscle[] = [];
  const golden = 0.61803398875;
  for (let i = 0; i < 20; i += 1) {
    list.push({
      u: (i / 20 + (i % 3) * 0.008) % 1,
      jitter: (((i * golden) % 1) - 0.5) * 2,
      side: 'right',
      radius: 0.52 + (i % 3) * 0.08,
    });
  }
  for (let i = 0; i < 20; i += 1) {
    list.push({
      u: (i / 20 + (i % 3) * 0.008) % 1,
      jitter: (((i * golden + 0.37) % 1) - 0.5) * 2,
      side: 'left',
      radius: 0.52 + (i % 3) * 0.08,
    });
  }
  for (let i = 0; i < 8; i += 1) {
    list.push({
      u: i / 8,
      jitter: (((i * golden) % 1) - 0.5) * 2.2,
      side: 'ivc',
      radius: 0.66,
    });
  }
  return list;
}

const REDUCED_PHASES = [0.76, 0.15, 0.24, 0.36] as const;

export default function AnatomicalHeart({ lang, active: enabled, pxPerMm, reducedMotion, table }: ObjectProps) {
  const uid = useId().replace(/:/g, '');
  const hatchId = `heart-myo-${uid}`;

  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const readoutRef = useRef<HTMLOutputElement>(null);

  const subscribeLight = useCallback((onChange: () => void) => table.on('light', onChange), [table]);
  const isUv = useSyncExternalStore(subscribeLight, () => table.light) === 'uv';

  const [bpm, setBpm] = useState(DEFAULT_BPM);
  const [showNerves, setShowNerves] = useState(false);
  const [reducedStep, setReducedStep] = useState(0);

  // Local visibility guard so off-screen or hidden-tab frames cost zero CPU
  const [onScreen, setOnScreen] = useState(true);
  useEffect(() => {
    const el = rootRef.current;
    if (!el || !enabled) return;
    let intersecting = true;
    const sync = () => setOnScreen(intersecting && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => {
      intersecting = entry.isIntersecting;
      sync();
    });
    observer.observe(el);
    document.addEventListener('visibilitychange', sync);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', sync);
    };
  }, [enabled]);

  const active = enabled && onScreen;
  const awake = useAwake('heart', active);

  // Mutable simulation refs (zero per-frame React state updates)
  const bpmRef = useRef(bpm);
  const uvRef = useRef(isUv);
  const nervesRef = useRef(showNerves);
  const phaseRef = useRef(0.34);
  const pulseBoostRef = useRef(0);
  const corpusclesRef = useLazyRef(createCorpuscles);
  const ecgRingRef = useRef<Float32Array>(new Float32Array(120));
  const ecgHeadRef = useRef(0);
  const ecgAccumRef = useRef(0);

  useEffect(() => {
    bpmRef.current = bpm;
  }, [bpm]);
  useEffect(() => {
    uvRef.current = isUv;
  }, [isUv]);
  useEffect(() => {
    nervesRef.current = showNerves;
  }, [showNerves]);

  // Seed ECG ring buffer so initial frame shows a complete P-QRS-T complex
  useEffect(() => {
    const buf = ecgRingRef.current;
    for (let i = 0; i < buf.length; i += 1) {
      buf[i] = ecgAtPhase((i / 48) % 1);
    }
  }, []);

  const label = (es: string, en: string) => tx(bi(es, en), lang);

  const drawValve = (
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    nx: number,
    ny: number,
    halfSpan: number,
    openAmt: number,
    stroke: string,
    leafletFill: string,
  ) => {
    // Tangent along valve plane
    const txv = -ny;
    const tyv = nx;
    const swing = openAmt * 0.92; // radians of deflection into downstream chamber
    const len = halfSpan * 0.94;

    const p1x = cx - txv * halfSpan;
    const p1y = cy - tyv * halfSpan;
    const p2x = cx + txv * halfSpan;
    const p2y = cy + tyv * halfSpan;

    // Leaflet 1 rotates from +tangent towards flow normal
    const cosS = Math.cos(swing);
    const sinS = Math.sin(swing);
    const tip1x = p1x + (txv * cosS + nx * sinS) * len;
    const tip1y = p1y + (tyv * cosS + ny * sinS) * len;
    // Leaflet 2 rotates from -tangent towards flow normal
    const tip2x = p2x + (-txv * cosS + nx * sinS) * len;
    const tip2y = p2y + (-tyv * cosS + ny * sinS) * len;

    ctx.lineCap = 'round';
    ctx.lineWidth = 0.85;
    ctx.strokeStyle = stroke;
    ctx.beginPath();
    ctx.moveTo(p1x, p1y);
    ctx.lineTo(tip1x, tip1y);
    ctx.moveTo(p2x, p2y);
    ctx.lineTo(tip2x, tip2y);
    ctx.stroke();

    // Small hinge annulus dots
    ctx.fillStyle = leafletFill;
    for (const [hx, hy] of [
      [p1x, p1y],
      [p2x, p2y],
    ]) {
      ctx.beginPath();
      ctx.arc(hx, hy, 0.72, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 0.24;
      ctx.stroke();
    }
  };

  const drawTract = (ctx: CanvasRenderingContext2D, pts: readonly Pt[], litFraction: number, color: string, baseColor: string) => {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let i = 0; i < pts.length; i += 1) {
      if (i === 0) ctx.moveTo(pts[i][0], pts[i][1]);
      else ctx.lineTo(pts[i][0], pts[i][1]);
    }
    ctx.strokeStyle = baseColor;
    ctx.lineWidth = 0.52;
    ctx.stroke();

    if (litFraction <= 0) return;
    const steps = 18;
    const endIdx = Math.max(1, Math.floor(Math.min(1, litFraction) * steps));
    ctx.beginPath();
    for (let s = 0; s <= endIdx; s += 1) {
      const ptSample = samplePolyline(pts, s / steps);
      if (s === 0) ctx.moveTo(ptSample.x, ptSample.y);
      else ctx.lineTo(ptSample.x, ptSample.y);
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.05;
    ctx.stroke();

    const tip = samplePolyline(pts, Math.min(1, litFraction));
    ctx.beginPath();
    ctx.arc(tip.x, tip.y, 1.35, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  };

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const scale = Math.min(26, Math.max(4, pxPerMm * dpr));
    const targetW = Math.round(HEART_W * scale);
    const targetH = Math.round(HEART_H * scale);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, HEART_W, HEART_H);

    const uv = uvRef.current;
    const nerves = nervesRef.current || uv;
    const snap = evaluateCardiacCycle(phaseRef.current);
    const boost = pulseBoostRef.current;
    const vScale = 1 - (snap.ventricularContract * 0.085 + boost * 0.05);
    const aScale = 1 - snap.atrialContract * 0.095;

    // 1. Dynamic ventricular & atrial luminal squeeze rings (subtle organic beat depth)
    ctx.save();
    ctx.translate(48, 66);
    ctx.scale(vScale, vScale);
    ctx.translate(-48, -66);

    // Muscular papillary chords inside ventricles (chordae tendineae)
    ctx.strokeStyle = uv ? TINT.blueSoft : TINT.muted;
    ctx.lineWidth = 0.28;
    ctx.beginPath();
    // Tricuspid chordae
    ctx.moveTo(28, 54);
    ctx.lineTo(31, 69);
    ctx.moveTo(33, 54);
    ctx.lineTo(38, 72);
    // Mitral chordae
    ctx.moveTo(61, 54);
    ctx.lineTo(58, 74);
    ctx.moveTo(67, 54);
    ctx.lineTo(67, 75);
    ctx.stroke();

    // Soft luminal pressure wash in LV during systolic peak
    const lvWash = 0.08 + snap.ventricularContract * 0.24;
    ctx.fillStyle = uv ? `rgba(12, 74, 234, ${(lvWash + 0.12).toFixed(3)})` : `rgba(12, 74, 234, ${lvWash.toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(62.5, 68.5, 9.5 * vScale, 14.5 * vScale, 0.2, 0, Math.PI * 2);
    ctx.fill();

    // Right ventricle luminal wash (deoxygenated navy tint)
    const rvWash = 0.07 + snap.ventricularContract * 0.16;
    ctx.fillStyle = `rgba(157, 180, 246, ${(rvWash * 2 + (uv ? 0.08 : 0)).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(36.5, 65.5, 9.8 * vScale, 10.2 * vScale, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Atrial contraction shimmer
    ctx.save();
    ctx.translate(28, 43);
    ctx.scale(aScale, aScale);
    ctx.translate(-28, -43);
    ctx.fillStyle = uv
      ? `rgba(157, 180, 246, ${(0.08 + snap.atrialContract * 0.22).toFixed(3)})`
      : `rgba(157, 180, 246, ${(0.14 + snap.atrialContract * 0.3).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(28, 43, 7.6, 8.8, 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(69, 45);
    ctx.scale(aScale, aScale);
    ctx.translate(-69, -45);
    ctx.fillStyle = uv
      ? `rgba(12, 74, 234, ${(0.12 + snap.atrialContract * 0.26).toFixed(3)})`
      : `rgba(12, 74, 234, ${(0.08 + snap.atrialContract * 0.2).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(69, 45, 7.8, 7.2, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 2. Circulating blood corpuscles: deoxygenated (navy) right circuit, oxygenated (blue) left circuit.
    // They are clipped to the lumens so no cell is ever printed over a wall.
    ctx.save();
    ctx.clip(LUMEN_CLIP);
    const list = corpusclesRef.current;
    for (let i = 0; i < list.length; i += 1) {
      const c = list[i];
      const path = c.side === 'right' ? RIGHT_CIRCUIT : c.side === 'left' ? LEFT_CIRCUIT : IVC_BRANCH;
      const sample = samplePolyline(path, c.u);
      // Perpendicular jitter across vessel lumen
      const px = sample.x - sample.dy * c.jitter;
      const py = sample.y + sample.dx * c.jitter;

      ctx.beginPath();
      ctx.ellipse(px, py, c.radius * 1.25, c.radius * 0.72, Math.atan2(sample.dy, sample.dx), 0, Math.PI * 2);
      if (c.side === 'left') {
        ctx.fillStyle = uv ? TINT.blueSoft : INK.blue;
      } else {
        ctx.fillStyle = uv ? PAPER : INK.navy;
      }
      ctx.fill();
    }
    ctx.restore();

    // 3. Four snapping valves (Tricuspid, Pulmonary, Mitral, Aortic)
    const valveStroke = uv ? PAPER : INK.navy;
    const valveDot = uv ? INK.blue : PAPER;
    // Tricuspid (RA -> RV, flows down-right)
    drawValve(ctx, 30.5, 53.5, 0.35, 0.94, 4.4, snap.avValveOpen, valveStroke, valveDot);
    // Pulmonary semilunar (RV -> Pulmonary trunk, flows up)
    drawValve(ctx, 46.2, 51.5, 0.14, -0.99, 3.3, snap.semilunarValveOpen, valveStroke, valveDot);
    // Mitral / bicuspid (LA -> LV, flows down-left)
    drawValve(ctx, 64.5, 53.2, -0.22, 0.97, 4.5, snap.avValveOpen, valveStroke, valveDot);
    // Aortic semilunar (LV -> Aorta, flows up-left)
    drawValve(ctx, 54.0, 52.8, -0.25, -0.97, 3.2, snap.semilunarValveOpen, valveStroke, valveDot);

    // 4. Electrical conduction system (SA → AV → Bundle of His → Purkinje)
    if (nerves) {
      const cp = snap.conductionProgress;
      const baseCol = uv ? 'rgba(218,239,55,0.48)' : 'rgba(12,74,234,0.45)';
      const activeCol = INK.lime;

      const interFrac = cp < 0 ? 0 : Math.min(1, cp / 0.38);
      const purkFrac = cp < 0.42 ? 0 : Math.min(1, (cp - 0.42) / 0.56);

      drawTract(ctx, CONDUCTION_PATHS.internodal, interFrac, activeCol, baseCol);
      drawTract(ctx, CONDUCTION_PATHS.leftPurkinje, purkFrac, activeCol, baseCol);
      drawTract(ctx, CONDUCTION_PATHS.rightPurkinje, purkFrac, activeCol, baseCol);

      // SA node pacemaker dot (flashes brightly at wave initiation)
      const saLit = cp >= 0 && cp < 0.28;
      ctx.beginPath();
      ctx.arc(CONDUCTION_PATHS.saNode[0], CONDUCTION_PATHS.saNode[1], saLit ? 2.4 : 1.7, 0, Math.PI * 2);
      ctx.fillStyle = saLit || uv ? INK.lime : TINT.selectedSoft;
      ctx.fill();
      ctx.lineWidth = 0.32;
      ctx.strokeStyle = uv ? PAPER : INK.navy;
      ctx.stroke();

      // AV node relay dot (flashes during physiological AV delay)
      const avLit = cp >= 0.32 && cp < 0.54;
      ctx.beginPath();
      ctx.arc(CONDUCTION_PATHS.avNode[0], CONDUCTION_PATHS.avNode[1], avLit ? 2.25 : 1.55, 0, Math.PI * 2);
      ctx.fillStyle = avLit ? INK.lime : uv ? TINT.blueSoft : PAPER;
      ctx.fill();
      ctx.stroke();
    } else {
      // Subtle single lime pacemaker dot at SA node even in standard cutaway mode
      const saLit = snap.conductionProgress >= 0 && snap.conductionProgress < 0.32;
      ctx.beginPath();
      ctx.arc(CONDUCTION_PATHS.saNode[0], CONDUCTION_PATHS.saNode[1], saLit ? 1.85 : 1.3, 0, Math.PI * 2);
      ctx.fillStyle = saLit ? INK.lime : PAPER;
      ctx.fill();
      ctx.lineWidth = 0.28;
      ctx.strokeStyle = INK.navy;
      ctx.stroke();
    }

    // 5. Real-time Lead-II ECG trace inside recessed bottom clinical strip
    ctx.save();
    ctx.beginPath();
    ctx.rect(ECG_BOX.x, ECG_BOX.y, ECG_BOX.w, ECG_BOX.h);
    ctx.clip();

    // Fine 2 mm ECG millimetre grid
    ctx.strokeStyle = uv ? 'rgba(157,180,246,0.22)' : TINT.line;
    ctx.lineWidth = 0.18;
    ctx.beginPath();
    for (let gx = ECG_BOX.x + 4; gx < ECG_BOX.x + ECG_BOX.w; gx += 4) {
      ctx.moveTo(gx, ECG_BOX.y);
      ctx.lineTo(gx, ECG_BOX.y + ECG_BOX.h);
    }
    for (let gy = ECG_BOX.y + 3; gy < ECG_BOX.y + ECG_BOX.h; gy += 3) {
      ctx.moveTo(ECG_BOX.x, gy);
      ctx.lineTo(ECG_BOX.x + ECG_BOX.w, gy);
    }
    ctx.stroke();

    const buf = ecgRingRef.current;
    const head = ecgHeadRef.current;
    const baseLineY = ECG_BOX.y + ECG_BOX.h * 0.72;
    const amp = ECG_BOX.h * 0.56;

    ctx.beginPath();
    for (let i = 0; i < buf.length; i += 1) {
      const idx = (head + 1 + i) % buf.length;
      const x = ECG_BOX.x + (i / (buf.length - 1)) * (ECG_BOX.w - 1.5);
      const y = baseLineY - buf[idx] * amp;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = uv ? INK.lime : INK.blue;
    ctx.lineWidth = 0.45;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Live cursor dot at leading ECG edge
    const tipY = baseLineY - buf[head] * amp;
    ctx.beginPath();
    ctx.arc(ECG_BOX.x + ECG_BOX.w - 1.5, tipY, 0.95, 0, Math.PI * 2);
    ctx.fillStyle = INK.lime;
    ctx.fill();
    ctx.lineWidth = 0.25;
    ctx.strokeStyle = INK.navy;
    ctx.stroke();
    ctx.restore();

    if (readoutRef.current) {
      const text = `${bpmRef.current}\u2009bpm · ${cardiacOutputLpm(bpmRef.current).toFixed(1)}\u2009L/min`;
      if (readoutRef.current.textContent !== text) readoutRef.current.textContent = text;
    }

    canvasPainted(canvas);
  }, [pxPerMm, corpusclesRef]);

  useEffect(() => {
    draw();
  }, [draw, isUv, showNerves, bpm, reducedStep]);

  useEffect(() => {
    if (!awake || reducedMotion) return;
    let id = 0;
    let last = 0;
    const step = (now: number) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
      last = now;

      const cyclesPerSec = bpmRef.current / 60;
      phaseRef.current = (phaseRef.current + dt * cyclesPerSec) % 1;
      pulseBoostRef.current = Math.max(0, pulseBoostRef.current - dt * 3.8);

      const snap = evaluateCardiacCycle(phaseRef.current);
      const rateScale = bpmRef.current / 72;

      // Advance circulating blood corpuscles smoothly (uniform pacing prevents clumping)
      const list = corpusclesRef.current;
      const pulseSurge = 0.65 + snap.semilunarValveOpen * 0.95 + snap.atrialContract * 0.45;
      for (let i = 0; i < list.length; i += 1) {
        const c = list[i];
        c.u = (c.u + dt * 0.17 * pulseSurge * rateScale) % 1;
      }

      // Sample ECG ring buffer at ~48 Hz for crisp QRS peaks
      ecgAccumRef.current += dt * 48;
      while (ecgAccumRef.current >= 1) {
        ecgAccumRef.current -= 1;
        ecgHeadRef.current = (ecgHeadRef.current + 1) % ecgRingRef.current.length;
        ecgRingRef.current[ecgHeadRef.current] = ecgAtPhase(phaseRef.current) + pulseBoostRef.current * 0.25;
      }

      draw();
      id = requestAmbientFrame(step);
    };
    id = requestAmbientFrame(step);
    return () => cancelAmbientFrame(id);
  }, [awake, draw, reducedMotion, corpusclesRef]);

  const triggerManualBeat = useCallback(() => {
    if (!active) return;
    if (reducedMotion) {
      setReducedStep((prev) => {
        const next = (prev + 1) % REDUCED_PHASES.length;
        phaseRef.current = REDUCED_PHASES[next];
        for (let i = 0; i < ecgRingRef.current.length; i += 1) {
          ecgRingRef.current[i] = ecgAtPhase((phaseRef.current - (ecgRingRef.current.length - 1 - i) * 0.02 + 10) % 1);
        }
        draw();
        return next;
      });
      return;
    }
    // Trigger immediate QRS depolarization & arterial surge
    phaseRef.current = 0.218;
    pulseBoostRef.current = 1;
    draw();
  }, [active, draw, reducedMotion]);

  const paperBg = isUv ? INK.navy : PAPER;
  const strokeMain = isUv ? PAPER : INK.navy;
  const wallFill = isUv ? '#112255' : TINT.paperSoft;
  const cavityFill = isUv ? '#0a1535' : PAPER;

  return (
    <div
      ref={rootRef}
      style={{
        position: 'relative',
        width: HEART_W * MM,
        height: HEART_H * MM,
        color: strokeMain,
        userSelect: 'none',
      }}
    >
      {/* Sculptural anatomical heart silhouette — completely transparent surround */}
      <svg
        aria-hidden="true"
        width={HEART_W * MM}
        height={HEART_H * MM}
        viewBox={`0 0 ${HEART_W} ${HEART_H}`}
        style={{ position: 'absolute', inset: 0, display: 'block', filter: BODY_SHADOW_FILTER, pointerEvents: 'none' }}
      >
        <defs>
          <pattern id={hatchId} width="2.2" height="2.2" patternUnits="userSpaceOnUse" patternTransform="rotate(34)">
            <line
              x1="0"
              y1="0"
              x2="0"
              y2="2.2"
              stroke={isUv ? TINT.blueSoft : TINT.fieldLine}
              strokeOpacity={isUv ? 0.32 : 0.75}
              strokeWidth="0.32"
            />
          </pattern>
        </defs>

        {/* Outer organ body & thick myocardium wall */}
        <path d={OUTER_SILHOUETTE} fill={wallFill} stroke={strokeMain} strokeWidth="0.42" strokeLinejoin="round" />
        <path d={OUTER_SILHOUETTE} fill={`url(#${hatchId})`} />

        {/* Great vessels: Venae cavae, Aortic arch, Pulmonary trunk */}
        <path d={SVC_PATH} fill={isUv ? '#152a64' : TINT.selectedSoft} stroke={strokeMain} strokeWidth="0.34" />
        <path d={IVC_PATH} fill={isUv ? '#152a64' : TINT.selectedSoft} stroke={strokeMain} strokeWidth="0.34" />
        <path d={AORTA_ARCH} fill={isUv ? '#1b357d' : TINT.selectedSoft} stroke={strokeMain} strokeWidth="0.36" />
        <path d={PULMONARY_TRUNK} fill={isUv ? '#14265b' : TINT.paperSoft} stroke={strokeMain} strokeWidth="0.34" />

        {/* Vessel opening ellipses (anatomical cutaway realism) */}
        <ellipse cx="23.2" cy="6.5" rx="4.2" ry="1.15" fill={cavityFill} stroke={strokeMain} strokeWidth="0.28" />
        <ellipse cx="58.2" cy="2.3" rx="1.8" ry="0.7" fill={cavityFill} stroke={strokeMain} strokeWidth="0.25" />
        <ellipse cx="67.8" cy="5.1" rx="1.8" ry="0.7" fill={cavityFill} stroke={strokeMain} strokeWidth="0.25" />
        <ellipse cx="78.8" cy="28" rx="1.2" ry="2.8" transform="rotate(-14 78.8 28)" fill={cavityFill} stroke={strokeMain} strokeWidth="0.25" />
        <ellipse cx="86.8" cy="39.5" rx="1.1" ry="2.8" fill={cavityFill} stroke={strokeMain} strokeWidth="0.25" />
        <ellipse cx="86.6" cy="48.5" rx="1.0" ry="2.2" fill={cavityFill} stroke={strokeMain} strokeWidth="0.25" />

        {/* Four cutaway cavities (Right Atrium, Right Ventricle, Left Atrium, Left Ventricle) */}
        <path d={RA_CAVITY} fill={cavityFill} stroke={strokeMain} strokeWidth="0.32" />
        <path d={RV_CAVITY} fill={cavityFill} stroke={strokeMain} strokeWidth="0.34" />
        <path d={LA_CAVITY} fill={cavityFill} stroke={strokeMain} strokeWidth="0.32" />
        <path d={LV_CAVITY} fill={cavityFill} stroke={strokeMain} strokeWidth="0.38" />

        {/* Muscular interventricular septum engraving */}
        <path
          d="M 48 53 C 51 62 52.5 74 55 86"
          fill="none"
          stroke={isUv ? TINT.blueSoft : INK.navy}
          strokeWidth="0.32"
          strokeDasharray="1.2 1.1"
        />

        {/* Delicate trabeculae carneae inner muscular ridges */}
        <path
          d="M 27 65 Q 31 68 33 73 M 31 71 Q 36 74 41 75 M 70 62 Q 72 68 68 75 M 68 73 Q 65 80 59 83"
          fill="none"
          stroke={isUv ? TINT.blueSoft : TINT.fieldLine}
          strokeWidth="0.35"
          strokeLinecap="round"
        />

        {/* Minimal engraved anatomical chamber codes (≥ 8 pt → ≥ 11.8 px at 1280×720) */}
        <text x="27.5" y="45" textAnchor="middle" fontFamily={FONT.code} fontSize={pt(8)} fill={isUv ? TINT.blueSoft : TINT.muted} stroke={cavityFill} strokeWidth="1.2" paintOrder="stroke">
          {lang === 'es' ? 'AD' : 'RA'}
        </text>
        <text x="35.5" y="69.5" textAnchor="middle" fontFamily={FONT.code} fontSize={pt(8)} fill={isUv ? TINT.blueSoft : TINT.muted} stroke={cavityFill} strokeWidth="1.2" paintOrder="stroke">
          {lang === 'es' ? 'VD' : 'RV'}
        </text>
        <text x="69" y="46.5" textAnchor="middle" fontFamily={FONT.code} fontSize={pt(8)} fill={isUv ? PAPER : INK.blue} stroke={cavityFill} strokeWidth="1.2" paintOrder="stroke">
          {lang === 'es' ? 'AI' : 'LA'}
        </text>
        <text x="63.5" y="71.5" textAnchor="middle" fontFamily={FONT.code} fontSize={pt(8)} fill={isUv ? PAPER : INK.blue} stroke={cavityFill} strokeWidth="1.2" paintOrder="stroke">
          {lang === 'es' ? 'VI' : 'LV'}
        </text>

        {/* Subtle leader hairline connecting apex to clinical strip */}
        <path
          d="M 56.5 94.5 L 56.5 98.5"
          fill="none"
          stroke={isUv ? TINT.blueSoft : INK.navy}
          strokeWidth="0.28"
          strokeDasharray="0.9 0.9"
        />

        {/* Recessed clinical instrument strip at base (y = 98.5..119.5 mm) */}
        <rect
          x="3.5"
          y="98.5"
          width="93"
          height="21"
          rx="1.1"
          fill={paperBg}
          stroke={strokeMain}
          strokeWidth="0.3"
        />
        {/* Recessed ECG window frame */}
        <rect
          x={ECG_BOX.x}
          y={ECG_BOX.y}
          width={ECG_BOX.w}
          height={ECG_BOX.h}
          fill={isUv ? '#0a1535' : TINT.paperSoft}
          stroke={isUv ? TINT.blueSoft : INK.navy}
          strokeWidth="0.24"
        />
      </svg>

      {/* Imperative 60 fps canvas: valves, corpuscles, electrical conduction, and live ECG */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          width: HEART_W * MM,
          height: HEART_H * MM,
          pointerEvents: 'none',
          display: 'block',
        }}
      />

      {/* Interactive click/keyboard target over the heart organ itself */}
      <button
        type="button"
        data-nodrag
        className="hoja-heart-hit"
        onClick={triggerManualBeat}
        onPointerDown={(e) => e.stopPropagation()}
        aria-label={label(
          `Corazón anatómico a ${bpm} latidos por minuto. Pulsa para provocar un latido.`,
          `Anatomical heart beating at ${bpm} beats per minute. Press to trigger a pulse.`,
        )}
        style={{
          position: 'absolute',
          left: 14 * MM,
          top: 6 * MM,
          width: 72 * MM,
          height: 88 * MM,
          background: 'transparent',
          border: 0,
          padding: 0,
          cursor: 'pointer',
          borderRadius: '38%',
        }}
      />

      {/* Compact clinical controls on bottom strip */}
      <div
        data-nodrag
        onPointerDown={(e) => e.stopPropagation()}
        style={{
          position: 'absolute',
          left: 55.5 * MM,
          top: 99.8 * MM,
          width: 39 * MM,
          display: 'flex',
          flexDirection: 'column',
          gap: 1.2 * MM,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1.4 * MM }}>
          <output
            ref={readoutRef}
            aria-live="off"
            style={{
              fontFamily: FONT.code,
              fontSize: pt(8) * MM,
              lineHeight: 1.1,
              color: isUv ? PAPER : INK.navy,
              fontVariantNumeric: 'tabular-nums',
              whiteSpace: 'nowrap',
            }}
          >
            {`${bpm}\u2009bpm · ${cardiacOutputLpm(bpm).toFixed(1)}\u2009L/min`}
          </output>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 1.4 * MM }}>
          <input
            type="range"
            className="hoja-heart-slider"
            data-uv={isUv ? '' : undefined}
            aria-label={label('Ritmo cardíaco en latidos por minuto', 'Heart rate in beats per minute')}
            aria-valuetext={`${bpm} bpm`}
            min={MIN_BPM}
            max={MAX_BPM}
            step={1}
            value={bpm}
            onChange={(e) => setBpm(Number(e.target.value))}
            style={{
              flex: 1,
              minWidth: 16 * MM,
              minHeight: 6.2 * MM,
            }}
          />
          <button
            type="button"
            className="hoja-printed-tab hoja-heart-btn"
            aria-pressed={showNerves || isUv}
            onClick={() => setShowNerves((v) => !v)}
            style={{
              minHeight: 6.2 * MM,
              padding: `0 ${1.6 * MM}px`,
              fontSize: pt(8) * MM,
              borderColor: showNerves || isUv ? (isUv ? INK.lime : INK.blue) : INK.navy,
              color: isUv ? INK.lime : showNerves ? INK.blue : INK.navy,
              background: showNerves && !isUv ? TINT.selectedSoft : 'transparent',
            }}
          >
            {label('PULSO', 'NERVE')}
          </button>
        </div>
      </div>

      {/* Reduced-motion phase readout tucked cleanly under ECG window */}
      <div
        style={{
          position: 'absolute',
          left: 7 * MM,
          top: 113.4 * MM,
          width: 46 * MM,
          fontFamily: FONT.code,
          fontSize: pt(8) * MM,
          lineHeight: 1.1,
          color: isUv ? TINT.blueSoft : TINT.muted,
          pointerEvents: 'none',
          whiteSpace: 'nowrap',
        }}
      >
        {reducedMotion
          ? label('PULSA · AVANZAR CICLO', 'TAP · STEP CYCLE')
          : label('ECG II · 100 × 120 mm', 'ECG II · 100 × 120 mm')}
      </div>
    </div>
  );
}
