// Emergency-stop box — 80 × 80 mm cast-metal housing with an ultramarine
// mushroom button under a hinged clear polycarbonate lid.
//
// Five escalating presses:
//   1. Nothing (only the first lime receipt lamp turns on)
//   2. A corner machine screw unscrews and falls loose
//   3. The guard bezel collar breaks free and spins askew
//   4. Visual alarm: flashing lime/navy diagonal caution hatch
//   5. Gravity goes: emits `gravity-off` and floats weightlessly, then resets

import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { FONT, INK, MM, PAPER, SPRING, TINT, pt } from '../../tokens';
import { shadowOffset } from '../kit/shadow';
import type { ObjectProps } from '../types';

const W = 80;
const H = 80;
const CX = 40;
const CY = 43;
const CAP_R = 17; // Ø 34 mm
const RESET_DELAY_MS = 6500;

type Spring1D = { x: number; v: number; target: number };

function stepSpring(s: Spring1D, dt: number, stiffness: number, damping: number): boolean {
  const d = s.target - s.x;
  if (Math.abs(d) < 0.001 && Math.abs(s.v) < 0.004) {
    s.x = s.target;
    s.v = 0;
    return false;
  }
  const a = stiffness * d - damping * s.v;
  s.v += a * dt;
  s.x += s.v * dt;
  return true;
}

const CORNERS: ReadonlyArray<[number, number, number]> = [
  [6.5, 6.5, 32],
  [73.5, 6.5, -24],
  [6.5, 73.5, 68],
  [73.5, 73.5, 18], // index 3 falls out on press 2
];

