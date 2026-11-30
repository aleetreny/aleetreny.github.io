// Precision gravity-feed drafting airbrush, original design (146 × 48 mm).
//
// Pick one of the three spot inks (navy, ultramarine, lime), select the spray
// aperture (S / M / L), arm the airbrush and click anywhere on the table to
// shoot. Splats are emitted in table millimetres via `props.table.splat()`.

import '../passport/object-style.css';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { tx } from '../../i18n';
import { FONT, INK, MM, PAPER, TINT, pt, type InkName } from '../../tokens';
import type { Vec2 } from '../../table/types';
import { BODY_SHADOW_FILTER } from '../kit/shadow';
import type { ObjectProps } from '../types';

const W = 146;
const H = 48;

const INKS: ReadonlyArray<{ id: InkName; code: string; label: { es: string; en: string } }> = [
  { id: 'navy', code: 'N', label: { es: 'Marino', en: 'Navy' } },
  { id: 'blue', code: 'U', label: { es: 'Ultramar', en: 'Ultramarine' } },
  { id: 'lime', code: 'L', label: { es: 'Lima', en: 'Lime' } },
];

const NOZZLES = [
  { id: 'S', r: 6.5 },
  { id: 'M', r: 10.5 },
  { id: 'L', r: 15.5 },
] as const;

