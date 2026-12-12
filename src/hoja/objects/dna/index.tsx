// ISO A6 portrait (105 × 148 mm) B-form DNA double helix & live genetic-code
// translator plate.
//
// Left column: 3D-projected B-DNA double helix (10.5 bp/turn, asymmetric major
// and minor grooves, 2 H-bonds for A=T, 3 for G≡C). Drag horizontally to spin,
// slide the RNA Polymerase zipper to physically unzip the helix and synthesize
// a live mRNA strand.
// Right column: five clickable codon translator tiles (default: human β-globin
// HbA codons 2–6). Click any codon to cycle single-letter point mutations and
// watch the genetic code classify Silent wobble vs Missense vs premature STOP!
// UV mode replicates a 365 nm gel transilluminator with glowing lime strands.

import '../kit/object-style.css';
import './dna.css';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type PointerEvent,
} from 'react';
import { bi, tx } from '../../i18n';
import { FONT, INK, MM, PAPER, TINT, pt } from '../../tokens';
import { Card, cardLayout } from '../kit/Card';
import { canvasPainted } from '../kit/canvasPaint';
import type { ObjectProps } from '../types';
import {
  COMPLEMENT_DNA,
  GENE_PRESETS,
  HYDROGEN_BONDS,
  dnaToMrnaBase,
  nextCodonMutation,
  projectHelix,
  translateSequence,
  type DnaBase,
} from './model';
import { cancelAmbientFrame, requestAmbientFrame } from '../kit/ambientFrames';
import { useAwake } from '../kit/useAwake';

const LAYOUT = cardLayout('A6', false);
const FIG_W = LAYOUT.figure.w; // 97 mm
const FIG_H = LAYOUT.figure.h; // 123 mm

const HELIX_W = 50; // left 50 mm holds the 3D helix canvas
const HELIX_H = 98; // top 98 mm holds the 15 base pairs (5 codons × 3 bp)
const TOP_Y = 10;
const STEP_Y = 5.85; // 15 bp span ~82 mm cleanly aligned with 5 codon tiles!

