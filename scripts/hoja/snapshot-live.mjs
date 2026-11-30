#!/usr/bin/env node
// Copy the published board from production into Una hoja.
//
//   node scripts/hoja/snapshot-live.mjs
//
// The live site reads its dossiers and board settings from Neon at runtime,
// and the owner edits them there. Una hoja is typeset to the millimetre, so it
// reads a frozen copy instead: src/hoja/content/snapshot/{entries,settings}.json,
// in the same stored shape as fixtures/demo-content.json and
// fixtures/site-settings.json. Run this, review the diff, then commit.
// Only the public, anonymous read path is used.

import { createClient } from '@neondatabase/neon-js';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const AUTH = process.env.VITE_NEON_AUTH_URL ?? 'https://ep-restless-art-ayzvh2yg.neonauth.c-5.us-east-2.aws.neon.tech/neondb/auth';
const DATA = process.env.VITE_NEON_DATA_API_URL ?? 'https://ep-restless-art-ayzvh2yg.apirest.c-5.us-east-2.aws.neon.tech/neondb/rest/v1';
const out = (name) => fileURLToPath(new URL(`../../src/hoja/content/snapshot/${name}`, import.meta.url));

const client = createClient({ auth: { url: AUTH, allowAnonymous: true }, dataApi: { url: DATA } });
const read = async (query) => {
  const { data, error } = await query;
  if (error) throw new Error(error.message ?? String(error));
  return data;
};

const entries = await read(client.from('content_entries')
  .select('id,version,slug,title,summary,entry_type,status,metadata,published_at').eq('status', 'published'));
const blocks = await read(client.from('content_blocks').select('id,entry_id,block_type,position,props,layout'));
const settings = await read(client.from('site_settings').select('key,value'));

const byEntry = new Map();
for (const block of blocks) {
  const list = byEntry.get(block.entry_id) ?? [];
  list.push({ id: block.id, type: block.block_type, position: block.position, props: block.props ?? {}, layout: block.layout ?? {} });
  byEntry.set(block.entry_id, list);
}
const stored = entries
  .map((entry) => ({
    id: entry.id, version: entry.version, slug: entry.slug, title: entry.title, summary: entry.summary,
    entryType: entry.entry_type, status: entry.status, publishedAt: entry.published_at, metadata: entry.metadata ?? {},
    blocks: (byEntry.get(entry.id) ?? []).sort((a, b) => a.position - b.position),
  }))
  .sort((a, b) => a.slug.localeCompare(b.slug));
const rows = settings.sort((a, b) => a.key.localeCompare(b.key));

writeFileSync(out('entries.json'), `${JSON.stringify(stored, null, 1)}\n`);
writeFileSync(out('settings.json'), `${JSON.stringify(rows, null, 1)}\n`);
console.log(`entries ${stored.length} · blocks ${blocks.length} · settings ${rows.map((row) => row.key).join(', ')}`);
