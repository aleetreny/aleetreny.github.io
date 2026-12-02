// Sculptural U-shaped machined steel tuning fork (84 × 132 mm, real scale).
// Transparent silhouette around the prongs and handle stem, surrounded by live
// acoustic quadrupole wavefronts (showing the 4 diagonal cancellation axes) and
// Euler-Bernoulli standing-wave envelopes. Settles to 0 ms CPU once ring decays.

import '../kit/object-style.css';
import './tuningfork.css';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type PointerEvent } from 'react';
import { bi, tx } from '../../i18n';
import { FONT, INK, MM, PAPER, TINT, pt } from '../../tokens';
import { BODY_SHADOW_FILTER } from '../kit/shadow';
import { canvasPainted } from '../kit/canvasPaint';
import type { ObjectProps } from '../types';
import { meta } from './meta';
import {
  OVERTONE_NODE_U,
  OVERTONE_RATIO,
  PITCHES,
  cantileverShape,
  decayEnvelope,
  type ForkMode,
  type PitchSpec,
} from './model';

const W = meta.size.w; // 84 mm
const H = meta.size.h; // 132 mm
const CX = 42;
const TIP_Y = 16;
const ROOT_Y = 74;
const PRONG_HALF_GAP = 10.5; // centerline offset of each prong from CX
const PRONG_W = 4.4;
const FIELD_CY = 42;