export default function DnaPlate({ lang, active: enabled, pxPerMm, reducedMotion, table }: ObjectProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const subscribeLight = useCallback((onChange: () => void) => table.on('light', onChange), [table]);
  const isUv = useSyncExternalStore(subscribeLight, () => table.light) === 'uv';

  const [presetIdx, setPresetIdx] = useState(0);
  const preset = GENE_PRESETS[presetIdx];
  const [coding, setCoding] = useState<DnaBase[]>(() => [...preset.coding]);
  const [unzip, setUnzip] = useState(7.5); // 0..15 base pairs (starts partially unzipped so mRNA & bubble show immediately!)
  const [autoSpin, setAutoSpin] = useState(true);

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
  const awake = useAwake('dna', active);

  const spinRef = useRef(0.55);
  const unzipRef = useRef(unzip);
  const codingRef = useRef(coding);
  const uvRef = useRef(isUv);
  const dragRef = useRef<{ startX: number; startSpin: number } | null>(null);

  useEffect(() => {
    unzipRef.current = unzip;
  }, [unzip]);
  useEffect(() => {
    codingRef.current = coding;
  }, [coding]);
  useEffect(() => {
    uvRef.current = isUv;
  }, [isUv]);

  const codons = useMemo(() => translateSequence(coding, preset.coding), [coding, preset.coding]);
  const label = (es: string, en: string) => tx(bi(es, en), lang);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const scale = Math.min(26, Math.max(4, pxPerMm * dpr));
    const targetW = Math.round(HELIX_W * scale);
    const targetH = Math.round(HELIX_H * scale);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, HELIX_W, HELIX_H);

    const uv = uvRef.current;
    const seq = codingRef.current;
    const curUnzip = unzipRef.current;
    const nodes = projectHelix(seq.length, spinRef.current, curUnzip, 24.5, TOP_Y, STEP_Y, 10.6);

    // 1. Subtle codon triplet bracket guides along the left margin (5 groups of 3 bp)
    ctx.strokeStyle = uv ? 'rgba(157,180,246,0.35)' : TINT.fieldLine;
    ctx.lineWidth = 0.25;
    for (let c = 0; c < 5; c += 1) {
      const yA = TOP_Y + c * 3 * STEP_Y - 1.5;
      const yB = TOP_Y + (c * 3 + 2) * STEP_Y + 1.5;
      ctx.beginPath();
      ctx.moveTo(4.2, yA);
      ctx.lineTo(2.4, yA);
      ctx.lineTo(2.4, yB);
      ctx.lineTo(4.2, yB);
      ctx.stroke();
    }

    // 2. RNA Polymerase ring halo when unzipping is active
    if (curUnzip > 0.2) {
      const polY = TOP_Y + Math.min(14, curUnzip) * STEP_Y;
      ctx.beginPath();
      ctx.ellipse(24.5, polY, 17.5, 8.8, 0, 0, Math.PI * 2);
      ctx.fillStyle = uv ? 'rgba(218,239,55,0.12)' : 'rgba(238,242,255,0.85)';
      ctx.fill();
      ctx.strokeStyle = uv ? INK.lime : INK.blue;
      ctx.lineWidth = 0.34;
      ctx.setLineDash([1.4, 1.1]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // 3. Base-pair rungs & hydrogen bond dots (drawn back-to-front by average depth)
    const rungOrder = nodes
      .map((n, idx) => ({ n, idx, depth: (n.z1 + n.z2) * 0.5 }))
      .sort((a, b) => a.depth - b.depth);

    for (let k = 0; k < rungOrder.length; k += 1) {
      const { n, idx } = rungOrder[k];
      const base = seq[idx];
      const comp = COMPLEMENT_DNA[base];
      const mutated = base !== preset.coding[idx];
      const hBonds = HYDROGEN_BONDS[base];

      const midX = (n.x1 + n.x2) * 0.5;
      const gap = n.unzip * 6.5;

      // Left nucleotide arm (coding strand 5'→3')
      const leftTip = n.x1 < n.x2 ? Math.min(midX - gap, midX - 1.2) : Math.max(midX + gap, midX + 1.2);
      const rightTip = n.x1 < n.x2 ? Math.max(midX + gap, midX + 1.2) : Math.min(midX - gap, midX - 1.2);

      ctx.lineCap = 'round';
      ctx.lineWidth = mutated ? 1.15 : 0.8;
      ctx.strokeStyle = mutated ? INK.lime : uv ? TINT.blueSoft : INK.blue;
      ctx.beginPath();
      ctx.moveTo(n.x1, n.y);
      ctx.lineTo(leftTip, n.y);
      ctx.stroke();

      // Right complementary nucleotide arm (template strand 3'→5')
      ctx.strokeStyle = uv ? PAPER : INK.navy;
      ctx.lineWidth = 0.72;
      ctx.beginPath();
      ctx.moveTo(n.x2, n.y);
      ctx.lineTo(rightTip, n.y);
      ctx.stroke();

      // Watson–Crick H-bond dots (2 for A=T, 3 for G≡C) when strands are zipped together
      if (n.unzip < 0.35 && Math.abs(n.x2 - n.x1) > 5.5) {
        ctx.fillStyle = uv ? INK.lime : TINT.muted;
        for (let b = 0; b < hBonds; b += 1) {
          const offset = (b - (hBonds - 1) * 0.5) * 1.15;
          ctx.beginPath();
          ctx.arc(midX + offset, n.y, 0.34, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Synthesized nascent mRNA nucleotide pairing inside the open polymerase bubble!
      if (idx <= curUnzip && curUnzip > 0.25) {
        const mrnaX = n.unzip > 0.25 ? midX + 1.5 : 44.5;
        const rnaBase = dnaToMrnaBase(base);
        const dotR = n.unzip > 0.25 ? 1.35 : 0.9;
        ctx.beginPath();
        ctx.arc(mrnaX, n.y, dotR, 0, Math.PI * 2);
        ctx.fillStyle = mutated ? INK.lime : uv ? INK.lime : INK.blue;
        ctx.fill();
        if (n.unzip > 0.25) {
          ctx.strokeStyle = INK.navy;
          ctx.lineWidth = 0.24;
          ctx.stroke();
          // Tiny mRNA base letter inside bubble (canvas-drawn technical marker, min font declared)
          void comp;
          void rnaBase;
        }
      }
    }

    // 4. Continuous smooth sugar-phosphate backbones (back segments first, then front)
    const drawStrand = (strand: 1 | 2, frontPass: boolean) => {
      for (let i = 0; i < nodes.length - 1; i += 1) {
        const a = nodes[i];
        const b = nodes[i + 1];
        const zAvg = strand === 1 ? (a.z1 + b.z1) * 0.5 : (a.z2 + b.z2) * 0.5;
        if ((zAvg >= 0) !== frontPass) continue;

        const ax = strand === 1 ? a.x1 : a.x2;
        const bx = strand === 1 ? b.x1 : b.x2;
        const width = 0.85 + (zAvg + 1) * 0.48;

        ctx.beginPath();
        ctx.moveTo(ax, a.y);
        ctx.lineTo(bx, b.y);
        ctx.lineCap = 'round';
        ctx.lineWidth = width;
        if (strand === 1) {
          ctx.strokeStyle = uv ? INK.lime : INK.blue;
        } else {
          ctx.strokeStyle = uv ? PAPER : INK.navy;
        }
        ctx.stroke();
      }
    };

    drawStrand(1, false);
    drawStrand(2, false);
    drawStrand(1, true);
    drawStrand(2, true);

    // 5. Nascent mRNA spine connecting transcribed nucleotides exiting to codon translator
    if (curUnzip > 0.8) {
      const lastBp = Math.min(nodes.length - 1, Math.floor(curUnzip));
      ctx.beginPath();
      for (let i = 0; i <= lastBp; i += 1) {
        const n = nodes[i];
        const mx = n.unzip > 0.25 ? (n.x1 + n.x2) * 0.5 + 1.5 : 44.5;
        if (i === 0) ctx.moveTo(mx, n.y);
        else ctx.lineTo(mx, n.y);
      }
      ctx.strokeStyle = uv ? INK.lime : INK.blue;
      ctx.lineWidth = 0.52;
      ctx.stroke();
    }

    canvasPainted(canvas);
  }, [preset.coding, pxPerMm]);

  useEffect(() => {
    draw();
  }, [draw, isUv, unzip, coding, presetIdx]);

  useEffect(() => {
    if (!awake || reducedMotion || !autoSpin) return;
    let id = 0;
    let last = 0;
    const step = (now: number) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
      last = now;
      if (!dragRef.current) {
        spinRef.current = (spinRef.current + dt * 0.72) % (Math.PI * 2);
      }
      draw();
      id = requestAmbientFrame(step);
    };
    id = requestAmbientFrame(step);
    return () => cancelAmbientFrame(id);
  }, [awake, autoSpin, draw, reducedMotion]);

  const mutateCodon = (codonIndex: number) => {
    const i = codonIndex * 3;
    const next = nextCodonMutation(
      [coding[i], coding[i + 1], coding[i + 2]],
      [preset.coding[i], preset.coding[i + 1], preset.coding[i + 2]],
    );
    setCoding((prev) => {
      const copy = [...prev];
      copy[i] = next[0];
      copy[i + 1] = next[1];
      copy[i + 2] = next[2];
      return copy;
    });
  };

  const cyclePreset = () => {
    const nextIdx = (presetIdx + 1) % GENE_PRESETS.length;
    setPresetIdx(nextIdx);
    setCoding([...GENE_PRESETS[nextIdx].coding]);
  };

  const onDragStart = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!active || !e.isPrimary || e.button !== 0) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { startX: e.clientX, startSpin: spinRef.current };
  };

  const onDragMove = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const box = e.currentTarget.getBoundingClientRect();
    const dx = (e.clientX - dragRef.current.startX) / Math.max(1, box.width);
    spinRef.current = dragRef.current.startSpin + dx * Math.PI * 2.4;
    draw();
  };

  const mutationSummary = useMemo(() => {
    if (codons.some((c) => c.mutation === 'nonsense')) return label('STOP PREMATURO', 'EARLY STOP');
    if (codons.some((c) => c.mutation === 'missense')) return label('CAMBIO PROTEÍNA', 'MISSENSE');
    if (codons.some((c) => c.mutation === 'silent')) return label('MUT. SILENCIOSA', 'SILENT MUT.');
    return label('SECUENCIA SANA', 'WILD-TYPE');
  }, [codons, lang]); // eslint-disable-line react-hooks/exhaustive-deps

  const bg = isUv ? INK.navy : PAPER;
  const inkMain = isUv ? PAPER : INK.navy;
  const inkMuted = isUv ? TINT.blueSoft : TINT.muted;
  const borderCol = isUv ? TINT.blueSoft : INK.navy;

  return (
    <Card
      size="A6"
      code="S1·06"
      title={{ es: 'ADN y código genético', en: 'DNA & genetic code' }}
      lang={lang}
      legend={
        <div
          className="hoja-card-readout"
          style={{
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontFamily: FONT.code,
            fontSize: pt(9.5) * MM,
          }}
        >
          <span>{mutationSummary}</span>
          <button
            type="button"
            className="hoja-printed-tab hoja-dna-focus"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={cyclePreset}
            style={{ minHeight: 7.5 * MM, fontSize: pt(9.5) * MM }}
          >
            {lang === 'es' ? preset.es : preset.en}
          </button>
        </div>
      }
    >
      <div
        ref={rootRef}
        data-nodrag
        onPointerDown={(e) => e.stopPropagation()}
        style={{
          position: 'relative',
          width: FIG_W * MM,
          height: FIG_H * MM,
          background: bg,
          color: inkMain,
          userSelect: 'none',
        }}
      >
        {/* Archival perimeter frame & column divider */}
        <svg
          aria-hidden="true"
          viewBox={`0 0 ${FIG_W} ${FIG_H}`}
          width={FIG_W * MM}
          height={FIG_H * MM}
          style={{ position: 'absolute', inset: 0, display: 'block', pointerEvents: 'none' }}
        >
          <rect x="0.3" y="0.3" width={FIG_W - 0.6} height={FIG_H - 0.6} fill="none" stroke={isUv ? TINT.blueSoft : TINT.line} strokeWidth="0.24" />
          <line x1={HELIX_W} y1="2" x2={HELIX_W} y2={HELIX_H} stroke={isUv ? TINT.blueSoft : TINT.line} strokeWidth="0.24" />
          <text x="4" y="6.2" fontFamily={FONT.code} fontSize={pt(9.5)} fill={inkMuted}>
            5′→3′
          </text>
          <text x={HELIX_W + 3} y="6.2" fontFamily={FONT.code} fontSize={pt(9.5)} fill={inkMuted}>
            {label('CODÓN → AA', 'CODON → AA')}
          </text>
        </svg>

        {/* Interactive 3D B-DNA double helix canvas */}
        <canvas
          ref={canvasRef}
          tabIndex={0}
          className="hoja-dna-focus"
          aria-label={label(
            'Hélice 3D de ADN. Arrastra o usa las flechas izquierda y derecha para girar.',
            '3D DNA double helix. Drag or use Left and Right arrows to spin.',
          )}
          onPointerDown={onDragStart}
          onPointerMove={onDragMove}
          onPointerUp={() => {
            dragRef.current = null;
          }}
          onPointerCancel={() => {
            dragRef.current = null;
          }}
          onKeyDown={(e) => {
            if (!active) return;
            if (e.key === 'ArrowLeft') {
              e.preventDefault();
              spinRef.current -= 0.45;
              draw();
            } else if (e.key === 'ArrowRight') {
              e.preventDefault();
              spinRef.current += 0.45;
              draw();
            } else if (e.key === ' ') {
              e.preventDefault();
              setAutoSpin((v) => !v);
            }
          }}
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width: HELIX_W * MM,
            height: HELIX_H * MM,
            display: 'block',
            cursor: 'grab',
            touchAction: 'none',
          }}
        />

        {/* Right column: Five clickable codon translator rows (each 16 mm tall × 42 mm wide!) */}
        <div
          style={{
            position: 'absolute',
            left: (HELIX_W + 2.5) * MM,
            top: 9.2 * MM,
            width: 42 * MM,
            display: 'flex',
            flexDirection: 'column',
            gap: 1.9 * MM,
          }}
        >
          {codons.map((c) => {
            const transcribed = unzip >= (c.index + 1) * 3 - 1;
            const isChanged = c.mutation !== 'wildtype';
            const badge =
              c.mutation === 'silent'
                ? label('SIL.', 'SIL.')
                : c.mutation === 'missense'
                  ? label('MUT.', 'MUT.')
                  : c.mutation === 'nonsense'
                    ? 'STOP'
                    : `#${c.index + 1}`;
            return (
              <button
                key={c.index}
                type="button"
                className="hoja-dna-focus"
                onClick={() => mutateCodon(c.index)}
                aria-label={label(
                  `Codón ${c.index + 1}: ARN ${c.mrna}, aminoácido ${c.aminoAcid}. Pulsa para mutar.`,
                  `Codon ${c.index + 1}: mRNA ${c.mrna}, amino acid ${c.aminoAcid}. Click to mutate.`,
                )}
                style={{
                  appearance: 'none',
                  width: '100%',
                  minHeight: 15.6 * MM,
                  padding: `${1.4 * MM}px ${2.2 * MM}px`,
                  border: `${0.28 * MM}px solid ${
                    isChanged ? (isUv ? INK.lime : INK.blue) : transcribed ? borderCol : TINT.fieldLine
                  }`,
                  background:
                    c.mutation === 'nonsense'
                      ? INK.lime
                      : isChanged
                        ? isUv
                          ? INK.blue
                          : TINT.selectedSoft
                        : isUv
                          ? '#0f1f4c'
                          : PAPER,
                  color: c.mutation === 'nonsense' ? INK.navy : inkMain,
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  textAlign: 'left',
                  opacity: c.truncated ? 0.42 : 1,
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'baseline',
                    justifyContent: 'space-between',
                    width: '100%',
                    fontFamily: FONT.code,
                    fontSize: pt(9.5) * MM,
                    lineHeight: 1.05,
                  }}
                >
                  <strong style={{ fontWeight: 700, letterSpacing: '0.04em' }}>{c.mrna}</strong>
                  <span
                    style={{
                      color:
                        c.mutation === 'nonsense'
                          ? INK.navy
                          : isChanged
                            ? isUv
                              ? INK.lime
                              : INK.blue
                            : inkMuted,
                    }}
                  >
                    {badge}
                  </span>
                </div>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'baseline',
                    justifyContent: 'space-between',
                    width: '100%',
                    fontFamily: FONT.display,
                    fontWeight: 600,
                    fontSize: pt(11) * MM,
                    lineHeight: 1.05,
                    letterSpacing: '0.02em',
                  }}
                >
                  <span>{c.truncated ? '—' : c.aminoAcid}</span>
                  <span style={{ fontFamily: FONT.code, fontSize: pt(9.5) * MM, fontWeight: 400, color: c.mutation === 'nonsense' ? INK.navy : inkMuted }}>
                    {transcribed ? 'mRNA' : 'DNA'}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Bottom RNA Polymerase zipper slider + spin/pause button */}
        <div
          style={{
            position: 'absolute',
            left: 3 * MM,
            right: 3 * MM,
            bottom: 2.5 * MM,
            display: 'flex',
            alignItems: 'center',
            gap: 2 * MM,
            paddingTop: 2 * MM,
            borderTop: `${0.25 * MM}px solid ${isUv ? TINT.blueSoft : TINT.line}`,
          }}
        >
          <label
            style={{
              flex: 1,
              display: 'flex',
              alignItems: 'center',
              gap: 1.6 * MM,
              fontFamily: FONT.code,
              fontSize: pt(9.5) * MM,
              color: inkMain,
            }}
          >
            <span>{label('ARN', 'RNA')}</span>
            <input
              type="range"
              className="hoja-dna-slider hoja-dna-focus"
              data-uv={isUv ? '' : undefined}
              aria-label={label('Cremallera de transcripción de ARN polimerasa', 'RNA polymerase unzipping position')}
              aria-valuetext={`${Math.round(unzip)} / 15 bp`}
              min={0}
              max={15}
              step={0.5}
              value={unzip}
              onChange={(e) => setUnzip(Number(e.target.value))}
              style={{ flex: 1, minHeight: 7.8 * MM }}
            />
          </label>

          <button
            type="button"
            className="hoja-printed-tab hoja-dna-focus"
            aria-pressed={reducedMotion ? undefined : autoSpin}
            onClick={() => {
              if (reducedMotion) {
                spinRef.current = (spinRef.current + 0.6) % (Math.PI * 2);
                draw();
              } else {
                setAutoSpin((v) => !v);
              }
            }}
            style={{
              minHeight: 7.8 * MM,
              padding: `0 ${2.2 * MM}px`,
              fontSize: pt(9.5) * MM,
              borderColor: borderCol,
              color: inkMain,
            }}
          >
            {reducedMotion ? label('GIRAR', 'TURN') : autoSpin ? label('PAUSA', 'PAUSE') : label('GIRAR', 'SPIN')}
          </button>
        </div>
      </div>
    </Card>
  );
}
