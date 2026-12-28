import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig, type Plugin } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { buildJonBarron } from './scripts/jonbarron/build.mjs';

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

type BundleEntry = {
  type: string;
  fileName: string;
  facadeModuleId?: string | null;
  moduleIds?: string[];
  imports?: string[];
  viteMetadata?: { importedCss?: Set<string> };
};

/** Eliminates the extra waterfall RTT for adaptive Phone vs Desktop lazy shells
 *  and deep-linked routes by emitting a tiny inline head script that preloads
 *  only the active shell's JS + CSS chunks at t=0ms. */
function hojaAdaptivePreloadPlugin(): Plugin {
  let base = '/';
  return {
    name: 'hoja-adaptive-preload',
    configResolved(config) {
      base = config.base.endsWith('/') ? config.base : `${config.base}/`;
    },
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        if (!ctx.bundle || !ctx.filename.endsWith('/hoja/index.html')) return html;

        const chunks = (Object.values(ctx.bundle) as BundleEntry[]).filter((item) => item.type === 'chunk');
        const byFile = new Map(chunks.map((c) => [c.fileName, c]));
        const alreadyPreloaded = new Set(
          [...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1]),
        );

        // Some dynamic imports share a chunk and have no entry facade.
        const findChunk = (suffix: string) =>
          chunks.find((c) => c.facadeModuleId?.replaceAll('\\', '/').endsWith(suffix))
          ?? chunks.find((c) => c.moduleIds?.some((id) => id.replaceAll('\\', '/').endsWith(suffix)));

        const collect = (entry: BundleEntry | undefined) => {
          if (!entry) return { js: [] as string[], css: [] as string[] };
          const js = new Set<string>();
          const css = new Set<string>();
          const visit = (chunk: BundleEntry) => {
            const url = `${base}${chunk.fileName}`;
            if (js.has(url)) return;
            if (!alreadyPreloaded.has(url)) js.add(url);
            for (const style of chunk.viteMetadata?.importedCss ?? []) {
              const styleUrl = `${base}${style}`;
              if (!alreadyPreloaded.has(styleUrl)) css.add(styleUrl);
            }
            for (const dep of chunk.imports ?? []) {
              const next = byFile.get(dep);
              if (next) visit(next);
            }
          };
          visit(entry);
          return { js: [...js], css: [...css] };
        };

        const objectChunks = chunks.filter((c) => /hoja-objects-[^/]+\.js$/.test(c.fileName));
        const collectList = (entries: BundleEntry[]) => {
          const js = new Set<string>();
          const css = new Set<string>();
          for (const entry of entries) {
            const c = collect(entry);
            for (const u of c.js) js.add(u);
            for (const u of c.css) css.add(u);
          }
          return { js: [...js], css: [...css] };
        };

        const manifest = {
          phone: collect(findChunk('/src/hoja/phoneNext/PhoneNextApp.tsx')),
          desktop: collect(findChunk('/src/hoja/shell/DesktopApp.tsx')),
          galley: collect(findChunk('/src/hoja/reader/Galley.tsx')),
          cv: collect(findChunk('/src/hoja/shell/CvView.tsx')),
          poster: collect(findChunk('/src/hoja/poster/faces.tsx')),
          phoneVerso: collect(findChunk('/src/hoja/phoneNext/tabs/TravelTab.tsx')),
          objects: collectList(objectChunks),
        };

        // Preload the above-the-fold cover latin fonts so they travel in
        // parallel with JS over the same HTTP/2 origin without FOUT.
        const heroFontPatterns = [
          /\/barlow-condensed-700-latin-(?!ext-)[^/]+\.woff2$/,
          /\/barlow-400-latin-(?!ext-)[^/]+\.woff2$/,
          /\/barlow-700-latin-(?!ext-)[^/]+\.woff2$/,
          /\/jetbrains-mono-latin-(?!ext-)[^/]+\.woff2$/,
        ];
        const assets = (Object.values(ctx.bundle) as BundleEntry[]).filter((item) => item.type === 'asset');
        const fontPreloads = assets
          .filter((item) => heroFontPatterns.some((re) => re.test(`/${item.fileName}`)))
          .map((item) => `    <link rel="preload" as="font" type="font/woff2" crossorigin href="${base}${item.fileName}" />`)
          .join('\n');
        const posterPlate = assets.find((item) => /\/plate-[^/]+\.svg$/.test(`/${item.fileName}`));
        const posterPlateUrl = posterPlate ? `${base}${posterPlate.fileName}` : '';
        const coverPortraitUrl = `${base}hoja/img/cover-portrait-s.webp`;

        const script = `<script>(function(){var m=${JSON.stringify(manifest)};var h=document.head;var p=matchMedia('(max-width: 720px), ((pointer: coarse) and (max-height: 500px))').matches;var r=location.hash||'';var list=[p?m.phone:m.desktop];if(!r||r==='#'||r==='#/'||/^#\\/A1(?:\\?|$)/i.test(r)){var cp=document.createElement('link');cp.rel='preload';cp.as='image';cp.fetchPriority='high';cp.href=${JSON.stringify(coverPortraitUrl)};h.appendChild(cp);}if(/^#\\/cv(?:\\?|$)/.test(r))list.push(m.cv);else if(/^#\\/(?:reverso|mesa)(?:\\/|\\?|$)/.test(r)){list.push(p?m.phoneVerso:m.poster);if(!p){list.push(m.objects);if(${JSON.stringify(posterPlateUrl)}){var pl=document.createElement('link');pl.rel='preload';pl.as='image';pl.fetchPriority='high';pl.href=${JSON.stringify(posterPlateUrl)};h.appendChild(pl);}}}else if(!p&&/^#\\/abierta(?:\\/|\\?|$)/.test(r)){list.push(m.objects);}else if(/^#\\/[A-Ha-h][1-4]\\/[^?]+/.test(r))list.push(m.galley);var seen={};for(var i=0;i<list.length;i++){var b=list[i];if(!b)continue;for(var j=0;j<b.css.length;j++){var u=b.css[j];if(seen[u])continue;seen[u]=1;var l=document.createElement('link');l.rel='stylesheet';l.crossOrigin='';l.href=u;h.appendChild(l);}for(var k=0;k<b.js.length;k++){var s=b.js[k];if(seen[s])continue;seen[s]=1;var ml=document.createElement('link');ml.rel='modulepreload';ml.crossOrigin='';ml.href=s;h.appendChild(ml);}}})();</script>`;

        // Place the font preloads and adaptive preload script BEFORE Vite's
        // stylesheet/module tags so the inline script runs immediately at t=0ms
        // without blocking on main.css first.
        const injection = `${fontPreloads ? `${fontPreloads}\n` : ''}    ${script}\n    `;
        const marker = '<script type="module"';
        return html.includes(marker)
          ? html.replace(marker, `${injection}${marker}`)
          : html.replace('</head>', `${injection}</head>`);
      },
    },
  };
}

