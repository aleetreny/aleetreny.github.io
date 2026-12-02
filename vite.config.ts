import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig, type Plugin } from 'vitest/config';
import react from '@vitejs/plugin-react';

const SNAPSHOT_DIR = resolve(process.cwd(), 'src/hoja/content/snapshot');
const ENTRIES_PATH = resolve(SNAPSHOT_DIR, 'entries.json');
const SETTINGS_PATH = resolve(SNAPSHOT_DIR, 'settings.json');
const CORE_SETTINGS_KEYS = new Set(['board', 'board.tour', 'site.i18n']);

type RawEntry = {
  id: string;
  slug: string;
  status: string;
  title: unknown;
  summary: unknown;
  metadata: Record<string, unknown>;
  blocks?: Array<{ id: string; type: string; position: number; props: Record<string, unknown> }>;
};

const VIRTUAL_IDS = new Set([
  'virtual:hoja-entries-lite',
  'virtual:hoja-entries-bodies',
  'virtual:hoja-settings-core',
  'virtual:hoja-settings-passport',
]);

/** Splits the frozen v3 snapshot at build time without duplicating files on disk:
 *  - faces and phone only ship entry metadata + image blocks (`entries-lite`),
 *    keeping ~240 KB of full dossier prose out of the entry until Galley loads.
 *  - `board.passport` (60 stamps) loads only with the verso poster / reader. */
function hojaSnapshotSplitPlugin(): Plugin {
  return {
    name: 'hoja-snapshot-split',
    resolveId(id) {
      if (VIRTUAL_IDS.has(id)) return `\0${id}`;
      return null;
    },
    load(id) {
      if (id === '\0virtual:hoja-entries-lite') {
        this.addWatchFile(ENTRIES_PATH);
        const entries = JSON.parse(readFileSync(ENTRIES_PATH, 'utf8')) as RawEntry[];
        const lite = entries.map(({ id: entryId, slug, status, title, summary, metadata, blocks }) => ({
          id: entryId,
          slug,
          status,
          title,
          summary,
          metadata,
          blocks: (blocks ?? [])
            .filter((block) => block.type === 'image')
            .sort((a, b) => a.position - b.position),
        }));
        return `export default ${JSON.stringify(lite)};`;
      }
      if (id === '\0virtual:hoja-entries-bodies') {
        this.addWatchFile(ENTRIES_PATH);
        const entries = JSON.parse(readFileSync(ENTRIES_PATH, 'utf8')) as RawEntry[];
        const bodies: Record<string, NonNullable<RawEntry['blocks']>> = {};
        for (const entry of entries) {
          if (entry.status === 'published') {
            bodies[entry.slug] = [...(entry.blocks ?? [])].sort((a, b) => a.position - b.position);
          }
        }
        return `export default ${JSON.stringify(bodies)};`;
      }
      if (id === '\0virtual:hoja-settings-core') {
        this.addWatchFile(SETTINGS_PATH);
        const rows = JSON.parse(readFileSync(SETTINGS_PATH, 'utf8')) as Array<{ key: string; value: unknown }>;
        const core = Object.fromEntries(rows.filter((row) => CORE_SETTINGS_KEYS.has(row.key)).map((row) => [row.key, row.value]));
        return `export default ${JSON.stringify(core)};`;
      }
      if (id === '\0virtual:hoja-settings-passport') {
        this.addWatchFile(SETTINGS_PATH);
        const rows = JSON.parse(readFileSync(SETTINGS_PATH, 'utf8')) as Array<{ key: string; value: unknown }>;
        const passport = rows.find((row) => row.key === 'board.passport')?.value ?? [];
        return `export default ${JSON.stringify(passport)};`;
      }
      return null;
    },
  };
}

export default defineConfig({
  base: process.env.GITHUB_PAGES_BASE_PATH ?? '/',
  plugins: [react(), hojaSnapshotSplitPlugin()],
  build: {
    outDir: 'dist',
    sourcemap: true,
    rolldownOptions: {
      // v3 "Una hoja" at /, the v2 dashboard archived at /v2/, and /hoja/
      // (its address before v3) redirecting to /.
      input: {
        main: 'index.html',
        v2: 'v2/index.html',
        hoja: 'hoja/index.html',
      },
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'react-vendor',
              test: /node_modules[\\/](?:react|react-dom|scheduler)[\\/]/,
              priority: 40,
            },
          ],
        },
      },
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'functions/**/*.test.ts'],
  },
});
