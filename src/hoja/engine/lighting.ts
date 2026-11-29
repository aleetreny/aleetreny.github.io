import { LIGHT } from '../tokens';
import { dot, scale, sub, type Vec3 } from './geometry';
import { clamp } from './spring';

const lamp = scale(LIGHT, 1 / Math.hypot(LIGHT.x, LIGHT.y, LIGHT.z));

/** Opacity of the navy multiply plate above the printed artwork. */
export function lambert(normal: Vec3): number {
  return clamp((lamp.z - dot(normal, lamp)) * 0.57, 0, 0.63);
}

export function contactShade(angle: number, normal: Vec3, centre: Vec3, neighbour: Vec3): number {
  const rise = dot(normal, sub(neighbour, centre));
  return 0.46 * clamp(rise / 8) * Math.sin(Math.abs(angle) / 2);
}

export function castShadow(point: Vec3) {
  return { x: point.x - point.z * LIGHT.x / LIGHT.z, y: point.y - point.z * LIGHT.y / LIGHT.z };
}

export type CreaseWear = { count: number; intensity: number; rest: number };
export type WearModel = (count: number, lastSign: number) => CreaseWear;

export const paperWear: WearModel = (count, lastSign) => {
  const intensity = 1 - Math.exp(-count / 3);
  return { count, intensity, rest: lastSign * intensity * 3.4 * Math.PI / 180 };
};
