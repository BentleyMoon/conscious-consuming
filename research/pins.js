'use strict';
/* The counts the checks expect live in research/pins.json. A check asks pin(key, found): true when the
   found value is the pinned one. With CC_REPIN_OUT set (scripts/repin.mjs sets it), pin() records what
   each check found into that file and answers true, so one run of every check measures every count. Two
   checks that find different values for the same key are written as a conflict, and the re-pin refuses. */
const fs = require('fs');
const path = require('path');

const FILE = path.join(__dirname, 'pins.json');
const data = JSON.parse(fs.readFileSync(FILE, 'utf8'));
const OUT = process.env.CC_REPIN_OUT || '';

function get(key) {
  return key.split('.').reduce((o, k) => (o == null ? undefined : o[k]), data.pins);
}

function pin(key, found) {
  if (!OUT) return get(key) === found;
  let seen = {};
  try { seen = JSON.parse(fs.readFileSync(OUT, 'utf8')); } catch (e) { seen = {}; }
  const where = path.relative(path.join(__dirname, '..'), process.argv[1] || '').replace(/\\/g, '/');
  if (key in seen && seen[key].value !== found) {
    seen[key].conflicts = (seen[key].conflicts || []).concat([{ value: found, by: where }]);
  } else if (!(key in seen)) {
    seen[key] = { value: found, by: where };
  }
  fs.writeFileSync(OUT, JSON.stringify(seen, null, 1));
  return true;
}

module.exports = { pin, get };
