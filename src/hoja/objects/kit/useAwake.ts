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

type Contact = { wake: () => void; hover: (inside: boolean) => void };
const contacts = new Map<string, Set<Contact>>();
const captureEvents = ['pointerdown', 'pointermove', 'keydown', 'focusin'] as const;
let hoveredKind: string | null = null;

function onContact(event: Event) {
  const target = event.target;
  const kind = target instanceof Element && target.closest<HTMLElement>('[data-object]')?.dataset.object;
  if (kind) contacts.get(kind)?.forEach(({ wake }) => wake());
}

function onHover(event: Event) {
  const kind = (event as CustomEvent<string | null>).detail;
  if (hoveredKind && hoveredKind !== kind) contacts.get(hoveredKind)?.forEach(({ hover }) => hover(false));
  hoveredKind = kind;
  if (kind) contacts.get(kind)?.forEach(({ hover }) => hover(true));
}

function subscribe(kind: string, contact: Contact) {
  if (!contacts.size) {
    window.addEventListener('hoja-object-hover', onHover);
    for (const type of captureEvents) window.addEventListener(type, onContact, { capture: true, passive: true });
  }
  const listeners = contacts.get(kind) ?? new Set<Contact>();
  listeners.add(contact);
  contacts.set(kind, listeners);
  if (hoveredKind === kind) contact.hover(true);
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
    let hovered = false;
    let timer: number | undefined;
    let deadline = 0;
    let running = false;
    const exhibited = () => Boolean(document.querySelector(`[data-object="${kind}"]`)?.closest('[data-exhibited]'));
    const expire = () => {
      const now = performance.now();
      if (hovered || exhibited()) deadline = now + ms;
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
    const unsubscribe = subscribe(kind, { wake, hover: (inside) => {
      hovered = inside;
      if (inside) wake();
    } });
    return () => {
      window.clearTimeout(timer);
      unsubscribe();
    };
  }, [active, kind, ms]);

  return active && awake;
}
