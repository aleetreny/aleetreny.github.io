import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { RECTO_PLATES } from './imposition';
import { cards, entryBySlug, faceForEntry, publishedEntries, tour } from './model';
import { RECTO_FACE_DEFS } from '../faces/registry';
import { DOODLES } from '../pictograms';
import { RECTO_FACES } from '../sheet/ids';

describe('recto imposition', () => {
  it('has a readable face for every published dossier, with no orphaned reading links', () => {
    const entries = Object.values(RECTO_FACE_DEFS).flatMap(({ entries }) => entries);
    expect(Object.keys(RECTO_FACE_DEFS)).toEqual(RECTO_FACES);
    expect([...new Set(entries)].sort()).toEqual(publishedEntries.map(({ slug }) => slug).sort());
    for (const slug of entries) {
      expect(entryBySlug(slug), slug).toBeDefined();
      expect(faceForEntry(slug), slug).toBeDefined();
    }
    for (const { id, entries: openers, Component } of Object.values(RECTO_FACE_DEFS)) {
      const html = renderToStaticMarkup(createElement(Component, {
        id, lang: 'es', state: 'focus', light: 'day', reading: null, onGo() {}, onRead() {},
      }));
      for (const slug of openers) expect(html, id).toContain(`data-read-title="${slug}"`);
    }
    expect(RECTO_FACE_DEFS.B3.entries).toContain('diary');
    expect(RECTO_FACE_DEFS.C4.entries).toContain('podcast');
  });

  it('places every card on the recto or gives it an explicit drawing on the poster', () => {
    const recto = RECTO_FACES.flatMap((id) => {
      const { Component } = RECTO_FACE_DEFS[id];
      const html = renderToStaticMarkup(createElement(Component, {
        id, lang: 'es', state: 'focus', light: 'day', reading: null, onGo() {}, onRead() {},
      }));
      return [...html.matchAll(/data-board-card="([^"]+)"/g)].map((match) => match[1]);
    });
    // Poster doodles use fixed card IDs and the shared pictogram family. A new
    // scrap or stamp still needs an explicit job in the poster's imposition.
    const poster = Object.keys(DOODLES).map((kind) => `scrap-${kind}`);
    expect([...recto, ...poster].sort()).toEqual(cards.map(({ id }) => id).sort());
  });

  it('locates every fixture tour stop', () => {
    expect(RECTO_PLATES.flatMap(({ tour }) => tour).sort()).toEqual(tour.stops.map(({ id }) => id).sort());
  });
});
