#!/usr/bin/env node
/* The app's own wording is counted here so three known faults cannot come back.

   The writing guide lists common faults in interface text. Three of
   those tells can be counted in app/app.js without judging a sentence, so they are pinned:

     glyphs    a symbol standing in for an icon on a label (a pencil, a barred circle, an arrow
               into a tray, a tick). The words on the control already say what it does. The app's
               drawn icons come from CC.icon(), not from a character.
     splices   two sentences joined by a comma ("Apply it to your own copy, it merges ...").
     virtue    the page saying it is honest or plain instead of being so ("the honest answer").

   This is a ratchet, not a judge. It fails when a count grows. When a count falls, lower its pin in
   the same commit. Comments are not counted: they are notes for whoever edits the file. The two
   splices still counted are sound sentences the pattern cannot tell apart ("if ..., you can ...").
   The one virtue word left is a criterion's name ("honest design"). The contributor prompt that carried
   the other ("an honest floor") was rewritten on 2026-12-01, when a missing entry got its own form.

   Run: node research/app_copy_audit.js */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const FILE = 'app/app.js';
const PINS = { glyphs: 0, splices: 2, virtue: 1 };

const text = fs.readFileSync(path.join(ROOT, FILE), 'utf8')
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .split('\n').filter(line => !line.trim().startsWith('//')).map(line => line.replace(/\s\/\/\s.*$/, '')).join('\n');

const COUNTS = {
  glyphs: /[\u270E\u2298\u2913\u2912\u2713\u25D0\u25CB]|&#8856;/g,
  splices: /[a-z], (it|this|you|we|they|that) (is|are|merges|previews|can|will|filters|never|stay|stays|appear|appears)\b/g,
  virtue: /\b(honest|honestly|plainly|no spin|to be clear)\b/gi,
};

let failures = 0;
console.log('App wording');
for (const [name, pattern] of Object.entries(COUNTS)) {
  const found = text.match(pattern) || [];
  const over = found.length > PINS[name];
  const under = found.length < PINS[name];
  console.log(`  ${name}: ${found.length} (pin ${PINS[name]})`);
  if (over) { failures++; console.log(`  FAIL ${name} grew past its pin: ${[...new Set(found)].slice(0, 5).join(' | ')}`); }
  if (under) { failures++; console.log(`  FAIL ${name} is under its pin of ${PINS[name]}: lower the pin in research/app_copy_audit.js in this commit`); }
}
if (failures) { console.log(`  failures: ${failures}`); process.exit(1); }
console.log('  pass: the counts have not grown');
