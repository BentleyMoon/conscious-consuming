// Read a values file and print what it asks for.
// Run: node read-values.mjs my-values.json
import { readFileSync } from 'node:fs';

const file = JSON.parse(readFileSync(process.argv[2], 'utf8'));

if (file.format !== 'open-values-passport') throw new Error('this is not a values file');
const [major, minor] = String(file.version).split('.');
if (major !== '0' || minor !== '1') throw new Error(`version ${file.version} is newer than this reader`);

// A reader of 0.1 ignores fields it does not know, so a file with more in it still reads.
for (const [value, weight] of Object.entries(file.values)) {
  console.log(`${value.padEnd(10)} ${weight} of 5`);
}
