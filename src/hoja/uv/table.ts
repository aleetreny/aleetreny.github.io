// What the night crew writes on the table, object by object.

import { bi, type Bi } from '../i18n';
import { GREETINGS } from '../objects/splitflap/greetings';
import type { Hand } from './kinds';

/** One tag per table object, written just above it. Missing kinds are skipped. */
export const OBJECT_TAGS: Record<string, Bi> = {
  arcade: bi('récord (jugando solo)', 'record (1 player)'),
  benford: bi('caza-trampas', 'catches fakers'),
  blackhole: bi('no devuelve nada', 'no refunds here'),
  braess: bi('+ calles = + atasco', '+ roads = + traffic'),
  buffon: bi('π a lo tonto', 'hardest way to π'),
  calculator: bi('6 × 9 = 42', '6 × 9 = 42'),
  chladni: bi('sal y ruido', 'noisy salt'),
  chloroplast: bi('planta en 2D', 'leaf simulator'),
  coin: bi('está trucada', 'it’s rigged'),
  descent: bi('todo cuesta abajo', 'all downhill'),
  dilemma: bi('traiciona, anda', 'just defect'),
  donotpress: bi('vas a pulsar', 'you’ll press it'),
  dunes: bi('arena, pero nerd', 'nerdy sand'),
  epicycles: bi('demasiados círculos', 'too many circles'),
  ferrofluid: bi('no mancha (aquí)', 'no mess (here)'),
  flower: bi('esta no se muere', 'won’t die on me'),
  galton: bi('siempre sale igual', 'always a bell'),
  garden: bi('cero tomates reales', 'zero real tomatoes'),
  hourglass: bi('pierde el tiempo', 'watch time die'),
  illusion: bi('tu ojo te miente', 'your eyes lie'),
  life: bi('más vivo que yo', 'more life than me'),
  lorenz: bi('caos en tu café', 'chaos in a mug'),
  montyhall: bi('¡CAMBIA!', 'SWITCH!'),
  nautilus: bi('φ ≈ 1,618', 'φ ≈ 1.618'),
  pcalamp: bi('PC1 y a correr', 'PC1 and pray'),
  petri: bi('no chupar', 'do not lick'),
  physarum: bi('moho con mapa', 'smarter than me'),
  randomwalk: bi('como mi carrera', 'my career plan'),
  regression: bi('r²: confía', 'r²: trust me'),
  saturn: bi('sin lunas rotas', 'handle with care'),
  simpson: bi('miente con datos', 'lie with stats'),
  splitflap: bi(`${GREETINGS.length} holas, 0 adiós`, `${GREETINGS.length} hellos, 0 byes`),
  telescope: bi('hay nubes, fijo', 'probably cloudy'),
  uvswitch: bi('basta de UV', 'enough UV'),
  voronoi: bi('no invadas', 'my turf'),
};

/** The measuring instruments get the night crew's stencil, the loud ones a
 *  fat marker; everything else is a pen note. */
export const OBJECT_HANDS: Record<string, Hand> = {
  benford: 'stencil', buffon: 'stencil', calculator: 'stencil', nautilus: 'stencil', regression: 'stencil',
  pcalamp: 'stencil', galton: 'stencil', braess: 'stencil', voronoi: 'stencil', splitflap: 'stencil', saturn: 'spray',
  montyhall: 'spray', donotpress: 'scrawl', ferrofluid: 'scrawl', flower: 'scrawl', arcade: 'spray', blackhole: 'scrawl',
};

/** The ones the crew has taped off, as on the original board, and why. */
export const OBJECT_WORKS: Record<string, Bi> = {
  donotpress: bi('ALGUIEN LO PULSÓ', 'SOMEBODY PRESSED IT'),
  blackhole: bi('SE TRAGÓ AL TÉCNICO', 'IT ATE THE TECHNICIAN'),
  hourglass: bi('ARENA ATASCADA', 'SAND JAMMED'),
};
