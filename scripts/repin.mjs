#!/usr/bin/env node
/* Re-pin the counts the checks expect (research/pins.json) after a deliberate change, such as a new list.

     node scripts/repin.mjs "Two new lists, trade unions and heat pumps"

   Runs every check that reads research/pins.js with CC_REPIN_OUT set, so each one records what it
   found instead of failing on a count. Refuses when two checks found different values for one count
   (the data disagrees with itself), and when nothing explains the change. Writes the new counts and a
   dated history line naming each count that moved, from what to what. Run it after the build, the
   same point at which verify runs. Without a reason it only prints what would move. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const PINS = path.join(ROOT, 'research', 'pins.json');
const why = process.argv.slice(2).join(' ').trim();

const checks = [];
for (const dir of ['research', 'pipeline']) {
  for (const f of fs.readdirSync(path.join(ROOT, dir)).sort()) {
    if (!f.endsWith('.js') || f === 'pins.js') continue;
    const rel = `${dir}/${f}`;
    if (/require\(['"][./a-z]*pins\.js['"]\)/.test(fs.readFileSync(path.join(ROOT, rel), 'utf8'))) checks.push(rel);
  }
}
const ARGS = { 'pipeline/build_presentation.js': ['--check'] };

const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'cc-repin-')), 'seen.json');
for (const rel of checks) {
  const r = spawnSync(process.execPath, [rel, ...(ARGS[rel] || [])], {
    cwd: ROOT, env: { ...process.env, CC_REPIN_OUT: out }, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024,
  });
  console.log(`  ran ${rel}${r.status ? ` (exit ${r.status}: it has failures other than counts; read them with node ${rel})` : ''}`);
}
const seen = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')) : {};
const data = JSON.parse(fs.readFileSync(PINS, 'utf8'));
const get = (key) => key.split('.').reduce((o, k) => (o == null ? undefined : o[k]), data.pins);
const set = (key, v) => { const ks = key.split('.'); let o = data.pins; for (const k of ks.slice(0, -1)) o = o[k] = o[k] || {}; o[ks.at(-1)] = v; };

let bad = 0;
for (const [key, s] of Object.entries(seen)) {
  if (s.conflicts) {
    bad++;
    console.error(`  DISAGREE ${key}: ${s.by} found ${s.value}; ` + s.conflicts.map((c) => `${c.by} found ${c.value}`).join('; '));
  }
}
const flat = [];
(function walk(o, pre) { for (const [k, v] of Object.entries(o)) { const key = pre ? `${pre}.${k}` : k; if (v && typeof v === 'object') walk(v, key); else flat.push(key); } })(data.pins, '');
for (const key of flat) if (!(key in seen)) console.error(`  not measured by any check this run: ${key} (left at ${get(key)})`);
if (bad) { console.error('REPIN REFUSED: checks disagree about a count; fix the data first'); process.exit(1); }

const moved = {};
for (const [key, s] of Object.entries(seen)) if (get(key) !== s.value) moved[key] = [get(key), s.value];
if (!Object.keys(moved).length) { console.log('REPIN: nothing moved'); process.exit(0); }
for (const [key, [a, b]] of Object.entries(moved)) console.log(`  ${key}: ${a} -> ${b}`);
if (!why) { console.error('REPIN NOT WRITTEN: say what changed and why, in quotes, after the command'); process.exit(1); }

for (const [key, [, b]] of Object.entries(moved)) set(key, b);
data.history.push({ day: new Date().toISOString().slice(0, 10), why, moved });
fs.writeFileSync(PINS, JSON.stringify(data, null, 2) + '\n');
console.log(`REPIN WRITTEN: ${Object.keys(moved).length} counts moved; research/pins.json has the dated line`);