export default function DoNotPress({ lang, active, reducedMotion, table }: ObjectProps) {
  const uid = useId().replace(/:/g, '');
  const metalHatchId = `dnp-metal-${uid}`;
  const alarmHatchId = `dnp-alarm-${uid}`;
  const ringHatchId = `dnp-ring-${uid}`;

  const [lidOpen, setLidOpen] = useState(false);
  const [stage, setStage] = useState(0); // 0..5
  const [alarmPhase, setAlarmPhase] = useState(false);

  // Rendered physical animation snapshot
  const [anim, setAnim] = useState({
    lid: 0, // 0 closed → 1 open
    btn: 0, // 0 up → 1 depressed
    screw: 0, // 0 seated → 1 fallen out
    collarDeg: 0, // 0 → 405° on press 3
    floatZ: 0, // 0 → 24 mm altitude in zero-G
    floatX: 0,
    floatY: 0,
    floatRot: 0,
  });

  const lidSp = useRef<Spring1D>({ x: 0, v: 0, target: 0 });
  const btnSp = useRef<Spring1D>({ x: 0, v: 0, target: 0 });
  const screwSp = useRef<Spring1D>({ x: 0, v: 0, target: 0 });
  const collarSp = useRef<Spring1D>({ x: 0, v: 0, target: 0 });
  const floatZSp = useRef<Spring1D>({ x: 0, v: 0, target: 0 });

  const stageRef = useRef(0);
  const floatTimeRef = useRef(0);
  const alarmTimeRef = useRef(0);
  const rafRef = useRef<number | null>(null);
  const lastTsRef = useRef<number | null>(null);
  const resetTimerRef = useRef<number | null>(null);
  const btnReleaseTimerRef = useRef<number | null>(null);

  const clearTimers = useCallback(() => {
    if (resetTimerRef.current !== null) {
      window.clearTimeout(resetTimerRef.current);
      resetTimerRef.current = null;
    }
    if (btnReleaseTimerRef.current !== null) {
      window.clearTimeout(btnReleaseTimerRef.current);
      btnReleaseTimerRef.current = null;
    }
  }, []);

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

      let moving = false;
      if (stepSpring(lidSp.current, dt, SPRING.fold.stiffness, SPRING.fold.damping)) moving = true;
      if (stepSpring(btnSp.current, dt, 540, 32)) moving = true;
      if (stepSpring(screwSp.current, dt, 130, 14)) moving = true;
      if (stepSpring(collarSp.current, dt, 120, 11)) moving = true;
      if (stepSpring(floatZSp.current, dt, 55, 11)) moving = true;

      const curStage = stageRef.current;

      // Visual alarm hatch strobe on stage 4 (and subtle hold on stage 5)
      if (curStage === 4) {
        alarmTimeRef.current += dt;
        const nextPhase = Math.floor(alarmTimeRef.current * 4.2) % 2 === 0;
        setAlarmPhase((p) => (p === nextPhase ? p : nextPhase));
        moving = true;
      } else {
        setAlarmPhase((p) => (p ? false : p));
      }

      // Weightless zero-G floating drift on stage 5
      let floatX = 0;
      let floatY = 0;
      let floatRot = 0;
      if (curStage >= 5 || floatZSp.current.x > 0.2) {
        floatTimeRef.current += dt;
        const amp = Math.min(1, floatZSp.current.x / 20);
        const t = floatTimeRef.current;
        floatX = Math.sin(t * 1.15) * 3.8 * amp;
        floatY = Math.cos(t * 0.92) * 3.2 * amp - 2.0 * amp;
        floatRot = Math.sin(t * 0.78) * 5.2 * amp;
        if (curStage >= 5) moving = true;
      }

      setAnim({
        lid: Math.max(0, Math.min(1.06, lidSp.current.x)),
        btn: Math.max(0, Math.min(1.05, btnSp.current.x)),
        screw: Math.max(0, screwSp.current.x),
        collarDeg: collarSp.current.x,
        floatZ: Math.max(0, floatZSp.current.x),
        floatX,
        floatY,
        floatRot,
      });

      if (moving && active) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        stopLoop();
      }
    };
    rafRef.current = requestAnimationFrame(tick);
  }, [active, stopLoop]);

  useEffect(() => {
    if (!active) {
      stopLoop();
    } else if (stageRef.current >= 4 || lidSp.current.x !== lidSp.current.target) {
      ensureLoop();
    }
    return () => {
      stopLoop();
    };
  }, [active, ensureLoop, stopLoop]);

  useEffect(() => clearTimers, [clearTimers]);

  const resetAll = useCallback(() => {
    const wasZeroG = stageRef.current >= 5;
    stageRef.current = 0;
    setStage(0);
    setLidOpen(false);
    setAlarmPhase(false);
    alarmTimeRef.current = 0;
    if (wasZeroG) {
      table.emit({ type: 'custom', name: 'gravity-on' });
    }
    if (reducedMotion) {
      lidSp.current = { x: 0, v: 0, target: 0 };
      btnSp.current = { x: 0, v: 0, target: 0 };
      screwSp.current = { x: 0, v: 0, target: 0 };
      collarSp.current = { x: 0, v: 0, target: 0 };
      floatZSp.current = { x: 0, v: 0, target: 0 };
      setAnim({ lid: 0, btn: 0, screw: 0, collarDeg: 0, floatZ: 0, floatX: 0, floatY: 0, floatRot: 0 });
      return;
    }
    lidSp.current.target = 0;
    btnSp.current.target = 0;
    screwSp.current.target = 0;
    collarSp.current.target = 0;
    floatZSp.current.target = 0;
    ensureLoop();
  }, [ensureLoop, reducedMotion, table]);

  const toggleLid = useCallback(() => {
    setLidOpen((prev) => {
      const next = !prev;
      const target = next ? 1 : 0;
      if (reducedMotion) {
        lidSp.current = { x: target, v: 0, target };
        setAnim((a) => ({ ...a, lid: target }));
      } else {
        lidSp.current.target = target;
        ensureLoop();
      }
      return next;
    });
  }, [ensureLoop, reducedMotion]);

  const pressMushroom = useCallback(() => {
    if (!lidOpen) {
      toggleLid();
      return;
    }
    // If already floating in stage 5, clicking resets early
    if (stageRef.current >= 5) {
      clearTimers();
      resetAll();
      return;
    }

    const next = stageRef.current + 1;
    stageRef.current = next;
    setStage(next);

    // Tactile button press depression + spring return
    if (!reducedMotion) {
      btnSp.current.target = 1;
      btnSp.current.v = Math.max(btnSp.current.v, 10);
      if (btnReleaseTimerRef.current !== null) window.clearTimeout(btnReleaseTimerRef.current);
      btnReleaseTimerRef.current = window.setTimeout(() => {
        btnSp.current.target = 0;
        ensureLoop();
      }, 140);
    }

    if (next === 2) {
      table.emit({ type: 'custom', name: 'screw-loose' });
      if (reducedMotion) {
        screwSp.current = { x: 1, v: 0, target: 1 };
        setAnim((a) => ({ ...a, screw: 1 }));
      } else {
        screwSp.current.target = 1;
      }
    } else if (next === 3) {
      table.emit({ type: 'custom', name: 'spin' });
      if (reducedMotion) {
        collarSp.current = { x: 45, v: 0, target: 45 };
        setAnim((a) => ({ ...a, collarDeg: 45 }));
      } else {
        collarSp.current.target = 405;
        collarSp.current.v = 650;
      }
    } else if (next === 4) {
      table.emit({ type: 'custom', name: 'alarm' });
      alarmTimeRef.current = 0;
      setAlarmPhase(true);
    } else if (next === 5) {
      table.emit({ type: 'custom', name: 'gravity-off' });
      floatTimeRef.current = 0;
      if (reducedMotion) {
        floatZSp.current = { x: 18, v: 0, target: 18 };
        setAnim((a) => ({ ...a, floatZ: 18, floatX: 2, floatY: -3, floatRot: -3 }));
      } else {
        floatZSp.current.target = 24;
      }
      clearTimers();
      resetTimerRef.current = window.setTimeout(() => {
        resetAll();
      }, RESET_DELAY_MS);
    }

    if (!reducedMotion) ensureLoop();
  }, [clearTimers, ensureLoop, lidOpen, reducedMotion, resetAll, table, toggleLid]);

  const onKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        pressMushroom();
      } else if (e.key === 'Escape' && lidOpen) {
        e.preventDefault();
        toggleLid();
      }
    },
    [lidOpen, pressMushroom, toggleLid],
  );

  // Cast shadow on the table beneath the box (separates dramatically in zero-G!)
  const boxH = 14 + anim.floatZ;
  const sh = shadowOffset(boxH);
  const shadowAlpha = Math.max(0.08, 0.19 - anim.floatZ * 0.0032);

  // Lid geometry: hinges around top piano hinge at y = 20 mm.
  // When closed (lid=0): covers y = 20..65 (height 45 mm).
  // As lid → 1 (105° open): foreshortens smoothly through y = 20 up to y = 8.
  const lidAngleRad = anim.lid * 1.82; // 0 → ~104°
  const lidCos = Math.cos(lidAngleRad); // +1 → -0.25
  const lidY2 = 20 + 45 * lidCos;
  const lidTop = Math.min(20, lidY2);
  const lidHeight = Math.max(1.2, Math.abs(lidY2 - 20));
  const lidShowsGlass = Math.abs(lidCos) > 0.07;

  // Loose corner screw trajectory on press 2
  const looseX = 73.5 + anim.screw * 9.5;
  const looseY = 73.5 + anim.screw * 5.8 + Math.sin(Math.min(1, anim.screw) * Math.PI) * -3.5;
  const looseRot = 18 + anim.screw * 560;

  // Mushroom button compression offset along top-left light vector
  const btnDx = anim.btn * 0.65;
  const btnDy = anim.btn * 0.85;
  const btnShadow = (1 - anim.btn * 0.85) * 1.25;

  const statusCode =
    stage >= 5
      ? '0 G'
      : stage === 4
        ? lang === 'es'
          ? 'ALARMA'
          : 'ALARM'
        : `0${stage}/05`;

  const ariaLabel =
    lang === 'es'
      ? `Caja de parada de emergencia. ${lidOpen ? 'Tapa abierta' : 'Tapa cerrada'}. Pulsaciones: ${stage} de 5.`
      : `Emergency-stop box. ${lidOpen ? 'Lid open' : 'Lid closed'}. Presses: ${stage} of 5.`;

  return (
    <div
      role="group"
      tabIndex={0}
      onKeyDown={onKeyDown}
      aria-label={ariaLabel}
      style={{
        position: 'relative',
        width: W * MM,
        height: H * MM,
        userSelect: 'none',
        outlineOffset: 3,
      }}
    >
      <svg
        width={W * MM}
        height={H * MM}
        viewBox={`0 0 ${W} ${H}`}
        style={{ display: 'block', overflow: 'visible' }}
      >
        <defs>
          {/* Machined metal flange hatching */}
          <pattern id={metalHatchId} width="1.2" height="1.2" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="1.2" stroke={TINT.fieldLine} strokeWidth="0.16" />
          </pattern>
          {/* Flashing caution diagonal hatch (lime + navy) */}
          <pattern id={alarmHatchId} width="4.4" height="4.4" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">
            <rect x="0" y="0" width="2.2" height="4.4" fill={INK.lime} />
            <rect x="2.2" y="0" width="2.2" height="4.4" fill={INK.navy} />
          </pattern>
          {/* Radial-style fine hatch for guard ring */}
          <pattern id={ringHatchId} width="1.0" height="1.0" patternUnits="userSpaceOnUse" patternTransform="rotate(-30)">
            <line x1="0" y1="0" x2="0" y2="1.0" stroke={TINT.fieldLine} strokeWidth="0.15" />
          </pattern>
        </defs>

        {/* Table cast shadow — moves cleanly away when the box floats in zero-G */}
        <rect
          x={(sh.dx * 0.28 + anim.floatX * 0.4).toFixed(2)}
          y={(sh.dy * 0.28 + anim.floatY * 0.4).toFixed(2)}
          width={W}
          height={H}
          rx={3.8}
          fill={INK.navy}
          fillOpacity={shadowAlpha}
        />

        {/* Entire floating box assembly */}
        <g
          transform={`translate(${anim.floatX.toFixed(2)} ${anim.floatY.toFixed(2)}) rotate(${anim.floatRot.toFixed(2)} ${CX} ${CY}) scale(${(1 + anim.floatZ * 0.0032).toFixed(4)})`}
        >
          {/* Outer cast-metal housing */}
          <rect
            x={0.125}
            y={0.125}
            width={W - 0.25}
            height={H - 0.25}
            rx={3.8}
            fill={TINT.paperSoft}
            stroke={INK.navy}
            strokeWidth={0.25}
          />
          <rect x={0.4} y={0.4} width={W - 0.8} height={H - 0.8} rx={3.5} fill={`url(#${metalHatchId})`} />

          {/* Corner mounting screws (first 3 seated, #4 leaves tapped hole on press 2) */}
          {CORNERS.map(([sx, sy, rot], idx) => {
            if (idx === 3 && anim.screw > 0.02) {
              return (
                <g key={idx}>
                  {/* Empty tapped threaded bore left behind */}
                  <circle cx={sx} cy={sy} r={2.35} fill={INK.navy} />
                  <circle cx={sx} cy={sy} r={1.6} fill="none" stroke={TINT.blueSoft} strokeOpacity={0.55} strokeWidth={0.22} />
                  <circle cx={sx} cy={sy} r={0.95} fill="none" stroke={TINT.blueSoft} strokeOpacity={0.4} strokeWidth={0.18} />
                </g>
              );
            }
            return (
              <g key={idx} transform={`translate(${sx} ${sy}) rotate(${rot})`}>
                <circle cx={0} cy={0} r={2.55} fill={PAPER} stroke={INK.navy} strokeWidth={0.25} />
                <circle cx={0} cy={0} r={1.8} fill="none" stroke={TINT.line} strokeWidth={0.2} />
                <line x1={-1.9} y1={0} x2={1.9} y2={0} stroke={INK.navy} strokeWidth={0.34} />
              </g>
            );
          })}

          {/* Inner switch deck frame (flashes lime/navy diagonal hatch on Stage 4 alarm!) */}
          <rect
            x={7.5}
            y={7.5}
            width={65}
            height={65}
            rx={2.2}
            fill={stage === 4 && alarmPhase ? `url(#${alarmHatchId})` : TINT.paperSoft}
            stroke={INK.navy}
            strokeWidth={0.25}
          />
          {/* Clean white inner faceplate */}
          <rect
            x={11}
            y={11}
            width={58}
            height={58}
            rx={1.5}
            fill={PAPER}
            stroke={INK.navy}
            strokeWidth={0.25}
          />

          {/* Engraved legend plate: NO PULSAR / DO NOT PRESS */}
          <g>
            <rect x={13.5} y={12.6} width={53} height={5.6} rx={0.7} fill={INK.navy} />
            <text
              x={CX}
              y={16.55}
              textAnchor="middle"
              fontFamily={FONT.display}
              fontWeight={700}
              fontSize={pt(9)}
              letterSpacing="0.1em"
              fill={stage === 4 && alarmPhase ? INK.lime : PAPER}
            >
              {lang === 'es' ? 'NO PULSAR' : 'DO NOT PRESS'}
            </text>
            <circle cx={15.6} cy={15.4} r={0.65} fill={TINT.blueSoft} />
            <circle cx={64.4} cy={15.4} r={0.65} fill={TINT.blueSoft} />
          </g>

          {/* Rotary guard collar around mushroom button (spins 405° on Press 3) */}
          <g transform={`rotate(${anim.collarDeg.toFixed(2)} ${CX} ${CY})`}>
            <circle
              cx={CX}
              cy={CY}
              r={21.4}
              fill={TINT.paperSoft}
              stroke={INK.navy}
              strokeWidth={0.25}
            />
            <circle cx={CX} cy={CY} r={21.1} fill={`url(#${ringHatchId})`} />
            {/* 12 precision radial index ticks around collar */}
            {Array.from({ length: 12 }, (_, i) => {
              const a = (i * Math.PI) / 6;
              const r1 = i % 3 === 0 ? 18.4 : 19.3;
              const r2 = 21.0;
              return (
                <line
                  key={i}
                  x1={(CX + Math.cos(a) * r1).toFixed(2)}
                  y1={(CY + Math.sin(a) * r1).toFixed(2)}
                  x2={(CX + Math.cos(a) * r2).toFixed(2)}
                  y2={(CY + Math.sin(a) * r2).toFixed(2)}
                  stroke={i % 3 === 0 ? INK.blue : INK.navy}
                  strokeWidth={i % 3 === 0 ? 0.36 : 0.2}
                />
              );
            })}
            {/* Small index pointer triangle at top of collar so rotation is obvious */}
            <polygon points={`${CX},22.0 ${CX - 1.5},24.4 ${CX + 1.5},24.4`} fill={INK.navy} />
          </g>

          {/* Recessed dark button collar well */}
          <circle cx={CX} cy={CY} r={18.2} fill={INK.navy} />

          {/* Ultramarine mushroom button (Ø 34 mm) */}
          <g
            role="button"
            aria-label={lang === 'es' ? 'Pulsar el botón ultramar' : 'Press the ultramarine button'}
            onClick={pressMushroom}
            style={{ cursor: 'pointer' }}
          >
            {/* Mushroom height cast shadow inside well */}
            <circle
              cx={(CX + btnShadow * 0.65).toFixed(2)}
              cy={(CY + btnShadow * 0.8).toFixed(2)}
              r={CAP_R}
              fill={INK.navy}
              fillOpacity={0.35}
            />
            <g transform={`translate(${btnDx.toFixed(2)} ${btnDy.toFixed(2)})`}>
              {/* Outer mushroom flange */}
              <circle
                cx={CX}
                cy={CY}
                r={CAP_R}
                fill={INK.blue}
                stroke={INK.navy}
                strokeWidth={0.28}
              />
              {/* Concentric machined top crown */}
              <circle
                cx={CX}
                cy={CY}
                r={12.4}
                fill="none"
                stroke={TINT.blueSoft}
                strokeOpacity={0.75}
                strokeWidth={0.24}
              />
              <circle
                cx={CX}
                cy={CY}
                r={5.8}
                fill="none"
                stroke={INK.navy}
                strokeOpacity={0.35}
                strokeWidth={0.22}
              />
              {/* Crisp top-left specular crescent reflection (plastic/glossy cap) */}
              <path
                d={`M${CX - 12.2} ${CY - 4.5} A13 13 0 0 1 ${CX - 3.8} ${CY - 12.4}`}
                fill="none"
                stroke={PAPER}
                strokeOpacity={0.85}
                strokeWidth={0.7}
                strokeLinecap="round"
              />
              <path
                d={`M${CX - 14.5} ${CY + 1.2} A14.6 14.6 0 0 1 ${CX - 12.8} ${CY - 6.8}`}
                fill="none"
                stroke={PAPER}
                strokeOpacity={0.45}
                strokeWidth={0.35}
                strokeLinecap="round"
              />
              {/* Bottom-right shaded rim crescent */}
              <path
                d={`M${CX + 13.8} ${CY + 4.8} A14.6 14.6 0 0 1 ${CX + 4.4} ${CY + 14.0}`}
                fill="none"
                stroke={INK.navy}
                strokeOpacity={0.5}
                strokeWidth={0.55}
                strokeLinecap="round"
              />
            </g>
          </g>

          {/* Bottom 4-lamp escalation receipt bar */}
          <g>
            <rect
              x={14}
              y={63.2}
              width={52}
              height={4.6}
              rx={0.7}
              fill={TINT.paperSoft}
              stroke={INK.navy}
              strokeWidth={0.22}
            />
            {[0, 1, 2, 3].map((i) => {
              const lit = stage >= 5 ? true : i < stage;
              return (
                <circle
                  key={i}
                  cx={19.5 + i * 6.5}
                  cy={65.5}
                  r={1.35}
                  fill={lit ? INK.lime : PAPER}
                  stroke={INK.navy}
                  strokeWidth={0.24}
                />
              );
            })}
            <text
              x={63.2}
              y={66.45}
              textAnchor="end"
              fontFamily={FONT.code}
              fontSize={pt(5)}
              fontWeight={500}
              fill={stage >= 4 ? INK.blue : INK.navy}
            >
              {statusCode}
            </text>
          </g>

          {/* Hinged clear polycarbonate safety lid + 3-knuckle top piano hinge */}
          <g>
            {/* Piano hinge mounted along y = 19.3..21.3 */}
            <g
              role="button"
              aria-label={lidOpen ? (lang === 'es' ? 'Cerrar tapa' : 'Close lid') : (lang === 'es' ? 'Abrir tapa' : 'Open lid')}
              onClick={toggleLid}
              style={{ cursor: 'pointer' }}
            >
              <rect x={21} y={19.1} width={38} height={2.1} rx={0.4} fill={TINT.paperSoft} stroke={INK.navy} strokeWidth={0.25} />
              {[25.5, 36.5, 47.5].map((kx) => (
                <rect key={kx} x={kx} y={18.8} width={7} height={2.7} rx={0.45} fill={PAPER} stroke={INK.navy} strokeWidth={0.24} />
              ))}
              <line x1={21.5} y1={20.15} x2={58.5} y2={20.15} stroke={TINT.muted} strokeWidth={0.2} />
            </g>

            {/* Clear polycarbonate lid body (foreshortens cleanly as it swings open) */}
            <g
              onClick={toggleLid}
              style={{ cursor: 'pointer' }}
              role="button"
              aria-label={lidOpen ? (lang === 'es' ? 'Cerrar tapa transparente' : 'Close clear lid') : (lang === 'es' ? 'Levantar tapa transparente' : 'Lift clear lid')}
            >
              {/* Soft shadow cast by closed or angled lid */}
              {lidCos > 0.15 && (
                <rect
                  x={17.0}
                  y={(lidTop + 0.9).toFixed(2)}
                  width={47.0}
                  height={lidHeight.toFixed(2)}
                  rx={2.0}
                  fill={INK.navy}
                  fillOpacity={0.07 * lidCos}
                />
              )}
              {/* Translucent polycarbonate pane */}
              <rect
                x={16.5}
                y={lidTop.toFixed(2)}
                width={47.0}
                height={lidHeight.toFixed(2)}
                rx={1.8}
                fill={PAPER}
                fillOpacity={lidCos >= 0 ? 0.26 : 0.42}
                stroke={INK.navy}
                strokeWidth={0.28}
              />
              {/* Inner molded plastic wall thickness */}
              {lidHeight > 4.2 && (
                <rect
                  x={18.0}
                  y={(lidTop + 1.4).toFixed(2)}
                  width={44.0}
                  height={(lidHeight - 2.8).toFixed(2)}
                  rx={1.1}
                  fill="none"
                  stroke={TINT.blueSoft}
                  strokeOpacity={0.85}
                  strokeWidth={0.26}
                />
              )}

              {/* Crisp diagonal glass hairline reflections */}
              {lidShowsGlass && lidCos > 0.12 && (
                <g pointerEvents="none">
                  <line
                    x1={20.5}
                    y1={(lidTop + lidHeight * 0.78).toFixed(2)}
                    x2={35.5}
                    y2={(lidTop + lidHeight * 0.12).toFixed(2)}
                    stroke={PAPER}
                    strokeOpacity={0.9}
                    strokeWidth={0.65}
                    strokeLinecap="round"
                  />
                  <line
                    x1={25.0}
                    y1={(lidTop + lidHeight * 0.84).toFixed(2)}
                    x2={40.0}
                    y2={(lidTop + lidHeight * 0.18).toFixed(2)}
                    stroke={PAPER}
                    strokeOpacity={0.65}
                    strokeWidth={0.26}
                    strokeLinecap="round"
                  />
                  <line
                    x1={45.0}
                    y1={(lidTop + lidHeight * 0.86).toFixed(2)}
                    x2={57.5}
                    y2={(lidTop + lidHeight * 0.34).toFixed(2)}
                    stroke={TINT.blueSoft}
                    strokeOpacity={0.75}
                    strokeWidth={0.24}
                    strokeLinecap="round"
                  />
                </g>
              )}

              {/* Bottom lift tab handle */}
              {lidCos > 0.25 && (
                <g transform={`translate(${CX} ${(lidTop + lidHeight).toFixed(2)})`}>
                  <rect x={-7.5} y={-2.2} width={15} height={2.8} rx={0.7} fill={PAPER} fillOpacity={0.92} stroke={INK.navy} strokeWidth={0.24} />
                  <line x1={-4.2} y1={-0.8} x2={4.2} y2={-0.8} stroke={INK.navy} strokeWidth={0.22} />
                </g>
              )}
            </g>
          </g>
        </g>

        {/* Fallen loose screw resting outside bottom-right corner on Press 2..5 */}
        {anim.screw > 0.02 && (
          <g transform={`translate(${looseX.toFixed(2)} ${looseY.toFixed(2)}) rotate(${looseRot.toFixed(1)})`}>
            <circle cx={0.6} cy={0.8} r={2.55} fill={INK.navy} fillOpacity={0.18} />
            <circle cx={0} cy={0} r={2.55} fill={PAPER} stroke={INK.navy} strokeWidth={0.25} />
            <circle cx={0} cy={0} r={1.8} fill="none" stroke={TINT.line} strokeWidth={0.2} />
            <line x1={-1.9} y1={0} x2={1.9} y2={0} stroke={INK.navy} strokeWidth={0.34} />
          </g>
        )}
      </svg>
    </div>
  );
}
