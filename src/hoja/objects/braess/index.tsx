import '../petri/instrument.css';
import { useEffect, useMemo, useRef, useState } from 'react';
import { bi, tx } from '../../i18n';
import { FONT, INK, MM, PAPER, TINT, pt } from '../../tokens';
import { Card, cardLayout } from '../kit/Card';
import { useInstrumentActivity } from '../petri/useInstrumentActivity';
import type { ObjectProps } from '../types';
import { meta } from './meta';
import { BASELINE_TIME, TOTAL_FLOW, solveBraess, type RoutingRegime } from './model';
import { cancelAmbientFrame, requestAmbientFrame } from '../kit/ambientFrames';
import { useAwake } from '../kit/useAwake';

const { w, h } = cardLayout('A6', true).figure; // 140 × 80 mm
const SVG_W = w;
const SVG_H = 66;

const NODES = {
  S: { x: 18, y: 31 },
  A: { x: 64, y: 12 },
  B: { x: 64, y: 50 },
  T: { x: 110, y: 31 },
} as const;

type EdgeDef = {
  id: 'sa' | 'at' | 'sb' | 'bt' | 'ab';
  from: { x: number; y: number };
  to: { x: number; y: number };
  labelPos: { x: number; y: number };
  formula: string;
};

const EDGES: readonly EdgeDef[] = [
  { id: 'sa', from: NODES.S, to: NODES.A, labelPos: { x: 37, y: 15.5 }, formula: 'f/100' },
  { id: 'at', from: NODES.A, to: NODES.T, labelPos: { x: 91, y: 15.5 }, formula: '45 min' },
  { id: 'sb', from: NODES.S, to: NODES.B, labelPos: { x: 37, y: 49.5 }, formula: '45 min' },
  { id: 'bt', from: NODES.B, to: NODES.T, labelPos: { x: 91, y: 49.5 }, formula: 'f/100' },
  { id: 'ab', from: NODES.A, to: NODES.B, labelPos: { x: 74, y: 31.5 }, formula: 'c' },
];

