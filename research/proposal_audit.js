#!/usr/bin/env node
/* Proposal audit (2026-11-16).

   A reader's proposal to change the structure (app/proposal.js) must come out as a record in the Open
   Values proposal format that anyone can check: every kind of change, against the published schema
   (app/data/standard/schemas/proposal.schema.json), with the target file and its fingerprint as the
   build wrote them (app/data/proposals.json, structure). And the words a reader sees must say the
   change plainly. A broken record is fed through the same checks last, to prove they can fail.
*/
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const P = require('../app/proposal.js');

const ROOT = path.resolve(__dirname, '..');
const failures = [];
const expect = (ok, msg) => { if (!ok) failures.push(msg); };
const readJson = rel => JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));

const schema = readJson('app/data/standard/schemas/proposal.schema.json');
const index = readJson('app/data/proposals.json');
const structure = index.structure || {};

// The subset of JSON Schema the proposal schema uses: required, const, enum, pattern, minItems, $ref, type.
function check(value, sch, at, out) {
  if (sch.$ref) sch = schema.$defs[sch.$ref.replace('#/$defs/', '')];
  if (sch.const !== undefined && value !== sch.const) out.push(`${at}: must be ${JSON.stringify(sch.const)}`);
  if (sch.enum && !sch.enum.includes(value)) out.push(`${at}: ${JSON.stringify(value)} is not one of ${sch.enum.join(', ')}`);
  if (sch.type === 'string' || sch.pattern || sch.minLength) {
    if (typeof value !== 'string') { out.push(`${at}: must be a string`); return; }
    if (sch.minLength && value.length < sch.minLength) out.push(`${at}: must not be empty`);
    if (sch.pattern && !new RegExp(sch.pattern).test(value)) out.push(`${at}: ${JSON.stringify(value)} does not match ${sch.pattern}`);
  }
  if (sch.type === 'boolean' && typeof value !== 'boolean') out.push(`${at}: must be true or false`);
  if (sch.type === 'array') {
    if (!Array.isArray(value)) { out.push(`${at}: must be a list`); return; }
    if (sch.minItems && value.length < sch.minItems) out.push(`${at}: needs at least ${sch.minItems}`);
    if (sch.items) value.forEach((v, i) => check(v, sch.items, `${at}[${i}]`, out));
  }
  if (sch.type === 'object' || sch.required || sch.properties) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) { out.push(`${at}: must be an object`); return; }
    for (const key of sch.required || []) if (!(key in value)) out.push(`${at}: missing ${key}`);
    for (const [key, sub] of Object.entries(sch.properties || {})) if (key in value) check(value[key], sub, `${at}.${key}`, out);
  }
}
function schemaProblems(rec) { const out = []; check(rec, schema, 'record', out); return out; }

// The structure block must match the files it fingerprints.
const sha = rel => crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, rel), 'utf8')).digest('hex');
expect(structure.ontology && structure.ontology.baseSha256 === sha('content/ontology.json'), 'app/data/proposals.json structure.ontology: fingerprint does not match content/ontology.json; run node pipeline/build_proposals.js');
const ontology = readJson('content/ontology.json');
let placesChecked = 0;
for (const [cid, pointer] of Object.entries(structure.places || {})) {
  const m = /^\/domains\/(\d+)\/categories\/(\d+)$/.exec(pointer);
  const at = m && ontology.domains[+m[1]] && ontology.domains[+m[1]].categories[+m[2]];
  expect(at && at.cid === cid, `structure.places.${cid}: ${pointer} does not point at that list in content/ontology.json`);
  placesChecked++;
}
const dataIndex = readJson('app/data/index.json');
const live = (dataIndex.categories || []).map(c => c.id);
for (const cid of live) expect(cid in (structure.places || {}), `structure.places: the live list ${cid} has no place, so a proposal about it could not name what it changes`);
for (const [cid, digest] of Object.entries(structure.lenses || {})) expect(digest === sha(`content/lenses/${cid}.json`), `structure.lenses.${cid}: fingerprint is stale`);

