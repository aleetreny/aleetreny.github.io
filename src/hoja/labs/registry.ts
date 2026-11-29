// Lab pages: one per workstream, at /hoja/#/lab/<name>. A lab is a file
// src/hoja/labs/<name>.lab.tsx exporting `title` and a default component.
// Add your own file; never edit somebody else's.

import { lazy, type ComponentType } from 'react';

type LabModule = { default: ComponentType; title?: string };

const titles = import.meta.glob<string>('./*.lab.tsx', { eager: true, import: 'title' });
const modules = import.meta.glob<LabModule>('./*.lab.tsx');

export type Lab = { name: string; title: string; Component: ComponentType };

export const LABS: Lab[] = Object.keys(modules)
  .map((path) => {
    const name = path.replace('./', '').replace('.lab.tsx', '');
    return { name, title: titles[path] ?? name, Component: lazy(modules[path]) };
  })
  .sort((a, b) => a.name.localeCompare(b.name));
