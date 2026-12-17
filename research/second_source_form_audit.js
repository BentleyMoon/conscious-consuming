#!/usr/bin/env node
/* Second-source form audit (2026-12-01).

   Beside the source of each note on an entry's page, a reader can attach a second source: the page's
   address, the passage copied from it, which part of the note it bears out, and an optional name
   (app/proposal.js, the #also/<list>/<entry>/<field> route in app/app.js). The design is
   research/second-source/README.md. The record is an Open Values proposal with the existing add-item
   operation at /products/<i>/provenance/<key>/also in the list's lens file, the shape
   research/second-source/attach.mjs writes. This audit fails when:

   - the route, the link beside a note's source, or a form field disappears;
   - a filled form stops producing a record that the standard's own validator accepts, or the record
     stops using add-item at the note's place in the lens file, or that place stops naming the entry;
   - any of the three refused addresses is accepted: a page on the maker's own site, the page the note
     already cites, a review or affiliate site; or a passage of 25 words or more is accepted;
   - a page from a publisher the entry already cites is refused, or accepted without saying so;
   - the rule for the maker's own site drifts from pipeline/own_site.py, set by set and entry by entry.

   A record with an operation the schema does not list is fed through the same validator last, to prove
   the check can fail.
*/
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');
const { pathToFileURL } = require('url');
const P = require('../app/proposal.js');
const OWN = require('./own_site.js');

const ROOT = path.resolve(__dirname, '..');
const failures = [];
const expect = (ok, msg) => { if (!ok) failures.push(msg); };
const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const readJson = rel => JSON.parse(read(rel));
const sha = rel => crypto.createHash('sha256').update(read(rel)).digest('hex');
const sourced = v => v && typeof v === 'object' && v.source;

// The draft the form builds from an entry and one of its notes (alsoForm in app/app.js).
function draftFor(ds, i, key, fill) {
  const p = ds.products[i], raw = p.provenance[key];
  const cited = Object.values(p.provenance || {}).map(x => (x && typeof x === 'object' ? x.source : '')).filter(Boolean);
  const cr = (ds.criteria || []).find(c => c.key === key);
  return Object.assign({ kind: P.SECOND_SOURCE, code: p.code, name: p.name, key, keyLabel: (cr && cr.label) || key,
    note: raw.note || '', first: raw.source, cited, own: P.ownSiteKeys(p), i }, fill || {});
}
const FILL = { source: 'https://www.example-register.org/records/12345', quote: 'Registered office and branches in three states', bearsOut: 'branches in three states', display: '' };

