// Rank one comparison by a values file.
// Run: node score.mjs banking.json my-values.json
// Needs open-values-engine.mjs in the same folder.
import { readFileSync } from 'node:fs';
import { score, passportApply } from './open-values-engine.mjs';

const data = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const values = JSON.parse(readFileSync(process.argv[3], 'utf8'));

// Which of this comparison's criteria each shared value stands for. You write this per comparison.
const MAP = { planet: 'environment', people: 'ethics', openness: 'transparency', access: 'fees' };
const { weights, dropped } = passportApply(values, MAP);

const ranked = data.products
  .map((p) => ({ p, s: score(p, { criteria: data.criteria, weights }) }))
  .filter((r) => r.s)
  .sort((a, b) => b.s.score - a.s.score || (a.p.code < b.p.code ? -1 : 1));

for (const { p, s } of ranked.slice(0, 5)) {
  console.log(`${String(s.score).padStart(3)}  ${p.name} (facts for ${Math.round(s.coverage * 100)}% of the weight)`);
}
console.log(`${data.products.length - ranked.length} of ${data.products.length} have too few facts to score`);
for (const d of dropped) console.log(`${d.universal} matters to you (${d.weight}) but this comparison has no criterion for it`);
