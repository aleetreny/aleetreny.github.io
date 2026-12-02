// Living neural network (118 × 88 mm chamfered PCB hardware module).
//
// A real 2 -> H -> 1 MLP trained via backpropagation + Adam. Left aperture shows
// the smooth bilinear decision boundary and draggable points; right cutaway shows
// the live synaptic wiring diagram whose edge weights thicken and shift polarity
// as the network adapts. Under UV light, each hidden neuron's linear hyperplane
// fluoresces on the field.

import '../kit/object-style.css';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { bi, tx } from '../../i18n';
import { FONT, INK, MM, PAPER, TINT, pt } from '../../tokens';
import { canvasPainted } from '../kit/canvasPaint';
import { BODY_SHADOW_FILTER } from '../kit/shadow';
import type { ObjectProps } from '../types';
import { H, W } from './meta';
import {
  MAX_POINTS,
  MIN_POINTS,
  clampCoord,
  createNet,
  createPreset,
  evaluateMetrics,
  hiddenHyperplanes,
  sampleField,
  trainSteps,
  type HiddenCount,
  type NeuralNet,
  type PresetId,
  type SamplePoint,
} from './model';

const PLOT = { x: 6, y: 15, s: 56 }; // 56 × 56 mm decision viewport
const GRAPH = { x: 66.5, y: 15, w: 45.5, h: 56 }; // Live 2->H->1 wiring diagram
const FIELD_GRID = 34;

const PRESETS: ReadonlyArray<{ id: PresetId; es: string; en: string }> = [
  { id: 'xor', es: 'XOR', en: 'XOR' },
  { id: 'ring', es: 'ANILLO', en: 'RING' },
  { id: 'moons', es: 'LUNAS', en: 'MOONS' },
  { id: 'spiral', es: 'ESPIRAL', en: 'SPIRAL' },
];

const HIDDEN_OPTS: readonly HiddenCount[] = [1, 3, 6];

// Pre-warmed initial XOR net so the resting table object already shows a clear curved boundary
function createWarmNet(hidden: HiddenCount, points: readonly SamplePoint[], seed = 202604): NeuralNet {
  const net = createNet(hidden, seed);
  trainSteps(net, points, 180);
  return net;
}

function fieldRgb(p: number, isUv: boolean): [number, number, number] {
  // Smooth interpolation strictly along our three-ink palette (paperSoft -> paper -> blueSoft -> blue)
  if (isUv) {
    // Deep navy (#172959) to ultramarine (#0c4aea) with soft-blue edge
    const t = Math.max(0, Math.min(1, p));
    if (t < 0.5) {
      const u = t * 2;
      return [
        Math.round(14 + u * (23 - 14)),
        Math.round(24 + u * (41 - 24)),
        Math.round(56 + u * (89 - 56)),
      ];
    }
    const u = (t - 0.5) * 2;
    return [
      Math.round(23 + u * (12 - 23)),
      Math.round(41 + u * (74 - 41)),
      Math.round(89 + u * (234 - 89)),
    ];
  }
  const t = Math.max(0, Math.min(1, p));
  if (t < 0.5) {
    const u = t * 2; // paperSoft (#eef1f9) -> paper (#ffffff)
    return [
      Math.round(226 + u * (255 - 226)),
      Math.round(231 + u * (255 - 231)),
      Math.round(244 + u * (255 - 244)),
    ];
  }
  const u = (t - 0.5) * 2; // paper (#ffffff) -> blueSoft (#9db4f6)
  return [
    Math.round(255 + u * (157 - 255)),
    Math.round(255 + u * (180 - 255)),
    Math.round(255 + u * (246 - 255)),
  ];
}

function plotToData(mx: number, my: number): { x: number; y: number } {
  const nx = ((mx - PLOT.x) / PLOT.s) * 2 - 1;
  const ny = ((my - PLOT.y) / PLOT.s) * 2 - 1;
  return { x: clampCoord(nx), y: clampCoord(ny) };
}

function dataToPlot(x: number, y: number): { px: number; py: number } {
  return {
    px: PLOT.x + ((x + 1) * 0.5) * PLOT.s,
    py: PLOT.y + ((y + 1) * 0.5) * PLOT.s,
  };
}

