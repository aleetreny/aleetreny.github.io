import { useInstrumentActivity } from '../petri/useInstrumentActivity';
import '../petri/instrument.css';
import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react';
import { tx } from '../../i18n';
import { INK, MM, PAPER, TINT, pt } from '../../tokens';
import { Card } from '../kit/Card';
import { canvasPainted } from '../kit/canvasPaint';
import type { ObjectProps } from '../types';
import { cellIndex, findGlider, generation, PATTERNS, SIZE, stamp, wrap, type Cell } from './model';
import { meta } from './meta';

const SPACING = 2.5;
const WIDTH = SIZE * SPACING;
const tab = { cursor: 'pointer' } as const;

const PATTERN_TEXT = {
  glider: { es: 'Planeador', en: 'Glider' },
  lwss: { es: 'Nave ligera', en: 'Lightweight spaceship' },
  r: { es: 'Pentominó R', en: 'R-pentomino' },
};
type Pattern = keyof typeof PATTERNS;

function startGrid() {
  const grid = new Uint8Array(SIZE * SIZE);
  stamp(grid, PATTERNS.glider, 3, 3);
  stamp(grid, PATTERNS.lwss, 15, 9);
  stamp(grid, PATTERNS.r, 8, 17);
  return { grid, next: new Uint8Array(grid.length), ticks: 0 };
}