const COVER_OBJECTS = new Set(['uvswitch', 'splitflap']);

/** Packs the 65 non-cover tabletop objects into 5 cluster chunks (instead of 65
 *  individual HTTP/2 module waterfalls) while keeping cover companions tiny. */
function objectClusterGroups() {
  const root = resolve(process.cwd(), 'src/hoja/objects');
  const clusters = new Map<string, string[]>();
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    if (!entry.isDirectory() || COVER_OBJECTS.has(entry.name)) continue;
    const metaPath = resolve(root, entry.name, 'meta.ts');
    if (!existsSync(metaPath)) continue;
    const match = /cluster:\s*'([^']+)'/.exec(readFileSync(metaPath, 'utf8'));
    const cluster = match?.[1]?.toLowerCase() ?? 'misc';
    const list = clusters.get(cluster) ?? [];
    list.push(entry.name);
    clusters.set(cluster, list);
  }
  return [...clusters.entries()].map(([cluster, dirs]) => ({
    name: `hoja-objects-${cluster}`,
    test: new RegExp(`src[\\\\/]hoja[\\\\/]objects[\\\\/](?:${dirs.join('|')})[\\\\/](?!meta\\.ts)`),
    priority: 15,
  }));
}

/** Keeps the zero-JS Jon Barron site synced with src/hoja/content/snapshot and
 *  serves static subdirectory index.html files cleanly during `vite dev`. */
