// Lab pages: one per workstream, at /hoja/#/lab/<name>. A lab is a file
// src/hoja/labs/<name>.lab.tsx exporting a default component (and, if it
// likes, a `title` the lab page itself may show). Add your own file; never
// edit somebody else's.
//
// Labs are loaded only when opened: nothing here is imported eagerly, so no
// workbench ever ends up in the site's own bundle.

import { lazy, type ComponentType } from 'react';

type LabModule = { default: ComponentType; title?: string };

const modules = import.meta.glob<LabModule>('./*.lab.tsx');

export type Lab = { name: string; Component: ComponentType };

export const LABS: Lab[] = Object.keys(modules)
  .map((path) => {
    const name = path.replace('./', '').replace('.lab.tsx', '');
    return { name, Component: lazy(modules[path]) };
  })
  .sort((a, b) => a.name.localeCompare(b.name));
