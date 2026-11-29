export type RollerSample = { y: number; z: number; rotate: number; turned: number };

/** s is arc length down the reading surface, with y=0 at the upper
 * tangency and y=flat at the lower. CSS z points toward the reader.
 * A quarter-turn is the last visible point of each cylinder. */
export function rollerPose(s: number, flat: number, radius: number): RollerSample {
  if (s >= 0 && s <= flat) return { y: s, z: 0, rotate: 0, turned: 0 };
  const sign = s < 0 ? -1 : 1;
  const tangent = s < 0 ? 0 : flat;
  const angle = Math.abs(s - tangent) / radius;
  return {
    y: tangent + sign * radius * Math.sin(angle),
    z: -2 * radius * Math.sin(angle / 2) ** 2,
    rotate: -sign * angle,
    turned: angle,
  };
}

/** Lower bound used to visit only the lines currently over a roller. */
export function firstLineAfter(lines: readonly { center: number }[], offset: number): number {
  let first = 0;
  let last = lines.length;
  while (first < last) {
    const mid = (first + last) >>> 1;
    if (lines[mid].center < offset) first = mid + 1;
    else last = mid;
  }
  return first;
}