async function main() {
  const { validate } = await import(pathToFileURL(path.join(ROOT, 'standard/conformance/ovs-validate.mjs')).href);
  const SCHEMA_DIR = path.join(ROOT, 'app/data/standard/schemas');
  const byId = new Map();
  for (const f of fs.readdirSync(SCHEMA_DIR)) if (f.endsWith('.schema.json')) {
    const s = JSON.parse(fs.readFileSync(path.join(SCHEMA_DIR, f), 'utf8'));
    if (s.$id) byId.set(s.$id, s);
  }
  const load = async id => byId.get(id);
  const schema = readJson('app/data/standard/schemas/proposal.schema.json');
  const problems = async rec => validate(rec, schema, { load });

  const structure = readJson('app/data/proposals.json').structure || {};
  const index = readJson('app/data/index.json');
  const live = (index.categories || []).filter(c => structure.lenses && structure.lenses[c.id]);
  const today = '2026-12-01';
  expect(live.length > 0, 'no live list has a lens file in app/data/proposals.json');

  // 1. Every lens list: the app's entries are in the lens file's order, so the form's index is the file's;
  //    the maker's own site is read the same way as research/own_site.js reads it (pipeline/own_site.py's mirror).
  let entries = 0, ownChecked = 0, records = 0, sample = null;
  const datasets = {};
  for (const c of live) {
    const ds = readJson(`app/data/${c.file}`), lens = readJson(`content/lenses/${c.id}.json`);
    datasets[c.id] = ds;
    const dc = ds.products.map(p => p.code), lc = (lens.products || []).map(p => p.code);
    expect(dc.length === lc.length && dc.every((x, i) => x === lc[i]), `${c.id}: app/data/${c.file} lists its entries in a different order from content/lenses/${c.id}.json, so the form would name the wrong entry`);
    for (const p of ds.products) {
      entries++;
      const mine = P.ownSiteKeys(p).slice().sort().join(' '), theirs = [...OWN.ownSiteKeys(p)].sort().join(' ');
      expect(mine === theirs, `${c.id}/${p.code}: the form reads the maker's own site as [${mine}], research/own_site.js as [${theirs}]`);
      if (mine) ownChecked++;
    }
  }

  // 2. A filled form produces a valid add-item record at the note's place: every sourced note in banking and
  //    electricity suppliers (the lists with quoted passages), and the first sourced note on every other lens list.
  for (const c of live) {
    const ds = datasets[c.id], lensRel = `content/lenses/${c.id}.json`, lens = readJson(lensRel), lensSha = sha(lensRel);
    const every = c.id === 'banking' || c.id === 'electricity-suppliers';
    let done = false;
    for (let i = 0; i < ds.products.length && !(done && !every); i++) {
      const p = ds.products[i];
      for (const key of Object.keys(p.provenance || {})) {
        if (!sourced(p.provenance[key])) continue;
        if (done && !every) break;
        const d = draftFor(ds, i, key, FILL);
        const ctx = { cid: c.id, label: c.label };
        const gap = P.missing(d, ctx);
        if (gap) { failures.push(`${c.id}/${p.code}/${key}: a filled form from an outside register is reported as incomplete (${gap})`); continue; }
        const rec = P.record(d, ctx, structure, today, 'submitted');
        records++; done = true;
        for (const e of await problems(rec)) failures.push(`${c.id}/${p.code}/${key}: record ${e.path || '(root)'}: ${e.message}`);
        const op = rec.operations[0];
        expect(rec.operations.length === 1 && op.op === 'add-item', `${c.id}/${p.code}/${key}: the record's operation is ${op.op}, not add-item`);
        expect(op.path === `/products/${i}/provenance/${key}/also`, `${c.id}/${p.code}/${key}: the add-item path is ${op.path}`);
        const seg = op.path.split('/'), at = lens.products[Number(seg[2])];
        expect(at && at.code === p.code && sourced((at.provenance || {})[seg[4]]) && at.provenance[seg[4]].source === p.provenance[key].source,
          `${c.id}/${p.code}/${key}: ${op.path} in ${lensRel} does not name this entry's note`);
        expect(rec.target.path === lensRel && rec.target.baseSha256 === lensSha && rec.target.baseHash === lensSha.slice(0, 8), `${c.id}: the record does not target ${lensRel} at its current SHA-256; run node pipeline/build_proposals.js`);
        expect(JSON.stringify(Object.keys(op.value).sort()) === JSON.stringify(['bearsOut', 'kind', 'quote', 'source']) && op.value.kind === 'quoted'
          && op.value.source === FILL.source && op.value.quote === FILL.quote && op.value.bearsOut === FILL.bearsOut, `${c.id}/${p.code}/${key}: the value is not {source, quote, bearsOut, kind: "quoted"} as written`);
        expect(JSON.stringify(rec.limits) === JSON.stringify([P.SOURCE_LIMIT]), `${c.id}: the record's limit does not say nothing shows until a second person attests`);
        const words = P.describe(d, ctx) + P.issueBody(d, ctx, rec, '') + P.title(d, ctx);
        expect(!/—/.test(words), `${c.id}/${p.code}/${key}: the suggestion's words carry an em dash`);
        expect(!/undefined|null|\[object/.test(words.split('```json')[0]), `${c.id}/${p.code}/${key}: the suggestion's words are broken`);
        if (!sample) sample = rec;
      }
    }
    expect(done, `${c.id}: no sourced note produced a record`);
  }

  // The record has the shape attach.mjs writes (when that research is on this branch).
  const attachRel = 'research/second-source/proposals.json';
  if (fs.existsSync(path.join(ROOT, attachRel)) && sample) {
    const theirs = readJson(attachRel)[0], op = theirs.operations[0];
    expect(JSON.stringify(Object.keys(theirs).sort()) === JSON.stringify(Object.keys(sample).sort()), `${attachRel}: the form's record has other top-level fields than attach.mjs writes`);
    expect(op.op === sample.operations[0].op && /^\/products\/\d+\/provenance\/[^/]+\/also$/.test(op.path), `${attachRel}: attach.mjs and the form disagree on the operation or its path`);
  }

  // The same record through the command line the release uses, as a file.
  if (sample) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'second-source-'));
    const file = path.join(dir, 'second-source.json');
    fs.writeFileSync(file, JSON.stringify(sample, null, 2));
    const r = spawnSync(process.execPath, [path.join(ROOT, 'scripts/ovs-validate.mjs'), file], { encoding: 'utf8' });
    expect(r.status === 0, `scripts/ovs-validate.mjs rejects a second-source record: ${(r.stdout || '') + (r.stderr || '')}`.slice(0, 400));
    fs.rmSync(dir, { recursive: true, force: true });
  }

  // 3. The three refused addresses, and the passage limit, on the banking and electricity notes.
  let ownRefused = 0, citedRefused = 0, reviewRefused = 0;
  const refusedAt = (d, ctx, re, what) => {
    const gap = P.missing(d, ctx);
    expect(re.test(gap), `refusal: ${what} was not refused (${gap || 'accepted'})`);
    expect(P.sourceGapField(d) === 'source', `refusal: ${what} does not move focus to the page's address`);
    return re.test(gap);
  };
  for (const cid of ['banking', 'electricity-suppliers']) {
    const ds = datasets[cid], ctx = { cid, label: cid };
    expect(ds, `${cid}: not a live list with a lens file`);
    if (!ds) continue;
    ds.products.forEach((p, i) => {
      const own = P.ownSiteKeys(p);
      for (const key of Object.keys(p.provenance || {})) {
        if (!sourced(p.provenance[key])) continue;
        for (const k of own) {
          const host = k.includes('/') ? k : 'news.' + k;
          if (refusedAt(draftFor(ds, i, key, Object.assign({}, FILL, { source: `https://${host}/about-us` })), ctx, /own website/, `${cid}/${p.code}/${key}: a page on the maker's own site ${k}`)) ownRefused++;
        }
        const first = p.provenance[key].source;
        const onOwn = own.includes(P.siteKey(first));
        if (!onOwn) {
          const variant = first.replace(/^https?:\/\/(www\.)?/i, m => (m.toLowerCase().includes('www.') ? 'http://' : 'https://www.')) + (first.includes('#') ? '' : '#section');
          for (const page of [first, variant]) {
            if (refusedAt(draftFor(ds, i, key, Object.assign({}, FILL, { source: page })), ctx, /already cites/, `${cid}/${p.code}/${key}: the page the note already cites (${page})`)) citedRefused++;
          }
        }
      }
    });
  }
  expect(ownRefused > 20, `refusal: only ${ownRefused} pages on a maker's own site were tried`);
  expect(citedRefused > 20, `refusal: only ${citedRefused} already-cited pages were tried`);
  const bank = datasets.banking, ctxB = { cid: 'banking', label: 'Banking' };
  const wf = bank ? bank.products.findIndex(p => p.code === 'wells-fargo') : -1;
  expect(wf >= 0, 'banking: the Wells Fargo entry the refusal tests use is gone');
  if (wf >= 0) {
    expect(P.REVIEW_OR_AFFILIATE.length >= 10 && P.REVIEW_OR_AFFILIATE.length <= 30, `the review and affiliate list has ${P.REVIEW_OR_AFFILIATE.length} sites; it is meant to be short and named`);
    for (const site of P.REVIEW_OR_AFFILIATE) {
      if (refusedAt(draftFor(bank, wf, 'fees', Object.assign({}, FILL, { source: `https://www.${site}/reviews/wells-fargo` })), ctxB, /review or comparison site/, `a review or affiliate page on ${site}`)) reviewRefused++;
    }
    // The maker's own site, by the rule element 1 applies: support.wellsfargo.com is wellsfargo.com.
    refusedAt(draftFor(bank, wf, 'fees', Object.assign({}, FILL, { source: 'https://connect.secure.wellsfargo.com/accounts' })), ctxB, /own website/, 'a page on a subdomain of the maker\'s own site');
    // Accepted: a page from a publisher the entry already cites, with one line saying so.
    const sec = draftFor(bank, wf, 'fees', Object.assign({}, FILL, { source: 'https://www.investor.gov/introduction-investing/general-resources' }));
    expect(P.missing(sec, ctxB) === '', `same publisher: a page on investor.gov (the SEC's) was refused (${P.missing(sec, ctxB)})`);
    expect(/would not add an independent publisher/.test(P.samePublisher(sec)), 'same publisher: a page from a publisher the entry already cites is not marked');
    const ownSrc = bank.products[wf].provenance.environment;
    if (sourced(ownSrc)) {
      const sib = draftFor(bank, wf, 'environment', Object.assign({}, FILL, { source: ownSrc.source.replace(/\/[^/]*$/, '/another-page') }));
      expect(P.missing(sib, ctxB) === '' && /same publisher as the note’s source/.test(P.samePublisher(sib)), `same publisher: another page from the note's own publisher is not accepted with its line (${P.missing(sib, ctxB) || P.samePublisher(sib)})`);
    }
    expect(P.samePublisher(draftFor(bank, wf, 'fees', FILL)) === '', 'same publisher: a new publisher is marked as one the entry already cites');
    // The passage: under 25 words.
    const n = k => Array.from({ length: k }, (_, j) => 'word' + j).join(' ');
    expect(/25 words/.test(P.missing(draftFor(bank, wf, 'fees', Object.assign({}, FILL, { quote: n(25) })), ctxB)), 'passage: one of 25 words was not refused');
    expect(P.sourceGapField(draftFor(bank, wf, 'fees', Object.assign({}, FILL, { quote: n(30) }))) === 'quote', 'passage: a long passage does not move focus to the passage');
    expect(P.missing(draftFor(bank, wf, 'fees', Object.assign({}, FILL, { quote: n(24) })), ctxB) === '', 'passage: one of 24 words was refused');
    expect(/page/.test(P.missing(draftFor(bank, wf, 'fees', Object.assign({}, FILL, { source: '' })), ctxB)), 'missing(): a suggestion with no page should ask for one');
    expect(/web address/.test(P.missing(draftFor(bank, wf, 'fees', Object.assign({}, FILL, { source: 'the bank told me' })), ctxB)), 'missing(): a page that is not a web address should be refused');
    expect(/part of the note/.test(P.missing(draftFor(bank, wf, 'fees', Object.assign({}, FILL, { bearsOut: '' })), ctxB)), 'missing(): a suggestion without the part it bears out should ask for it');
    expect(/email/i.test(P.missing(draftFor(bank, wf, 'fees', Object.assign({}, FILL, { quote: 'write to me@example.org' })), ctxB)), 'missing(): an email address in the passage should be refused');
  }
  expect(reviewRefused === P.REVIEW_OR_AFFILIATE.length, `refusal: ${reviewRefused} of ${P.REVIEW_OR_AFFILIATE.length} review or affiliate sites refused`);
  // The list is research/second-source/check.py's, when that research is on this branch.
  const checkRel = 'research/second-source/check.py';
  if (fs.existsSync(path.join(ROOT, checkRel))) {
    const m = /^REVIEW_OR_AFFILIATE\s*=\s*\{([\s\S]*?)\}/m.exec(read(checkRel));
    const theirs = m ? [...m[1].matchAll(/'([^']+)'/g)].map(x => x[1]).sort().join(' ') : '';
    expect(theirs === P.REVIEW_OR_AFFILIATE.slice().sort().join(' '), `${checkRel}: its review and affiliate list differs from app/proposal.js`);
  }

  // 4. The rule for the maker's own site matches pipeline/own_site.py, set by set.
  const py = read('pipeline/own_site.py');
  const pySet = name => {
    const m = new RegExp('^' + name + '\\s*=\\s*[\\{\\(]([\\s\\S]*?)[\\}\\)]', 'm').exec(py);
    return m ? [...m[1].matchAll(/'([^']+)'/g)].map(x => x[1]).sort().join('|') : null;
  };
  for (const [name, list] of Object.entries(P.OWN_SITE_SETS)) {
    const theirs = pySet(name);
    expect(theirs && theirs === list.slice().sort().join('|'), `site rule: ${name} in app/proposal.js differs from pipeline/own_site.py`);
  }

  // 5. The pages reach the form, and the form refuses before it builds a record.
  const app = read('app/app.js');
  expect(/view==='also'\)\{renderAlso\(arg\)/.test(app), 'app/app.js: the #also route no longer renders the form');
  expect(/#also\/<list>\/<entry>\/<field>/.test(app), 'app/app.js: the comment documenting the #also/<list>/<entry>/<field> address is gone');
  expect(/function alsoHref\(cid,code,key\)\{return '#also\/'\+encodeURIComponent\(cid\)\+'\/'\+encodeURIComponent\(code\)\+'\/'\+encodeURIComponent\(key\);\}/.test(app), 'app/app.js: alsoHref no longer writes #also/<list>/<entry>/<field>');
  const bars = (/function barsHTML\(p\)\{[\s\S]*?\n\}/.exec(app) || [''])[0];
  expect(/class="also-add" href="\$\{esc\(alsoHref\(DATA\.meta\.id,p\.code,cr\.key\)\)\}"/.test(bars) && /pr\.source&&ALSO_LISTS/.test(bars), 'app/app.js barsHTML: a sourced note no longer links to its second-source form');
  const form = (/function alsoForm\([^)]*\)\{[\s\S]*?\n\}/.exec(app) || [''])[0];
  for (const field of ['also-source', 'also-quote', 'also-part', 'also-display']) expect(form.includes(`id="${field}"`), `app/app.js alsoForm: the ${field} field is missing`);
  expect(/gap=P\.missing\(d,ctx\)[\s\S]*ok=!gap[\s\S]*if\(ok\)\{const rec=P\.record/.test(form) && /g=P\.missing\(d,ctx\);if\(g\)\{refuse\(d\);return;\}/.test(form), 'app/app.js alsoForm: a record is built without passing missing() first');
  expect(/\$\(FIELD\[P\.sourceGapField\(d\)\]\)\.focus\(\)/.test(form), 'app/app.js alsoForm: a refusal no longer moves focus to its field');
  expect(/aria-disabled/.test(form), 'app/app.js alsoForm: the send links are not held back until the suggestion is complete');
  expect(/stays on this device until you send it/.test(form) && /second person/.test(form), 'app/app.js alsoForm: the sentence saying the suggestion stays on the device and waits for a second person is gone');
  expect(!/be the first|try it|join us|sign up|help us/i.test(form.replace(/signs up/g, '')), 'app/app.js alsoForm: the form asks the reader to take part (his rule of 2026-10-13)');
  expect(!/fetch\(|XMLHttpRequest|sendBeacon/.test(form), 'app/app.js alsoForm: the form sends something by itself');
  expect(!/—/.test(form), 'app/app.js alsoForm: the form carries an em dash');

  // 6. Bite: the same record with an operation the schema does not list must fail.
  if (sample) {
    const bitten = JSON.parse(JSON.stringify(sample));
    bitten.operations[0].op = 'add-source';
    expect((await problems(bitten)).length >= 1, 'bite: a record with op "add-source" passed the validator, so the check cannot fail');
  }

  console.log('Second-source form audit');
  console.log(`  lists: ${live.length} with a lens file; ${entries} entries in the lens file's order, ${ownChecked} with a maker's site read as research/own_site.js reads it`);
  console.log(`  records: ${records} add-item records checked by ${schema.$id}`);
  console.log(`  refusals: ${ownRefused} pages on a maker's own site, ${citedRefused} already-cited pages, ${reviewRefused} review or affiliate sites`);
  if (failures.length) {
    console.log(`  failures: ${failures.length}`);
    for (const f of failures.slice(0, 40)) console.log('  FAIL ' + f);
    process.exit(1);
  }
  console.log('SECOND SOURCE FORM CHECKS PASS');
}

main().catch(e => { console.error(e); process.exit(1); });
