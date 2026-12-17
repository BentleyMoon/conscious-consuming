#!/usr/bin/env node
/* Public numbers audit: every count the project states in public is recounted from the data.

   research/maturity_audit.js catches stale counts by matching a list of old values, so it can only
   ever catch the staleness someone already noticed. In September 2026 llms.txt, the file written for
   AI summarisers, still said 88 categories, 23,689 entries, 100 guides, 2,919 pages and 220 withheld
   measures, two months after every one of them had moved, and the grant one-pager repeated four of
   them. Nothing matched, because none of those values was on the list.

   This audit derives the current numbers and checks each stated number against them. An exact
   figure must equal the count. A figure written as a floor ("120+", "more than 120") must not exceed
   it. "about" or "~" allows five per cent. Run: node research/public_numbers_audit.js */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const failures = [];
const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const exists = rel => fs.existsSync(path.join(ROOT, rel));

// The documents that state current counts to the public. The working repository keeps the public
// README at docs/README-public.md and its own README.md is a working note, so the public one is read
// from wherever it is.
const PUBLIC_README = exists('docs/README-public.md') ? 'docs/README-public.md' : 'README.md';
const CLAIM_FILES = ['llms.txt', PUBLIC_README, 'docs/GRANT-ONE-PAGER.md', 'docs/GRANT-PREVIEW-PATH.md',
  'index.html', 'funders/index.html', 'standard/index.html'].filter(exists);

