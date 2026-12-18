// European flush-mounted rocker switch, 86 × 86 mm (60 mm DIN fixing centres).
//
// Pressing or dragging the rocker across its over-centre detent toggles the
// entire table between daylight and 365 nm UV. Under UV, the rocker face and
// hidden calibration markings fluoresce lime.

import '../kit/object-style.css';
import { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import { tx } from '../../i18n';
import { FONT, INK, MM, OVERPRINT, PAPER, TINT, pt } from '../../tokens';
import { BODY_BOX_SHADOW } from '../kit/shadow';
import type { ObjectProps } from '../types';

const W = 86;
const H = 86;

/** Damped spring constants for the bistable over-centre snap detent. */
const K_SPRING = 440;
const C_DAMP = 24;

export default function UvSwitch({ lang, active, reducedMotion, table }: ObjectProps) {
  const subscribeLight = useCallback(
    (onChange: () => void) => table.on('light', onChange),
    [table],
  );
  const light = useSyncExternalStore(subscribeLight, () => table.light);
  const isUv = light === 'uv';

  // Rocker tilt: -1 = DAY (top pressed, bottom proud), +1 = UV (bottom pressed, top proud).
  const [tilt, setTilt] = useState(() => (isUv ? 1 : -1));
  // Short fluorescent tube strike modulation (0..1) on UV turn-on.
  const [glow, setGlow] = useState(() => (isUv ? 1 : 0));

  const springRef = useRef({
    pos: isUv ? 1 : -1,
    vel: 0,
    target: isUv ? 1 : -1,
    dragging: false,
    strikeAge: isUv ? 1 : 0,
    striking: false,
  });
  const rafRef = useRef<number | null>(null);
  const prevUvRef = useRef(isUv);
  const plateRef = useRef<HTMLDivElement | null>(null);

  const stopLoop = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const ensureLoop = useCallback(() => {
    if (rafRef.current !== null) return;
    let last = performance.now();

    const step = (now: number) => {
      const dt = Math.min(0.032, Math.max(0.001, (now - last) / 1000));
      last = now;
      const s = springRef.current;

      if (!s.dragging) {
        // Bistable over-centre spring: small extra kick past the midpoint.
        const acc = K_SPRING * (s.target - s.pos) - C_DAMP * s.vel;
        s.vel += acc * dt;
        s.pos += s.vel * dt;
        if (s.pos > 1.08) { s.pos = 1.08; s.vel *= -0.25; }
        if (s.pos < -1.08) { s.pos = -1.08; s.vel *= -0.25; }
      }

      let strikeVal = s.target > 0 ? 1 : 0;
      if (s.striking) {
        s.strikeAge += dt;
        const t = s.strikeAge;
        // Authentic 365 nm cold-cathode double-strike envelope (~260 ms).
        if (t < 0.055) strikeVal = 0.95;
        else if (t < 0.105) strikeVal = 0.28;
        else if (t < 0.165) strikeVal = 1.0;
        else if (t < 0.21) strikeVal = 0.62;
        else if (t < 0.27) strikeVal = 0.62 + ((t - 0.21) / 0.06) * 0.38;
        else {
          strikeVal = 1;
          s.striking = false;
        }
      }

      setTilt(Math.max(-1, Math.min(1, s.pos)));
      setGlow(strikeVal);

      const settled = !s.dragging && !s.striking
        && Math.abs(s.target - s.pos) < 0.002
        && Math.abs(s.vel) < 0.015;

      if (settled) {
        s.pos = s.target;
        s.vel = 0;
        setTilt(s.target);
        setGlow(s.target > 0 ? 1 : 0);
        rafRef.current = null;
        return;
      }
      rafRef.current = requestAnimationFrame(step);
    };

    rafRef.current = requestAnimationFrame(step);
  }, []);

  // Sync spring when table.light changes (either from us or externally).
  useEffect(() => {
    const nextTarget = isUv ? 1 : -1;
    const changed = prevUvRef.current !== isUv;
    prevUvRef.current = isUv;

    const s = springRef.current;
    s.target = nextTarget;

    if (reducedMotion || !active) {
      stopLoop();
      s.pos = nextTarget;
      s.vel = 0;
      s.striking = false;
      return;
    }

    if (changed) {
      // Impart crisp mechanical click-detent impulse across centre.
      s.vel += nextTarget * 7.5;
      if (isUv) {
        s.striking = true;
        s.strikeAge = 0;
      } else {
        s.striking = false;
      }
      ensureLoop();
    } else if (!s.dragging && (Math.abs(s.target - s.pos) >= 0.002 || Math.abs(s.vel) >= 0.015 || s.striking)) {
      ensureLoop();
    }
  }, [active, ensureLoop, isUv, reducedMotion, stopLoop]);

  useEffect(() => () => stopLoop(), [stopLoop]);

  const toggle = useCallback(() => {
    table.setLight(isUv ? 'day' : 'uv');
  }, [isUv, table]);

  const endDrag = useRef<(() => void) | undefined>(undefined);
  useEffect(() => () => endDrag.current?.(), [active, reducedMotion]);

  const handlePointerDown = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (!active || !event.isPrimary || event.button !== 0) return;
      endDrag.current?.();
      event.stopPropagation();
      event.currentTarget.focus();

      const el = plateRef.current;
      if (!el || reducedMotion) {
        toggle();
        return;
      }

      const rect = el.getBoundingClientRect();
      const startY = event.clientY;
      const startUv = isUv;
      let moved = false;
      let flippedDuringDrag = false;
      const s = springRef.current;
      s.dragging = true;
      stopLoop();

      // Subtle pre-travel impression when pressing the raised half.
      const relY = (event.clientY - rect.top) / Math.max(1, rect.height);
      const pressingRaised = (startUv && relY < 0.5) || (!startUv && relY >= 0.5);
      if (pressingRaised) {
        s.pos = startUv ? 0.62 : -0.62;
        setTilt(s.pos);
      }

      el.setPointerCapture?.(event.pointerId);

      const onMove = (ev: PointerEvent) => {
        if (ev.pointerId !== event.pointerId) return;
        const dy = ev.clientY - startY;
        if (Math.abs(dy) > 4) moved = true;
        if (!moved) return;
        // Drag down pushes bottom in (-> UV +1); drag up pushes top in (-> DAY -1).
        const rockerPx = Math.max(24, rect.height * 0.56);
        const raw = (startUv ? 1 : -1) + (dy / rockerPx) * 2.4;
        const clamped = Math.max(-1, Math.min(1, raw));
        s.pos = clamped;
        setTilt(clamped);

        if (!flippedDuringDrag && ((startUv && clamped < -0.18) || (!startUv && clamped > 0.18))) {
          flippedDuringDrag = true;
          table.setLight(startUv ? 'day' : 'uv');
        }
      };

      const cleanup = () => {
        endDrag.current = undefined;
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', finish);
        window.removeEventListener('pointercancel', finish);
        if (el.hasPointerCapture(event.pointerId)) el.releasePointerCapture(event.pointerId);
        s.dragging = false;
      };

      const finish = (ev: PointerEvent) => {
        if (ev.pointerId !== event.pointerId) return;
        cleanup();
        if (!moved && ev.type === 'pointerup') toggle();
        else ensureLoop();
      };

      endDrag.current = cleanup;
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', finish);
      window.addEventListener('pointercancel', finish);
    },
    [active, ensureLoop, isUv, reducedMotion, stopLoop, table, toggle],
  );

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        if (!event.repeat) toggle();
      } else if (event.key === 'ArrowDown' && !isUv) {
        event.preventDefault();
        table.setLight('uv');
      } else if (event.key === 'ArrowUp' && isUv) {
        event.preventDefault();
        table.setLight('day');
      }
    },
    [isUv, table, toggle],
  );

  // Derived orthographic geometry from tilt in [-1, 1].
  // tilt = -1 (DAY): top recessed, bottom proud (lip at bottom).
  // tilt = +1 (UV):  bottom recessed, top proud (lip at top).
  const effectiveTilt = reducedMotion || !active ? (isUv ? 1 : -1) : tilt;
  const effectiveGlow = reducedMotion || !active ? (isUv ? 1 : 0) : glow;
  const dayAmount = Math.max(0, -effectiveTilt);
  const uvAmount = Math.max(0, effectiveTilt);
  const bottomLip = dayAmount * 2.5;
  const topLip = uvAmount * 2.5;
  const topRecess = dayAmount * 1.4;
  const bottomRecess = uvAmount * 1.4;
  const uvOn = isUv && effectiveGlow > 0.15;

  const clipId = useId();
  const plateFill = isUv ? INK.navy : PAPER;
  const plateEdge = isUv ? TINT.blueSoft : INK.navy;
  const recessFill = isUv ? INK.navy : TINT.paperSoft;
  const rockerFill = uvOn ? INK.lime : PAPER;
  const rockerInk = uvOn ? OVERPRINT.navyOnLime : INK.navy;
  const rockerSubInk = uvOn ? OVERPRINT.blueOnLime : TINT.muted;

  const ariaLabel = tx(
    {
      es: isUv
        ? 'Interruptor de luz ultravioleta, encendido (365 nm). Pulsa para volver a luz de día.'
        : 'Interruptor de luz ultravioleta, apagado. Pulsa para encender 365 nm.',
      en: isUv
        ? 'Ultraviolet light switch, on (365 nm). Press to return to daylight.'
        : 'Ultraviolet light switch, off. Press to switch on 365 nm.',
    },
    lang,
  );

  return (
    <div
      ref={plateRef}
      role="switch"
      tabIndex={0}
      aria-checked={isUv}
      aria-label={ariaLabel}
      onPointerDown={handlePointerDown}
      onKeyDown={handleKeyDown}
      style={{
        position: 'relative',
        width: W * MM,
        height: H * MM,
        cursor: 'pointer',
        userSelect: 'none',
        touchAction: 'none',
        borderRadius: 1.4 * MM,
        boxShadow: BODY_BOX_SHADOW,
      }}
    >
      <svg
        viewBox={`0 0 ${W} ${H}`}
        width={W * MM}
        height={H * MM}
        aria-hidden="true"
        style={{ display: 'block', overflow: 'visible' }}
      >
        <defs>
          <clipPath id={clipId}>
            <rect x={21} y={15} width={44} height={56} rx={0.9} />
          </clipPath>
        </defs>

        {/* Outer 86 × 86 mm architectural flush plate */}
        <rect
          x={0.125}
          y={0.125}
          width={W - 0.25}
          height={H - 0.25}
          rx={1.4}
          fill={plateFill}
          stroke={plateEdge}
          strokeWidth={0.25}
        />

        {/* Subtle outer chamfer catching top-left light */}
        <rect
          x={2.1}
          y={2.1}
          width={W - 4.2}
          height={H - 4.2}
          rx={0.9}
          fill="none"
          stroke={isUv ? INK.blue : TINT.line}
          strokeWidth={0.25}
        />

        {/* Inner frame datum */}
        <rect
          x={7.5}
          y={7.5}
          width={W - 15}
          height={H - 15}
          rx={0.7}
          fill="none"
          stroke={isUv ? TINT.blueSoft : TINT.fieldLine}
          strokeWidth={0.2}
          strokeOpacity={isUv ? 0.45 : 0.9}
        />

        {/* DIN 49073 60 mm flush-box mounting screws at x = 13 and x = 73 */}
        {[
          { cx: 13, cy: 43, rot: -16 },
          { cx: 73, cy: 43, rot: 14 },
        ].map((screw) => (
          <g key={screw.cx} transform={`translate(${screw.cx} ${screw.cy})`}>
            <circle
              r={2.5}
              fill={isUv ? INK.navy : TINT.paperSoft}
              stroke={isUv ? TINT.blueSoft : INK.navy}
              strokeWidth={0.25}
            />
            <circle
              r={1.75}
              fill={isUv ? OVERPRINT.navyOnLime : PAPER}
              stroke={isUv ? INK.blue : TINT.fieldLine}
              strokeWidth={0.25}
            />
            <g transform={`rotate(${screw.rot})`}>
              <line
                x1={-1.65}
                y1={0}
                x2={1.65}
                y2={0}
                stroke={isUv ? TINT.blueSoft : INK.navy}
                strokeWidth={0.42}
                strokeOpacity={isUv ? effectiveGlow * 0.85 : 0.9}
              />
            </g>
          </g>
        ))}

        {/* Plate top engraving: always legible, shifts to fluorescent lime under UV */}
        <text
          x={43}
          y={11.8}
          textAnchor="middle"
          fontFamily={FONT.code}
          fontSize={pt(5.5)}
          fill={uvOn ? TINT.blueSoft : TINT.muted}
          fillOpacity={uvOn ? effectiveGlow : 0.9}
          letterSpacing="0.08em"
        >
          {isUv
            ? tx({ es: 'UV-A · 365 nm · ACTIVO', en: 'UV-A · 365 nm · ON' }, lang)
            : tx({ es: 'DÍA · 10 A 250 V~', en: 'DAY · 10 A 250 V~' }, lang)}
        </text>

        {/* Recessed rocker aperture (44 × 56 mm) */}
        <rect
          x={21}
          y={15}
          width={44}
          height={56}
          rx={0.9}
          fill={recessFill}
          stroke={isUv ? TINT.blueSoft : INK.navy}
          strokeOpacity={isUv ? 0.5 + effectiveGlow * 0.5 : 1}
          strokeWidth={0.28}
        />

        {/* Inner aperture light-direction shadow (top and left bezel walls) */}
        <path
          d="M21.2 70.6 V15.2 H64.6"
          fill="none"
          stroke={INK.navy}
          strokeWidth={0.9}
          strokeOpacity={isUv ? 0.5 : 0.14}
        />

        {/* Rocker paddle clipped neatly inside aperture */}
        <g clipPath={`url(#${clipId})`}>
          {/* Cast shadow of the proud half onto the recessed aperture floor */}
          {dayAmount > 0.04 && (
            <rect
              x={22.2}
              y={69.2 - bottomLip * 0.25}
              width={41.6}
              height={2.2 + bottomLip * 0.5}
              fill={INK.navy}
              fillOpacity={0.22 * dayAmount}
            />
          )}
          {uvAmount > 0.04 && (
            <rect
              x={22.2}
              y={15.2}
              width={41.6}
              height={1.8 + topLip * 0.35}
              fill={TINT.blueSoft}
              fillOpacity={0.22 * uvAmount * effectiveGlow}
            />
          )}

          {/* Main rocker body */}
          <rect
            x={22.1}
            y={16.1 + topRecess * 0.5 - topLip * 0.2}
            width={41.8}
            height={53.8 - (topRecess + bottomRecess) * 0.5 + (topLip + bottomLip) * 0.2}
            rx={0.65}
            fill={rockerFill}
            fillOpacity={uvOn ? 0.35 + effectiveGlow * 0.65 : 1}
            stroke={uvOn ? OVERPRINT.navyOnLime : INK.navy}
            strokeWidth={0.25}
          />

          {/* Subtle half-plane shading across the horizontal fulcrum (y = 43) */}
          {/* Top half recessed in DAY -> slightly shaded */}
          {dayAmount > 0.02 && (
            <rect
              x={22.25}
              y={16.25 + topRecess * 0.5}
              width={41.5}
              height={26.75 - topRecess * 0.5}
              fill={INK.navy}
              fillOpacity={0.075 * dayAmount}
            />
          )}
          {/* Bottom half recessed in UV -> slight overprint shade on lime */}
          {uvAmount > 0.02 && (
            <rect
              x={22.25}
              y={43}
              width={41.5}
              height={26.75 - bottomRecess * 0.5}
              fill={INK.navy}
              fillOpacity={0.09 * uvAmount}
            />
          )}

          {/* Foreshortened bottom proud bevel flank (DAY state) */}
          {bottomLip > 0.12 && (
            <g>
              <rect
                x={22.25}
                y={69.9 - bottomLip}
                width={41.5}
                height={bottomLip}
                fill={TINT.selectedSoft}
                stroke={INK.navy}
                strokeWidth={0.25}
              />
              {/* Crisp underside bevel shading + milled grip rib */}
              <rect
                x={22.35}
                y={69.9 - bottomLip * 0.42}
                width={41.3}
                height={bottomLip * 0.4}
                fill={TINT.fieldLine}
                fillOpacity={0.65}
              />
              <line
                x1={25}
                y1={69.9 - bottomLip * 0.56}
                x2={61}
                y2={69.9 - bottomLip * 0.56}
                stroke={INK.navy}
                strokeWidth={0.2}
                strokeOpacity={0.35}
              />
            </g>
          )}

          {/* Foreshortened top proud bevel flank (UV state) */}
          {topLip > 0.12 && (
            <g>
              <rect
                x={22.25}
                y={16.1}
                width={41.5}
                height={topLip}
                fill={uvOn ? TINT.blueSoft : TINT.paperSoft}
                stroke={uvOn ? OVERPRINT.navyOnLime : INK.navy}
                strokeWidth={0.25}
              />
              <line
                x1={24}
                y1={16.1 + topLip * 0.5}
                x2={62}
                y2={16.1 + topLip * 0.5}
                stroke={uvOn ? OVERPRINT.blueOnLime : TINT.fieldLine}
                strokeWidth={0.2}
                strokeOpacity={0.5}
              />
            </g>
          )}

          {/* Horizontal fulcrum datum crease + side detent ticks */}
          <line
            x1={23.5}
            y1={43}
            x2={62.5}
            y2={43}
            stroke={rockerSubInk}
            strokeWidth={0.25}
            strokeDasharray="1.2 1.2"
            strokeOpacity={0.55}
          />
          <path
            d="M22.2 43 H25.2 M60.8 43 H63.8"
            stroke={rockerInk}
            strokeWidth={0.32}
          />

          {/* Top rocker symbol: O (Daylight) */}
          <circle
            cx={43}
            cy={26.5 + topRecess * 0.4}
            r={2.4}
            fill="none"
            stroke={rockerInk}
            strokeWidth={0.48}
            strokeOpacity={isUv ? 0.5 : 1}
          />
          <text
            x={43}
            y={34.5 + topRecess * 0.4}
            textAnchor="middle"
            fontFamily={FONT.code}
            fontSize={pt(5.5)}
            fill={rockerSubInk}
          >
            {tx({ es: 'DÍA', en: 'DAY' }, lang)}
          </text>

          {/* Phosphor indicator window on lower rocker half */}
          <rect
            x={32}
            y={49.5 - bottomLip * 0.35}
            width={22}
            height={3.2}
            rx={0.5}
            fill={uvOn ? PAPER : TINT.paperSoft}
            stroke={uvOn ? OVERPRINT.navyOnLime : INK.navy}
            strokeWidth={0.25}
          />
          {uvOn && (
            <rect
              x={32.8}
              y={50.2 - bottomLip * 0.35}
              width={20.4}
              height={1.8}
              rx={0.3}
              fill={TINT.blueSoft}
              fillOpacity={effectiveGlow}
            />
          )}

          {/* Bottom rocker symbol: I (UV 365 nm) */}
          <line
            x1={43}
            y1={57.2 - bottomLip * 0.45}
            x2={43}
            y2={62.4 - bottomLip * 0.45}
            stroke={uvOn ? OVERPRINT.navyOnLime : INK.blue}
            strokeWidth={0.62}
            strokeLinecap="round"
          />
          <text
            x={43}
            y={66.4 - bottomLip * 0.45}
            textAnchor="middle"
            fontFamily={FONT.code}
            fontSize={pt(5.5)}
            fontWeight={500}
            fill={uvOn ? OVERPRINT.navyOnLime : INK.blue}
          >
            365 nm
          </text>
        </g>

        {/* Bottom plate hallmark & hidden UV-ink calibration markings */}
        <g opacity={uvOn ? effectiveGlow : 0}>
          {/* Corner registration crosshairs revealed only under UV */}
          {[
            [4.8, 4.8],
            [81.2, 4.8],
            [4.8, 81.2],
            [81.2, 81.2],
          ].map(([cx, cy], idx) => (
            <path
              key={idx}
              d={`M${cx - 1.5} ${cy} H${cx + 1.5} M${cx} ${cy - 1.5} V${cy + 1.5}`}
              stroke={TINT.blueSoft}
              strokeWidth={0.25}
            />
          ))}
          {/* IEC single-pole isolator schematic symbol revealed on left flank */}
          <g transform="translate(10.5 64)" stroke={TINT.blueSoft} strokeWidth={0.26} fill="none">
            <line x1={0} y1={-4} x2={0} y2={-1} />
            <circle cx={0} cy={-0.6} r={0.6} />
            <line x1={0} y1={0} x2={2.2} y2={3.5} />
            <circle cx={0} cy={4.6} r={0.6} />
            <line x1={0} y1={5.2} x2={0} y2={7.5} />
          </g>
          {/* Wavelength marker on right flank */}
          <text
            x={75.5}
            y={68}
            textAnchor="middle"
            fontFamily={FONT.code}
            fontSize={pt(5.5)}
            fill={TINT.blueSoft}
            transform="rotate(-90 75.5 68)"
          >
            λ = 365 nm
          </text>
        </g>

        {/* Lower faceplate code */}
        <text
          x={43}
          y={77.8}
          textAnchor="middle"
          fontFamily={FONT.code}
          fontSize={pt(5.5)}
          fill={uvOn ? TINT.blueSoft : TINT.muted}
          fillOpacity={uvOn ? effectiveGlow : 0.78}
          letterSpacing="0.06em"
        >
          {uvOn ? tx({ es: 'TINTA UV ACTIVA · S1', en: 'UV INK ACTIVE · S1' }, lang) : 'IEC 60669 · T3·01'}
        </text>
      </svg>
    </div>
  );
}
