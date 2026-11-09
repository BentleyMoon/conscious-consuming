// Add two people's values files into one group file, keeping how far apart they are.
// Run: node group.mjs my-values.json friend-values.json
// Needs open-values-engine.mjs in the same folder.
import { readFileSync, writeFileSync } from 'node:fs';
import { mergePassports } from './open-values-engine.mjs';

const files = process.argv.slice(2).map((f) => JSON.parse(readFileSync(f, 'utf8')));
const group = mergePassports(files, 'Our house');

for (const value of group.dissent) {
  const a = group.agreement[value];
  console.log(`${value.padEnd(10)} average ${a.mean}, ${a.voices} of ${group.n} said, agreement ${a.consensus}`);
}
writeFileSync('group-values.json', JSON.stringify(group.passport, null, 2) + '\n');
console.log('wrote group-values.json, a values file any reader of the format can use');