function derive() {
  const index = JSON.parse(read('app/data/index.json'));
  const cats = index.categories || [];
  let entries = 0, multi = 0, single = 0, handChecked = 0, proxyFood = 0;
  for (const c of cats) {
    const data = JSON.parse(read(path.join('app/data', c.file)));
    const crit = data.criteria || [];
    if (crit.length && crit.every(x => x.source === 'curated')) handChecked++;
    if (crit.some(x => x.source === 'Green-Score')) proxyFood++;
    for (const p of data.products || []) {
      entries++;
      const n = p.provenanceSummary && p.provenanceSummary.independentSourceCount;
      if (n > 1) multi++; else single++;
    }
  }
  const guidesText = read('app/guides.js');
  const guides = (guidesText.match(/"slug":\s*"/g) || []).length;
  const awards = exists('awards/index.html') ? read('awards/index.html') : '';
  const num = s => (s ? Number(s.replace(/,/g, '')) : null);
  const withheld = num((awards.match(/([\d,]+) measures below the evidence bar/) || [])[1]);
  const awarded = num((awards.match(/([\d,]+)<\/b> awarded measures/) || [])[1]);
  // Verdict pages are generated, so they are counted only when present (verify builds them first).
  let pages = null;
  if (exists('app/c')) {
    pages = 0;
    for (const d of fs.readdirSync(path.join(ROOT, 'app/c'), { withFileTypes: true })) {
      if (d.isDirectory()) pages += fs.readdirSync(path.join(ROOT, 'app/c', d.name)).filter(f => f.endsWith('.html')).length;
    }
  }
  return { categories: cats.length, entries: [entries, multi, single], multi, total: entries, handChecked, proxyFood, guides, withheld, awarded, pages };
}

const facts = derive();
const RULES = [
  { what: 'categories', re: /(\d[\d,]*)(\+?)\s+(?:decision\s+)?categories(?!\s+(?:are\s+hand-checked|use\s+individual\s+source\s+pages))/g, actual: () => [facts.categories] },
  { what: 'categories using individual source pages', re: /(\d[\d,]*)(\+?)\s+categories\s+(?:are\s+hand-checked|use\s+individual\s+source\s+pages)/g, actual: () => [facts.handChecked] },
  { what: 'open-data proxy categories', re: /(\d[\d,]*)(\+?)\s+food and drink categories are scored from open-data proxies/g, actual: () => [facts.proxyFood] },
  // Multi-source entries. Until 2026-11-08 /funders/ said "about a quarter" under a 31 Oct count stamp while the data
  // said one in six; a fraction in words matched no rule. The sentence check below covers that case.
  { what: 'multi-source entries', re: /(\d[\d,]*)(\+?)\s+(?:of\s+(?:the\s+|those\s+)?(?:[\d,]+\s+)?)?entries[^.]{0,40}?(?:backed by|rests? on)\s+more than one independent source/g, actual: () => [facts.multi] },
  { what: 'entries', re: /(\d[\d,]*)(\+?)\s+entries/g, actual: () => facts.entries },
  { what: 'guides', re: /(\d[\d,]*)(\+?)\s+(?:published\s+)?guides/g, actual: () => [facts.guides] },
  { what: 'withheld measures', re: /(\d[\d,]*)(\+?)\s+measures\s+(?:are\s+)?(?:published\s+as\s+)?withheld/gi, actual: () => [facts.withheld] },
  { what: 'withheld measures', re: /(\d[\d,]*)(\+?)\s+measures\s+(?:are\s+)?(?:published\s+as\s+)?WITHHELD/g, actual: () => [facts.withheld] },
  { what: 'top marks', re: /(\d[\d,]*)(\+?)\s+top marks/g, actual: () => [facts.awarded] },
  { what: 'comparison pages', re: /(\d[\d,]*)(\+?)\s+(?:shareable\s+)?(?:comparison|verdict)\s+pages/g, actual: () => (facts.pages == null ? null : [facts.pages]) },
];

// --fix (run by scripts/build.mjs after build_front_figures.js, from 2026-11-28): in the plain-text documents
// (llms.txt, the public README, the grant notes) an exact figure that disagrees with the data is rewritten to
// the data's figure by the same rules this audit checks with, so a new list no longer means editing them by hand.
// Floors and approximate figures are left alone, and HTML pages keep their data-fig spans (build_front_figures.js).
if (process.argv.includes('--fix')) {
  const fmt = (n) => Number(n).toLocaleString('en-GB');
  let rewrote = 0;
  for (const rel of CLAIM_FILES.filter((f) => /\.(md|txt)$/.test(f))) {
    const before = read(rel);
    let s = before;
    for (const rule of RULES) {
      const actual = rule.actual();
      if (!actual || actual[0] == null) continue;
      const target = rule.what === 'entries' ? facts.total : actual[0];
      s = s.replace(rule.re, (m, n, plus, offset, whole) => {
        const stated = Number(n.replace(/,/g, ''));
        const lead = whole.slice(Math.max(0, offset - 16), offset).toLowerCase();
        if (plus === '+' || /(more than|over|at least|about|around|roughly|~)\s*$/.test(lead)) return m;
        if (actual.includes(stated)) return m;
        rewrote++;
        return fmt(target) + m.slice(n.length);
      });
    }
    if (s !== before) { fs.writeFileSync(path.join(ROOT, rel), s); console.log(`  wrote ${rel}`); }
  }
  console.log(`PUBLIC NUMBERS FIX: ${rewrote} figure(s) rewritten from the data`);
  process.exit(0);
}

const seen = new Set();
let checked = 0, skipped = 0;
for (const rel of CLAIM_FILES) {
  // Tags out, whitespace collapsed, so a figure broken across a line or wrapped in markup still reads.
  const text = read(rel).replace(/<[^>]+>/g, ' ').replace(/&nbsp;|&#160;/g, ' ').replace(/\s+/g, ' ');
  for (const rule of RULES) {
    for (const m of text.matchAll(rule.re)) {
      const key = `${rel}|${rule.what}|${m.index}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const actual = rule.actual();
      if (!actual || actual[0] == null) { skipped++; continue; }
      const stated = Number(m[1].replace(/,/g, ''));
      const before = text.slice(Math.max(0, m.index - 16), m.index).toLowerCase();
      const floor = m[2] === '+' || /(more than|over|at least)\s*$/.test(before);
      const approx = /(about|around|roughly|~)\s*$/.test(before);
      let ok;
      if (floor) ok = actual.some(a => stated <= a);
      else if (approx) ok = actual.some(a => Math.abs(stated - a) <= a * 0.05);
      else ok = actual.includes(stated);
      checked++;
      if (!ok) failures.push(`${rel}: says ${m[0].trim()}${floor ? ' (a floor)' : approx ? ' (approximate)' : ''}; the data says ${actual.join(' or ')}`);
    }
  }
}

// Any sentence about entries with more than one independent source must state a figure this audit can check: a count
// ("6,554 of 41,846 entries", "6,554 entries rest on"), checked by the rule above, or "one in N", checked here against
// the rounded ratio. A share in other words ("about a quarter", "most") fails, because nothing can check it.
const WORDS = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const ratio = Math.round(facts.total / facts.multi);
const ratioWord = WORDS[ratio - 1] || String(ratio);
let sentences = 0;
for (const rel of CLAIM_FILES) {
  const text = read(rel).replace(/<[^>]+>/g, ' ').replace(/&nbsp;|&#160;/g, ' ').replace(/\s+/g, ' ');
  for (const sentence of text.split(/(?<=[.!?])\s+/)) {
    if (!/more than one independent source/i.test(sentence)) continue;
    sentences++;
    const oneIn = sentence.match(/\bone in (\w+)/i);
    const count = /\d[\d,]*\s+(?:of\s+(?:the\s+|those\s+)?(?:[\d,]+\s+)?)?entries/.test(sentence);
    // A Markdown table row: "| Entries resting on more than one independent source domain | 6,554 |".
    const cell = sentence.match(/more than one independent source(?: domain)?\s*\|\s*([\d,]+)\s*\|/i);
    if (cell) {
      checked++;
      if (Number(cell[1].replace(/,/g, '')) !== facts.multi) failures.push(`${rel}: a table row says ${cell[1]} entries rest on more than one independent source; the data says ${facts.multi}`);
    }
    if (cell) {
      // checked above
    } else if (oneIn) {
      const n = WORDS.indexOf(oneIn[1].toLowerCase()) + 1 || Number(oneIn[1]);
      checked++;
      if (n !== ratio) failures.push(`${rel}: says one in ${oneIn[1]} entries rest on more than one independent source; the data says one in ${ratioWord} (${facts.multi} of ${facts.total})`);
    } else if (!count) {
      failures.push(`${rel}: "${sentence.trim().slice(0, 120)}" gives the multi-source share without a figure this audit can check; write the count (${facts.multi} of ${facts.total}) or one in ${ratioWord}`);
    }
  }
}

console.log('Public numbers audit');
console.log(`  derived: ${facts.categories} categories (${facts.handChecked} using individual source pages on every measure, ${facts.proxyFood} on open-data proxies), ${facts.entries[0]} entries (${facts.entries[1]} multi-source, one in ${ratio}), ${facts.guides} guides, ${facts.withheld} withheld, ${facts.awarded} awarded, ${facts.pages == null ? 'pages not built' : facts.pages + ' pages'}`);
console.log(`  claims checked: ${checked} in ${CLAIM_FILES.length} public files, ${sentences} multi-source sentence(s) read${skipped ? `; ${skipped} page count(s) not checked because the verdict pages are not built` : ''}`);
if (failures.length) {
  console.log(`  failures: ${failures.length}`);
  for (const f of failures) console.log(`  FAIL ${f}`);
  process.exit(1);
}
console.log('PUBLIC NUMBERS CHECKS PASS');