function jonBarronSyncPlugin(): Plugin {
  const watched = [
    ENTRIES_PATH,
    SETTINGS_PATH,
    resolve(SNAPSHOT_DIR, 'images.json'),
    resolve(process.cwd(), 'public/jb/img/manifest.json'),
    resolve(process.cwd(), 'src/hoja/faces/sectionData.ts'),
    resolve(process.cwd(), 'src/hoja/faces/awards.ts'),
    resolve(process.cwd(), 'src/hoja/poster/cities.ts'),
    resolve(process.cwd(), 'src/hoja/poster/landscape.ts'),
  ];
  const publicDir = resolve(process.cwd(), 'public');
  return {
    name: 'jon-barron-sync',
    buildStart() {
      buildJonBarron();
    },
    configureServer(server) {
      buildJonBarron();
      for (const file of watched) server.watcher.add(file);
      server.watcher.on('change', (file) => {
        if (watched.includes(resolve(file))) {
          buildJonBarron();
          server.ws.send({ type: 'full-reload' });
        }
      });
      server.middlewares.use((req, res, next) => {
        const rawUrl = req.url;
        if (!rawUrl) return next();
        const [pathname, query = ''] = rawUrl.split('?');
        if (/^\/(?:es|d|travels|cv)(?:\/.*)?$/.test(pathname) && (!pathname.endsWith('.html') || pathname.endsWith('/index.html'))) {
          const clean = pathname.replace(/\/index\.html$/, '').replace(/\/+$/, '');
          const candidate = resolve(publicDir, clean.slice(1), 'index.html');
          if (existsSync(candidate)) {
            if (!pathname.endsWith('/') && !pathname.endsWith('/index.html')) {
              res.statusCode = 302;
              res.setHeader('Location', `${clean}/${query ? `?${query}` : ''}`);
              res.end();
              return;
            }
            res.statusCode = 200;
            res.setHeader('Content-Type', 'text/html; charset=utf-8');
            res.setHeader('Cache-Control', 'no-cache');
            res.end(readFileSync(candidate));
            return;
          }
        }
        next();
      });
    },
  };
}

export default defineConfig({
  base: process.env.GITHUB_PAGES_BASE_PATH ?? '/',
  plugins: [react(), jonBarronSyncPlugin(), hojaSnapshotSplitPlugin(), hojaAdaptivePreloadPlugin()],
  build: {
    outDir: 'dist',
    sourcemap: true,
    rolldownOptions: {
      // Publish only the official Jon Barron static site at / (EN) and /es/ (ES).
      // Legacy v2 (/v2/) and Una hoja v3 (/hoja/) remain in the repo for local
      // reference/tests but are not built or deployed to GitHub Pages.
      input: {
        main: 'index.html',
      },
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'react-vendor',
              test: /node_modules[\\/](?:react|react-dom|scheduler)[\\/]/,
              priority: 40,
            },
            {
              // Shared by the phone map, reader, poster and a desktop instrument.
              // Packing projections into that instrument pulls the entire desk
              // (and two clusters of objects) into the phone's idle preloads.
              name: 'hoja-geo',
              test: /node_modules[\\/](?:d3-geo|d3-array|internmap)[\\/]/,
              priority: 30,
            },
            {
              name: 'hoja-core',
              test: /(?:src[\\/]lib[\\/](?:i18n-text|entry-storage)\.ts|src[\\/]hoja[\\/](?:i18n|tokens|sheet[\\/]ids|content[\\/](?:imposition|model|snapshot[\\/]index)|shell[\\/](?:routeCore|prefetch|uvLazy)|uv[\\/]notes|faces[\\/](?:awards|sectionData)|pictograms[\\/]Specimens|poster[\\/]meta)\.[a-z]+|virtual:hoja-(?:entries-lite|settings-core)|src[\\/]hoja[\\/]content[\\/]snapshot[\\/]images\.json)$/,
              priority: 25,
            },
            {
              name: 'hoja-desktop',
              test: /src[\\/]hoja[\\/](?:engine[\\/]|physics[\\/]|table[\\/]|objects[\\/](?:kit[\\/]|registry\.ts)|faces[\\/](?:registry|RectoFace|Plates|SectionCompositions|Furniture|grid)\.[a-z]+|shell[\\/](?:Paper|PaperPopUps|Locator|Exhibit|scene|drawing|framing|companions|routes|loupe)\.[a-z]+)/,
              priority: 20,
            },
            ...objectClusterGroups(),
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
