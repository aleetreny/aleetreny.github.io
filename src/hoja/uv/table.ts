// What the night crew writes on the table, object by object.

import { bi, type Bi } from '../i18n';
import { GREETINGS } from '../objects/splitflap/greetings';
import type { Hand } from './kinds';

/** One tag per table object, written just above it. Missing kinds are skipped. */
export const OBJECT_TAGS: Record<string, Bi> = {
  arcade: bi('¡récord! (mío)', 'high score! (mine)'),
  benford: bi('1 > 9, siempre', '1 > 9, always'),
  blackhole: bi('no te acerques', 'don’t get close'),
  braess: bi('+ calles = + atasco', '+ roads = + traffic'),
  buffon: bi('π con agujas', 'π from needles'),
  calculator: bi('6 × 9 = 42', '6 × 9 = 42'),
  chladni: bi('arena que baila', 'dancing sand'),
  chloroplast: bi('funciona con sol', 'solar powered'),
  coin: bi('¿cara o cruz?', 'heads or tails?'),
  descent: bi('todo cuesta abajo', 'all downhill'),
  dilemma: bi('¿te fías?', 'trust me?'),
  donotpress: bi('NO. (vale, sí)', 'DON’T. (ok, do)'),
  dunes: bi('esto lo hizo el viento', 'the wind did this'),
  epicycles: bi('Ptolomeo lo sabía', 'Ptolemy knew'),
  ferrofluid: bi('¡pinchos!', 'spiky!'),
  flower: bi('¡riégame!', 'water me!'),
  galton: bi('campana ✓', 'bell curve ✓'),
  garden: bi('riégame', 'water me'),
  hourglass: bi('aún hay tiempo', 'still time'),
  illusion: bi('son iguales, de verdad', 'same size, really'),
  life: bi('sigue vivo', 'still alive'),
  lorenz: bi('efecto mariposa', 'butterfly effect'),
  montyhall: bi('¡CAMBIA!', 'SWITCH!'),
  nautilus: bi('φ ≈ 1,618', 'φ ≈ 1.618'),
  pcalamp: bi('PC1 lo explica todo', 'PC1 explains it all'),
  petri: bi('no tocar', 'do not touch'),
  physarum: bi('+ listo que el metro', 'smarter than the tube'),
  randomwalk: bi('¿a dónde vas?', 'where to?'),
  regression: bi('r² aceptable', 'r², fine'),
  saturn: bi('¡ponle un anillo!', 'put a ring on it'),
  simpson: bi('¡depende!', 'it depends!'),
  splitflap: bi(`${GREETINGS.length} holas, 0 adiós`, `${GREETINGS.length} hellos, 0 byes`),
  telescope: bi('¿ves algo?', 'see anything?'),
  uvswitch: bi('apágame', 'switch me off'),
  voronoi: bi('mi zona', 'my turf'),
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
  hourglass: bi('ESPERANDO PIEZA', 'WAITING FOR A PART'),
};
