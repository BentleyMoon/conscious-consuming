#!/usr/bin/env node
/* Suggest-an-entry audit (2026-12-01).

   On every list a reader can name an entry the list is missing: its name, an optional town, its own
   website, one outside source, and why (app/proposal.js, the #suggest/<cid> route in app/app.js). The
   suggestion is written as an Open Values proposal with the add-entry operation. This audit fails when:

   - the add-entry operation is gone from the proposal format, the governance ledger, its index, or the
     audits that list the operations;
   - a filled form on any live list stops producing a record that the standard's own validator accepts
     (standard/conformance/ovs-validate.mjs, the one scripts/ovs-validate.mjs --all uses);
   - a source on the entry's own website is no longer refused, or the rule for what counts as one site
     drifts from pipeline/own_site.py;
   - the list pages stop linking to the form, or the route stops reaching it.

   A broken record is fed through the same validator last, to prove the check can fail.
*/
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');
const { pathToFileURL } = require('url');
const P = require('../app/proposal.js');

const ROOT = path.resolve(__dirname, '..');
const failures = [];
const expect = (ok, msg) => { if (!ok) failures.push(msg); };
const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const readJson = rel => JSON.parse(read(rel));
const sha = rel => crypto.createHash('sha256').update(read(rel)).digest('hex');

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

  // 1. The operation exists everywhere a proposal's operations are listed.
  expect(P.ADD_ENTRY === 'add-entry', 'app/proposal.js: ADD_ENTRY is not "add-entry"');
  for (const rel of ['app/data/standard/schemas/proposal.schema.json', 'app/data/standard/schemas/governance-ledger.schema.json', 'app/data/standard/schemas/governance-index.schema.json']) {
    const s = readJson(rel);
    const op = s.$defs && s.$defs.operation && s.$defs.operation.properties && s.$defs.operation.properties.op;
    expect(op && Array.isArray(op.enum) && op.enum.includes('add-entry'), `${rel}: the operation list does not include add-entry`);
  }
  const opDef = schema.$defs.operation;
  expect(opDef.if && opDef.then && (opDef.then.required || []).includes('entry') && (opDef.then.required || []).includes('source'), 'proposal.schema.json: add-entry no longer requires entry and source');
  expect(/'add-entry'/.test(read('research/governance_audit.js')), 'research/governance_audit.js: OPS does not include add-entry');
  expect(/'add-entry'/.test(read('research/standard_audit.js')), 'research/standard_audit.js: PROPOSAL_OP_ENUM does not include add-entry');
  const history = readJson('content/standard-history.json');
  expect((history.changes || []).some(c => c.subject === 'open-values-proposal' && /add-entry/.test(c.change) && /^\d{4}-\d{2}-\d{2}$/.test(c.date)), 'content/standard-history.json: no dated line records the add-entry operation');
  const reg = readJson('app/data/standard/registry.json').entries.find(e => e.id === 'open-values-proposal');
  expect(reg && /add-entry/.test(reg.schemaNote || ''), 'registry.json: open-values-proposal does not mention add-entry');

  // 2. A filled form on every live list produces a valid record pointing at the right file.
  const structure = readJson('app/data/proposals.json').structure || {};
  const index = readJson('app/data/index.json');
  const live = index.categories || [];
  const ontologySha = sha('content/ontology.json');
  const today = '2026-12-01';
  let records = 0, onLens = 0, onPlace = 0, sample = null;
  for (const c of live) {
    const ctx = { cid: c.id, label: c.label };
    const draft = { kind: 'add-entry', name: 'Example Cooperative', town: 'Springfield', website: 'example-coop.org', source: 'https://www.certifier.example.net/members/example-coop', why: 'A member-owned option this list does not show.', display: '' };
    const gap = P.missing(draft, ctx);
    expect(gap === '', `${c.id}: a filled suggestion is reported as incomplete (${gap})`);
    const rec = P.record(draft, ctx, structure, today, 'submitted');
    records++;
    for (const e of await problems(rec)) failures.push(`${c.id}: record ${e.path || '(root)'}: ${e.message}`);
    const op = rec.operations[0];
    expect(op.op === 'add-entry', `${c.id}: the record's operation is ${op.op}, not add-entry`);
    expect(op.entry && op.entry.website === 'https://example-coop.org' && op.entry.town === 'Springfield', `${c.id}: the entry does not carry the website and town as written`);
    expect(op.source === 'https://www.certifier.example.net/members/example-coop', `${c.id}: the outside source is not carried as written`);
    if (structure.lenses && structure.lenses[c.id]) {
      onLens++;
      expect(rec.target.path === `content/lenses/${c.id}.json` && op.path === '/products', `${c.id}: a list with a lens file should be targeted at its products`);
      expect(rec.target.baseSha256 === sha(`content/lenses/${c.id}.json`), `${c.id}: the lens fingerprint in the record is stale; run node pipeline/build_proposals.js`);
    } else {
      onPlace++;
      expect(rec.target.path === 'content/ontology.json' && op.path === (structure.places || {})[c.id], `${c.id}: a list without a lens file should be targeted at its place in content/ontology.json`);
      expect(rec.target.baseSha256 === ontologySha, `${c.id}: the ontology fingerprint in the record is stale`);
    }
    const words = P.describe(draft, ctx) + P.issueBody(draft, ctx, rec, '') + P.title(draft, ctx);
    expect(!/—/.test(words), `${c.id}: the suggestion's words carry an em dash`);
    expect(!/undefined|null|\[object/.test(P.describe(draft, ctx)), `${c.id}: the plain sentence is broken`);
    if (!sample) sample = rec;
  }
  expect(records === live.length && records > 0, `records: ${records} written for ${live.length} live lists`);

  // The same record through the command line the release uses, as a file.
  if (sample) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'suggest-entry-'));
    const file = path.join(dir, 'suggestion.json');
    fs.writeFileSync(file, JSON.stringify(sample, null, 2));
    const r = spawnSync(process.execPath, [path.join(ROOT, 'scripts/ovs-validate.mjs'), file], { encoding: 'utf8' });
    expect(r.status === 0, `scripts/ovs-validate.mjs rejects a suggestion record: ${(r.stdout || '') + (r.stderr || '')}`.slice(0, 400));
    fs.rmSync(dir, { recursive: true, force: true });
  }

  // 3. The maker's own site is refused as the outside source.
  const ctx = { cid: live[0] ? live[0].id : 'toothpaste', label: live[0] ? live[0].label : 'Toothpaste' };
  const base = { kind: 'add-entry', name: 'Example Soap', website: 'https://www.example-soap.com', why: 'It is sold in refill shops.' };
  const ownPages = [
    'https://example-soap.com/about',
    'http://www.example-soap.com/certificates.pdf',
    'shop.example-soap.com/products/bar',
    'https://EXAMPLE-SOAP.COM',
  ];
  for (const source of ownPages) {
    const gap = P.missing(Object.assign({}, base, { source }), ctx);
    expect(/own website/.test(gap) && /does not count/.test(gap), `refusal: ${source} on the maker's own site example-soap.com was not refused (${gap || 'accepted'})`);
  }
  const shared = { kind: 'add-entry', name: 'Example App', website: 'https://github.com/example-app', why: 'Open source.' };
  expect(/own website/.test(P.missing(Object.assign({}, shared, { source: 'https://github.com/example-app/example/releases' }), ctx)), 'refusal: a page in the maker\'s own code account on github.com was not refused');
  expect(P.missing(Object.assign({}, shared, { source: 'https://github.com/someone-else/review' }), ctx) === '', 'refusal: another account on github.com is a different publisher and should be accepted');
  expect(P.missing(Object.assign({}, base, { source: 'https://www.example-soap.co.uk/press' }), ctx) === '', 'refusal: a different registrable domain should be accepted');
  expect(/outside source/.test(P.missing(Object.assign({}, base, { source: '' }), ctx)), 'missing(): a suggestion with no outside source should ask for one');
  expect(/web address/.test(P.missing(Object.assign({}, base, { source: 'my neighbour told me' }), ctx)), 'missing(): a source that is not a web address should be refused');
  expect(/website/.test(P.missing(Object.assign({}, base, { website: '', source: 'https://register.example.org/x' }), ctx)), 'missing(): a suggestion with no website should ask for one');
  expect(/why/i.test(P.missing(Object.assign({}, base, { source: 'https://register.example.org/x', why: '' }), ctx)), 'missing(): a suggestion without a reason should ask why');
  expect(/email/i.test(P.missing(Object.assign({}, base, { source: 'https://register.example.org/x', why: 'write to me@example.org' }), ctx)), 'missing(): an email address in the suggestion should be refused');

  // The rule for one site matches pipeline/own_site.py, set by set.
  const py = read('pipeline/own_site.py');
  const pySet = name => {
    const m = new RegExp('^' + name + '\\s*=\\s*\\{([\\s\\S]*?)\\}', 'm').exec(py);
    return m ? [...m[1].matchAll(/'([^']+)'/g)].map(x => x[1]) : null;
  };
  const pathHosts = pySet('SHARED_PATH_HOSTS'), subHosts = pySet('SHARED_SUBDOMAIN_HOSTS'), twoLevel = pySet('_TWO_LEVEL');
  expect(pathHosts && pathHosts.length && subHosts && subHosts.length && twoLevel && twoLevel.length, 'pipeline/own_site.py: could not read its host lists');
  for (const h of pathHosts || []) expect(P.siteKey(`https://${h}/Acct/page`) === `${h}/acct`, `site rule: on ${h} the account should be the site, as in pipeline/own_site.py`);
  for (const h of subHosts || []) expect(P.siteKey(`https://someone.${h}/x`) === `someone.${h}`, `site rule: on ${h} the subdomain should be the site, as in pipeline/own_site.py`);
  for (const t of twoLevel || []) expect(P.siteKey(`https://shop.maker.${t}.uk/x`) === `maker.${t}.uk`, `site rule: ${t}.uk should be a two-level suffix, as in pipeline/own_site.py`);
  expect(P.siteKey('https://support.apple.com/x') === 'apple.com', 'site rule: support.apple.com should be apple.com');

  // 4. The pages reach the form, and the form refuses before it builds a record.
  const app = read('app/app.js');
  expect(/view==='suggest'\)\{renderSuggest\(/.test(app), 'app/app.js: the #suggest route no longer renders the form');
  const form = (/function renderSuggest\(cid\)\{[\s\S]*?\n\}/.exec(app) || [''])[0];
  for (const field of ['sug-name', 'sug-town', 'sug-site', 'sug-source', 'sug-why']) expect(form.includes(`id="${field}"`), `app/app.js renderSuggest: the ${field} field is missing`);
  expect(/gap=P\.missing\(d,ctx\)[\s\S]*ok=!gap[\s\S]*if\(ok\)\{const rec=P\.record/.test(form) && /g=P\.missing\(d,ctx\);if\(g\)\{[^}]*return;\}/.test(form), 'app/app.js renderSuggest: a record is built without passing missing() first');
  expect(!/getDataset\(cid\)/.test(form) && /getDataset\(CATALOG\.find\(/.test(form), 'app/app.js renderSuggest: the list is loaded by its id string, so getDataset fetches data/undefined.json and "already on this list" never shows');
  expect(/aria-disabled/.test(form), 'app/app.js renderSuggest: the send links are not held back until the suggestion is complete');
  expect(!/be the first|try it|join us|sign up|help us grow/i.test(form), 'app/app.js renderSuggest: the form asks the reader to take part (his rule of 2026-10-13)');
  expect(!/fetch\([^)]*(github|mailto)|XMLHttpRequest|sendBeacon/.test(form), 'app/app.js renderSuggest: the form sends something by itself');
  const pres = read('app/presentation.js');
  const liveFrame = (/function liveCategoryFrame[\s\S]*?\n  \}/.exec(pres) || [''])[0];
  expect(/#suggest\/'\+esc\(model\.category\)/.test(liveFrame), 'app/presentation.js: the list page no longer links to its suggest-an-entry form');
  expect(/'Add a missing option'/.test(app) && /href="#suggest/.test(app), 'app/app.js: "Add a missing option" on the contribute form no longer points to the list forms');

  // 5. Bite: an add-entry record without its source, and with the source dropped from the entry, must fail.
  if (sample) {
    const bitten = JSON.parse(JSON.stringify(sample));
    delete bitten.operations[0].source;
    delete bitten.operations[0].entry.website;
    expect((await problems(bitten)).length >= 2, 'bite: an add-entry record with no source and no website passed the validator, so the check cannot fail');
  }

  console.log('Suggest-an-entry audit');
  console.log(`  records: ${records} live lists (${onLens} into a lens file, ${onPlace} at their place in the ontology), checked by ${schema.$id}`);
  console.log(`  refusals: ${ownPages.length + 1} pages on the maker's own site refused; site rule matched against pipeline/own_site.py`);
  if (failures.length) {
    console.log(`  failures: ${failures.length}`);
    for (const f of failures.slice(0, 40)) console.log('  FAIL ' + f);
    process.exit(1);
  }
  console.log('SUGGEST ENTRY CHECKS PASS');
}

main().catch(e => { console.error(e); process.exit(1); });
