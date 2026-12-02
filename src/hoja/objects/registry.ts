// Every object on the table, found by folder. See ./types.ts.

import { lazy, type ComponentType } from 'react';
import type { ObjectMeta, ObjectModule, ObjectProps } from './types';

const metas = import.meta.glob<{ meta: ObjectMeta }>('./*/meta.ts', { eager: true });
const modules = import.meta.glob<ObjectModule>('./*/index.tsx');

export type RegisteredObject = {
  meta: ObjectMeta;
  Component: ComponentType<ObjectProps>;
  load?: () => Promise<ObjectModule>;
};

const folderOf = (path: string) => path.split('/')[1];

export const OBJECTS: RegisteredObject[] = Object.entries(metas)
  .map(([path, mod]) => {
    const folder = folderOf(path);
    const importer = modules[`./${folder}/index.tsx`];
    if (!importer) throw new Error(`Object ${folder} has meta.ts but no index.tsx`);
    if (mod.meta.kind !== folder) throw new Error(`Object folder ${folder} declares kind ${mod.meta.kind}`);
    let pending: Promise<ObjectModule> | undefined;
    const load = () => pending ??= importer().catch((error: unknown) => {
      pending = undefined;
      throw error;
    });
    return { meta: mod.meta, Component: lazy(load) as unknown as ComponentType<ObjectProps>, load };
  })
  .sort((a, b) => a.meta.cluster.localeCompare(b.meta.cluster) || a.meta.kind.localeCompare(b.meta.kind));

export function objectByKind(kind: string): RegisteredObject | undefined {
  return OBJECTS.find((object) => object.meta.kind === kind);
}

/** Kick off the lazy chunk import before an object scrolls into view. */
export function preloadObject(kind: string) {
  void objectByKind(kind)?.load?.().catch(() => { /* The visible load can retry. */ });
}
