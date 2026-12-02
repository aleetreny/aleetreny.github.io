import { focus, open, packet, spread, type Configuration } from '../engine';
import type { Route } from './routeCore';

export * from './routeCore';

export function configuration(route: Route): Configuration {
  if (route.kind === 'face') return focus(route.face);
  if (route.kind === 'spread') return spread(route.size);
  if (route.kind === 'cv') return focus('B1');
  if (route.kind === 'verso' || route.kind === 'table') return open('verso');
  if (route.kind === 'recto') return open('recto');
  return packet;
}
