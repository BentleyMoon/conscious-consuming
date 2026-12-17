#!/usr/bin/env node
/* The app's type sizes are counted here so the counts cannot grow.

   The house rule is a declared scale, with heading level predicting size and small print kept for
   small matters. The scale exists: content/design/tokens.json declares it and the stylesheet carries
   it as --fs-xs to --fs-display. Measured on 2026-11-11, app/styles.css used it 5 times and typed a
   size by hand about 600 times, in 43 different sizes. Its most used size was the 12 px floor, which
   carried between four and seven tenths of the words on the main pages, the sourced notes on an
   entry among them.

   This is a ratchet, not a judge. It does not say which size a line should be. It pins three counts
   and fails when one grows, so each page brought onto the scale tightens a pin and nothing added
   afterwards loosens it:

     literal    how many declarations type a size by hand instead of using a scale token
     distinct   how many different hand-typed sizes there are
     floor      how many declarations set type at or under 12 px (0.75rem)

   When a count falls, lower its pin in the same commit. A hand-typed size that is really needed
   raises the pin in the same commit, with the reason in the commit message.

   Run: node research/type_scale_audit.js */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const FILE = 'app/styles.css';

// Pinned on 2026-11-11.
const PINS = { literal: 66, distinct: 32, floor: 17 };

function sizesIn(css) {
  const out = [];
  const push = (raw) => {
    const value = raw.trim().replace(/\s*!important$/, '');
    const m = /^(-?\d*\.?\d+)(rem|px|em)$/.exec(value);
    if (!m) {
      // A token or an inherited size is the scale in use. A clamp, a calc or a percentage is one more size.
      if (!/^(var\(|inherit|unset|initial)/.test(value)) out.push({ unit: 'raw', raw: value.replace(/\s+/g, '') });
      return;
    }
    const n = parseFloat(m[1]);
    // em is relative to the parent, so it is counted as its own size and never as a floor size.
    out.push({ unit: m[2], rem: m[2] === 'px' ? n / 16 : n });
  };
  for (const m of css.matchAll(/font-size\s*:\s*([^;}]+)/g)) push(m[1]);
  // font: [style] [weight] size[/line-height] family
  for (const m of css.matchAll(/[;{\s]font\s*:\s*([^;}]+)/g)) {
    const size = /(?:^|\s)(\d*\.?\d+(?:rem|px|em))(?:\/|\s)/.exec(m[1]);
    if (size) push(size[1]);
  }
  return out;
}

function measure(css) {
  const sizes = sizesIn(css);
  const distinct = new Set(sizes.map((s) => (s.unit === 'raw' ? s.raw : (s.unit === 'em' ? 'em:' : '') + s.rem.toFixed(4))));
  const floor = sizes.filter((s) => s.unit !== 'em' && s.unit !== 'raw' && s.rem <= 0.75 + 1e-9).length;
  return { literal: sizes.length, distinct: distinct.size, floor };
}

function main() {
  const css = fs.readFileSync(path.join(ROOT, FILE), 'utf8');
  const got = measure(css);
  const failures = [];
  for (const key of Object.keys(PINS)) {
    if (got[key] > PINS[key]) failures.push(`${key} is ${got[key]}, over its pin of ${PINS[key]}: use a size the stylesheet already has`);
    if (got[key] < PINS[key]) failures.push(`${key} is ${got[key]}, under its pin of ${PINS[key]}: lower the pin in research/type_scale_audit.js in this commit`);
  }
  console.log('Type scale audit');
  console.log(`  ${FILE}`);
  console.log(`  sizes typed by hand: ${got.literal} (pin ${PINS.literal})`);
  console.log(`  distinct hand-typed sizes: ${got.distinct} (pin ${PINS.distinct})`);
  console.log(`  at or under 12 px: ${got.floor} (pin ${PINS.floor})`);
  if (failures.length) {
    console.log(`  failures: ${failures.length}`);
    for (const f of failures) console.log(`  FAIL ${f}`);
    process.exit(1);
  }
  console.log('  pass: the counts have not grown');
}

main();
