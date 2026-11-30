// The published board, copied from production by scripts/hoja/snapshot-live.mjs.
// Same stored shape as fixtures/demo-content.json and fixtures/site-settings.json,
// read the same way the live board reads a database row.
import { hydrateEntry } from '../../../lib/entry-storage';
import type { StoredPortfolioEntry } from '../../../types/content';
import entriesRaw from './entries.json';
import settingsRaw from './settings.json';

export const snapshotEntries: StoredPortfolioEntry[] = (entriesRaw as unknown as StoredPortfolioEntry[])
  .map((entry) => hydrateEntry(entry));

export const snapshotSettings: Record<string, unknown> = Object.fromEntries(
  (settingsRaw as Array<{ key: string; value: unknown }>).map((row) => [row.key, row.value]),
);
