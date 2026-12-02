// A schematic slice of the atmospheric-pressure morphology diagram
// (Libbrecht, The Physics of Snow Crystals, 2005, Fig. 2). The thresholds
// group nearby habits for display and are not phase boundaries.
export const HABITS = {
  plate: { es: 'Placa', en: 'Plate' },
  dendrite: { es: 'Dendrita', en: 'Dendrite' },
  needle: { es: 'Aguja', en: 'Needle' },
  column: { es: 'Columna', en: 'Column' },
};

export type Habit = keyof typeof HABITS;
export type Cloud = { temp: number; vapour: number };

export const PRESETS: Record<Habit, Cloud> = {
  plate: { temp: -2, vapour: 0.08 },
  dendrite: { temp: -15, vapour: 0.19 },
  needle: { temp: -5, vapour: 0.23 },
  column: { temp: -5, vapour: 0.08 },
};

export function crystalHabit({ temp, vapour }: Cloud): Habit {
  if (temp <= -32) return 'column';
  if (temp <= -4 && temp >= -8) return vapour >= 0.17 ? 'needle' : 'column';
  if (temp >= -19 && temp <= -12 && vapour >= 0.12) return 'dendrite';
  return 'plate';
}