export default function Perceptron({ lang, active, pxPerMm, reducedMotion, table }: ObjectProps) {
  const subscribeLight = useCallback((onChange: () => void) => table.on('light', onChange), [table]);
  const isUv = useSyncExternalStore(subscribeLight, () => table.light) === 'uv';

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const offscreenRef = useRef<HTMLCanvasElement | null>(null);
  const fieldRef = useRef<Float32Array>(new Float32Array(FIELD_GRID * FIELD_GRID));
  const readoutRef = useRef<HTMLOutputElement | null>(null);

  const [preset, setPreset] = useState<PresetId>('xor');
  const [hidden, setHidden] = useState<HiddenCount>(6);
  const [brush, setBrush] = useState<0 | 1>(1);
  const [training, setTraining] = useState(false);

  const [boot] = useState(() => {
    const pts = createPreset('xor');
    return { pts, net: createWarmNet(6, pts) };
  });
  const pointsRef = useRef<SamplePoint[]>(boot.pts);
  const netRef = useRef<NeuralNet>(boot.net);
  const nextIdRef = useRef(100);
  const selectedIdRef = useRef<number | null>(null);
  const dragRef = useRef<{ id: number; moved: boolean } | null>(null);
  const rafRef = useRef<number | null>(null);
  const trainingRef = useRef(false);
  const isUvRef = useRef(isUv);

  useEffect(() => {
    isUvRef.current = isUv;
  }, [isUv]);

  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
  const scale = Math.min(18, Math.max(4, pxPerMm * dpr));
  const canvasW = Math.round(W * scale);
  const canvasH = Math.round(H * scale);

  const draw = useCallback(() => {
    const el = canvasRef.current;
    if (!el) return;
    const ctx = el.getContext('2d');
    if (!ctx) return;

    const uv = isUvRef.current;
    const net = netRef.current;
    const pts = pointsRef.current;
    const sx = el.width / W;
    const sy = el.height / H;

    ctx.setTransform(sx, 0, 0, sy, 0, 0);
    ctx.clearRect(0, 0, W, H);

    // 1. Decision field rendered smoothly via bilinearly upsampled offscreen canvas
    let off = offscreenRef.current;
    if (!off) {
      off = document.createElement('canvas');
      off.width = FIELD_GRID;
      off.height = FIELD_GRID;
      offscreenRef.current = off;
    }
    const octx = off.getContext('2d');
    const field = sampleField(net, FIELD_GRID, fieldRef.current);
    if (octx) {
      const img = octx.createImageData(FIELD_GRID, FIELD_GRID);
      const d = img.data;
      for (let i = 0; i < field.length; i++) {
        const [r, g, b] = fieldRgb(field[i], uv);
        const k = i * 4;
        d[k] = r;
        d[k + 1] = g;
        d[k + 2] = b;
        d[k + 3] = 255;
      }
      octx.putImageData(img, 0, 0);
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(off, PLOT.x, PLOT.y, PLOT.s, PLOT.s);
      ctx.restore();
    }

    // 2. Subtle coordinate axes inside plot
    ctx.save();
    ctx.beginPath();
    ctx.rect(PLOT.x, PLOT.y, PLOT.s, PLOT.s);
    ctx.clip();

    const midX = PLOT.x + PLOT.s / 2;
    const midY = PLOT.y + PLOT.s / 2;
    ctx.strokeStyle = uv ? TINT.blueSoft : TINT.fieldLine;
    ctx.globalAlpha = uv ? 0.28 : 0.65;
    ctx.lineWidth = 0.2;
    ctx.setLineDash([0.9, 1.1]);
    ctx.beginPath();
    ctx.moveTo(midX, PLOT.y);
    ctx.lineTo(midX, PLOT.y + PLOT.s);
    ctx.moveTo(PLOT.x, midY);
    ctx.lineTo(PLOT.x + PLOT.s, midY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;

    // 3. UV mode: individual hidden-neuron linear hyperplanes!
    if (uv) {
      const planes = hiddenHyperplanes(net);
      ctx.strokeStyle = TINT.blueSoft;
      ctx.globalAlpha = 0.6;
      ctx.lineWidth = 0.24;
      ctx.setLineDash([1.1, 0.9]);
      for (const seg of planes) {
        const a = dataToPlot(seg.x1, seg.y1);
        const b = dataToPlot(seg.x2, seg.y2);
        ctx.beginPath();
        ctx.moveTo(a.px, a.py);
        ctx.lineTo(b.px, b.py);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    }

    // 4. Crisp marching-squares 0.5 decision contour (single lime highlight on boundary!)
    ctx.strokeStyle = INK.lime;
    ctx.lineWidth = 0.72;
    ctx.lineCap = 'round';
    ctx.beginPath();
    const cell = PLOT.s / FIELD_GRID;
    for (let j = 0; j < FIELD_GRID - 1; j++) {
      for (let i = 0; i < FIELD_GRID - 1; i++) {
        const v00 = field[j * FIELD_GRID + i] - 0.5;
        const v10 = field[j * FIELD_GRID + i + 1] - 0.5;
        const v11 = field[(j + 1) * FIELD_GRID + i + 1] - 0.5;
        const v01 = field[(j + 1) * FIELD_GRID + i] - 0.5;
        const x0 = PLOT.x + (i + 0.5) * cell;
        const y0 = PLOT.y + (j + 0.5) * cell;
        const hits: Array<[number, number]> = [];
        if ((v00 < 0) !== (v10 < 0)) hits.push([x0 + (v00 / (v00 - v10)) * cell, y0]);
        if ((v10 < 0) !== (v11 < 0)) hits.push([x0 + cell, y0 + (v10 / (v10 - v11)) * cell]);
        if ((v01 < 0) !== (v11 < 0)) hits.push([x0 + (v01 / (v01 - v11)) * cell, y0 + cell]);
        if ((v00 < 0) !== (v01 < 0)) hits.push([x0, y0 + (v00 / (v00 - v01)) * cell]);
        if (hits.length >= 2) {
          ctx.moveTo(hits[0][0], hits[0][1]);
          ctx.lineTo(hits[1][0], hits[1][1]);
          if (hits.length === 4) {
            ctx.moveTo(hits[2][0], hits[2][1]);
            ctx.lineTo(hits[3][0], hits[3][1]);
          }
        }
      }
    }
    ctx.stroke();

    // Subtle navy contour keyline inside the lime stroke for daylight legibility
    if (!uv) {
      ctx.strokeStyle = INK.navy;
      ctx.lineWidth = 0.2;
      ctx.stroke();
    }

    // 5. Data sample points (class 0 = navy disc, class 1 = ultramarine ring)
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const { px, py } = dataToPlot(p.x, p.y);
      const isSel = selectedIdRef.current === p.id;
      if (isSel) {
        ctx.strokeStyle = uv ? INK.lime : INK.blue;
        ctx.lineWidth = 0.26;
        ctx.beginPath();
        ctx.arc(px, py, 2.9, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(px, py, 1.75, 0, Math.PI * 2);
      if (p.label === 0) {
        ctx.fillStyle = uv ? PAPER : INK.navy;
        ctx.fill();
        ctx.strokeStyle = uv ? INK.navy : PAPER;
        ctx.lineWidth = 0.35;
        ctx.stroke();
      } else {
        ctx.fillStyle = uv ? INK.blue : PAPER;
        ctx.fill();
        ctx.strokeStyle = uv ? PAPER : INK.blue;
        ctx.lineWidth = 0.65;
        ctx.stroke();
      }
    }
    ctx.restore();

    // Crisp viewport border
    ctx.strokeStyle = uv ? TINT.blueSoft : INK.navy;
    ctx.lineWidth = 0.28;
    ctx.strokeRect(PLOT.x, PLOT.y, PLOT.s, PLOT.s);

    // 6. Right-hand live neural-network wiring diagram (2 -> H -> 1)
    const gx = GRAPH.x;
    const gy = GRAPH.y;
    const gw = GRAPH.w;
    const gh = GRAPH.h;

    ctx.fillStyle = uv ? '#101d42' : TINT.paperSoft;
    ctx.fillRect(gx, gy, gw, gh);
    ctx.strokeStyle = uv ? TINT.blueSoft : INK.navy;
    ctx.lineWidth = 0.25;
    ctx.strokeRect(gx, gy, gw, gh);

    const colIn = gx + 7.5;
    const colHid = gx + gw * 0.5;
    const colOut = gx + gw - 7.5;
    const inYs = [gy + gh * 0.34, gy + gh * 0.66];
    const hiddenCount = net.hidden;
    const hidYs: number[] = [];
    for (let h = 0; h < hiddenCount; h++) {
      const frac = hiddenCount === 1 ? 0.5 : 0.14 + (h / (hiddenCount - 1)) * 0.72;
      hidYs.push(gy + gh * frac);
    }
    const outY = gy + gh * 0.5;

    // Input -> Hidden synapses
    for (let inp = 0; inp < 2; inp++) {
      for (let h = 0; h < hiddenCount; h++) {
        const w = net.w1[h * 2 + inp];
        const mag = Math.min(1, Math.abs(w) / 4.5);
        ctx.beginPath();
        ctx.moveTo(colIn, inYs[inp]);
        ctx.lineTo(colHid, hidYs[h]);
        ctx.strokeStyle = w >= 0 ? (uv ? PAPER : INK.navy) : uv ? TINT.blueSoft : INK.blue;
        ctx.lineWidth = 0.16 + mag * 0.72;
        ctx.globalAlpha = 0.25 + mag * 0.72;
        if (w < 0) ctx.setLineDash([1.0, 0.7]);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    // Hidden -> Output synapses
    for (let h = 0; h < hiddenCount; h++) {
      const w = net.w2[h];
      const mag = Math.min(1, Math.abs(w) / 4.5);
      ctx.beginPath();
      ctx.moveTo(colHid, hidYs[h]);
      ctx.lineTo(colOut, outY);
      ctx.strokeStyle = w >= 0 ? (uv ? PAPER : INK.navy) : uv ? TINT.blueSoft : INK.blue;
      ctx.lineWidth = 0.18 + mag * 0.85;
      ctx.globalAlpha = 0.28 + mag * 0.72;
      if (w < 0) ctx.setLineDash([1.0, 0.7]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.globalAlpha = 1;

    // Nodes: inputs, hidden, output
    const drawNode = (x: number, y: number, r: number, fill: string, label?: string) => {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.strokeStyle = uv ? TINT.blueSoft : INK.navy;
      ctx.lineWidth = 0.3;
      ctx.stroke();
      if (label) {
        ctx.fillStyle = fill === INK.navy ? PAPER : uv ? PAPER : INK.navy;
        ctx.font = `600 ${pt(6)}px ${FONT.code}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, x, y + 0.15);
      }
    };

    drawNode(colIn, inYs[0], 2.9, uv ? INK.navy : PAPER, 'x');
    drawNode(colIn, inYs[1], 2.9, uv ? INK.navy : PAPER, 'y');

    for (let h = 0; h < hiddenCount; h++) {
      const act = Math.min(1, net.lastHidden[h] || 0.4);
      const fill = act > 0.65 ? (uv ? INK.blue : TINT.blueSoft) : uv ? INK.navy : PAPER;
      drawNode(colHid, hidYs[h], 2.5, fill);
      // Inner bias dot
      ctx.beginPath();
      ctx.arc(colHid, hidYs[h], 0.85, 0, Math.PI * 2);
      ctx.fillStyle = net.b1[h] >= 0 ? (uv ? PAPER : INK.navy) : INK.blue;
      ctx.fill();
    }

    drawNode(colOut, outY, 3.2, uv ? INK.blue : TINT.selectedSoft, 'ŷ');

    // Architecture caption inside wiring panel
    ctx.fillStyle = uv ? TINT.blueSoft : TINT.muted;
    ctx.font = `${pt(6)}px ${FONT.code}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(`2 → ${hiddenCount} → 1`, gx + gw / 2, gy + 4.3);
    ctx.fillText(
      `acc ${Math.round(net.accuracy * 100)}%`,
      gx + gw / 2,
      gy + gh - 2.1,
    );

    if (readoutRef.current) {
      const text = `ep ${String(net.epoch).padStart(3, '0')} · L ${net.loss.toFixed(2)} · ${Math.round(net.accuracy * 100)}%`;
      if (readoutRef.current.textContent !== text) readoutRef.current.textContent = text;
    }

    canvasPainted(el);
  }, []);

  const stopLoop = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const kickRaf = useCallback(() => {
    if (!active || reducedMotion || rafRef.current !== null) return;
    const tick = () => {
      if (!trainingRef.current) {
        rafRef.current = null;
        return;
      }
      const net = netRef.current;
      trainSteps(net, pointsRef.current, 4);
      draw();
      // Auto-settle once converged or after a generous cap so nothing burns CPU forever
      if ((net.loss < 0.018 && net.accuracy >= 0.999) || net.epoch >= 1200) {
        trainingRef.current = false;
        setTraining(false);
        rafRef.current = null;
        return;
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  }, [active, draw, reducedMotion]);

  const startLoop = useCallback(() => {
    if (!active || reducedMotion) return;
    trainingRef.current = true;
    setTraining(true);
    kickRaf();
  }, [active, kickRaf, reducedMotion]);

  // Repaint on size / UV / lang / font ready
  useEffect(() => {
    draw();
    let mounted = true;
    void document.fonts?.ready.then(() => {
      if (mounted) draw();
    });
    return () => {
      mounted = false;
    };
  }, [draw, canvasW, canvasH, isUv, lang]);

  // Strictly halt rAF when inactive or hidden
  useEffect(() => {
    if (!active) {
      stopLoop();
      return;
    }
    const onVis = () => {
      if (document.hidden) stopLoop();
      else if (trainingRef.current && !reducedMotion) kickRaf();
    };
    document.addEventListener('visibilitychange', onVis);
    if (trainingRef.current && !reducedMotion) kickRaf();
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      stopLoop();
    };
  }, [active, kickRaf, reducedMotion, stopLoop]);

  const selectPreset = useCallback(
    (id: PresetId) => {
      stopLoop();
      const pts = createPreset(id);
      pointsRef.current = pts;
      selectedIdRef.current = null;
      setPreset(id);
      if (reducedMotion) {
        netRef.current = createWarmNet(hidden, pts, 202604 + id.length * 31);
        trainingRef.current = false;
        setTraining(false);
        draw();
      } else {
        netRef.current = createNet(hidden, 202604 + id.length * 31);
        trainSteps(netRef.current, pts, 8);
        draw();
        startLoop();
      }
    },
    [draw, hidden, reducedMotion, startLoop, stopLoop],
  );

  const selectHidden = useCallback(
    (count: HiddenCount) => {
      stopLoop();
      setHidden(count);
      netRef.current = createNet(count, 202604 + count * 17);
      if (reducedMotion) {
        trainSteps(netRef.current, pointsRef.current, 180);
        trainingRef.current = false;
        setTraining(false);
        draw();
      } else {
        trainSteps(netRef.current, pointsRef.current, 6);
        draw();
        startLoop();
      }
    },
    [draw, reducedMotion, startLoop, stopLoop],
  );

  const toggleTrain = useCallback(() => {
    if (reducedMotion) {
      trainSteps(netRef.current, pointsRef.current, 30);
      draw();
      return;
    }
    if (trainingRef.current) {
      trainingRef.current = false;
      setTraining(false);
      stopLoop();
    } else {
      if (netRef.current.epoch >= 1200) {
        netRef.current = createNet(hidden, Date.now() & 0xffff);
      }
      startLoop();
    }
  }, [draw, hidden, reducedMotion, startLoop, stopLoop]);

  const resetWeights = useCallback(() => {
    stopLoop();
    netRef.current = createNet(hidden, (netRef.current.epoch + 17) * 2654435761);
    const m = evaluateMetrics(netRef.current, pointsRef.current);
    netRef.current.loss = m.loss;
    netRef.current.accuracy = m.accuracy;
    draw();
    if (!reducedMotion) startLoop();
  }, [draw, hidden, reducedMotion, startLoop, stopLoop]);

  const toLocalMm = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      mx: ((e.clientX - rect.left) / rect.width) * PLOT.s + PLOT.x,
      my: ((e.clientY - rect.top) / rect.height) * PLOT.s + PLOT.y,
    };
  };

  const onPlotPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!active || !e.isPrimary || e.button !== 0) return;
    e.stopPropagation();
    const { mx, my } = toLocalMm(e);
    const pts = pointsRef.current;

    // Hit-test existing point within 4.2 mm
    let hit: SamplePoint | null = null;
    let bestD = 4.2;
    for (const p of pts) {
      const { px, py } = dataToPlot(p.x, p.y);
      const d = Math.hypot(mx - px, my - py);
      if (d < bestD) {
        bestD = d;
        hit = p;
      }
    }

    if (hit) {
      selectedIdRef.current = hit.id;
      dragRef.current = { id: hit.id, moved: false };
      e.currentTarget.setPointerCapture?.(e.pointerId);
      draw();
      return;
    }

    // Empty click: add new sample point of current brush class
    if (pts.length < MAX_POINTS) {
      const { x, y } = plotToData(mx, my);
      const added: SamplePoint = { id: nextIdRef.current++, x, y, label: brush };
      pointsRef.current = [...pts, added];
      selectedIdRef.current = added.id;
      if (reducedMotion) {
        trainSteps(netRef.current, pointsRef.current, 30);
        draw();
      } else {
        netRef.current.epoch = Math.min(netRef.current.epoch, 600);
        trainSteps(netRef.current, pointsRef.current, 4);
        draw();
        startLoop();
      }
    }
  };

  const onPlotPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || !active) return;
    const { mx, my } = toLocalMm(e);
    const { x, y } = plotToData(mx, my);
    drag.moved = true;
    const pts = pointsRef.current;
    const exists = pts.some((p) => p.id === drag.id);
    if (!exists) return;
    const nextPts = pts.map((p) => (p.id === drag.id ? { ...p, x, y } : p));
    pointsRef.current = nextPts;
    netRef.current.epoch = Math.min(netRef.current.epoch, 600);
    trainSteps(netRef.current, nextPts, reducedMotion ? 12 : 6);
    draw();
    if (!reducedMotion) startLoop();
  };

  const onPlotPointerUp = () => {
    dragRef.current = null;
  };

  const onPlotDoubleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!active) return;
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    const mx = ((e.clientX - rect.left) / rect.width) * PLOT.s + PLOT.x;
    const my = ((e.clientY - rect.top) / rect.height) * PLOT.s + PLOT.y;
    const pts = pointsRef.current;
    if (pts.length <= MIN_POINTS) return;
    let hitIdx = -1;
    let bestD = 4.2;
    for (let i = 0; i < pts.length; i++) {
      const { px, py } = dataToPlot(pts[i].x, pts[i].y);
      const d = Math.hypot(mx - px, my - py);
      if (d < bestD) {
        bestD = d;
        hitIdx = i;
      }
    }
    if (hitIdx >= 0) {
      pointsRef.current = pts.filter((_, i) => i !== hitIdx);
      selectedIdRef.current = null;
      trainSteps(netRef.current, pointsRef.current, 10);
      draw();
      if (!reducedMotion) startLoop();
    }
  };

  const onPlotKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!active) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      toggleTrain();
      return;
    }
    if (e.key === 'c' || e.key === 'C') {
      e.preventDefault();
      setBrush((b) => (b === 0 ? 1 : 0));
      return;
    }
    const dirs: Record<string, [number, number]> = {
      ArrowLeft: [-0.08, 0],
      ArrowRight: [0.08, 0],
      ArrowUp: [0, -0.08],
      ArrowDown: [0, 0.08],
    };
    const delta = dirs[e.key];
    if (!delta) return;
    e.preventDefault();
    const pts = pointsRef.current;
    const target = pts.find((p) => p.id === selectedIdRef.current) ?? pts[0];
    if (!target) return;
    selectedIdRef.current = target.id;
    const nextPts = pts.map((p) =>
      p.id === target.id
        ? { ...p, x: clampCoord(p.x + delta[0]), y: clampCoord(p.y + delta[1]) }
        : p,
    );
    pointsRef.current = nextPts;
    trainSteps(netRef.current, nextPts, 14);
    draw();
    if (!reducedMotion) startLoop();
  };

  const label = (es: string, en: string) => tx(bi(es, en), lang);
  const octPath = `M 6,0.2 H ${W - 6} L ${W - 0.2},6 V ${H - 6} L ${W - 6},${H - 0.2} H 6 L 0.2,${H - 6} V 6 Z`;
  const innerOct = `M 7.2,2.2 H ${W - 7.2} L ${W - 2.2},7.2 V ${H - 7.2} L ${W - 7.2},${H - 2.2} H 7.2 L 2.2,${H - 7.2} V 7.2 Z`;
  const bg = isUv ? INK.navy : PAPER;
  const fg = isUv ? PAPER : INK.navy;
  const muted = isUv ? TINT.blueSoft : TINT.muted;

  return (
    <div
      style={{
        position: 'relative',
        width: W * MM,
        height: H * MM,
        color: fg,
        userSelect: 'none',
        filter: BODY_SHADOW_FILTER,
      }}
    >
      {/* Octagonal chamfered PCB housing silhouette (transparent outside) */}
      <svg
        viewBox={`0 0 ${W} ${H}`}
        width={W * MM}
        height={H * MM}
        aria-hidden="true"
        style={{ position: 'absolute', inset: 0, display: 'block', pointerEvents: 'none' }}
      >
        <path d={octPath} fill={bg} stroke={isUv ? TINT.blueSoft : INK.navy} strokeWidth={0.35} />
        <path d={innerOct} fill="none" stroke={isUv ? INK.blue : TINT.line} strokeWidth={0.22} />

        {/* Corner PCB mounting screws */}
        {[
          [5.2, 5.2],
          [W - 5.2, 5.2],
          [5.2, H - 5.2],
          [W - 5.2, H - 5.2],
        ].map(([cx, cy], idx) => (
          <g key={idx}>
            <circle cx={cx} cy={cy} r={1.35} fill={isUv ? '#0f1d45' : TINT.paperSoft} stroke={isUv ? TINT.blueSoft : INK.navy} strokeWidth={0.22} />
            <line x1={cx - 0.8} y1={cy - 0.5} x2={cx + 0.8} y2={cy + 0.5} stroke={isUv ? TINT.blueSoft : INK.navy} strokeWidth={0.22} />
          </g>
        ))}

        {/* Etched circuit traces connecting decision viewport to neural graph */}
        <path
          d="M 62,34 H 66.5 M 62,52 H 66.5"
          stroke={isUv ? INK.blue : TINT.fieldLine}
          strokeWidth={0.35}
        />

        {/* Header title & code */}
        <text
          x={10}
          y={9.4}
          fontFamily={FONT.display}
          fontWeight={700}
          fontSize={pt(9.5)}
          letterSpacing="0.04em"
          fill={fg}
        >
          {label('RED NEURONAL', 'NEURAL NET')}
        </text>
        <text
          x={W - 9}
          y={9.2}
          textAnchor="end"
          fontFamily={FONT.code}
          fontSize={pt(6.2)}
          fill={muted}
        >
          MLP · S3·12
        </text>
      </svg>

      {/* Unified DPR-aware live canvas (decision field + synaptic network) */}
      <canvas
        ref={canvasRef}
        width={canvasW}
        height={canvasH}
        data-exhibit-canvas-font={(pt(6) * canvasW) / W}
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          width: W * MM,
          height: H * MM,
          pointerEvents: 'none',
          display: 'block',
        }}
      />

      {/* Top-center preset tabs */}
      <div
        data-nodrag
        onPointerDown={(e) => e.stopPropagation()}
        style={{
          position: 'absolute',
          left: 38 * MM,
          top: 4.8 * MM,
          display: 'flex',
          gap: 1.2 * MM,
        }}
      >
        {PRESETS.map((item) => {
          const on = preset === item.id;
          return (
            <button
              key={item.id}
              type="button"
              className="hoja-printed-tab"
              aria-pressed={on}
              onClick={() => selectPreset(item.id)}
              style={{
                minHeight: 5.8 * MM,
                padding: `0 ${1.5 * MM}px`,
                fontSize: pt(6.5) * MM,
                background: on ? (isUv ? INK.blue : TINT.selectedSoft) : 'transparent',
                color: isUv ? PAPER : on ? INK.blue : INK.navy,
                borderColor: isUv ? TINT.blueSoft : on ? INK.blue : INK.navy,
              }}
            >
              {lang === 'es' ? item.es : item.en}
            </button>
          );
        })}
      </div>

      {/* Interactive pointer/keyboard overlay over decision boundary viewport */}
      <div
        role="application"
        tabIndex={0}
        data-nodrag
        aria-label={label(
          'Campo de decisión. Arrastra puntos o pulsa para añadir; flechas mueven el punto, Intro entrena.',
          'Decision boundary field. Drag dots or click to add; arrows move dot, Enter trains.',
        )}
        onPointerDown={onPlotPointerDown}
        onPointerMove={onPlotPointerMove}
        onPointerUp={onPlotPointerUp}
        onPointerCancel={onPlotPointerUp}
        onDoubleClick={onPlotDoubleClick}
        onKeyDown={onPlotKeyDown}
        style={{
          position: 'absolute',
          left: PLOT.x * MM,
          top: PLOT.y * MM,
          width: PLOT.s * MM,
          height: PLOT.s * MM,
          cursor: 'crosshair',
          touchAction: 'none',
        }}
      />

      {/* Bottom physical control rail */}
      <div
        data-nodrag
        onPointerDown={(e) => e.stopPropagation()}
        style={{
          position: 'absolute',
          left: 9.2 * MM,
          right: 9.2 * MM,
          bottom: 4.8 * MM,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 1.4 * MM,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 1.2 * MM }}>
          <button
            type="button"
            className="hoja-printed-tab"
            aria-pressed={reducedMotion ? undefined : training}
            onClick={toggleTrain}
            style={{
              minHeight: 6.2 * MM,
              padding: `0 ${2 * MM}px`,
              fontSize: pt(6.8) * MM,
              background: training ? (isUv ? INK.blue : TINT.selectedSoft) : 'transparent',
              color: isUv ? PAPER : training ? INK.blue : INK.navy,
              borderColor: isUv ? TINT.blueSoft : training ? INK.blue : INK.navy,
            }}
          >
            {reducedMotion
              ? label('PASO +30', 'STEP +30')
              : training
                ? label('PAUSAR', 'PAUSE')
                : label('ENTRENAR', 'TRAIN')}
          </button>

          <button
            type="button"
            className="hoja-printed-tab"
            aria-label={label('Cambiar clase del pincel', 'Toggle dot class brush')}
            onClick={() => setBrush((b) => (b === 0 ? 1 : 0))}
            style={{
              minHeight: 6.2 * MM,
              padding: `0 ${1.6 * MM}px`,
              fontSize: pt(6.5) * MM,
              color: isUv ? PAPER : brush === 1 ? INK.blue : INK.navy,
              borderColor: isUv ? TINT.blueSoft : INK.navy,
            }}
          >
            {brush === 0 ? '● A' : '○ B'}
          </button>

          <button
            type="button"
            className="hoja-printed-tab"
            aria-label={label('Reiniciar pesos', 'Reset weights')}
            onClick={resetWeights}
            style={{
              minHeight: 6.2 * MM,
              padding: `0 ${1.5 * MM}px`,
              fontSize: pt(6.8) * MM,
              color: fg,
              borderColor: isUv ? TINT.blueSoft : INK.navy,
            }}
          >
            ↺
          </button>
        </div>

        <output
          ref={readoutRef}
          aria-live="off"
          style={{
            fontFamily: FONT.code,
            fontSize: pt(6.2) * MM,
            color: muted,
            whiteSpace: 'nowrap',
          }}
        />

        <div style={{ display: 'flex', alignItems: 'center', gap: 1 * MM }} role="group" aria-label={label('Neuronas ocultas', 'Hidden neurons')}>
          {HIDDEN_OPTS.map((n) => {
            const on = hidden === n;
            return (
              <button
                key={n}
                type="button"
                className="hoja-printed-tab"
                aria-pressed={on}
                onClick={() => selectHidden(n)}
                style={{
                  minHeight: 6.2 * MM,
                  padding: `0 ${1.5 * MM}px`,
                  fontSize: pt(6.5) * MM,
                  background: on ? (isUv ? INK.blue : TINT.selectedSoft) : 'transparent',
                  color: isUv ? PAPER : on ? INK.blue : INK.navy,
                  borderColor: isUv ? TINT.blueSoft : on ? INK.blue : INK.navy,
                }}
              >
                {n}N
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