export default function PaintGun({ lang, active, pxPerMm, reducedMotion, table }: ObjectProps) {
  const subscribeLight = useCallback(
    (onChange: () => void) => table.on('light', onChange),
    [table],
  );
  const light = useSyncExternalStore(subscribeLight, () => table.light);
  const isUv = light === 'uv';

  const [ink, setInk] = useState<InkName>('blue');
  const [nozzleIndex, setNozzleIndex] = useState(1);
  const [armed, setArmed] = useState(false);
  const [recoil, setRecoil] = useState(0); // 0..1 trigger & needle kick
  const [cursor, setCursor] = useState<{ clientX: number; clientY: number; tableAt: Vec2 } | null>(null);

  const hostRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const springRef = useRef({ pos: 0, vel: 0 });
  const shotCounter = useRef(0);

  const nozzle = NOZZLES[nozzleIndex];

  const stopLoop = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const kickTrigger = useCallback(() => {
    if (reducedMotion || !active) return;
    springRef.current.pos = 1;
    springRef.current.vel = -2;
    setRecoil(1);

    if (rafRef.current !== null) return;
    let last = performance.now();
    const step = (now: number) => {
      const dt = Math.min(0.032, Math.max(0.001, (now - last) / 1000));
      last = now;
      const s = springRef.current;
      const acc = -360 * s.pos - 24 * s.vel;
      s.vel += acc * dt;
      s.pos += s.vel * dt;
      const clamped = Math.max(0, Math.min(1.2, s.pos));
      setRecoil(clamped);
      if (Math.abs(s.pos) < 0.004 && Math.abs(s.vel) < 0.02) {
        s.pos = 0;
        s.vel = 0;
        setRecoil(0);
        rafRef.current = null;
        return;
      }
      rafRef.current = requestAnimationFrame(step);
    };
    rafRef.current = requestAnimationFrame(step);
  }, [active, reducedMotion]);

  useEffect(() => {
    if (!active || reducedMotion) stopLoop();
    return stopLoop;
  }, [active, reducedMotion, stopLoop]);

  /** Convert screen coordinates to table millimetres using the table snapshot. */
  const clientToTableMm = useCallback(
    (clientX: number, clientY: number): Vec2 => {
      const snap = table.snapshot();
      const el = hostRef.current;
      const self = snap.objects.find((o) => o.kind === 'paintgun');
      if (self && el) {
        const box = el.getBoundingClientRect();
        if (box.width > 1 && box.height > 1) {
          const sx = box.width / self.rect.w;
          const sy = box.height / self.rect.h;
          return {
            x: Math.round((self.rect.x + (clientX - box.left) / sx) * 10) / 10,
            y: Math.round((self.rect.y + (clientY - box.top) / sy) * 10) / 10,
          };
        }
      }
      const vw = Math.max(1, window.innerWidth);
      const vh = Math.max(1, window.innerHeight);
      return {
        x: Math.round((snap.view.x + (clientX / vw) * snap.view.w) * 10) / 10,
        y: Math.round((snap.view.y + (clientY / vh) * snap.view.h) * 10) / 10,
      };
    },
    [table],
  );

  const shoot = useCallback(
    (at: Vec2) => {
      shotCounter.current += 1;
      // Subtle ±12% organic radius variation deterministic per shot count.
      const jitter = 0.9 + ((shotCounter.current * 37) % 23) / 100;
      const r = Math.round(nozzle.r * jitter * 10) / 10;
      table.splat(at, ink, r);
      kickTrigger();
    },
    [ink, kickTrigger, nozzle.r, table],
  );

  /** Fire a burst immediately ahead of the nozzle (for keyboard / quick test). */
  const shootAhead = useCallback(() => {
    const snap = table.snapshot();
    const self = snap.objects.find((o) => o.kind === 'paintgun');
    const n = shotCounter.current;
    const spreadX = -22 - ((n * 19) % 28);
    const spreadY = 18 + (((n * 29) % 30) - 15);
    if (self) {
      shoot({ x: Math.round((self.rect.x + spreadX) * 10) / 10, y: Math.round((self.rect.y + spreadY) * 10) / 10 });
    } else {
      const cx = snap.view.x + snap.view.w * (0.28 + ((n * 17) % 44) / 100);
      const cy = snap.view.y + snap.view.h * (0.25 + ((n * 31) % 48) / 100);
      shoot({ x: Math.round(cx * 10) / 10, y: Math.round(cy * 10) / 10 });
    }
  }, [shoot, table]);

  const isArmed = active && armed;

  // Global aiming & shooting listeners while armed.
  useEffect(() => {
    if (!isArmed) return undefined;

    const onMove = (ev: PointerEvent) => {
      setCursor({
        clientX: ev.clientX,
        clientY: ev.clientY,
        tableAt: clientToTableMm(ev.clientX, ev.clientY),
      });
    };

    const onDown = (ev: PointerEvent) => {
      if (ev.button === 2) {
        ev.preventDefault();
        setArmed(false);
        return;
      }
      if (ev.button !== 0) return;
      const target = ev.target instanceof Element ? ev.target : null;
      // Do not shoot when interacting with lab controls or the gun's own buttons.
      if (target?.closest('[data-paintgun-ui], header, button, input, select')) return;
      ev.preventDefault();
      ev.stopPropagation();
      const at = clientToTableMm(ev.clientX, ev.clientY);
      setCursor({ clientX: ev.clientX, clientY: ev.clientY, tableAt: at });
      shoot(at);
    };

    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        ev.preventDefault();
        setArmed(false);
      } else if (ev.key === '1') {
        setInk('navy');
      } else if (ev.key === '2') {
        setInk('blue');
      } else if (ev.key === '3') {
        setInk('lime');
      } else if (ev.key === '[' || ev.key === ']') {
        const step = ev.key === ']' ? 1 : -1;
        setNozzleIndex((i) => (i + step + NOZZLES.length) % NOZZLES.length);
      }
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerdown', onDown, true);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('keydown', onKey);
    };
  }, [clientToTableMm, isArmed, shoot]);

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      if (event.key === '1') { setInk('navy'); return; }
      if (event.key === '2') { setInk('blue'); return; }
      if (event.key === '3') { setInk('lime'); return; }
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        const idx = INKS.findIndex((c) => c.id === ink);
        const dir = event.key === 'ArrowRight' ? 1 : -1;
        setInk(INKS[(idx + dir + INKS.length) % INKS.length].id);
        return;
      }
      if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
        event.preventDefault();
        const dir = event.key === 'ArrowUp' ? 1 : -1;
        setNozzleIndex((i) => (i + dir + NOZZLES.length) % NOZZLES.length);
        return;
      }
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        if (!armed) {
          setArmed(true);
          shootAhead();
        } else if (cursor) {
          shoot(cursor.tableAt);
        } else {
          shootAhead();
        }
      } else if (event.key === 'Escape' && armed) {
        event.preventDefault();
        setArmed(false);
      }
    },
    [armed, cursor, ink, shoot, shootAhead],
  );

  const inkHex = INK[ink];
  const reticleInk = ink === 'lime' ? TINT.blueSoft : inkHex;
  const triggerPull = recoil * 2.4;

  const ariaLabel = tx(
    {
      es: `Aerógrafo de tintas, tinta ${INKS.find((i) => i.id === ink)?.label.es}, boquilla ${nozzle.id} (${nozzle.r} mm). ${armed ? 'Apuntando: pulsa en la mesa o Enter para disparar, Escape para soltar.' : 'Pulsa para apuntar y disparar.'}`,
      en: `Spot-ink airbrush, ${INKS.find((i) => i.id === ink)?.label.en} ink, nozzle ${nozzle.id} (${nozzle.r} mm). ${armed ? 'Aiming: click table or press Enter to spray, Escape to disarm.' : 'Press to aim and spray.'}`,
    },
    lang,
  );

  const reticle = isArmed && cursor && typeof document !== 'undefined'
    ? createPortal(
      <div
        aria-hidden="true"
        style={{
          position: 'fixed',
          left: cursor.clientX,
          top: cursor.clientY,
          transform: 'translate(-50%, -50%)',
          pointerEvents: 'none',
          zIndex: 9999,
        }}
      >
        {(() => {
          const rPx = Math.max(12, Math.min(84, nozzle.r * Math.max(1.2, pxPerMm)));
          const box = rPx * 2 + 28;
          const cx = box / 2;
          return (
            <div style={{ position: 'relative', width: box, height: box }}>
              <svg width={box} height={box} viewBox={`0 0 ${box} ${box}`} style={{ display: 'block', overflow: 'visible' }}>
                <circle
                  cx={cx}
                  cy={cx}
                  r={rPx}
                  fill={reticleInk}
                  fillOpacity={0.14}
                  stroke={isUv ? TINT.blueSoft : INK.navy}
                  strokeWidth={1.1}
                  strokeDasharray="4 3"
                />
                <circle cx={cx} cy={cx} r={3} fill={reticleInk} stroke={PAPER} strokeWidth={1} />
                <path
                  d={`M${cx - rPx - 8} ${cx} H${cx - rPx + 4} M${cx + rPx - 4} ${cx} H${cx + rPx + 8} M${cx} ${cx - rPx - 8} V${cx - rPx + 4} M${cx} ${cx + rPx - 4} V${cx + rPx + 8}`}
                  stroke={isUv ? TINT.blueSoft : INK.navy}
                  strokeWidth={1.1}
                />
              </svg>
              <div
                style={{
                  position: 'absolute',
                  left: cx + rPx + 6,
                  top: cx - 10,
                  padding: '2px 6px',
                  background: isUv ? INK.navy : PAPER,
                  color: isUv ? TINT.blueSoft : INK.navy,
                  border: `1px solid ${isUv ? TINT.blueSoft : INK.navy}`,
                  borderRadius: 2,
                  fontFamily: FONT.code,
                  fontSize: 10,
                  lineHeight: 1.3,
                  whiteSpace: 'nowrap',
                }}
              >
                {ink.toUpperCase()} · {Math.round(cursor.tableAt.x)},{Math.round(cursor.tableAt.y)} mm
              </div>
            </div>
          );
        })()}
      </div>,
      document.body,
    )
    : null;

  return (
    <>
      <div
        ref={hostRef}
        data-paintgun-ui="true"
        role="application"
        tabIndex={0}
        aria-label={ariaLabel}
        onKeyDown={handleKeyDown}
        style={{
          position: 'relative',
          width: W * MM,
          height: H * MM,
          userSelect: 'none',
          filter: BODY_SHADOW_FILTER,
        }}
      >
        <svg
          viewBox={`0 0 ${W} ${H}`}
          width={W * MM}
          height={H * MM}
          style={{ display: 'block', overflow: 'visible' }}
        >
          {/* ---- Top-down precision gravity-feed airbrush (centreline y = 18 mm) ---- */}
          <g data-exhibit-target="Airbrush trigger"
            onPointerDown={(e) => {
              if (e.button !== 0) return;
              e.stopPropagation();
              hostRef.current?.focus();
              setArmed((v) => !v);
            }}
            style={{ cursor: 'pointer' }}
          >
            {/* Active mist cone flash from nozzle tip during recoil */}
            {recoil > 0.05 && (
              <path
                d={`M0,18 L${-12 * recoil},${18 - 6 * recoil} L${-12 * recoil},${18 + 6 * recoil} Z`}
                fill={reticleInk}
                fillOpacity={0.35 * Math.min(1, recoil)}
              />
            )}

            {/* Exposed stainless steel needle tip */}
            <line
              x1={0.3 + triggerPull * 0.6}
              y1={18}
              x2={7.5}
              y2={18}
              stroke={INK.navy}
              strokeWidth={0.45}
              strokeLinecap="round"
            />

            {/* Slotted needle crown & air cap (x = 4..16) */}
            <path
              d="M4.5,15.8 L15.5,14.2 L15.5,21.8 L4.5,20.2 Z"
              fill={TINT.paperSoft}
              stroke={INK.navy}
              strokeWidth={0.25}
            />
            <line x1={6.8} y1={15.5} x2={6.8} y2={20.5} stroke={INK.navy} strokeWidth={0.25} />
            <line x1={11.2} y1={14.9} x2={11.2} y2={21.1} stroke={INK.navy} strokeWidth={0.25} />
            {/* Crown vent notches */}
            <rect x={4.8} y={17.1} width={2.4} height={1.8} fill={INK.navy} />

            {/* Tapered forward barrel with machined ring collar (x = 15.5..43) */}
            <path
              d="M15.5,14.2 L43,12.1 L43,23.9 L15.5,21.8 Z"
              fill={PAPER}
              stroke={INK.navy}
              strokeWidth={0.25}
            />
            {/* Top-left specular highlight band & underside shading */}
            <path d="M16,14.7 L42.5,12.8 L42.5,15.2 L16,16.4 Z" fill={TINT.selectedSoft} />
            <path d="M16,19.8 L42.5,20.8 L42.5,23.5 L16,21.5 Z" fill={TINT.paperSoft} />
            {/* Knurled air-valve ring at x = 28..33 */}
            <rect x={27.5} y={12.9} width={5.5} height={10.2} fill={INK.navy} stroke={INK.navy} strokeWidth={0.25} />
            {[14.2, 15.7, 17.2, 18.7, 20.2, 21.7].map((yy) => (
              <line key={yy} x1={28.2} y1={yy} x2={32.3} y2={yy} stroke={PAPER} strokeWidth={0.2} strokeOpacity={0.55} />
            ))}
            {/* Accent datum ring in ultramarine (or lime when armed) */}
            <rect x={39.2} y={12.3} width={2.2} height={11.4} fill={isArmed ? TINT.blueSoft : INK.blue} stroke={INK.navy} strokeWidth={0.2} />

            {/* Central body block (x = 43..92, height 13 mm) */}
            <rect
              x={43}
              y={11.5}
              width={49}
              height={13}
              rx={1.2}
              fill={PAPER}
              stroke={INK.navy}
              strokeWidth={0.25}
            />
            <rect x={43.2} y={20.5} width={48.6} height={3.8} rx={0.6} fill={TINT.paperSoft} />

            {/* Top-mounted circular gravity ink cup at (54, 18), Ø 21 mm */}
            <circle cx={54} cy={18} r={10.5} fill={PAPER} stroke={INK.navy} strokeWidth={0.28} />
            <circle cx={54} cy={18} r={8.9} fill={TINT.paperSoft} stroke={INK.navy} strokeWidth={0.25} />
            {/* Live spot ink meniscus */}
            <circle cx={54} cy={18} r={7.3} fill={inkHex} stroke={INK.navy} strokeWidth={0.25} />
            {/* Meniscus specular crescent (top-left light) */}
            <path
              d="M49.2,14.8 A6.2,6.2 0 0 1 56.6,12.4"
              fill="none"
              stroke={ink === 'lime' ? PAPER : TINT.paperSoft}
              strokeWidth={0.75}
              strokeLinecap="round"
              strokeOpacity={0.75}
            />
            {/* Gravity feed bore dot */}
            <circle cx={54} cy={18} r={1.3} fill={ink === 'navy' ? TINT.blueSoft : INK.navy} fillOpacity={0.55} />

            {/* Dual-action concave finger trigger lever (slides back on recoil) */}
            <rect x={68.5} y={14.1} width={15} height={7.8} rx={1.1} fill={TINT.paperSoft} stroke={INK.navy} strokeWidth={0.25} />
            <g transform={`translate(${triggerPull} 0)`}>
              <rect
                x={71.5}
                y={13.2}
                width={9.2}
                height={9.6}
                rx={1.8}
                fill={isArmed ? TINT.blueSoft : INK.navy}
                stroke={INK.navy}
                strokeWidth={0.25}
              />
              {/* Concave tactile serrations on trigger */}
              {[73.6, 75.3, 77.0, 78.7].map((xx) => (
                <line
                  key={xx}
                  x1={xx}
                  y1={14.6}
                  x2={xx}
                  y2={21.4}
                  stroke={isArmed ? INK.navy : PAPER}
                  strokeWidth={0.25}
                  strokeOpacity={0.7}
                />
              ))}
            </g>

            {/* Cutaway anodized navy rear handle (x = 92..135) */}
            <path
              d="M92,11.5 L133.5,12.5 Q135.5,12.6 135.5,14.4 L135.5,21.6 Q135.5,23.4 133.5,23.5 L92,24.5 Z"
              fill={INK.navy}
              stroke={INK.navy}
              strokeWidth={0.25}
            />
            {/* Milled cutaway window revealing internal needle rod & tension spring */}
            <rect
              x={97}
              y={14.6}
              width={25}
              height={6.8}
              rx={2.8}
              fill={PAPER}
              stroke={TINT.blueSoft}
              strokeWidth={0.25}
            />
            {/* Tension spring coils inside window */}
            <path
              d="M98.5,18 L100,16 L101.8,20 L103.6,16 L105.4,20 L107.2,16 L109,20 L110.5,18"
              fill="none"
              stroke={TINT.muted}
              strokeWidth={0.35}
            />
            {/* Needle rod + chuck nut sliding with recoil */}
            <line x1={97.5} y1={18} x2={121.5} y2={18} stroke={INK.navy} strokeWidth={0.65} />
            <rect x={111.5 + triggerPull} y={15.8} width={5.2} height={4.4} rx={0.4} fill={INK.blue} stroke={INK.navy} strokeWidth={0.25} />

            {/* Handle serial engraving & machined grip flutes */}
            {[124, 126.2, 128.4, 130.6].map((xx) => (
              <line key={xx} x1={xx} y1={13.5} x2={xx} y2={15.2} stroke={PAPER} strokeWidth={0.25} strokeOpacity={0.35} />
            ))}
            {[124, 126.2, 128.4, 130.6].map((xx) => (
              <line key={`b-${xx}`} x1={xx} y1={20.8} x2={xx} y2={22.5} stroke={PAPER} strokeWidth={0.25} strokeOpacity={0.35} />
            ))}
            <text
              x={128.5}
              y={19.4}
              textAnchor="middle"
              fontFamily={FONT.code}
              fontSize={pt(6.5)}
              fill={isUv ? TINT.blueSoft : TINT.blueSoft}
            >
              02
            </text>
          </g>

          {/* Rear spray-aperture preset dial (x = 135.5..146) — clickable */}
          <g data-exhibit-target="Rear nozzle dial"
            onPointerDown={(e) => {
              if (e.button !== 0) return;
              e.stopPropagation();
              hostRef.current?.focus();
              setNozzleIndex((i) => (i + 1) % NOZZLES.length);
            }}
            style={{ cursor: 'pointer' }}
          >
            <rect
              x={135.5}
              y={13.5}
              width={9.8}
              height={9}
              rx={1.1}
              fill={PAPER}
              stroke={INK.navy}
              strokeWidth={0.25}
            />
            {[14.9, 16.5, 18.0, 19.5, 21.1].map((yy) => (
              <line key={yy} x1={137} y1={yy} x2={141.2} y2={yy} stroke={INK.navy} strokeWidth={0.25} />
            ))}
            <text
              x={143.1}
              y={19.2}
              textAnchor="middle"
              fontFamily={FONT.code}
              fontSize={pt(6.5)}
              fontWeight={600}
              fill={INK.blue}
            >
              {nozzle.id}
            </text>
          </g>

          {/* Pressed-metal accessory channel under the airbrush. */}
          <rect x={24} y={32.5} width={121.875} height={15.375} rx={2} fill={TINT.paperSoft} stroke={INK.navy} strokeWidth={0.25} />
          <path d="M87 34.5 V46" stroke={TINT.fieldLine} strokeWidth={0.25} />
          {INKS.map((item, idx) => {
            const cx = 34 + idx * 20;
            const cy = 40.5;
            const selected = item.id === ink;
            return (
              <g
                key={item.id}
                data-exhibit-target={tx(item.label, lang)}
                onPointerDown={(e) => {
                  if (e.button !== 0) return;
                  e.stopPropagation();
                  hostRef.current?.focus();
                  setInk(item.id);
                }}
                style={{ cursor: 'pointer' }}
              >
                {/* Selection ring */}
                {selected && (
                  <circle
                    cx={cx}
                    cy={cy}
                    r={6.4}
                    fill="none"
                    stroke={isUv ? TINT.blueSoft : INK.blue}
                    strokeWidth={0.45}
                  />
                )}
                {/* Cylindrical vial cap */}
                <circle
                  cx={cx}
                  cy={cy}
                  r={5.1}
                  fill={PAPER}
                  stroke={INK.navy}
                  strokeWidth={0.25}
                />
                <circle
                  cx={cx}
                  cy={cy}
                  r={3.5}
                  fill={item.id === 'lime' ? TINT.paperSoft : INK[item.id]}
                  stroke={INK.navy}
                  strokeWidth={0.2}
                />
                <text
                  x={cx}
                  y={cy + 1.15}
                  textAnchor="middle"
                  fontFamily={FONT.code}
                  fontSize={pt(6.5)}
                  fontWeight={600}
                  fill={item.id === 'lime' ? INK.navy : PAPER}
                >
                  {item.code}
                </text>
              </g>
            );
          })}

          {/* Compact tactile action pills: AIM toggle & Nozzle radius readout */}
          <g data-exhibit-target="Aim"
            onPointerDown={(e) => {
              if (e.button !== 0) return;
              e.stopPropagation();
              hostRef.current?.focus();
              setArmed((v) => !v);
            }}
            style={{ cursor: 'pointer' }}
          >
            <rect
              x={92}
              y={35.8}
              width={26}
              height={9.4}
              rx={1.1}
              fill={isArmed ? TINT.selectedSoft : PAPER}
              stroke={INK.navy}
              strokeWidth={0.25}
            />
            <circle
              cx={96.2}
              cy={40.5}
              r={1.3}
              fill={isArmed ? INK.navy : INK.blue}
            />
            <text
              x={107.2}
              y={41.8}
              textAnchor="middle"
              fontFamily={FONT.code}
              fontSize={pt(6.5)}
              fontWeight={500}
              fill={isArmed ? INK.navy : INK.navy}
            >
              {isArmed ? tx({ es: 'ACTIVO', en: 'ARMED' }, lang) : tx({ es: 'APUNTAR', en: 'AIM' }, lang)}
            </text>
          </g>

          <g data-exhibit-target="Nozzle size"
            onPointerDown={(e) => {
              if (e.button !== 0) return;
              e.stopPropagation();
              hostRef.current?.focus();
              setNozzleIndex((i) => (i + 1) % NOZZLES.length);
            }}
            style={{ cursor: 'pointer' }}
          >
            <rect
              x={121}
              y={35.8}
              width={24}
              height={9.4}
              rx={1.1}
              fill={TINT.paperSoft}
              stroke={INK.navy}
              strokeWidth={0.25}
            />
            <text
              x={133}
              y={41.8}
              textAnchor="middle"
              fontFamily={FONT.code}
              fontSize={pt(6.5)}
              fill={INK.navy}
            >
              {nozzle.id} · R {nozzle.r.toFixed(0)}
            </text>
          </g>
        </svg>
      </div>
      {reticle}
    </>
  );
}
