// The published board, copied from production by scripts/hoja/snapshot-live.mjs.
// Same stored shape as fixtures/demo-content.json and fixtures/site-settings.json,
// read the same way the live board reads a database row.
//
// At build time Vite splits entries.json and settings.json so the entry bundle
// carries only face metadata, image previews, and core board settings; full
// dossier bodies load with the reader and passport stamps load with the poster.
import { hydrateEntry } from '../../../lib/entry-storage';
import type { StoredPortfolioEntry } from '../../../types/content';
import entriesLite from 'virtual:hoja-entries-lite';
import settingsCore from 'virtual:hoja-settings-core';

export const snapshotEntries: StoredPortfolioEntry[] = entriesLite.map((entry) => hydrateEntry(entry));

export const snapshotSettings: Record<string, unknown> = settingsCore;