export default function TuningFork({ lang, active: hostActive, pxPerMm, reducedMotion, table }: ObjectProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const readoutRef = useRef<HTMLOutputElement>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const subscribeLight = useCallback((onChange: () => void) => table.on('light', onChange), [table]);
  const isUv = useSyncExternalStore(subscribeLight, () => table.light) === 'uv';

  const [inView, setInView] = useState(true);
  useEffect(() => {
    const el = canvasRef.current;
    if (!el || !hostActive) return;
    let visible = true;
    const sync = () => setInView(visible && !document.hidden);
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    io.observe(el);
    document.addEventListener('visibilitychange', sync);
    return () => {
      io.disconnect();
      document.removeEventListener('visibilitychange', sync);
    };
  }, [hostActive]);
  const active = hostActive && inView;

  const [pitchIdx, setPitchIdx] = useState(1); // A4 440 Hz
  const [mode, setMode] = useState<ForkMode>('fundamental');
  const [soundOn, setSoundOn] = useState(false);
  const [ringing, setRinging] = useState(false);

  // Start with a crisp mid-amplitude static acoustic snapshot (0 CPU until struck)
  const simRef = useRef({
    amp: 0.78,
    elapsed: 0.7,
    phase: 1.15,
    pluck: 0, // -1..1 during manual prong bending
    dragging: false,
  });

  const pitchRef = useRef<PitchSpec>(PITCHES[1]);
  const modeRef = useRef<ForkMode>('fundamental');
  const soundRef = useRef(false);
  const uvRef = useRef(isUv);
  const pxRef = useRef(pxPerMm);

  useEffect(() => { pitchRef.current = PITCHES[pitchIdx]; }, [pitchIdx]);
  useEffect(() => { modeRef.current = mode; }, [mode]);
  useEffect(() => { soundRef.current = soundOn; }, [soundOn]);
  useEffect(() => { uvRef.current = isUv; }, [isUv]);
  useEffect(() => { pxRef.current = pxPerMm; }, [pxPerMm]);

  // Clean up optional Web Audio context on unmount
  useEffect(() => () => {
    if (audioCtxRef.current) {
      void audioCtxRef.current.close();
      audioCtxRef.current = null;
    }
  }, []);

  const playTone = useCallback((strength: number) => {
    if (!soundRef.current || typeof window === 'undefined') return;
    const AudioCtor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) return;
    try {
      const ctx = audioCtxRef.current ?? new AudioCtor();
      audioCtxRef.current = ctx;
      if (ctx.state === 'suspended') void ctx.resume();

      const now = ctx.currentTime;
      const baseHz = pitchRef.current.hz;
      const freq = modeRef.current === 'fundamental' ? baseHz : Math.min(3400, baseHz * OVERTONE_RATIO * 0.5);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      const peak = Math.min(0.14, 0.04 + strength * 0.1);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(peak, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + (modeRef.current === 'fundamental' ? 3.2 : 1.6));
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 3.4);
    } catch {
      // Audio playback blocked or unavailable in headless browser; ignore silently.
    }
  }, []);

  const label = useCallback((es: string, en: string) => tx(bi(es, en), lang), [lang]);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const scale = Math.min(20, Math.max(2.5, pxRef.current * dpr));
    const targetW = Math.round(W * scale);
    const targetH = Math.round(H * scale);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    const uv = uvRef.current;
    const sim = simRef.current;
    const curMode = modeRef.current;
    const pitch = pitchRef.current;

    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, W, H);

    const amp = sim.dragging ? Math.abs(sim.pluck) : sim.amp;
    const instantDefl = sim.dragging
      ? sim.pluck * 4.2
      : amp * Math.sin(sim.phase) * (curMode === 'fundamental' ? 3.8 : 2.8);

    // 1. Radiating acoustic quadrupole wavefront arcs in open air around the prongs
    if (amp > 0.015) {
      const waveLen = curMode === 'fundamental'
        ? (pitch.id === 'c4' ? 11.5 : pitch.id === 'a4' ? 8.8 : 6.8)
        : 5.2;
      const offset = ((sim.phase / (Math.PI * 2)) * waveLen) % waveLen;
      const maxR = 40;

      // 4 diagonal silent nodal axes (±45°, ±135°)
      ctx.save();
      ctx.strokeStyle = uv ? TINT.blueSoft : TINT.fieldLine;
      ctx.globalAlpha = Math.min(0.65, amp * 0.8);
      ctx.lineWidth = 0.22;
      ctx.setLineDash([1.0, 1.3]);
      for (const deg of [45, 135, 225, 315]) {
        const a = (deg * Math.PI) / 180;
        ctx.beginPath();
        ctx.moveTo(CX + Math.cos(a) * 10, FIELD_CY + Math.sin(a) * 10);
        ctx.lineTo(CX + Math.cos(a) * 38, FIELD_CY + Math.sin(a) * 38);
        ctx.stroke();
      }
      ctx.restore();

      // Quadrupole pressure lobes along 0°, 90°, 180°, 270° (cancelling cleanly at ±45°!)
      const lobeCenters = [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2];
      ctx.save();
      ctx.lineCap = 'round';
      for (let r = 8 + offset; r < maxR; r += waveLen) {
        const fade = Math.max(0, 1 - r / maxR) * amp;
        if (fade < 0.03) continue;
        for (let li = 0; li < lobeCenters.length; li++) {
          const baseA = lobeCenters[li];
          // Positive phase lobes (left/right) vs opposite phase lobes (top/bottom)
          const isHoriz = li % 2 === 0;
          const lobeR = isHoriz ? r : r + waveLen * 0.5;
          if (lobeR >= maxR) continue;
          const arcSpan = 0.58; // stays clear of the ±45° nodal silence axes
          ctx.strokeStyle = uv
            ? isHoriz ? INK.lime : TINT.blueSoft
            : isHoriz ? INK.blue : INK.navy;
          ctx.globalAlpha = fade * (isHoriz ? 0.88 : 0.52);
          ctx.lineWidth = isHoriz ? 0.54 : 0.34;
          ctx.beginPath();
          ctx.arc(CX, FIELD_CY, lobeR, baseA - arcSpan, baseA + arcSpan);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // 2. Standing-wave shimmer ghost envelopes along both prongs (shows Euler-Bernoulli profile)
    if (amp > 0.02) {
      const steps = 28;
      for (const side of [-1, 1] as const) {
        const baseX = CX + side * PRONG_HALF_GAP;
        for (const sign of [-1, 1] as const) {
          ctx.save();
          ctx.strokeStyle = uv ? TINT.blueSoft : INK.blue;
          ctx.globalAlpha = Math.min(0.55, amp * 0.6);
          ctx.lineWidth = 0.34;
          ctx.beginPath();
          for (let i = 0; i <= steps; i++) {
            const u = i / steps;
            const y = ROOT_Y - u * (ROOT_Y - TIP_Y);
            const dx = side * sign * cantileverShape(u, curMode) * amp * (curMode === 'fundamental' ? 3.8 : 2.8);
            if (i === 0) ctx.moveTo(baseX + dx, y);
            else ctx.lineTo(baseX + dx, y);
          }
          ctx.stroke();
          ctx.restore();
        }
      }
    }

    // 3. Sculpted machined steel tuning fork (bent live along exact Euler-Bernoulli curve!)
    const stroke = uv ? PAPER : INK.navy;
    const metalFill = uv ? INK.navy : TINT.paperSoft;
    const metalShade = uv ? INK.blue : TINT.selectedSoft;

    // Build ONE continuous drop-forged U-shaped steel tuning fork silhouette (zero root seam!)
    const buildForkSilhouette = () => {
      const steps = 24;
      const halfW = PRONG_W / 2;
      const leftOuter: Array<[number, number]> = [];
      const leftInner: Array<[number, number]> = [];
      const rightInner: Array<[number, number]> = [];
      const rightOuter: Array<[number, number]> = [];
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const y = ROOT_Y - u * (ROOT_Y - TIP_Y);
        const lcx = CX - PRONG_HALF_GAP - cantileverShape(u, curMode) * instantDefl;
        const rcx = CX + PRONG_HALF_GAP + cantileverShape(u, curMode) * instantDefl;
        leftOuter.push([lcx - halfW, y]);
        leftInner.push([lcx + halfW, y]);
        rightInner.push([rcx - halfW, y]);
        rightOuter.push([rcx + halfW, y]);
      }

      ctx.beginPath();
      // Start at left prong outer root -> up to left tip
      ctx.moveTo(leftOuter[0][0], leftOuter[0][1]);
      for (let i = 1; i <= steps; i++) ctx.lineTo(leftOuter[i][0], leftOuter[i][1]);
      // Chamfered left tip
      ctx.lineTo(leftOuter[steps][0] + 0.6, leftOuter[steps][1] - 0.7);
      ctx.lineTo(leftInner[steps][0] - 0.6, leftInner[steps][1] - 0.7);
      // Down left prong inner edge
      for (let i = steps; i >= 0; i--) ctx.lineTo(leftInner[i][0], leftInner[i][1]);
      // Smooth inner U-yoke saddle
      ctx.bezierCurveTo(CX - PRONG_HALF_GAP + halfW, 85.4, CX - 4.2, 86, CX, 86);
      ctx.bezierCurveTo(CX + 4.2, 86, CX + PRONG_HALF_GAP - halfW, 85.4, rightInner[0][0], rightInner[0][1]);
      // Up right prong inner edge
      for (let i = 1; i <= steps; i++) ctx.lineTo(rightInner[i][0], rightInner[i][1]);
      // Chamfered right tip
      ctx.lineTo(rightInner[steps][0] + 0.6, rightInner[steps][1] - 0.7);
      ctx.lineTo(rightOuter[steps][0] - 0.6, rightOuter[steps][1] - 0.7);
      // Down right prong outer edge
      for (let i = steps; i >= 0; i--) ctx.lineTo(rightOuter[i][0], rightOuter[i][1]);
      // Outer right shoulder -> handle stem -> outer left shoulder
      ctx.bezierCurveTo(CX + PRONG_HALF_GAP + halfW, 91, CX + 4.5, 92, CX + 2.9, 95);
      ctx.lineTo(CX + 2.9, 108);
      ctx.lineTo(CX - 2.9, 108);
      ctx.lineTo(CX - 2.9, 95);
      ctx.bezierCurveTo(CX - 4.5, 92, CX - PRONG_HALF_GAP - halfW, 91, leftOuter[0][0], leftOuter[0][1]);
      ctx.closePath();
    };

    ctx.save();
    // Subtle cast drop shadow under the whole forged steel fork
    ctx.save();
    ctx.translate(1.3, 1.7);
    ctx.fillStyle = INK.navy;
    ctx.globalAlpha = uv ? 0.34 : 0.14;
    buildForkSilhouette();
    ctx.fill();
    ctx.beginPath();
    ctx.arc(CX, 110.2, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Solid seamless drop-forged steel body
    buildForkSilhouette();
    ctx.fillStyle = metalFill;
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 0.34;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Turned spherical acoustic foot finial at bottom of handle (presses onto resonator box)
    ctx.beginPath();
    ctx.arc(CX, 110.2, 3.6, 0, Math.PI * 2);
    ctx.fillStyle = metalShade;
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 0.34;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(CX - 1.1, 109.1, 0.9, 0, Math.PI * 2);
    ctx.fillStyle = PAPER;
    ctx.fill();

    // Engraved frequency stamp on yoke shoulder
    ctx.fillStyle = uv ? TINT.blueSoft : INK.navy;
    ctx.font = `600 ${pt(5.5)}px ${FONT.code}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${Math.round(pitch.hz)}`, CX, 90.4);

    // Machined top-left specular bevel lines inside both prongs
    for (const side of [-1, 1] as const) {
      ctx.beginPath();
      for (let i = 0; i <= 16; i++) {
        const u = i / 16;
        const y = ROOT_Y - u * (ROOT_Y - TIP_Y);
        const cx = CX + side * PRONG_HALF_GAP + side * cantileverShape(u, curMode) * instantDefl;
        if (i === 0) ctx.moveTo(cx - 0.9, y);
        else ctx.lineTo(cx - 0.9, y);
      }
      ctx.strokeStyle = uv ? TINT.blueSoft : PAPER;
      ctx.lineWidth = 0.65;
      ctx.stroke();
    }

    // Highlight stationary nodal points in overtone mode (single lime focal indicator!)
    // Or in fundamental mode, highlight the right prong antinode tip while ringing!
    if (curMode === 'overtone') {
      const nodeY = ROOT_Y - OVERTONE_NODE_U * (ROOT_Y - TIP_Y);
      for (const side of [-1, 1] as const) {
        const nx = CX + side * PRONG_HALF_GAP;
        ctx.beginPath();
        ctx.arc(nx, nodeY, 1.45, 0, Math.PI * 2);
        ctx.fillStyle = side === 1 ? INK.lime : PAPER;
        ctx.fill();
        ctx.strokeStyle = INK.navy;
        ctx.lineWidth = 0.28;
        ctx.stroke();
      }
    } else if (amp > 0.04) {
      const tipX = CX + PRONG_HALF_GAP + instantDefl;
      ctx.beginPath();
      ctx.arc(tipX, TIP_Y + 1.5, 1.35, 0, Math.PI * 2);
      ctx.fillStyle = INK.lime;
      ctx.fill();
      ctx.strokeStyle = INK.navy;
      ctx.lineWidth = 0.24;
      ctx.stroke();
    }

    ctx.restore();

    if (readoutRef.current) {
      const liveHz = curMode === 'fundamental' ? pitch.hz : pitch.hz * OVERTONE_RATIO;
      const db = amp > 0.01 ? Math.round(20 * Math.log10(amp)) : -40;
      const text = `${liveHz.toFixed(0)}\u2009Hz · ${db}\u2009dB`;
      if (readoutRef.current.textContent !== text) readoutRef.current.textContent = text;
    }

    canvasPainted(canvas);
  }, []);

  useEffect(() => {
    draw();
  }, [draw, isUv, mode, pitchIdx, pxPerMm]);

  useEffect(() => {
    if (!active || reducedMotion || !ringing) return;
    let rafId = 0;
    let last = 0;

    const tick = (now: number) => {
      if (!last) last = now;
      const dt = Math.min(0.045, (now - last) / 1000);
      last = now;

      const sim = simRef.current;
      if (!sim.dragging) {
        sim.elapsed += dt;
        const speed = (modeRef.current === 'fundamental' ? 32 : 52) * (pitchRef.current.hz / 440);
        sim.phase += dt * speed;
        sim.amp = decayEnvelope(sim.elapsed, modeRef.current);
      }

      draw();
      if (!sim.dragging && sim.amp < 0.012) {
        sim.amp = 0;
        draw();
        setRinging(false);
        return;
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [active, draw, reducedMotion, ringing]);

  const strike = useCallback((strength = 1) => {
    const clamped = Math.max(0.35, Math.min(1, strength));
    simRef.current.elapsed = -Math.log(clamped) / (modeRef.current === 'fundamental' ? 0.36 : 0.72);
    simRef.current.amp = clamped;
    playTone(clamped);
    if (reducedMotion) {
      simRef.current.phase += 1.1;
      draw();
    } else {
      setRinging(true);
      draw();
    }
  }, [draw, playTone, reducedMotion]);

  const toMm = (e: PointerEvent<HTMLCanvasElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - box.left) / box.width) * W,
      y: ((e.clientY - box.top) / box.height) * H,
    };
  };

  const onPointerDown = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!active || !e.isPrimary || e.button !== 0) return;
    const p = toMm(e);
    if (p.y > 113) return;
    e.stopPropagation();
    e.currentTarget.focus({ preventScroll: true });
    e.currentTarget.setPointerCapture(e.pointerId);
    simRef.current.dragging = true;
    const bend = Math.max(-1, Math.min(1, (p.x - CX) / 24));
    simRef.current.pluck = Math.abs(bend) < 0.2 ? 0.85 : bend;
    draw();
  };

  const onPointerMove = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!simRef.current.dragging || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const p = toMm(e);
    simRef.current.pluck = Math.max(-1, Math.min(1, (p.x - CX) / 22));
    draw();
  };

  const releasePluck = () => {
    if (!simRef.current.dragging) return;
    const strength = Math.max(0.55, Math.abs(simRef.current.pluck));
    simRef.current.dragging = false;
    simRef.current.pluck = 0;
    strike(strength);
  };

  const stroke = isUv ? TINT.blueSoft : INK.navy;
  const fill = isUv ? INK.navy : PAPER;

  return (
    <div
      data-fork-uv={isUv ? '' : undefined}
      style={{ position: 'relative', width: W * MM, height: H * MM, color: isUv ? PAPER : INK.navy }}
    >
      {/* Compact detached wooden/brass resonator control strip at bottom (y = 114..131.5) */}
      <svg
        aria-hidden="true"
        width={W * MM}
        height={H * MM}
        viewBox={`0 0 ${W} ${H}`}
        style={{ position: 'absolute', inset: 0, display: 'block', filter: BODY_SHADOW_FILTER, pointerEvents: 'none' }}
      >
        <rect x={2} y={114} width={W - 4} height={17.4} rx={1.2} fill={fill} stroke={stroke} strokeWidth={0.32} />
        <text
          x={5.5}
          y={120}
          fontFamily={FONT.display}
          fontWeight={600}
          fontSize={pt(7.2)}
          fill={isUv ? PAPER : INK.navy}
          letterSpacing="0.05em"
        >
          {`${PITCHES[pitchIdx].label} · ${mode === 'fundamental' ? label('FUND.', 'FUND.') : label('SOBRETONO', 'OVERTONE')}`}
        </text>
      </svg>

      {/* Live steel tuning fork & quadrupole acoustic field canvas */}
      <canvas
        ref={canvasRef}
        data-nodrag
        className="fork-canvas"
        tabIndex={0}
        aria-label={label(
          `Diapasón ${PITCHES[pitchIdx].label} (${PITCHES[pitchIdx].hz} Hz). Pulsa o arrastra una rama para hacerlo vibrar.`,
          `Tuning fork ${PITCHES[pitchIdx].label} (${PITCHES[pitchIdx].hz} Hz). Click or pluck a prong to ring it.`,
        )}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={releasePluck}
        onPointerCancel={releasePluck}
        onKeyDown={(e) => {
          if (!active || e.altKey || e.ctrlKey || e.metaKey) return;
          if (e.key === ' ' || e.key === 'Enter') strike(1);
          else if (e.key === 'ArrowRight') setPitchIdx((i) => (i + 1) % PITCHES.length);
          else if (e.key === 'ArrowLeft') setPitchIdx((i) => (i + PITCHES.length - 1) % PITCHES.length);
          else return;
          e.preventDefault();
          e.stopPropagation();
        }}
        style={{
          position: 'absolute',
          inset: 0,
          width: W * MM,
          height: H * MM,
          cursor: 'pointer',
          touchAction: 'none',
        }}
      />

      {/* Imperative mono telemetry */}
      <output
        ref={readoutRef}
        aria-live="off"
        style={{
          position: 'absolute',
          right: 5.5 * MM,
          top: 116.4 * MM,
          fontFamily: FONT.code,
          fontSize: pt(5.8) * MM,
          color: isUv ? TINT.blueSoft : TINT.muted,
          fontVariantNumeric: 'tabular-nums',
          pointerEvents: 'none',
        }}
      >
        440{'\u2009'}Hz · -4{'\u2009'}dB
      </output>

      {/* Bottom physical control tabs */}
      <div
        data-nodrag
        onPointerDown={(e) => e.stopPropagation()}
        style={{
          position: 'absolute',
          left: 4.5 * MM,
          right: 4.5 * MM,
          bottom: 2.0 * MM,
          display: 'grid',
          gridTemplateColumns: '0.9fr 1.2fr 0.95fr 1fr',
          gap: 1.0 * MM,
        }}
      >
        <button
          type="button"
          className="fork-tab"
          onClick={() => {
            const next = (pitchIdx + 1) % PITCHES.length;
            setPitchIdx(next);
            pitchRef.current = PITCHES[next];
            strike(0.95);
          }}
        >
          {PITCHES[pitchIdx].label}
        </button>

        <button
          type="button"
          className="fork-tab"
          aria-pressed={mode === 'overtone'}
          onClick={() => {
            const next: ForkMode = mode === 'fundamental' ? 'overtone' : 'fundamental';
            setMode(next);
            modeRef.current = next;
            strike(0.95);
          }}
        >
          {mode === 'fundamental' ? label('Modo 1', 'Mode 1') : label('Modo 2', 'Mode 2')}
        </button>

        <button
          type="button"
          className="fork-tab"
          aria-pressed={soundOn}
          aria-label={label('Activar o silenciar sonido', 'Toggle audio tone')}
          onClick={() => {
            const next = !soundOn;
            setSoundOn(next);
            soundRef.current = next;
            if (next) strike(0.9);
          }}
        >
          {soundOn ? '♪ ON' : '♪ OFF'}
        </button>

        <button type="button" className="fork-tab" onClick={() => strike(1)}>
          {label('Tocar', 'Strike')}
        </button>
      </div>
    </div>
  );
}