export default function LifeCard({ lang, active: enabled, pxPerMm, reducedMotion }: ObjectProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const active = useInstrumentActivity(canvas, enabled);
  const state = useRef<ReturnType<typeof startGrid> | null>(null);
  const brush = useRef<0 | 1 | null>(null);
  const previous = useRef<Cell | null>(null);
  const [cursor, setCursor] = useState<Cell>([13, 13]);
  const [focus, setFocus] = useState(false);
  const [running, setRunning] = useState(false);
  const [pattern, setPattern] = useState<Pattern | null>(null);
  const [readout, setReadout] = useState({ ticks: 0, count: 19, detected: true });
  const dpr = Math.min(28, Math.max(4, pxPerMm * (window.devicePixelRatio || 1)));
  const label = tx({
    es: 'Cuadrícula de 26 por 26. Flechas para mover, espacio para dibujar o estampar, Intro para avanzar.',
    en: '26 by 26 grid. Arrow keys move, Space draws or stamps, Enter advances.',
  }, lang);

  const draw = useCallback((start = performance.now()) => {
    const el = canvas.current;
    const ctx = el?.getContext('2d');
    if (!el || !ctx) return;
    const { grid, ticks } = state.current ??= startGrid();
    const glider = findGlider(grid);
    const marked = new Set(glider?.map(([x, y]) => cellIndex(x, y)));
    const preview = new Set(pattern ? PATTERNS[pattern].map(([x, y]) => cellIndex(cursor[0] + x, cursor[1] + y)) : []);
    ctx.setTransform(el.width / WIDTH, 0, 0, el.height / WIDTH, 0, 0);
    ctx.fillStyle = PAPER;
    ctx.fillRect(0, 0, WIDTH, WIDTH);
    ctx.lineWidth = 0.25;
    ctx.strokeStyle = TINT.line;
    ctx.beginPath();
    for (let i = 1; i < SIZE; i++) {
      const at = i * SPACING;
      ctx.moveTo(at, 0);
      ctx.lineTo(at, WIDTH);
      ctx.moveTo(0, at);
      ctx.lineTo(WIDTH, at);
    }
    ctx.stroke();
    let count = 0;
    for (let i = 0; i < grid.length; i++) {
      count += grid[i];
      if (!grid[i] && !preview.has(i)) continue;
      const x = (i % SIZE + 0.5) * SPACING;
      const y = (Math.floor(i / SIZE) + 0.5) * SPACING;
      ctx.beginPath();
      ctx.arc(x, y, 0.91, 0, Math.PI * 2);
      ctx.fillStyle = marked.has(i) ? INK.lime : grid[i] ? INK.blue : TINT.blueSoft;
      ctx.fill();
      ctx.strokeStyle = INK.navy;
      ctx.stroke();
    }
    ctx.strokeStyle = INK.navy;
    ctx.strokeRect(0.125, 0.125, WIDTH - 0.25, WIDTH - 0.25);
    if (focus || pattern) {
      ctx.strokeRect(cursor[0] * SPACING + 0.23, cursor[1] * SPACING + 0.23, SPACING - 0.46, SPACING - 0.46);
    }
    setReadout((p) => p.ticks === ticks && p.count === count && p.detected === Boolean(glider)
      ? p : { ticks, count, detected: Boolean(glider) });
    performance.measure('hoja:s2:life', { start });
    performance.clearMeasures('hoja:s2:life');
    canvasPainted(el);
  }, [cursor, focus, pattern]);

  const step = useCallback(() => {
    const start = performance.now();
    const board = state.current ??= startGrid();
    generation(board.grid, board.next);
    [board.grid, board.next] = [board.next, board.grid];
    board.ticks++;
    draw(start);
  }, [draw]);

  useEffect(() => { draw(); }, [draw, dpr]);
  useEffect(() => {
    if (!active || !running || reducedMotion) return;
    const timer = window.setInterval(step, 125);
    return () => window.clearInterval(timer);
  }, [active, running, reducedMotion, step]);

  const paint = ([x, y]: Cell, value?: 0 | 1) => {
    const { grid } = state.current ??= startGrid();
    if (pattern) stamp(grid, PATTERNS[pattern], x, y);
    else {
      const i = cellIndex(x, y);
      grid[i] = value ?? (grid[i] ? 0 : 1);
    }
    draw();
  };
  const local = (event: PointerEvent<HTMLCanvasElement>): Cell => {
    const box = event.currentTarget.getBoundingClientRect();
    const axis = (offset: number, span: number) => Math.min(SIZE - 1, Math.max(0, Math.floor(SIZE * offset / span)));
    return [axis(event.clientX - box.left, box.width), axis(event.clientY - box.top, box.height)];
  };

  return (
    <Card size="A7" code="S2·05" title={meta.name} lang={lang} legend={
      <span style={{ display: 'flex', width: '100%', justifyContent: 'space-between' }}>
        <span>{tx({ es: 'B3/S23 · bordes conectados', en: 'B3/S23 · wrapped edges' }, lang)}</span>
        <span role="status" style={{ color: INK.navy }}>
          {readout.detected && tx({ es: 'Planeador detectado', en: 'Glider detected' }, lang)}
        </span>
      </span>
    }>
      <div style={{ paddingTop: 2 * MM }}>
        <canvas
          ref={canvas}
          width={Math.max(1, Math.round(WIDTH * dpr))}
          height={Math.max(1, Math.round(WIDTH * dpr))}
          style={{ display: 'block', width: WIDTH * MM, height: WIDTH * MM, touchAction: 'none', cursor: 'crosshair' }} className="science-focus"
          tabIndex={0}
          aria-label={label}
          data-nodrag
          onFocus={() => setFocus(true)}
          onBlur={() => setFocus(false)}
          onPointerDown={(event) => {
            if (!active || !event.isPrimary || event.button !== 0) return;
            event.stopPropagation();
            event.currentTarget.focus({ preventScroll: true });
            const at = local(event);
            setCursor(at);
            const { grid } = state.current ??= startGrid();
            brush.current = grid[cellIndex(...at)] ? 0 : 1;
            previous.current = at;
            paint(at, brush.current);
            if (!pattern) event.currentTarget.setPointerCapture(event.pointerId);
          }}
          onPointerMove={(event) => {
            if (!active || !event.isPrimary) return;
            const at = local(event);
            if (pattern) {
              setCursor((current) => current[0] === at[0] && current[1] === at[1] ? current : at);
              return;
            }
            if (brush.current === null) return;
            const last = previous.current;
            if (!last || (at[0] === last[0] && at[1] === last[1])) return;
            const dx = at[0] - last[0], dy = at[1] - last[1];
            const count = Math.max(Math.abs(dx), Math.abs(dy));
            const { grid } = state.current ??= startGrid();
            for (let i = 1; i <= count; i++) {
              grid[cellIndex(last[0] + Math.round(i * dx / count), last[1] + Math.round(i * dy / count))] = brush.current;
            }
            previous.current = at;
            setCursor(at);
          }}
          onLostPointerCapture={() => { brush.current = null; }}
          onPointerUp={() => { brush.current = null; }}
          onKeyDown={(event) => {
            if (!active || event.altKey || event.ctrlKey || event.metaKey) return;
            const [x, y] = cursor;
            switch (event.key) {
              case 'ArrowLeft': setCursor([wrap(x - 1), y]); break;
              case 'ArrowRight': setCursor([wrap(x + 1), y]); break;
              case 'ArrowUp': setCursor([x, wrap(y - 1)]); break;
              case 'ArrowDown': setCursor([x, wrap(y + 1)]); break;
              case ' ': paint(cursor); break;
              case 'Enter': step(); break;
              default: return;
            }
            event.preventDefault();
            event.stopPropagation();
          }}
        />
        <div data-nodrag style={{ display: 'grid', gap: 0.6 * MM, marginTop: MM, fontSize: pt(6.5) * MM }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: MM }}>
            <div style={{ display: 'flex', gap: MM }}>
              {!reducedMotion && (
                <button className="science-tab" type="button" aria-pressed={running} style={tab}
                  onClick={() => setRunning(!running)}>
                  {running ? tx({ es: 'Pausa', en: 'Pause' }, lang) : tx({ es: 'Iniciar', en: 'Run' }, lang)}
                </button>
              )}
              <button className="science-tab" type="button" style={tab} onClick={step}>{tx({ es: '+1 paso', en: '+1 step' }, lang)}</button>
              <button className="science-tab" type="button" style={tab} onClick={() => {
                state.current = startGrid();
                state.current.grid.fill(0);
                setRunning(false);
                draw();
              }}>{tx({ es: 'Vaciar', en: 'Clear' }, lang)}</button>
            </div>
            <span aria-label={tx({ es: 'Generación y población', en: 'Generation and population' }, lang)}
              className="science-reading">g {readout.ticks} · n {readout.count}</span>
          </div>
          <div style={{ display: 'flex', gap: MM }}>
            {(['glider', 'lwss', 'r'] as const).map((key) => (
              <button className="science-tab" key={key} type="button" aria-label={tx(PATTERN_TEXT[key], lang)}
                aria-pressed={pattern === key} style={tab}
                onClick={() => setPattern(pattern === key ? null : key)}>
                {key === 'lwss' ? 'LWSS' : tx(PATTERN_TEXT[key], lang)}
              </button>
            ))}
          </div>
        </div>
      </div>
    </Card>
  );
}