// Every kind, on a list with a lens file and on one without.
const withLens = live.find(cid => structure.lenses && structure.lenses[cid]);
const withoutLens = live.find(cid => !(structure.lenses && structure.lenses[cid]));
const needs = ontology.needs.map(n => ({ id: n.id, label: n.label }));
function ctxFor(cid) {
  const c = dataIndex.categories.find(x => x.id === cid);
  return { cid, label: c.label, need: c.need, group: c.group, criteria: (c.criteria || []).map(x => ({ key: x.key, label: x.label })), needs };
}
const today = '2026-11-16';
let records = 0;
for (const cid of [withLens, withoutLens].filter(Boolean)) {
  const ctx = ctxFor(cid);
  const other = needs.find(n => n.id !== ctx.need).id;
  const drafts = {
    'move-need': { need: other },
    'move-group': { group: 'Everyday essentials' },
    rename: { name: ctx.label + ' and similar' },
    'add-measure': { measure: 'how long it lasts', source: 'a published repair index' },
    'drop-measure': { measureKey: ctx.criteria[0] && ctx.criteria[0].key },
    other: { change: 'Split it into two lists' },
  };
  for (const kind of P.KINDS.map(k => k.id)) {
    const draft = Object.assign({ kind, why: 'It is where people look for it.', better: '', worse: '', display: 'A reader' }, drafts[kind]);
    expect(P.missing(draft, ctx) === '', `${cid} ${kind}: a complete draft is reported as incomplete (${P.missing(draft, ctx)})`);
    const rec = P.record(draft, ctx, structure, today, 'submitted');
    records++;
    for (const problem of schemaProblems(rec)) failures.push(`${cid} ${kind}: ${problem}`);
    expect(rec.target.path === (rec.target.path.startsWith('content/lenses/') ? `content/lenses/${cid}.json` : 'content/ontology.json'), `${cid} ${kind}: target ${rec.target.path} is neither the list's lens nor the ontology`);
    if (rec.target.path === 'content/ontology.json') {
      expect(rec.operations[0].path.startsWith(structure.places[cid]), `${cid} ${kind}: operation path ${rec.operations[0].path} is not this list's place ${structure.places[cid]}`);
    }
    const said = P.describe(draft, ctx);
    expect(said && !/undefined|null|\[object/.test(said), `${cid} ${kind}: the plain sentence is broken: ${said}`);
    expect(!/—/.test(said + P.issueBody(draft, ctx, rec, '')), `${cid} ${kind}: the words carry an em dash`);
    expect(rec.signature.verified === false, `${cid} ${kind}: a reader's proposal must never claim a checked signature`);
  }
}

// Gaps a reader can leave, each named in words.
const ctx = ctxFor(withLens || live[0]);
expect(/Choose what should change/.test(P.missing({}, ctx)), 'missing(): no kind should ask for one');
expect(/why/i.test(P.missing({ kind: 'rename', name: 'X' }, ctx)), 'missing(): a proposal without a reason should ask why');
expect(/email/i.test(P.missing({ kind: 'rename', name: 'X', why: 'y', display: 'me@example.org' }, ctx)), 'missing(): an email address in the name to show should be refused');
expect(/different need/.test(P.missing({ kind: 'move-need', need: ctx.need, why: 'y' }, ctx)), 'missing(): moving a list to the need it already sits under should be refused');

// Bite: a record with no target and an unsigned claim of a checked signature must fail the schema check.
const bitten = Object.assign({}, P.record({ kind: 'rename', name: 'X', why: 'y' }, ctx, structure, today, 'draft'), { target: undefined, status: 'voted' });
delete bitten.target;
expect(schemaProblems(bitten).length >= 2, 'proposal bite: a record without a target and with an unknown status passed the schema check, so the check cannot fail');

console.log('Proposal audit');
console.log(`  records: ${records} across ${P.KINDS.length} kinds, schema ${schema.$id}`);
console.log(`  places: ${placesChecked} lists pointed at in content/ontology.json; lens fingerprints: ${Object.keys(structure.lenses || {}).length}`);
if (failures.length) {
  console.log(`  failures: ${failures.length}`);
  for (const f of failures.slice(0, 40)) console.log('  FAIL ' + f);
  process.exit(1);
}
console.log('PROPOSAL CHECKS PASS');
