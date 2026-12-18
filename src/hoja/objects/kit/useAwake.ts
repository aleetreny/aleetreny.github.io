// Ambient loops on the table sleep when nobody is using the object.
//
// The whole table can show sixty-odd instruments at once, and every visible
// one is `active`. An object whose simulation runs on its own (a pendulum, a
// beating heart, a ripple tank) asks this hook whether to keep its loop
// running. Once contact stops, it leaves the last frame printed after 15 s.
// Hover entry, pointer movement, or keyboard interaction wake it again.

import { useEffect, useState } from 'react';

export const AWAKE_MS = 15_000;

type Contact = () => void;
const contacts = new Map<string, Set<Contact>>();
const captureEvents = ['pointerdown', 'pointermove', 'keydown', 'focusin'] as const;
let hoveredKind: string | null = null;
let lastMoveCheck = 0;

function onContact(event: Event) {
  if (event.type === 'pointermove') {
    const now = performance.now();
    if (now - lastMoveCheck < 250) return;
    lastMoveCheck = now;
  }
  const target = event.target;
  const host = target instanceof Element ? target.closest<HTMLElement>('[data-object], [data-exhibit-object]') : null;
  const kind = host?.dataset.object ?? host?.dataset.exhibitObject;
  if (kind) contacts.get(kind)?.forEach((wake) => wake());
}

function onHover(event: Event) {
  const kind = (event as CustomEvent<string | null>).detail;
  hoveredKind = kind;
  if (kind) contacts.get(kind)?.forEach((wake) => wake());
}

function subscribe(kind: string, contact: Contact) {
  if (!contacts.size) {
    window.addEventListener('hoja-object-hover', onHover);
    for (const type of captureEvents) window.addEventListener(type, onContact, { capture: true, passive: true });
  }
  const listeners = contacts.get(kind) ?? new Set<Contact>();
  listeners.add(contact);
  contacts.set(kind, listeners);
  if (hoveredKind === kind) contact();
  return () => {
    listeners.delete(contact);
    if (!listeners.size) contacts.delete(kind);
    if (contacts.size) return;
    window.removeEventListener('hoja-object-hover', onHover);
    for (const type of captureEvents) window.removeEventListener(type, onContact, true);
    hoveredKind = null;
  };
}

export function useAwake(kind: string, active: boolean, ms = AWAKE_MS) {
  const [awake, setAwake] = useState(true);

  useEffect(() => {
    if (!active) return;
    let timer: number | undefined;
    let deadline = 0;
    let running = false;
    const expire = () => {
      const now = performance.now();
      if (deadline > now) timer = window.setTimeout(expire, deadline - now);
      else {
        timer = undefined;
        running = false;
        setAwake(false);
      }
    };
    const wake = () => {
      deadline = performance.now() + ms;
      if (!running) {
        running = true;
        setAwake(true);
      }
      timer ??= window.setTimeout(expire, ms);
    };
    wake();
    const unsubscribe = subscribe(kind, wake);
    return () => {
      window.clearTimeout(timer);
      unsubscribe();
    };
  }, [active, kind, ms]);

  return active && awake;
}
