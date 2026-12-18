// A desk split-flap board, 86 × 86 mm, the twin of the UV switch on the cover.
//
// Two rows of paddles: "hello", and the name of its language. It opens in
// Spanish and only changes when it is pressed: then every paddle turns
// through a few letters before it lands, one after another from the left,
// as the real boards do. A word gets exactly as many paddles as it has
// letters, centred, so the board is always symmetric.

import '../kit/object-style.css';
import './splitflap.css';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react';
import { tx } from '../../i18n';
import { FONT, INK, MM, PAPER, TINT, pt } from '../../tokens';
import { BODY_BOX_SHADOW } from '../kit/shadow';
import type { ObjectProps } from '../types';
import { GREETINGS, nextGreeting, paddles } from './greetings';

const W = 86;
const H = 86;
/** Row geometry in mm: paddle width, gap, top, height, type size. */
const ROWS = [
  { w: 7.6, gap: 0.6, top: 17.5, h: 15.5, type: 11 },
  { w: 6.2, gap: 0.5, top: 36, h: 9.5, type: 6.4 },
] as const;
const WINDOW = { x: 6, y: 14, w: 74, h: 48 };
const KEY = { x: 30, y: 67.5, w: 26, h: 10 };
const TICK = 55;
const NOISE = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const SPANISH = 0;

