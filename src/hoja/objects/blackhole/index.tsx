import '../petri/instrument.css';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type PointerEvent } from 'react';
import { tx } from '../../i18n';
import { FONT, INK, MM, PAPER, TINT, pt } from '../../tokens';
import { Card } from '../kit/Card';
import { canvasPainted, registerCanvasRedraw } from '../kit/canvasPaint';
import type { ObjectProps } from '../types';
import { PHOTON_SPHERE_RS, SHADOW_RS } from './deflection';
import { createLens, RS, WIDTH } from './lens';
import { meta } from './meta';

const half = WIDTH / 2;
const framed = (x: number) => Math.max(16, Math.min(WIDTH - 16, x));

export default function BlackHoleCard({ lang, active, pxPerMm, reducedMotion, table }: ObjectProps) {
  const front = useRef<HTMLCanvasElement>(null);
  const fallback = useRef<HTMLCanvasElement>(null);
  const drawing = useRef<ReturnType<typeof createLens> | null>(null);
  const [point, move] = useState({ x: half, y: half });
  const subscribe = useCallback((change: () => void) => table.on('light', change), [table]);
  const uv = useSyncExternalStore(subscribe, () => table.light) === 'uv';
  const dpr = pxPerMm * (window.devicePixelRatio || 1);
  const pixelSize = Math.max(1, Math.round(WIDTH * Math.min(26, Math.max(4, dpr))));
  const fallbackSize = Math.max(1, Math.min(1024, Math.round(WIDTH * Math.max(3, dpr))));

  useEffect(() => {
    const primary = front.current, backup = fallback.current;
    if (!primary || !backup) return;
    const lens = drawing.current ??= createLens(primary, backup);
    const paint = () => {
      const start = performance.now();
      lens.paint(point, uv);
      canvasPainted(lens.gpu ? primary : backup);
      performance.measure('hoja:s2:blackhole', { start });
      performance.clearMeasures('hoja:s2:blackhole');
    };
    paint();
    // The default WebGL drawing buffer expires after composition. Render
    // the current state again when the optical view first needs its pixels.
    if (lens.gpu) return registerCanvasRedraw(primary, paint);
  }, [point, uv, pixelSize, fallbackSize]);

  useEffect(() => {
    const primary = front.current, backup = fallback.current;
    if (!primary || !backup) return;
    const lost = (event: Event) => {
      event.preventDefault();
      drawing.current = null;
      move((p) => ({ ...p }));
    };
    primary.addEventListener('webglcontextlost', lost);
    primary.addEventListener('webglcontextrestored', lost);
    return () => {
      primary.removeEventListener('webglcontextlost', lost);
      primary.removeEventListener('webglcontextrestored', lost);
    };
  }, []);

  const atPointer = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    move({
      x: framed((event.clientX - box.left) / box.width * WIDTH),
      y: framed((event.clientY - box.top) / box.height * WIDTH),
    });
  };
  const canvasStyle = { position: 'absolute', inset: 0, width: '100%', height: '100%' } as const;

  return (
    <Card size="A6" title={meta.name} code="S2·03" lang={lang}
      legend={tx({
        es: 'Órbitas nulas · Lente de pantalla con fondo a distancia fija',
        en: 'Null orbits · Screen lens with a fixed-distance backdrop',
      }, lang)}>
      <div style={{ paddingTop: 2 * MM }}>
        <div
          role="group"
          aria-label={tx({
            es: 'Lente. Mueve el puntero o usa las flechas. Pulsa Inicio para centrar.',
            en: 'Lens. Move the pointer or use the arrow keys. Press Home to centre.',
          }, lang)}
          data-nodrag className="science-focus"
          tabIndex={0}
          style={{ position: 'relative', width: WIDTH * MM, height: WIDTH * MM, cursor: 'crosshair', touchAction: 'none',
          }}
          onPointerDown={(event) => {
            if (!active || !event.isPrimary || event.button !== 0) return;
            event.stopPropagation();
            event.currentTarget.focus({ preventScroll: true });
            atPointer(event);
            if (event.pointerType !== 'mouse' && !reducedMotion) event.currentTarget.setPointerCapture(event.pointerId);
          }}
          onPointerMove={(event) => {
            if (active && !reducedMotion && event.isPrimary && (event.pointerType === 'mouse'
              || event.currentTarget.hasPointerCapture(event.pointerId))) atPointer(event);
          }}
          onKeyDown={(event) => {
            if (!active || event.altKey || event.ctrlKey || event.metaKey) return;
            const speed = event.shiftKey ? 6 : 1.5;
            const direction: Record<string, [number, number]> = {
              ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
            };
            const delta = direction[event.key];
            if (delta) move(({ x, y }) => ({ x: framed(x + delta[0] * speed), y: framed(y + delta[1] * speed) }));
            else if (event.key === 'Home') move({ x: half, y: half });
            else return;
            event.preventDefault();
            event.stopPropagation();
          }}
        >
          <canvas ref={front} width={pixelSize} height={pixelSize} style={canvasStyle} aria-hidden />
          <canvas ref={fallback} width={fallbackSize} height={fallbackSize} hidden style={canvasStyle} aria-hidden />
          <svg viewBox={`0 0 ${WIDTH} ${WIDTH}`} aria-hidden style={{ ...canvasStyle, pointerEvents: 'none' }}>
            <rect x=".125" y=".125" width={WIDTH - 0.25} height={WIDTH - 0.25} fill="none" stroke={INK.navy} strokeWidth=".25" />
            <circle cx={point.x} cy={point.y} r={SHADOW_RS * RS} fill="none" stroke={PAPER} strokeWidth=".25" />
            <circle cx={point.x} cy={point.y} r={PHOTON_SPHERE_RS * RS} fill="none" stroke={TINT.blueSoft} strokeWidth=".25" strokeDasharray="1 1" />
            <path d={`M ${point.x - 1.3} ${point.y} h 2.6 M ${point.x} ${point.y - 1.3} v 2.6`}
              stroke={TINT.blueSoft} strokeWidth=".25" />
          </svg>
        </div>
        <div style={{ paddingTop: 3 * MM, fontSize: pt(9.25) * MM }}>
          <output className="science-reading" style={{ display: 'block', marginBottom: 2 * MM }}
            aria-label={tx({ es: 'Posición de la lente', en: 'Lens position' }, lang)}>
            x {point.x.toFixed(1)} · y {point.y.toFixed(1)}{'\u2009'}mm
          </output>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2 * MM }}>
            <div style={{ borderTop: `${0.25 * MM}px dashed ${INK.navy}`, paddingTop: MM }}>
              {tx({ es: 'Esfera de fotones', en: 'Photon sphere' }, lang)} · <span style={{ fontFamily: FONT.code }}>1.5 rₛ</span>
            </div>
            <div style={{ borderTop: `${0.25 * MM}px solid ${INK.navy}`, paddingTop: MM }}>
              {tx({ es: 'Borde de la sombra', en: 'Shadow edge' }, lang)} · <span style={{ fontFamily: FONT.code }}>3√3/2 rₛ</span>
            </div>
          </div>
        </div>
      </div>
    </Card>
  );
}
