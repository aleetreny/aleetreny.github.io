function channels(hex: string) {
  return [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16));
}

/** Make a continuous lookup with ink plateaus and softly graded edges. */
export function inkTones(stops: readonly string[]) {
  const rgb = stops.map(channels);
  return Array.from({ length: 256 }, (_, i) => {
    const t = i * (rgb.length - 1) / 255;
    const j = Math.floor(t);
    const u = t - j;
    const blend = u * u * (3 - 2 * u);
    const next = rgb[Math.min(j + 1, rgb.length - 1)];
    return rgb[j].map((v, c) => Math.round(v + (next[c] - v) * blend));
  });
}
