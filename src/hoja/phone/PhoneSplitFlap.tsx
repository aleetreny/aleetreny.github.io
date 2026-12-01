import { useCallback, useEffect, useRef, useState } from 'react';
import { bi, tx, type Lang } from '../i18n';
import { GREETINGS, nextGreeting, paddles } from '../objects/splitflap/greetings';
import type { Light } from '../table/types';

const TICK = 52;
const NOISE = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const SPANISH = 0;

/** Touch-native split-flap greetings board for the phone cover (A1).
 *  Starts on HOLA and spins left-to-right to another of the 107 languages on tap. */
export function PhoneSplitFlap({ lang, light, reduced }: { lang: Lang; light: Light; reduced: boolean }) {
  const [index, setIndex] = useState(SPANISH);
  const [shown, setShown] = useState<string[][]>(() => [
    paddles(GREETINGS[SPANISH].flap),
    paddles(tx(GREETINGS[SPANISH].language, lang)),
  ]);
  const [turning, setTurning] = useState(false);
  const queues = useRef<string[][][]>([]);
  const current = useRef(index);
  const timer = useRef<number | null>(null);
  const greeting = GREETINGS[index];

  const stop = useCallback(() => {
    if (timer.current !== null) window.clearInterval(timer.current);
    timer.current = null;
  }, []);

  const target = useCallback((at: number) => {
    const next = GREETINGS[at];
    return [paddles(next.flap), paddles(tx(next.language, lang))];
  }, [lang]);

  const spinTo = useCallback((rows: string[][]) => {
    stop();
    if (reduced) {
      setShown(rows);
      setTurning(false);
      return;
    }
    queues.current = rows.map((row) => row.map((letter, i) => {
      const noise = Array.from({ length: 3 + i + Math.floor(Math.random() * 2) },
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
      if (left === 0) {
        stop();
        setTurning(false);
      }
    }, TICK);
  }, [reduced, stop]);

  useEffect(() => stop, [stop]);

  const rows = turning ? shown : target(index);

  const flip = () => {
    const next = nextGreeting(current.current);
    current.current = next;
    setIndex(next);
    spinTo(target(next));
  };

  const label = tx(
    bi(
      `Panel de saludos: ${greeting.flap}, en ${tx(greeting.language, 'es').toLowerCase()}. Pulsa para otro idioma.`,
      `Greetings board: ${greeting.flap}, in ${tx(greeting.language, 'en').toLowerCase()}. Tap for another language.`,
    ),
    lang,
  );

  return (
    <button
      type="button"
      className="pm-flap"
      data-uv={light === 'uv' ? '' : undefined}
      data-turning={turning ? '' : undefined}
      onClick={flip}
      aria-label={label}
    >
      <span className="pm-flap-head">
        <span className="pm-flap-kicker">{tx(bi('LLEGADAS', 'ARRIVALS'), lang)}</span>
        <span className="pm-flap-count">
          <code>{String(index + 1).padStart(2, '0')}/{GREETINGS.length}</code>
          <i className="pm-flap-led" aria-hidden="true" />
        </span>
      </span>
      <span className="pm-flap-window" aria-live="polite">
        <span className="pm-flap-row pm-flap-row--word">
          {rows[0].map((ch, i) => (
            <span key={`w-${i}`} className="pm-flap-cell">
              <b key={`${ch}-${i}`} data-turn={turning ? '' : undefined}>{ch}</b>
            </span>
          ))}
        </span>
        <span className="pm-flap-row pm-flap-row--lang">
          {rows[1].map((ch, i) => (
            <span key={`l-${i}`} className="pm-flap-cell pm-flap-cell--sm">
              <b key={`${ch}-${i}`} data-turn={turning ? '' : undefined}>{ch}</b>
            </span>
          ))}
        </span>
      </span>
      <span className="pm-flap-foot">
        <span className="pm-flap-native">{greeting.native}</span>
        <span className="pm-flap-cta">{tx(bi('OTRO ↻', 'AGAIN ↻'), lang)}</span>
      </span>
    </button>
  );
}
