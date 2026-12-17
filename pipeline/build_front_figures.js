#!/usr/bin/env node
/* Writes the counts on the front page and /funders/ into their HTML from the data, at build time.

   WHY THIS EXISTS: the front page drew its coverage numbers in the browser from app/data/map.json,
   and the HTML it shipped held the numbers typed on 23 Sept 2026 (1,068 decisions, 130 answered).
   Search engines, curl and anyone with scripts off read those stale figures. The withheld count,
   the guide count and the hidden description were typed as floors that drifted too. The outside
   review of 2026-10-12 found all of it. Now every figure is computed here from the same files the
   page reads, the page's own script only refreshes them, and `--check` fails the gate when the
   committed HTML and the data disagree.

   Word choice, settled with the Institute on 2026-10-12: a "decision" is anything named on the map
   (taxonomy, 1,069); the ones the app can rank are "decisions with a ranking" (built datasets).

   Counting rules match C:\websites\scripts\corpus-figures-audit.mjs: entries are the products in
   each category file; guides and comparison pages are the built .html files other than index.html;
   withheld and awarded come from the sentences the awards builder writes about itself.

   Run after build_pulse.js, build_map.js, build_guides.py and build_awards.js, before build_site.py. */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const CHECK = process.argv.includes('--check');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const json = (rel) => JSON.parse(read(rel));