export default function BraessParadox({ lang, active: enabled, pxPerMm, reducedMotion }: ObjectProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const phaseRef = useRef(0);
  const pxRef = useRef(pxPerMm);
  const dotsRef = useRef<{ el: SVGCircleElement; x0: number; y0: number; dx: number; dy: number; offset: number }[]>([]);
  useEffect(() => { pxRef.current = pxPerMm; }, [pxPerMm]);
  const active = useInstrumentActivity(rootRef, enabled);
  const awake = useAwake('braess', active);
  const [bridgeOpen, setBridgeOpen] = useState(true);
  const [cost, setCost] = useState(0);
  const [regime, setRegime] = useState<RoutingRegime>('selfish');
  const label = (es: string, en: string) => tx(bi(es, en), lang);

  const sol = useMemo(() => solveBraess(bridgeOpen, cost, regime), [bridgeOpen, cost, regime]);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) { dotsRef.current = []; return; }
    dotsRef.current = [...svg.querySelectorAll<SVGCircleElement>('[data-braess-dot]')].map((el) => {
      const e = EDGES[Number(el.dataset.edge)];
      return {
        el,
        x0: e.from.x,
        y0: e.from.y,
        dx: e.to.x - e.from.x,
        dy: e.to.y - e.from.y,
        offset: Number(el.dataset.offset),
      };
    });
  }, [sol, bridgeOpen]);

  useEffect(() => {
    if (!awake || reducedMotion) return;
    let id = 0;
    let last = 0;
    let frame = 0;
    const tick = (now: number) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
      last = now;
      phaseRef.current = (phaseRef.current + dt * 0.42) % 1;
      // Update cached commuter dots via CSS transform without DOM queries or
      // SVG attribute invalidations; pace gently at overview scale.
      const stride = pxRef.current < 1.2 ? 3 : 2;
      if (++frame % stride === 0) {
        const phase = phaseRef.current;
        for (const d of dotsRef.current) {
          const t = (phase + d.offset) % 1;
          d.el.style.transform = `translate(${(d.x0 + d.dx * t).toFixed(2)}px,${(d.y0 + d.dy * t).toFixed(2)}px)`;
        }
      }
      id = requestAmbientFrame(tick);
    };
    id = requestAmbientFrame(tick);
    return () => cancelAmbientFrame(id);
  }, [awake, reducedMotion]);

  const edgeWidth = (flow: number) => 0.35 + (flow / TOTAL_FLOW) * 1.9;

  return (
    <Card
      size="A6"
      landscape
      code="S3·11"
      title={meta.name}
      lang={lang}
      legend={label(
        `N = 4000 viajeros · Equilibrio de Wardrop frente a óptimo social${regime === 'selfish' ? ` · PoA ${sol.priceOfAnarchy.toFixed(3)}` : ''}`,
        `N = 4000 commuters · Wardrop equilibrium versus social optimum${regime === 'selfish' ? ` · PoA ${sol.priceOfAnarchy.toFixed(3)}` : ''}`,
      )}
    >
      <div
        ref={rootRef}
        style={{ width: w * MM, height: h * MM, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}
        onPointerDown={(e) => e.stopPropagation()}
      >
        <svg
          ref={svgRef}
          width={SVG_W * MM}
          height={SVG_H * MM}
          viewBox={`0 0 ${SVG_W} ${SVG_H}`}
          fontFamily={FONT.code}
          fontSize={pt(7.25)}
          role="img"
          aria-label={label(
            `Red de Braess: atajo ${bridgeOpen ? 'abierto' : 'cerrado'}, tiempo medio ${sol.avgTime.toFixed(1)} minutos`,
            `Braess network: shortcut ${bridgeOpen ? 'open' : 'closed'}, average trip ${sol.avgTime.toFixed(1)} minutes`,
          )}
        >
          <rect x={0.2} y={0.2} width={SVG_W - 0.4} height={SVG_H - 0.4} fill={TINT.paperSoft} fillOpacity={0.45} stroke={TINT.line} strokeWidth={0.25} />

          {/* Edges */}
          {EDGES.map((e, edgeIdx) => {
            const isBridge = e.id === 'ab';
            if (isBridge && !bridgeOpen) {
              return (
                <g key={e.id}>
                  <line
                    x1={e.from.x}
                    y1={e.from.y}
                    x2={e.to.x}
                    y2={e.to.y}
                    stroke={TINT.fieldLine}
                    strokeWidth={0.35}
                    strokeDasharray="1.6 1.4"
                  />
                  <text x={e.labelPos.x} y={e.labelPos.y} fill={TINT.muted}>
                    {label('CERRADO', 'CLOSED')}
                  </text>
                </g>
              );
            }
            const flow = sol.edges[e.id];
            const congested = (e.id === 'sa' || e.id === 'bt') && flow > 2400;
            const stroke = flow <= 0 ? TINT.fieldLine : congested || isBridge ? INK.blue : INK.navy;
            const dots = Math.max(0, Math.round((flow / TOTAL_FLOW) * 6));
            return (
              <g key={e.id}>
                <line
                  x1={e.from.x}
                  y1={e.from.y}
                  x2={e.to.x}
                  y2={e.to.y}
                  stroke={stroke}
                  strokeWidth={edgeWidth(flow)}
                  strokeLinecap="round"
                />
                {/* Directional arrowhead at midpoint */}
                {(() => {
                  const mx = (e.from.x + e.to.x) / 2;
                  const my = (e.from.y + e.to.y) / 2;
                  const len = Math.hypot(e.to.x - e.from.x, e.to.y - e.from.y);
                  const ux = (e.to.x - e.from.x) / len;
                  const uy = (e.to.y - e.from.y) / len;
                  const px = -uy;
                  const py = ux;
                  return (
                    <polygon
                      points={`${mx + ux * 1.8},${my + uy * 1.8} ${mx - ux * 1.2 + px * 1.2},${my - uy * 1.2 + py * 1.2} ${mx - ux * 1.2 - px * 1.2},${my - uy * 1.2 - py * 1.2}`}
                      fill={stroke}
                    />
                  );
                })()}
                {/* Moving commuter tokens scaled by flow */}
                {Array.from({ length: dots }, (_, k) => {
                  const offset = k / Math.max(1, dots);
                  const cx = e.from.x + (e.to.x - e.from.x) * offset;
                  const cy = e.from.y + (e.to.y - e.from.y) * offset;
                  return (
                    <circle
                      key={k}
                      data-braess-dot=""
                      data-edge={edgeIdx}
                      data-offset={offset}
                      cx={0}
                      cy={0}
                      style={{ transform: `translate(${cx.toFixed(2)}px,${cy.toFixed(2)}px)` }}
                      r={1.05}
                      fill={PAPER}
                      stroke={stroke}
                      strokeWidth={0.35}
                    />
                  );
                })}
                <text
                  x={e.labelPos.x}
                  y={e.labelPos.y}
                  textAnchor={isBridge ? 'start' : 'middle'}
                  fill={flow > 0 ? INK.navy : TINT.muted}
                >
                  {isBridge ? `${cost} min` : e.id === 'sa' || e.id === 'bt' ? `${e.formula} · ${sol.latency[e.id].toFixed(0)}m` : e.formula}
                </text>
              </g>
            );
          })}

          {/* Four network nodes */}
          {(['S', 'A', 'B', 'T'] as const).map((id) => {
            const p = NODES[id];
            return (
              <g key={id}>
                <circle cx={p.x} cy={p.y} r={4.5} fill={PAPER} stroke={INK.navy} strokeWidth={0.35} />
                <text x={p.x} y={p.y + 1.0} textAnchor="middle" fontWeight={600} fill={INK.navy}>
                  {id}
                </text>
              </g>
            );
          })}

          {/* Travel time comparison meter on the right (x = 118..137 mm) */}
          <g transform="translate(119, 6)">
            <text x={9} y={3} textAnchor="middle" fill={TINT.muted}>min</text>
            <rect x={2.5} y={6} width={13} height={46} fill={PAPER} stroke={INK.navy} strokeWidth={0.25} />
            {/* 65 min baseline reference tick */}
            {(() => {
              const barY = (min: number) => 52 - (Math.min(90, min) / 90) * 46;
              const yBase = barY(BASELINE_TIME);
              const yNow = barY(sol.avgTime);
              return (
                <>
                  <rect x={3.2} y={yNow} width={11.6} height={52 - yNow} fill={sol.paradox ? INK.lime : TINT.blueSoft} />
                  <line x1={1.0} y1={yBase} x2={17.0} y2={yBase} stroke={INK.navy} strokeWidth={0.32} strokeDasharray="1.1 0.8" />
                  <text x={9} y={56.5} textAnchor="middle" fontWeight={600} fill={INK.navy}>
                    {Math.abs(sol.avgTime - Math.round(sol.avgTime)) > 0.05 ? `${sol.avgTime.toFixed(1)}m` : `${sol.avgTime.toFixed(0)}m`}
                  </text>
                </>
              );
            })()}
          </g>

          {/* Bottom-left exact summary strip */}
          <text x={4} y={62.5} fill={INK.navy}>
            {sol.paradox
              ? label(`PARADOJA: +${sol.deltaMin.toFixed(0)} min respecto a 65 min sin atajo`, `PARADOX: +${sol.deltaMin.toFixed(0)} min slower than 65 min without bridge`)
              : label(`Media: ${sol.avgTime.toFixed(2)} min · ${sol.shortcut} viajan por A→B`, `Mean: ${sol.avgTime.toFixed(2)} min · ${sol.shortcut} take A→B`)}
          </text>
        </svg>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2 * MM }}>
          <button
            type="button"
            className="science-tab"
            aria-pressed={bridgeOpen}
            onClick={() => setBridgeOpen((v) => !v)}
            style={{ minHeight: 5.6 * MM, fontSize: pt(7.25) * MM, cursor: 'pointer' }}
          >
            {bridgeOpen ? label('Atajo A→B · Abierto', 'Shortcut A→B · Open') : label('Atajo A→B · Cerrado', 'Shortcut A→B · Closed')}
          </button>

          <button
            type="button"
            className="science-tab"
            aria-pressed={regime === 'social'}
            onClick={() => setRegime((r) => (r === 'selfish' ? 'social' : 'selfish'))}
            style={{ minHeight: 5.6 * MM, fontSize: pt(7.25) * MM, cursor: 'pointer' }}
          >
            {regime === 'selfish' ? label('Egoísta (Nash)', 'Selfish (Nash)') : label('Óptimo social', 'Social opt.')}
          </button>

          <label style={{ display: 'flex', alignItems: 'center', gap: 1.5 * MM, fontFamily: FONT.code, fontSize: pt(7.25) * MM, color: INK.navy }}>
            <span>{bridgeOpen ? `c ${cost}m` : label('Atajo cerrado', 'Shortcut closed')}</span>
            <input
              type="range"
              className="science-focus"
              aria-label={label('Coste del atajo en minutos', 'Shortcut latency in minutes')}
              min={0}
              max={30}
              step={1}
              value={cost}
              disabled={!bridgeOpen}
              onChange={(e) => setCost(Number(e.target.value))}
              style={{ width: 26 * MM, margin: 0, minHeight: 5.6 * MM }}
            />
          </label>
        </div>
      </div>
    </Card>
  );
}
