// Ambient loops on the table sleep when nobody is using the object.
//
// The whole table can show sixty-odd instruments at once, and every visible
// one is `active`. An object whose simulation runs on its own (a pendulum, a
// beating heart, a ripple tank) asks this hook whether to keep its loop
// running: it stays awake while the pointer is over it, while it is brought
// close, and for a while after the last touch or key press; then it sleeps
// and its last frame stays printed. Any pointer or key contact wakes it.

import { useEffect, useState } from 'react';

export const AWAKE_MS = 15_000;

function figureOf(kind: string, target: EventTarget | null) {
  return target instanceof Element ? target.closest(`[data-object="${kind}"]`) : null;
}

export function useAwake(kind: string, active: boolean, ms = AWAKE_MS) {
  const [awake, setAwake] = useState(true);

  useEffect(() => {
    if (!active) return;
    let hovered = false;
    let timer = 0;
    const exhibited = () => Boolean(document.querySelector(`[data-object="${kind}"]`)?.closest('[data-exhibited]'));
    const schedule = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (hovered || exhibited()) schedule();
        else setAwake(false);
      }, ms);
    };
    const wake = () => {
      setAwake(true);
      schedule();
    };
    const onHover = (event: Event) => {
      hovered = (event as CustomEvent<string | null>).detail === kind;
      if (hovered) wake();
    };
    const onContact = (event: Event) => {
      if (figureOf(kind, event.target)) wake();
    };
    wake();
    window.addEventListener('hoja-object-hover', onHover);
    window.addEventListener('pointerdown', onContact, true);
    window.addEventListener('pointermove', onContact, true);
    window.addEventListener('keydown', onContact, true);
    window.addEventListener('focusin', onContact, true);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('hoja-object-hover', onHover);
      window.removeEventListener('pointerdown', onContact, true);
      window.removeEventListener('pointermove', onContact, true);
      window.removeEventListener('keydown', onContact, true);
      window.removeEventListener('focusin', onContact, true);
    };
  }, [active, kind, ms]);

  return active && awake;
}
