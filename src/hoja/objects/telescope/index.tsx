// Three-draw naval/astronomical spyglass (160 × 32 mm, real size) rendered in
// the sheet's three inks. Clicking extends the draw tubes on a damped spring
// and opens a circular eyepiece showing the real live sky above Málaga
// (36°43'N, 04°25'W) computed from Hipparcos J2000 positions, GMST/LMST and an
// mean equator-of-date to horizontal conversion.

import '../kit/object-style.css';
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { tx } from '../../i18n';
import { FONT, INK, MM, PAPER, TINT, pt } from '../../tokens';
import { BODY_SHADOW_FILTER, TABLE_SHADOW } from '../kit/shadow';
import { canvasPainted } from '../kit/canvasPaint';
import type { ObjectProps } from '../types';
import { CONSTELLATIONS, STARS, type Star } from './catalogue';
import {
  MALAGA,
  equatorialToHorizontal,
  formatSiderealTime,
  julianDate,
  lstDegrees,
  normDeg,
  projectSkyPoint,
  precessJ2000,
  saturnEquatorial,
} from './sky';

const W = 160;
const H = 32;
const OCULAR_PX = 368;
const OCULAR_PRINT = 12;
const OCULAR_WIDTH = 'min(368px, calc(100vw - 56px), calc(100dvh - 170px))';

type ViewMode = 'zenith' | 'slew';