const num = (n) => Number(n).toLocaleString('en-GB');
const day = (iso) => new Date(iso + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const htmlIn = (dir) => (fs.existsSync(path.join(ROOT, dir))
  ? fs.readdirSync(path.join(ROOT, dir)).filter((f) => f.endsWith('.html') && f !== 'index.html').length : 0);

// ---- the figures
const map = json('app/data/map.json');
const t = map.totals || {};
const idx = json('app/data/index.json');
const cats = Array.isArray(idx.categories) ? idx.categories : Object.values(idx.categories || {});
// multi: entries resting on more than one publisher besides the maker (provenanceSummary.independentSourceCount > 1),
// the same rule research/public_numbers_audit.js counts by. handChecked: categories where every measure's source
// is "curated", meaning the score uses an individual source page. proxyFood: categories scored from the Green-Score letter.
let entries = 0, multi = 0, handChecked = 0, proxyFood = 0;
for (const c of cats) {
  const f = path.join('app/data', c.file || `${c.id || c.slug}.json`);
  if (!fs.existsSync(path.join(ROOT, f))) continue;
  const d = json(f);
  const products = d.products || [];
  entries += products.length;
  for (const p of products) if ((p.provenanceSummary && p.provenanceSummary.independentSourceCount) > 1) multi++;
  const crit = d.criteria || [];
  if (crit.length && crit.every((x) => x.source === 'curated')) handChecked++;
  if (crit.some((x) => x.source === 'Green-Score')) proxyFood++;
}
const guides = htmlIn('app/g');
const cardDirs = fs.readdirSync(path.join(ROOT, 'app/c')).filter((d) => fs.statSync(path.join(ROOT, 'app/c', d)).isDirectory());
const cards = cardDirs.reduce((n, d) => n + htmlIn(path.join('app/c', d)), 0);
const awardsHtml = read('awards/index.html').replace(/<[^>]+>/g, '');
const withheld = Number((awardsHtml.match(/([0-9,]+) measures below the evidence bar/) || [])[1]?.replace(/,/g, '') || NaN);
const awarded = Number((awardsHtml.match(/Today that is ([0-9,]+) awarded measures/) || [])[1]?.replace(/,/g, '') || NaN);
const counted = json('app/data/pulse.json').built;
for (const [k, v] of Object.entries({ decisions: t.decisions, ranked: t.built, entries, multi, handChecked, proxyFood, guides, cards, withheld, awarded })) {
  if (!Number.isFinite(v) || v <= 0) { console.error(`build_front_figures: could not derive ${k}`); process.exit(1); }
}
const WORDS = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const word = (n) => WORDS[n - 1] || String(n);
const fig = {
  decisions: num(t.decisions), ranked: num(cats.length), entries: num(entries), guides: num(guides),
  cards: num(cards), withheld: num(withheld), awarded: num(awarded), 'one-in': word(Math.round(t.decisions / t.built)),
  multi: num(multi), 'multi-one-in': word(Math.round(entries / multi)),
  counted: day(counted),
};

// ---- the map block, the same arithmetic as the page's own script
function count(n) { const c = { built: 0, total: 0 }; (function w(x) { if (x.state) { c.total++; if (x.state === 'built') c.built++; } (x.fields || x.families || x.decisions || []).forEach(w); })(n); return c; }
const rows = map.realms.map((r) => { const c = count(r); return { label: r.label, need: r.need, built: c.built, total: c.total }; })
  .filter((r) => r.total > 0).sort((a, b) => b.built - a.built || b.total - a.total);
const max = Math.max(...rows.map((r) => r.total));
const rowsHtml = '\n' + rows.map((r) => `          <tr><th scope="row"><a href="../app/index.html#need/${encodeURIComponent(r.need)}">${esc(r.label)}</a></th>` +
  `<td class="cb"><span class="cbar" style="width:${(r.total / max * 100).toFixed(1)}%"><span class="cdone" style="width:${(r.built / r.total * 100).toFixed(1)}%"></span></span></td>` +
  `<td class="cn tnum">${r.built} of ${r.total}</td></tr>`).join('\n') + '\n            ';
const open = map.realms.map((r) => { let n = 0; (function w(x) { if (x.state === 'open') n++; (x.fields || x.families || x.decisions || []).forEach(w); })(r); return { label: r.label, open: n }; })
  .sort((a, b) => b.open - a.open)[0];
const receipt = [map.built ? 'Map of ' + day(map.built) : '', num(t.realms) + ' areas', num(t.decisions) + ' decisions', num(t.built) + ' with a ranking',
  num(t.open) + ' open', num(t.held) + ' held back', num(t.refused) + ' out of scope'].filter(Boolean).map((x) => `<span>${esc(x)}</span>`).join('');
const say = `The map of everyday life names <b class="tnum">${num(t.decisions)}</b> decisions. <b class="tnum">${num(t.built)}</b> of them have a ranking you can use today. The rest are named and waiting to be built.`;

// ---- "What changed lately" on /about/, from the dated change feed, by the same rules as the page's own script.
// Until 2026-11-08 the HTML held the list typed on 29 Sept, and only readers with scripts on saw the newer days.
const pulse = json('app/data/pulse.json');
const longDay = (iso) => new Date(iso + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
const joinWords = (a) => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);
const some = (a, k) => (a.length <= k ? joinWords(a) : a.slice(0, k).join(', ') + ' and ' + (a.length - k) + ' more');
// THE SAME LINES AS A FEED FILE (2026-11-11). /about/changes.xml carries these day lines as Atom, the last
// FEED_DAYS days with a change a reader can open. It is pull only, under the family's engagement rule ("Pull,
// never push. Nothing arrives uninvited."): no button asks anyone to follow it, nothing is sent, and a feed
// reader fetches it only if a person points one at it. The pages name it in a <link rel="alternate"> only.
const FEED_DAYS = 20;
const feedDays = [];
function changeItems() {
  const byDay = {};
  for (const e of pulse.entries || []) {
    if (!e.date) continue;
    const d = byDay[e.date] || (byDay[e.date] = { comps: [], guides: [], rebuilt: [], rewritten: [], staleN: 0, stale: [] });
    const w = String(e.what || '');
    let m;
    if (e.kind === 'added' && (m = w.match(/^Added 1 (category page|guide): (.+?)(, source: [0-9a-f]+)?\.?$/))) {
      const name = m[2].split(':')[0].trim();
      const href = /^ovs:cat\//.test(e.node || '') ? 'app/index.html#explore/' + String(e.node).slice(8) : null;
      (m[1] === 'guide' ? d.guides : d.comps).push({ name, href });
    } else if (e.kind === 'corrected' && (m = w.match(/^(.+?) guide had \d+ text rebuilds?/))) {
      const g = m[1].replace(/: .*$/, '');
      if (!d.rewritten.includes(g)) d.rewritten.push(g);
    } else if (e.kind === 'corrected' && (m = w.match(/^(.+?) had \d+ data rebuilds?/))) {
      const n = m[1].replace(/: .*$/, '');
      if (!d.rebuilt.includes(n)) d.rebuilt.push(n);
    } else if (e.kind === 'stale' && (m = w.match(/^(\d+) (.+?) sources? needs? a fresher check/))) {
      d.staleN += Number(m[1]); d.stale.push(m[2]);
    }
  }
  const link = (i) => (i.href ? `<a href="../${esc(i.href)}">${esc(i.name)}</a>` : esc(i.name));
  const items = [];
  for (const [i, iso] of Object.keys(byDay).sort().reverse().slice(0, FEED_DAYS).entries()) {
    const d = byDay[iso], parts = [];
    if (d.staleN) parts.push(num(d.staleN) + ' source' + (d.staleN === 1 ? '' : 's') + ' marked as due for a fresh check, in ' + esc(some(d.stale, 3)) + '.');
    if (d.comps.length) parts.push((d.comps.length === 1 ? 'New comparison: ' : 'New comparisons: ') + joinWords(d.comps.slice(0, 4).map(link)) + (d.comps.length > 4 ? ' and ' + (d.comps.length - 4) + ' more' : '') + '.');
    if (d.guides.length) parts.push((d.guides.length === 1 ? 'New guide: ' : 'New guides: ') + esc(some(d.guides.map((g) => g.name), 3)) + '.');
    if (d.rebuilt.length) parts.push('Facts rebuilt in ' + esc(some(d.rebuilt, 3)) + '.');
    if (d.rewritten.length) parts.push((d.rewritten.length === 1 ? 'Guide rewritten: ' : 'Guides rewritten: ') + esc(some(d.rewritten, 3)) + '.');
    if (!parts.length) continue;
    if (i < 5) items.push(`            <li><time datetime="${iso}">${esc(longDay(iso))}</time><p>${parts.join(' ')}</p></li>`);
    feedDays.push({ iso, text: parts.join(' ').replace(/<[^>]+>/g, '') });
  }
  return items;
}
const changes = changeItems();

// ---- writing
let drift = 0;
// In the public copy of this repository (scripts/mirror-public.py writes .public-copy), docs/README-public.md
// is published as README.md, so the same figures live there under that name.
const PUBLIC_COPY = fs.existsSync(path.join(ROOT, '.public-copy'));
function apply(rel, edits) {
  if (PUBLIC_COPY && rel === 'docs/README-public.md') rel = 'README.md';
  const before = read(rel);
  let s = before;
  for (const [re, fn, what] of edits) {
    if (!re.test(s)) { console.error(`build_front_figures: ${rel} has no ${what}`); process.exit(1); }
    re.lastIndex = 0;
    s = s.replace(re, fn);
  }
  // every <span|b data-fig="key"> takes its figure
  s = s.replace(/(<(span|b)\b[^>]*\bdata-fig="([a-z-]+)"[^>]*>)([^<]*)(<\/\2>)/g, (m, open, tag, key, _old, close) => {
    if (!(key in fig)) { console.error(`build_front_figures: ${rel} asks for unknown figure ${key}`); process.exit(1); }
    return open + fig[key] + close;
  });
  if (s !== before) {
    drift++;
    if (CHECK) console.error(`  FAIL ${rel}: its typed figures differ from the data; run node pipeline/build_front_figures.js`);
    else { fs.writeFileSync(path.join(ROOT, rel), s); console.log(`  wrote ${rel}`); }
  }
}
const describe = `Sourced facts for ${fig.ranked} everyday decisions with a ranking, out of ${fig.decisions} named, from ${fig.entries} entries, covering food, personal care, home, clothing, learning and media, technology, money, and giving. Every rating carries its source and an as-of date. ${fig.withheld} measures are published as withheld because the evidence is too thin to score, rather than being quietly estimated.`;
// From 2026-10-26 the coverage table, map receipt and gap note live on /about/, the old front page; the front
// page keeps the dataset description in its linked data and types its counts in data-fig spans.
apply('index.html', [
  [/"description":"Sourced facts for [^"]*"/, () => `"description":"${describe}"`, 'dataset description'],
]);
apply('about/index.html', [
  [/(<tbody id="cover-rows">)[\s\S]*?(<\/tbody>)/, (m, a, b) => a + rowsHtml + b, 'cover rows'],
  [/(<p class="st-cap" id="cover-say">)[\s\S]*?(<\/p>)/, (m, a, b) => a + say + b, 'cover sentence'],
  [/(<p class="receipt" id="cover-receipt">)[\s\S]*?(<\/p>)/, (m, a, b) => a + receipt + b, 'map receipt'],
  [/(<p class="hand gap-hand" id="gap-hand">)[^<]*(<\/p>)/, (m, a, b) => a + esc(`Biggest hole in the map: ${open.label}, with ${open.open} decisions still unanswered.`) + b, 'gap note'],
  ...(changes.length ? [[/(<ol class="changes" id="change-list">)[\s\S]*?(<\/ol>)/, (m, a, b) => a + '\n' + changes.join('\n') + '\n          ' + b, 'change list']] : []),
]);
apply('funders/index.html', []);
{
  const ORIGIN = 'https://valuescommons.org';
  const entries = feedDays.map(({ iso, text }) => `  <entry>
    <id>tag:valuescommons.org,${iso}:changes</id>
    <title>What changed on ${esc(longDay(iso))}</title>
    <updated>${iso}T12:00:00Z</updated>
    <link rel="alternate" href="${ORIGIN}/about/#changes"/>
    <content type="text">${esc(text)}</content>
  </entry>`).join('\n');
  const feed = `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <id>${ORIGIN}/about/changes.xml</id>
  <title>Values Commons: what changed</title>
  <subtitle>New comparisons and guides, facts rebuilt and sources due for a fresh check, one entry a day, from the data itself.</subtitle>
  <link rel="self" href="${ORIGIN}/about/changes.xml"/>
  <link rel="alternate" href="${ORIGIN}/about/#changes"/>
  <author><name>Values Commons</name><uri>${ORIGIN}/</uri></author>
  <rights>ODbL 1.0 for the data, CC BY-SA 4.0 for the words</rights>
  <updated>${(feedDays[0] || { iso: pulse.built }).iso}T12:00:00Z</updated>
${entries}
</feed>
`;
  const rel = 'about/changes.xml';
  const before = fs.existsSync(path.join(ROOT, rel)) ? read(rel) : '';
  if (feed !== before) {
    drift++;
    if (CHECK) console.error(`  FAIL ${rel}: the change feed differs from the data; run node pipeline/build_front_figures.js`);
    else { fs.writeFileSync(path.join(ROOT, rel), feed); console.log(`  wrote ${rel}`); }
  }
}
// Pages that name how many decisions the app ranks take it from the same figure as the front page (data-fig="ranked").
for (const rel of ['tour/index.html', 'instances/index.html', 'passport/index.html']) apply(rel, []);
// The two plain-text documents that state the awards counts exactly.
// Comparison pages a search engine is offered: built pages without a noindex line (pipeline/build_cards.js).
let indexed = 0;
for (const d of cardDirs) for (const f of fs.readdirSync(path.join(ROOT, 'app/c', d))) {
  if (f.endsWith('.html') && f !== 'index.html' && !/name="robots" content="noindex/.test(read(path.join('app/c', d, f)))) indexed++;
}
// The limits paragraph in llms.txt and the public README: how many categories rest on open-data proxies and how many
// use individual source pages for every measure. Until 2026-11-08 both said "roughly fifty" and "about thirty-eight", counted in July.
const LIMITS = [
  [/\b[0-9,]+\s+food and drink categories are scored from\s+open-data proxies/, (m) => m.replace(/^[0-9,]+/, num(proxyFood)), 'open-data proxy count'],
  [/\b[0-9,]+\s+categories use individual source pages\s+for every measure/, (m) => m.replace(/^[0-9,]+/, num(handChecked)), 'individual source page count'],
];
apply('llms.txt', [
  [/## Current scale \(counted [0-9-]+\)/, () => `## Current scale (counted ${counted})`, 'count date'],
  [/of which [0-9,]+ are offered to search engines/, () => `of which ${num(indexed)} are offered to search engines`, 'search-engine count'],
  [/\b[0-9,]+ top marks awarded/, () => `${fig.awarded} top marks awarded`, 'awarded count'],
  [/^[0-9,]+ measures are published as WITHHELD/m, () => `${fig.withheld} measures are published as WITHHELD`, 'withheld count'],
  [/\b[0-9,]+ entries rest on more than one independent source domain/, () => `${fig.multi} entries rest on more than one independent source domain`, 'multi-source count'],
  ...LIMITS,
]);
apply('docs/README-public.md', [
  [/\*\*[0-9,]+ measures are published as withheld\.\*\*/, () => `**${fig.withheld} measures are published as withheld.**`, 'withheld count'],
  ...LIMITS,
  // The sourcing table. Until 2026-11-08 it carried 31 Oct counts under a "28 September" stamp, and 211 indexed pages.
  [/Counted on [0-9]{1,2} [A-Z][a-z]+ [0-9]{4}, from the data in this repository/, () => `Counted on ${new Date(counted + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}, from the data in this repository`, 'sourcing count date'],
  [/(\| Entries \| )[0-9,]+( \|)/, (m, a, b) => a + fig.entries + b, 'sourcing entries row'],
  [/(\| Entries resting on more than one independent source domain \| )[0-9,]+( \|)/, (m, a, b) => a + fig.multi + b, 'sourcing multi-source row'],
  [/(\| Verdict pages built \| )[0-9,]+( \|)/, (m, a, b) => a + fig.cards + b, 'sourcing pages row'],
  [/(\| Verdict pages offered to search engines \| )[0-9,]+( \|)/, (m, a, b) => a + num(indexed) + b, 'sourcing indexed row'],
  // Written as a count since 2026-11-16: the share fell to one in 43 when the maker's own site and a publisher's
  // second domain (Open Prices beside Open Food Facts) stopped counting as independent, and "one in 43 entries"
  // reads to the numbers audit as a count of 43.
  [/(?:about one in [a-z0-9]+(\s+)entries rests|[0-9,]+ of the [0-9,]+(\s+)entries rest) on more than one independent source/, (m, sp1, sp2) => `${fig.multi} of the ${fig.entries}${sp1 || sp2 || ' '}entries rest on more than one independent source`, 'sourcing share'],
]);

// /standard/ types the registry counts the same way; the same arithmetic as its own script.
const reg = json('app/data/standard/registry.json').entries;
const rc = { stable: 0, draft: 0, other: 0, experimental: 0 };
for (const e of reg) { if (e.status === 'stable') rc.stable++; else if (e.status === 'draft') rc.draft++; else rc.other++; if (e.status === 'experimental') rc.experimental++; }
const pct = (k) => `${(rc[k] / reg.length * 100).toFixed(1)}%`;
apply('standard/index.html', [
  [/(<p class="fine" id="reg-say"[^>]*>)[\s\S]*?(<\/p>)/, (m, a, b) => a + `<b class="tnum">${reg.length}</b> formats are registered: <b class="tnum">${rc.stable}</b> stable, <b class="tnum">${rc.draft}</b> ${rc.experimental ? `drafts, <b class="tnum">${rc.other - rc.experimental}</b> internal contracts used while building and <b class="tnum">${rc.experimental}</b> experimental` : `drafts and <b class="tnum">${rc.other}</b> internal contracts used while building`}.` + b, 'registry sentence'],
  [/(<div class="reg" id="reg-bar"[^>]*>)[\s\S]*?(<\/div>)/, (m, a, b) => a + `<i class="s" style="width:${pct('stable')}"></i><i class="d" style="width:${pct('draft')}"></i><i class="c" style="width:${pct('other')}"></i>` + b, 'registry bar'],
]);

if (CHECK) {
  if (drift) { console.error('FRONT FIGURES CHECK FAIL'); process.exit(1); }
  console.log(`FRONT FIGURES CHECK PASS (${fig.decisions} decisions, ${fig.ranked} with a ranking, ${fig.entries} entries, ${fig.guides} guides, ${fig.withheld} withheld, ${fig.awarded} awarded)`);
} else {
  console.log(`build_front_figures: ${fig.decisions} decisions, ${fig.ranked} with a ranking, ${fig.entries} entries (${fig.multi} on more than one source domain), ${fig.guides} guides, ${fig.cards} comparison pages, ${fig.withheld} withheld, ${fig.awarded} awarded, ${handChecked} categories using individual source pages, ${proxyFood} on open-data proxies`);
}