export default function SplitFlap({ lang, active, reducedMotion, table }: ObjectProps) {
  // Under the UV lamp the board turns navy like the switch beside it, and
  // its letters glow.
  const subscribeLight = useCallback((onChange: () => void) => table.on('light', onChange), [table]);
  const uv = useSyncExternalStore(subscribeLight, () => table.light) === 'uv';
  const plate = uv ? INK.navy : PAPER;
  const edge = uv ? TINT.blueSoft : INK.navy;
  const ink = uv ? INK.lime : INK.navy;
  const [index, setIndex] = useState(SPANISH);
  const [shown, setShown] = useState<string[][]>(() => [
    paddles(GREETINGS[SPANISH].flap).map(() => ' '),
    paddles(tx(GREETINGS[SPANISH].language, lang)).map(() => ' '),
  ]);
  const [turning, setTurning] = useState(false);
  const [pressed, setPressed] = useState(false);
  const queues = useRef<string[][][]>([]);
  const current = useRef(index);
  const arrived = useRef(false);
  const timer = useRef<number | null>(null);
  const greeting = GREETINGS[index];

  const stop = useCallback(() => {
    if (timer.current !== null) window.clearInterval(timer.current);
    timer.current = null;
  }, []);

  // Spin every paddle towards the target: a short run of noise, then the
  // letter. Later paddles wait a beat longer, so the word lands left to right.
  const spinTo = useCallback((target: string[][]) => {
    stop();
    if (reducedMotion) { setShown(target); setTurning(false); return; }
    queues.current = target.map((row) => row.map((letter, i) => {
      const noise = Array.from({ length: 3 + i + Math.floor(Math.random() * 3) },
        () => NOISE[Math.floor(Math.random() * NOISE.length)]);
      return [...noise, letter];
    }));
    setTurning(true);
    timer.current = window.setInterval(() => {
      let left = 0;
      const next = queues.current.map((row) => row.map((queue) => {
        left += Math.max(0, queue.length - 2);
        return queue.length > 1 ? queue.shift()! : queue[0];
      }));
      setShown(next);
      if (left === 0) { stop(); setTurning(false); }
    }, TICK);
  }, [reducedMotion, stop]);

  const target = useCallback((at: number) => {
    const next = GREETINGS[at];
    return [paddles(next.flap), paddles(tx(next.language, lang))];
  }, [lang]);

  const another = useCallback(() => {
    const next = nextGreeting(current.current);
    current.current = next;
    setIndex(next);
    spinTo(target(next));
  }, [spinTo, target]);

  // The first time the cover is in view, the Spanish hello turns in.
  useEffect(() => {
    if (!active || arrived.current) return undefined;
    const arrive = window.setTimeout(() => { arrived.current = true; spinTo(target(SPANISH)); }, 520);
    return () => window.clearTimeout(arrive);
  }, [active, spinTo, target]);


  useEffect(() => stop, [stop]);

  // At rest the board shows its greeting in the reader's language, so a
  // language switch relabels it without a spin.
  const settled = shown[0].some((letter) => letter !== ' ');
  const rows = turning || !settled ? shown : target(index);
  const placed = rows.map((row, r) => {
    const { w, gap } = ROWS[r];
    const span = row.length * w + Math.max(0, row.length - 1) * gap;
    return { row, left: WINDOW.x + (WINDOW.w - span) / 2 };
  });

  const press = () => { setPressed(true); window.setTimeout(() => setPressed(false), 140); another(); };
  const label = tx({ es: `Panel de saludos: ${greeting.flap}, en ${tx(greeting.language, 'es').toLowerCase()}. Pulsa para otro idioma.`,
    en: `Greetings board: ${greeting.flap}, in ${tx(greeting.language, 'en').toLowerCase()}. Press for another language.` }, lang);

  return (
    <div
      className="splitflap"
      data-uv={uv ? '' : undefined}
      role="button"
      tabIndex={0}
      aria-label={label}
      aria-live="polite"
      onClick={press}
      onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); press(); } }}
      style={{ position: 'relative', width: W * MM, height: H * MM, cursor: 'pointer', userSelect: 'none', borderRadius: 1.4 * MM, boxShadow: BODY_BOX_SHADOW }}
    >
      <svg viewBox={`0 0 ${W} ${H}`} width={W * MM} height={H * MM} aria-hidden="true" style={{ position: 'absolute', inset: 0, display: 'block' }}>
        <rect x={0.125} y={0.125} width={W - 0.25} height={H - 0.25} rx={1.4} fill={plate} stroke={edge} strokeWidth={0.25} />
        <rect x={2.1} y={2.1} width={W - 4.2} height={H - 4.2} rx={0.9} fill="none" stroke={uv ? INK.blue : TINT.line} strokeWidth={0.25} />
        <text x={WINDOW.x} y={10.6} fontFamily={FONT.code} fontSize={pt(6)} letterSpacing="0.06em" fill={ink}>
          {tx({ es: 'LLEGADAS', en: 'ARRIVALS' }, lang)}
        </text>
        <circle cx={WINDOW.x + WINDOW.w - 1.4} cy={8.9} r={1.25} fill={turning || uv ? INK.lime : PAPER} stroke={edge} strokeWidth={0.25} />
        <rect x={WINDOW.x} y={WINDOW.y} width={WINDOW.w} height={WINDOW.h} rx={0.9} fill={uv ? '#0f1d45' : TINT.paperSoft} stroke={edge} strokeWidth={0.25} />
        <path d={`M${WINDOW.x + 2} 34.25H${WINDOW.x + WINDOW.w - 2}`} stroke={TINT.fieldLine} strokeWidth={0.2} />
        <path d={`M${WINDOW.x + 2} 49H${WINDOW.x + WINDOW.w - 2}`} stroke={TINT.fieldLine} strokeWidth={0.2} />
        <text x={WINDOW.x + 2.2} y={57.4} fontFamily={FONT.code} fontSize={pt(5.5)} fill={uv ? TINT.blueSoft : INK.blue}>
          {String(index + 1).padStart(2, '0')}/{GREETINGS.length}
        </text>
        <text x={WINDOW.x + WINDOW.w - 2.2} y={57.6} textAnchor="end" fontFamily={`${FONT.text}, system-ui, sans-serif`} fontSize={4.2} fill={ink}>
          {greeting.native}
        </text>
        {/* The key: press it, or the board, for another language. */}
        <rect x={KEY.x} y={KEY.y + (pressed ? 0.5 : 0)} width={KEY.w} height={KEY.h} rx={1.2}
          fill={pressed ? INK.lime : plate} stroke={edge} strokeWidth={0.3} />
        {!pressed && <path d={`M${KEY.x + 1} ${KEY.y + KEY.h + 0.5}H${KEY.x + KEY.w - 1}`} stroke={edge} strokeWidth={0.5} strokeLinecap="round" />}
        <text x={W / 2} y={KEY.y + (pressed ? 0.5 : 0) + 6.3} textAnchor="middle" fontFamily={FONT.code} fontSize={pt(6)} letterSpacing="0.05em" fill={pressed ? INK.navy : ink}>
          {tx({ es: 'OTRO ↻', en: 'AGAIN ↻' }, lang)}
        </text>
        <circle cx={9} cy={78} r={1.1} fill="none" stroke={edge} strokeWidth={0.25} />
        <path d="M8.2 78h1.6" stroke={edge} strokeWidth={0.25} />
        <circle cx={77} cy={78} r={1.1} fill="none" stroke={edge} strokeWidth={0.25} />
        <path d="M76.2 78h1.6" stroke={edge} strokeWidth={0.25} />
      </svg>
      {placed.map(({ row: letters, left }, r) => {
        const row = ROWS[r];
        return letters.map((letter, i) => (
          <span key={`${r}-${i}`} className="splitflap-cell" aria-hidden="true" style={{
            left: (left + i * (row.w + row.gap)) * MM, top: row.top * MM, width: row.w * MM, height: row.h * MM,
            '--type': `${row.type * MM}px`,
          } as CSSProperties}>
            <b key={letter + i} data-turn={turning ? '' : undefined}>{letter}</b>
          </span>
        ));
      })}
    </div>
  );
}