export default function Telescope({ lang, active, reducedMotion, table, pxPerMm }: ObjectProps) {
  const subscribeLight = useCallback(
    (onChange: () => void) => table.on('light', onChange),
    [table],
  );
  const light = useSyncExternalStore(subscribeLight, () => table.light);
  const isUv = light === 'uv';

  const [open, setOpen] = useState(false);
  const [ext, setExt] = useState(0); // 0..1 spring extension of draw tubes
  const [mode, setMode] = useState<ViewMode>('zenith');
  const [aim, setAim] = useState({ alt: 46, az: 180 });
  const [hourOffset, setHourOffset] = useState(0);
  const [tick, setTick] = useState(() => Date.now());
  const [selectedStar, setSelectedStar] = useState<string | null>(null);

  const springRef = useRef({ pos: 0, vel: 0, target: 0 });
  const rafRef = useRef<number | null>(null);
  const tubeRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dragRef = useRef<{ active: boolean; x: number; y: number; alt: number; az: number }>({
    active: false, x: 0, y: 0, alt: 46, az: 180,
  });

  const isOpen = active && open;

  // Spring animate draw-tube extension when opened/closed (stops cleanly when settled).
  useEffect(() => {
    const target = isOpen ? 1 : 0;
    springRef.current.target = target;
    if (reducedMotion || !active) {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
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
      const acc = 220 * (s.target - s.pos) - 24 * s.vel;
      s.vel += acc * dt;
      s.pos += s.vel * dt;
      setExt(Math.max(0, Math.min(1.06, s.pos)));
      if (Math.abs(s.target - s.pos) < 0.002 && Math.abs(s.vel) < 0.01) {
        s.pos = s.target;
        s.vel = 0;
        setExt(s.target);
        rafRef.current = null;
        return;
      }
      rafRef.current = requestAnimationFrame(step);
    };
    rafRef.current = requestAnimationFrame(step);
  }, [active, isOpen, reducedMotion]);

  useEffect(() => () => {
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
  }, []);

  // Update live sky clock once per second only while eyepiece is open and active.
  useEffect(() => {
    if (!isOpen) return undefined;
    const id = window.setInterval(() => setTick(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    closeRef.current?.focus();
    const tube = tubeRef.current;
    return () => tube?.focus({ preventScroll: true });
  }, [isOpen]);

  // Keyboard controls while eyepiece is open.
  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        ev.preventDefault();
        setOpen(false);
      } else if (ev.key === 'z' || ev.key === 'Z') {
        setMode((m) => (m === 'zenith' ? 'slew' : 'zenith'));
      } else if (ev.key === 'ArrowLeft') {
        ev.preventDefault();
        setMode('slew');
        setAim((a) => ({ ...a, az: normDeg(a.az - 8) }));
      } else if (ev.key === 'ArrowRight') {
        ev.preventDefault();
        setMode('slew');
        setAim((a) => ({ ...a, az: normDeg(a.az + 8) }));
      } else if (ev.key === 'ArrowUp') {
        ev.preventDefault();
        setMode('slew');
        setAim((a) => ({ ...a, alt: Math.min(88, a.alt + 6) }));
      } else if (ev.key === 'ArrowDown') {
        ev.preventDefault();
        setMode('slew');
        setAim((a) => ({ ...a, alt: Math.max(12, a.alt - 6) }));
      } else if (ev.key === '+' || ev.key === '=') {
        setHourOffset((h) => h + 1);
      } else if (ev.key === '-') {
        setHourOffset((h) => h - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen]);

  const obsDate = useMemo(() => new Date(tick + hourOffset * 3_600_000), [hourOffset, tick]);
  const jd = useMemo(() => julianDate(obsDate), [obsDate]);
  const lst = useMemo(() => lstDegrees(jd, MALAGA.lonDeg), [jd]);

  const centerAlt = mode === 'zenith' ? 90 : aim.alt;
  const centerAz = mode === 'zenith' ? 180 : aim.az;
  const fovDeg = mode === 'zenith' ? 180 : 68;

  // Precompute all star horizontal + projected positions for this instant.
  const skyData = useMemo(() => {
    const starMap = new Map<string, { star: Star; altDeg: number; azDeg: number; x: number; y: number; inFov: boolean }>();
    const list: Array<{ star: Star; altDeg: number; azDeg: number; x: number; y: number; inFov: boolean }> = [];
    for (const star of STARS) {
      const mean = precessJ2000(star.ra, star.dec, jd);
      const hz = equatorialToHorizontal(mean.raHours, mean.decDeg, lst);
      const pr = projectSkyPoint(hz.altDeg, hz.azDeg, centerAlt, centerAz, fovDeg);
      const entry = { star, ...hz, x: pr.x, y: pr.y, inFov: pr.inFov && hz.altDeg > 0 };
      starMap.set(star.id, entry);
      list.push(entry);
    }

    const satEq = saturnEquatorial(jd);
    const satMean = precessJ2000(satEq.raHours, satEq.decDeg, jd);
    const satHz = equatorialToHorizontal(satMean.raHours, satMean.decDeg, lst);
    const satPr = projectSkyPoint(satHz.altDeg, satHz.azDeg, centerAlt, centerAz, fovDeg);

    // Closest bright star to the centre reticle.
    let nearest = list[0];
    let bestD = Infinity;
    for (const item of list) {
      if (!item.inFov) continue;
      const d = Math.hypot(item.x, item.y);
      if (d < bestD) { bestD = d; nearest = item; }
    }

    return {
      starMap,
      list,
      saturn: { ...satHz, x: satPr.x, y: satPr.y, inFov: satPr.inFov && satHz.altDeg > 0 },
      nearest: bestD < 0.9 ? nearest : null,
      visibleCount: list.filter((s) => s.altDeg > 0).length,
    };
  }, [centerAlt, centerAz, fovDeg, jd, lst]);

  // Draw the high-DPI ink star chart into the circular eyepiece canvas.
  useEffect(() => {
    if (!isOpen) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    // Ink is drawn at the density it is seen at, so a close-up stays sharp.
    const dpr = Math.min(6, (window.devicePixelRatio || 1) * Math.max(1, pxPerMm / MM));
    const px = Math.round(OCULAR_PX * dpr);
    if (canvas.width !== px || canvas.height !== px) {
      canvas.width = px;
      canvas.height = px;
    }

    canvas.dataset.exhibitCanvasFont = String(OCULAR_PRINT * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const R = OCULAR_PX / 2;
    const cx = R;
    const cy = R;
    const chartR = R - 20;

    // Palette strictly from tokens.ts: daylight = engraved white-paper chart; UV = luminous navy sky.
    const bg = isUv ? INK.navy : PAPER;
    const gridInk = isUv ? TINT.blueSoft : TINT.line;
    const axisInk = isUv ? INK.blue : TINT.fieldLine;
    const conInk = isUv ? TINT.blueSoft : INK.blue;
    const starInk = isUv ? PAPER : INK.navy;
    const labelInk = isUv ? TINT.blueSoft : TINT.muted;

    ctx.clearRect(0, 0, OCULAR_PX, OCULAR_PX);

    // Circular ocular field clip.
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, chartR, 0, Math.PI * 2);
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.clip();

    // ---- Altitude circles (0°, 30°, 60°) & azimuth spokes ----
    ctx.lineWidth = 0.8;
    ctx.strokeStyle = gridInk;
    ctx.globalAlpha = isUv ? 0.28 : 0.85;
    for (const altDeg of [0, 30, 60]) {
      ctx.beginPath();
      let started = false;
      for (let az = 0; az <= 360; az += 4) {
        const p = projectSkyPoint(altDeg, az, centerAlt, centerAz, fovDeg);
        const sx = cx + p.x * chartR;
        const sy = cy + p.y * chartR;
        if (p.sepDeg > fovDeg * 0.65) { started = false; continue; }
        if (!started) { ctx.moveTo(sx, sy); started = true; } else ctx.lineTo(sx, sy);
      }
      ctx.stroke();
    }

    for (let az = 0; az < 360; az += 45) {
      ctx.beginPath();
      let started = false;
      for (let alt = 0; alt <= 90; alt += 3) {
        const p = projectSkyPoint(alt, az, centerAlt, centerAz, fovDeg);
        const sx = cx + p.x * chartR;
        const sy = cy + p.y * chartR;
        if (p.sepDeg > fovDeg * 0.65) { started = false; continue; }
        if (!started) { ctx.moveTo(sx, sy); started = true; } else ctx.lineTo(sx, sy);
      }
      ctx.stroke();
    }

    // ---- Ecliptic (dashed hairline) ----
    ctx.save();
    ctx.setLineDash([3, 3]);
    ctx.strokeStyle = axisInk;
    ctx.globalAlpha = isUv ? 0.5 : 0.7;
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    let eclStarted = false;
    const eps = 23.439 * (Math.PI / 180);
    for (let lon = 0; lon <= 360; lon += 4) {
      const lRad = lon * (Math.PI / 180);
      const raRad = Math.atan2(Math.sin(lRad) * Math.cos(eps), Math.cos(lRad));
      const decDeg = Math.asin(Math.sin(lRad) * Math.sin(eps)) * (180 / Math.PI);
      const raHours = ((raRad * 180) / Math.PI + 360) % 360 / 15;
      const mean = precessJ2000(raHours, decDeg, jd);
      const hz = equatorialToHorizontal(mean.raHours, mean.decDeg, lst);
      if (hz.altDeg <= 0) { eclStarted = false; continue; }
      const p = projectSkyPoint(hz.altDeg, hz.azDeg, centerAlt, centerAz, fovDeg);
      if (p.sepDeg > fovDeg * 0.65) { eclStarted = false; continue; }
      const sx = cx + p.x * chartR;
      const sy = cy + p.y * chartR;
      if (!eclStarted) { ctx.moveTo(sx, sy); eclStarted = true; } else ctx.lineTo(sx, sy);
    }
    ctx.stroke();
    ctx.restore();

    // ---- Constellation stick-figures ----
    ctx.globalAlpha = isUv ? 0.72 : 0.42;
    ctx.strokeStyle = conInk;
    ctx.lineWidth = isUv ? 1.05 : 0.95;
    for (const con of CONSTELLATIONS) {
      ctx.beginPath();
      for (const [idA, idB] of con.lines) {
        const a = skyData.starMap.get(idA);
        const b = skyData.starMap.get(idB);
        if (!a || !b || (a.altDeg <= 0 && b.altDeg <= 0)) continue;
        if (!a.inFov && !b.inFov) continue;
        ctx.moveTo(cx + a.x * chartR, cy + a.y * chartR);
        ctx.lineTo(cx + b.x * chartR, cy + b.y * chartR);
      }
      ctx.stroke();
    }

    // ---- Stars scaled by visual magnitude (with collision-free label placement) ----
    ctx.globalAlpha = 1;
    const focusId = selectedStar ?? skyData.nearest?.star.id ?? null;

    // Sort stars so focused star and brightest stars claim label space first.
    const ordered = [...skyData.list].sort((a, b) => {
      if (a.star.id === focusId) return -1;
      if (b.star.id === focusId) return 1;
      if (a.star.id === 'polaris') return -1;
      if (b.star.id === 'polaris') return 1;
      return a.star.mag - b.star.mag;
    });
    const labelBoxes: Array<{ x0: number; y0: number; x1: number; y1: number }> = [];
    const labelRadius = R - 18;
    function drawLabel(context: CanvasRenderingContext2D, text: string, sx: number, sy: number, gap: number) {
      const width = context.measureText(text).width;
      for (const [dx, dy] of [[gap, 3], [-gap - width, 3], [-width / 2, -gap], [-width / 2, gap + OCULAR_PRINT]]) {
        const x = sx + dx;
        const y = sy + dy;
        const box = { x0: x - 1, y0: y - OCULAR_PRINT, x1: x + width + 2, y1: y + 2 };
        const outside = [box.x0, box.x1].some((left) =>
          [box.y0, box.y1].some((top) => Math.hypot(left - cx, top - cy) > labelRadius));
        const overlaps = labelBoxes.some((b) =>
          !(box.x1 < b.x0 || box.x0 > b.x1 || box.y1 < b.y0 || box.y0 > b.y1));
        if (outside || overlaps) continue;
        labelBoxes.push(box);
        context.textAlign = 'left';
        context.fillText(text, x, y);
        return;
      }
    }

    for (const entry of ordered) {
      if (!entry.inFov) continue;
      const sx = cx + entry.x * chartR;
      const sy = cy + entry.y * chartR;
      const mag = entry.star.mag;
      // Pogson-inspired radius mapping: Sirius (-1.46) ~ 4.4px, mag 1 ~ 2.9px, mag 4 ~ 1.1px.
      const r = Math.max(1.0, Math.min(4.6, 3.3 - mag * 0.58));

      // Diffraction hairline cross for 1st-magnitude stars (mag < 0.9).
      if (mag < 0.9) {
        ctx.strokeStyle = isUv ? TINT.blueSoft : INK.blue;
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        const sp = r * 2.4;
        ctx.moveTo(sx - sp, sy);
        ctx.lineTo(sx + sp, sy);
        ctx.moveTo(sx, sy - sp);
        ctx.lineTo(sx, sy + sp);
        ctx.stroke();
      }

      // Highlight ring on Polaris or selected star.
      if (entry.star.id === focusId) {
        ctx.beginPath();
        ctx.arc(sx, sy, r + 4.5, 0, Math.PI * 2);
        ctx.strokeStyle = isUv ? INK.lime : INK.blue;
        ctx.lineWidth = 0.25 * MM;
        ctx.stroke();
      }

      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fillStyle = entry.star.id === 'polaris' ? (isUv ? TINT.blueSoft : INK.blue) : starInk;
      ctx.fill();

      // Label brightest stars & Polaris without overlapping already-placed labels.
      const showLabel = mag <= (mode === 'slew' ? 2.3 : 1.4)
        || entry.star.id === 'polaris'
        || entry.star.id === focusId;
      if (showLabel) {
        ctx.font = `500 ${OCULAR_PRINT}px ${FONT.code}`;
        ctx.fillStyle = entry.star.id === focusId ? (isUv ? PAPER : INK.navy) : labelInk;
        const gap = entry.star.id === focusId
          ? r + 7
          : mag < 0.9
            ? Math.max(r * 2.4 + 2, r + 4.5)
            : r + 4;
        drawLabel(ctx, entry.star.name, sx, sy, gap);
      }
    }

    // ---- Saturn (live Keplerian position, ink rings) ----
    if (skyData.saturn.inFov) {
      const sx = cx + skyData.saturn.x * chartR;
      const sy = cy + skyData.saturn.y * chartR;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(-0.32);
      ctx.strokeStyle = isUv ? TINT.blueSoft : INK.blue;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 7.5, 2.5, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 3.1, 0, Math.PI * 2);
      ctx.fillStyle = isUv ? TINT.blueSoft : INK.navy;
      ctx.fill();
      ctx.restore();
      ctx.font = `600 ${OCULAR_PRINT}px ${FONT.code}`;
      ctx.fillStyle = isUv ? TINT.blueSoft : INK.blue;
      drawLabel(ctx, tx({ es: 'Saturno', en: 'Saturn' }, lang), sx, sy, 9);
    }

    // ---- Centre optical reticle (lime accent) ----
    ctx.strokeStyle = isUv ? TINT.blueSoft : INK.navy;
    ctx.globalAlpha = 0.7;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(cx - 12, cy);
    ctx.lineTo(cx - 4, cy);
    ctx.moveTo(cx + 4, cy);
    ctx.lineTo(cx + 12, cy);
    ctx.moveTo(cx, cy - 12);
    ctx.lineTo(cx, cy - 4);
    ctx.moveTo(cx, cy + 4);
    ctx.lineTo(cx, cy + 12);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, 1.4, 0, Math.PI * 2);
    ctx.fillStyle = TINT.blueSoft;
    ctx.fill();

    ctx.restore();

    // ---- Outer engraved azimuth compass ring ----
    ctx.beginPath();
    ctx.arc(cx, cy, chartR, 0, Math.PI * 2);
    ctx.strokeStyle = isUv ? TINT.blueSoft : INK.navy;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, R - 2, 0, Math.PI * 2);
    ctx.strokeStyle = isUv ? TINT.blueSoft : INK.navy;
    ctx.lineWidth = 1;
    ctx.stroke();

    // Degree tick marks around outer ocular bezel.
    for (let deg = 0; deg < 360; deg += 15) {
      const rad = (deg - 90) * (Math.PI / 180);
      const major = deg % 90 === 0;
      const r0 = chartR + 1;
      const r1 = chartR + (major ? 6 : 3.5);
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(rad) * r0, cy + Math.sin(rad) * r0);
      ctx.lineTo(cx + Math.cos(rad) * r1, cy + Math.sin(rad) * r1);
      ctx.strokeStyle = major ? (isUv ? TINT.blueSoft : INK.navy) : gridInk;
      ctx.lineWidth = major ? 1.2 : 0.7;
      ctx.stroke();
    }

    // Cardinal letters on the horizon ring in zenith mode (North top, East left, South bottom, West right).
    if (mode === 'zenith') {
      const cardinals = [
        { label: 'N', x: cx, y: 12 },
        { label: 'S', x: cx, y: OCULAR_PX - 5 },
        { label: 'E', x: 10, y: cy + 3.5 },
        { label: 'W', x: OCULAR_PX - 10, y: cy + 3.5 },
      ];
      ctx.font = `600 ${OCULAR_PRINT}px ${FONT.code}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = isUv ? TINT.blueSoft : INK.navy;
      for (const c of cardinals) ctx.fillText(c.label, c.x, c.y);
    }
    canvasPainted(canvas);
  }, [centerAlt, centerAz, fovDeg, isOpen, isUv, jd, lang, lst, mode, selectedStar, skyData, pxPerMm]);

  const endDrag = useRef<(() => void) | undefined>(undefined);
  useEffect(() => () => endDrag.current?.(), [isOpen]);

  const handleCanvasPointerDown = useCallback(
    (event: React.PointerEvent<HTMLCanvasElement>) => {
      if (!event.isPrimary || event.button !== 0) return;
      endDrag.current?.();
      event.stopPropagation();
      const canvas = canvasRef.current;
      if (!canvas) return;
      const box = canvas.getBoundingClientRect();
      const nx = ((event.clientX - box.left) / box.width - 0.5) * 2;
      const ny = ((event.clientY - box.top) / box.height - 0.5) * 2;
      const startX = event.clientX;
      const startY = event.clientY;
      let moved = false;

      dragRef.current = { active: true, x: startX, y: startY, alt: aim.alt, az: aim.az };
      canvas.setPointerCapture?.(event.pointerId);

      const onMove = (ev: PointerEvent) => {
        if (ev.pointerId !== event.pointerId) return;
        const dx = ev.clientX - startX;
        const dy = ev.clientY - startY;
        if (Math.hypot(dx, dy) > 5) {
          moved = true;
          if (mode === 'zenith') setMode('slew');
          setAim({
            az: normDeg(dragRef.current.az - dx * 0.25),
            alt: Math.max(12, Math.min(88, dragRef.current.alt + dy * 0.22)),
          });
        }
      };

      const finish = () => {
        endDrag.current = undefined;
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
        if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
        dragRef.current.active = false;
      };

      const onUp = (ev: PointerEvent) => {
        if (ev.pointerId !== event.pointerId) return;
        finish();
        if (!moved && ev.type === 'pointerup') {
          // Pick nearest star to click point.
          const chartRatio = (OCULAR_PX / 2 - 20) / (OCULAR_PX / 2);
          const cx = nx / chartRatio;
          const cy = ny / chartRatio;
          let closest: string | null = null;
          let best = 0.14;
          for (const item of skyData.list) {
            if (!item.inFov) continue;
            const d = Math.hypot(item.x - cx, item.y - cy);
            if (d < best) { best = d; closest = item.star.id; }
          }
          setSelectedStar(closest);
        }
      };

      endDrag.current = finish;
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);
    },
    [aim.alt, aim.az, mode, skyData.list],
  );

  const focusedEntry = (selectedStar ? skyData.starMap.get(selectedStar) : null) ?? skyData.nearest;

  // Draw tube mechanical slide (0..1 -> subtle 0..5 mm draw motion inside 160 mm envelope).
  const effectiveExt = reducedMotion || !active ? (isOpen ? 1 : 0) : ext;
  const drawShift = effectiveExt * 4.5;

  const ariaLabel = tx(
    {
      es: isOpen
        ? 'Catalejo astronómico abierto mostrando el cielo real sobre Málaga. Pulsa Escape para cerrar.'
        : 'Catalejo astronómico (160 mm). Pulsa para mirar el cielo real sobre Málaga.',
      en: isOpen
        ? 'Astronomical spyglass eyepiece open, showing the live sky over Málaga. Press Escape to close.'
        : 'Astronomical spyglass (160 mm). Press to view the live sky over Málaga.',
    },
    lang,
  );

  const eyepiece = isOpen && typeof document !== 'undefined'
    ? createPortal(
      <div
        className="hoja-eyepiece" data-exhibit-portal
        data-uv={isUv ? '' : undefined}
        role="dialog"
        aria-modal="false"
        aria-label={tx({ es: 'Ocular · Cielo sobre Málaga', en: 'Eyepiece · Sky over Málaga' }, lang)}
        onPointerDown={(e) => {
          if (e.target === e.currentTarget) setOpen(false);
        }}
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 9998,
          display: 'grid',
          placeItems: 'center',
          background: isUv ? 'rgba(11, 15, 36, 0.72)' : 'rgba(23, 41, 89, 0.24)',
          padding: 16,
        }}
      >
        <div
          style={{
            position: 'relative',
            display: 'grid',
            justifyItems: 'center',
            gap: 10,
            padding: 18,
            background: isUv ? INK.navy : PAPER,
            color: isUv ? TINT.blueSoft : TINT.muted,
            border: `1px solid ${isUv ? TINT.blueSoft : INK.navy}`,
            borderRadius: 6,
            boxShadow: TABLE_SHADOW,
            fontFamily: FONT.code,
          }}
        >
          {/* Header telemetry strip */}
          <div
            style={{
              width: OCULAR_WIDTH,
              display: 'flex',
              alignItems: 'baseline',
              justifyContent: 'space-between',
              fontSize: OCULAR_PRINT,
              flexWrap: 'wrap',
              gap: 4,
              borderBottom: `1px solid ${isUv ? INK.blue : TINT.line}`,
              paddingBottom: 6,
            }}
          >
            <div>
              <strong style={{ fontFamily: FONT.display, fontSize: pt(14) * MM, fontWeight: 600, letterSpacing: '0.02em' }}>
                {tx({ es: 'CIELO SOBRE MÁLAGA', en: 'SKY OVER MÁLAGA' }, lang)}
              </strong>{' '}
              <span style={{ color: isUv ? TINT.blueSoft : TINT.muted }}>{MALAGA.label}</span>
            </div>
            <button
              type="button"
              ref={closeRef}
              onClick={() => setOpen(false)}
              aria-label={tx({ es: 'Cerrar ocular', en: 'Close eyepiece' }, lang)}
              className="hoja-printed-tab"
            >
              × ESC
            </button>
          </div>

          {/* Circular ocular sky chart */}
          <canvas
            ref={canvasRef}
            data-exhibit-target={tx({ es: 'Carta celeste', en: 'Sky chart' }, lang)}
            width={OCULAR_PX}
            height={OCULAR_PX}
            onPointerDown={handleCanvasPointerDown}
            style={{
              width: OCULAR_WIDTH,
              height: OCULAR_WIDTH,
              borderRadius: '50%',
              cursor: 'grab',
              touchAction: 'none',
              display: 'block',
            }}
          />

          {/* Live astronomical readout & controls */}
          <div
            style={{
              width: OCULAR_WIDTH,
              display: 'grid',
              gap: 6,
              fontSize: OCULAR_PRINT,
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span>
                LST <strong style={{ color: isUv ? TINT.blueSoft : INK.blue }}>{formatSiderealTime(lst)}</strong>
                {' · '}UTC {obsDate.toISOString().slice(11, 16)}
                {hourOffset !== 0 ? ` (${hourOffset > 0 ? '+' : ''}${hourOffset}h)` : ''}
              </span>
              <span style={{ color: isUv ? TINT.blueSoft : TINT.muted }}>
                {mode === 'zenith'
                  ? tx({ es: `CENIT · 180° · ${skyData.visibleCount}★`, en: `ZENITH · 180° · ${skyData.visibleCount}★` }, lang)
                  : `AZ ${aim.az.toFixed(0)}° · ALT ${aim.alt.toFixed(0)}°`}
              </span>
            </div>

            <div
              style={{
                display: 'grid',
                gap: 6,
                paddingTop: 5,
                borderTop: `1px solid ${isUv ? INK.blue : TINT.line}`,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <span style={{ color: isUv ? TINT.blueSoft : INK.navy, overflowWrap: 'anywhere' }}>
                  {focusedEntry
                    ? `${focusedEntry.star.name === focusedEntry.star.bayer ? focusedEntry.star.bayer : `${focusedEntry.star.bayer} ${focusedEntry.star.name}`} · m ${focusedEntry.star.mag.toFixed(2)} · alt ${focusedEntry.altDeg.toFixed(1)}° · az ${focusedEntry.azDeg.toFixed(0)}°`
                    : tx({ es: 'Arrastra para barrer el cielo', en: 'Drag to slew across the sky' }, lang)}
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 4 }}>
                <span style={{ color: isUv ? TINT.blueSoft : TINT.muted, fontSize: OCULAR_PRINT }}>
                  {tx({ es: 'Arrastra o usa flechas · Z zoom', en: 'Drag or arrows · Z zoom' }, lang)}
                </span>
                <div style={{ display: 'flex', gap: 4 }}>
                <button
                  type="button"
                  onClick={() => setMode((m) => (m === 'zenith' ? 'slew' : 'zenith'))}
                  className="hoja-printed-tab"
                >
                  {mode === 'zenith' ? '2.6×' : '180°'}
                </button>
                <button
                  type="button"
                  onClick={() => setHourOffset((h) => h - 1)}
                  className="hoja-printed-tab"
                >
                  −1h
                </button>
                <button
                  type="button"
                  onClick={() => setHourOffset(0)}
                  className="hoja-printed-tab"
                >
                  {tx({ es: 'AHORA', en: 'NOW' }, lang)}
                </button>
                <button
                  type="button"
                  onClick={() => setHourOffset((h) => h + 1)}
                  className="hoja-printed-tab"
                >
                  +1h
                </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>,
      document.body,
    )
    : null;

  return (
    <>
      <div
        ref={tubeRef}
        role="button"
        tabIndex={0}
        aria-expanded={isOpen}
        aria-label={ariaLabel}
        onClick={(e) => {
          e.stopPropagation();
          setTick(Date.now());
          setOpen((v) => !v);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setTick(Date.now());
            setOpen((v) => !v);
          }
        }}
        style={{
          position: 'relative',
          width: W * MM,
          height: H * MM,
          cursor: 'pointer',
          userSelect: 'none',
          filter: BODY_SHADOW_FILTER,
        }}
      >
        <svg
          viewBox={`0 0 ${W} ${H}`}
          width={W * MM}
          height={H * MM}
          aria-hidden="true"
          style={{ display: 'block', overflow: 'visible' }}
        >
          {/* ---- Objective dew hood & front bezel (x = 0..22, Ø 30 mm) ---- */}
          <rect x={0.2} y={1} width={22} height={30} rx={1.1} fill={PAPER} stroke={INK.navy} strokeWidth={0.25} />
          {/* Top-left sheen + bottom orthographic curvature band */}
          <rect x={0.5} y={1.5} width={21.4} height={5.2} fill={TINT.selectedSoft} />
          <rect x={0.5} y={23.5} width={21.4} height={7.1} fill={TINT.paperSoft} />
          {/* Anti-reflective coated objective lens rim groove */}
          <rect x={0.2} y={2.2} width={2.4} height={27.6} rx={0.4} fill={INK.blue} stroke={INK.navy} strokeWidth={0.25} />
          {/* Machined objective collar ribs & knurling */}
          <line x1={5.5} y1={1} x2={5.5} y2={31} stroke={INK.navy} strokeWidth={0.25} />
          {[3.5, 6.2, 8.9, 11.6, 14.3, 17, 19.7, 22.4, 25.1, 27.8].map((yy) => (
            <line key={yy} x1={19.3} y1={yy} x2={21.7} y2={yy} stroke={INK.navy} strokeWidth={0.25} strokeOpacity={0.5} />
          ))}
          <line x1={18.8} y1={1} x2={18.8} y2={31} stroke={INK.navy} strokeWidth={0.25} />
          <rect x={18.8} y={1.2} width={3.4} height={29.6} fill={TINT.paperSoft} fillOpacity={0.65} stroke={INK.navy} strokeWidth={0.25} />

          {/* ---- Main leather-wrapped navy optical barrel (x = 22..90, Ø 27 mm) ---- */}
          <rect x={22.2} y={2.5} width={67.8} height={27} rx={0.6} fill={INK.navy} stroke={INK.navy} strokeWidth={0.25} />
          {/* Subtle highlight along top edge of cylindrical barrel */}
          <rect x={22.5} y={3.4} width={67.2} height={3.6} fill={TINT.blueSoft} fillOpacity={0.18} />
          {/* Top-mounted dovetail sight lug (north-alignment finder notch) */}
          <rect x={31} y={1.2} width={8.5} height={2.2} rx={0.4} fill={PAPER} stroke={INK.navy} strokeWidth={0.25} />
          <line x1={35.25} y1={1.2} x2={35.25} y2={3.4} stroke={INK.blue} strokeWidth={0.35} />
          {/* Stitched leather wrap grip bands */}
          {[28, 32, 36, 40, 72, 76, 80, 84].map((xx) => (
            <line key={xx} x1={xx} y1={3.5} x2={xx} y2={28.5} stroke={PAPER} strokeWidth={0.25} strokeOpacity={0.22} />
          ))}
          {/* Engraved brass-style coordinate plaque on barrel */}
          <rect
            x={42.5}
            y={7.5}
            width={27}
            height={17}
            rx={0.7}
            fill={isUv ? INK.navy : PAPER}
            stroke={isUv ? TINT.blueSoft : TINT.blueSoft}
            strokeWidth={0.25}
          />
          <text
            x={56}
            y={13.6}
            textAnchor="middle"
            fontFamily={FONT.display}
            fontWeight={600}
            fontSize={pt(7.5)}
            fill={isUv ? TINT.blueSoft : INK.navy}
            letterSpacing="0.06em"
          >
            MÁLAGA
          </text>
          <text
            x={56}
            y={18.4}
            textAnchor="middle"
            fontFamily={FONT.code}
            fontSize={pt(7.5)}
            fill={isUv ? TINT.blueSoft : TINT.muted}
          >
            36°43′N 04°25′W
          </text>
          <text
            x={56}
            y={22.3}
            textAnchor="middle"
            fontFamily={FONT.code}
            fontSize={pt(7.5)}
            fill={isUv ? TINT.blueSoft : INK.blue}
          >
            f/8 · 400 mm
          </text>

          {/* Rear barrel machined ferrule (x = 90..95) */}
          <rect x={90} y={2.1} width={4.8} height={27.8} rx={0.4} fill={PAPER} stroke={INK.navy} strokeWidth={0.25} />
          <rect x={90.2} y={22.5} width={4.4} height={7.1} fill={TINT.paperSoft} />

          {/* ---- First telescoping draw tube (x = 94.8..126, Ø 22 mm) ---- */}
          <g transform={`translate(${drawShift * 0.45} 0)`}>
            <rect x={94.8} y={5} width={31} height={22} rx={0.4} fill={PAPER} stroke={INK.navy} strokeWidth={0.25} />
            <rect x={95} y={5.4} width={30.6} height={4.2} fill={TINT.selectedSoft} />
            <rect x={95} y={21.2} width={30.6} height={5.5} fill={TINT.paperSoft} />
            {/* Engraved focus vernier graduation ticks */}
            <line x1={98} y1={16} x2={121} y2={16} stroke={TINT.line} strokeWidth={0.2} />
            {[99, 102, 105, 108, 111, 114, 117, 120].map((xx, i) => (
              <line
                key={xx}
                x1={xx}
                y1={i % 2 === 0 ? 11.8 : 13.4}
                x2={xx}
                y2={i % 2 === 0 ? 20.2 : 18.6}
                stroke={INK.navy}
                strokeWidth={0.25}
              />
            ))}
            <text x={99} y={10.4} textAnchor="middle" fontFamily={FONT.code} fontSize={pt(7.5)} fill={INK.navy}>∞</text>
            <text x={108} y={10.4} textAnchor="middle" fontFamily={FONT.code} fontSize={pt(7.5)} fill={TINT.muted}>50</text>
            <text x={117} y={10.4} textAnchor="middle" fontFamily={FONT.code} fontSize={pt(7.5)} fill={TINT.muted}>15</text>
            <polygon points="105,20.7 104,22.4 106,22.4" fill={INK.blue} />
            {/* Knurled collar ring */}
            <rect x={123.4} y={4.5} width={3.2} height={23} rx={0.4} fill={TINT.paperSoft} stroke={INK.navy} strokeWidth={0.25} />
            {[7, 9.5, 12, 14.5, 17, 19.5, 22, 24.5].map((yy) => (
              <line key={yy} x1={123.9} y1={yy} x2={126.1} y2={yy} stroke={INK.navy} strokeWidth={0.2} strokeOpacity={0.45} />
            ))}
          </g>

          {/* ---- Second draw tube + knurled ocular eyepiece (x = 126.6..160, Ø 17 -> 19 mm) ---- */}
          <g transform={`translate(${drawShift} 0)`}>
            <rect x={126.6} y={7.5} width={21.4} height={17} rx={0.4} fill={PAPER} stroke={INK.navy} strokeWidth={0.25} />
            <rect x={126.8} y={7.9} width={21} height={3.2} fill={TINT.selectedSoft} />
            <rect x={126.8} y={19.6} width={21} height={4.6} fill={TINT.paperSoft} />
            {/* Active optical status index ring: lime when eyepiece is open, blue at rest */}
            <rect
              x={144.2}
              y={7.4}
              width={2.6}
              height={17.2}
              fill={isOpen ? TINT.blueSoft : INK.blue}
              stroke={INK.navy}
              strokeWidth={0.25}
            />

            {/* Knurled navy eyepiece cup (x = 148..159.5, Ø 19 mm) */}
            <rect x={148} y={6.5} width={11.8} height={19} rx={1.1} fill={INK.navy} stroke={INK.navy} strokeWidth={0.25} />
            {[9, 11.5, 14, 16.5, 19, 21.5, 23.5].map((yy) => (
              <line key={yy} x1={149.4} y1={yy} x2={155.8} y2={yy} stroke={PAPER} strokeWidth={0.2} strokeOpacity={0.45} />
            ))}
            {/* Ocular lens aperture cap */}
            <rect
              x={157.4}
              y={8.4}
              width={2.4}
              height={15.2}
              rx={0.5}
              fill={isOpen ? TINT.blueSoft : INK.blue}
              stroke={INK.navy}
              strokeWidth={0.25}
            />
          </g>
        </svg>
      </div>
      {eyepiece}
    </>
  );
}
