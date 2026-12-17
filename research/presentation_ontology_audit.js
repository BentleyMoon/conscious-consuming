#!/usr/bin/env node
/* Presentation ontology audit.

   Proves the D2 need -> category -> subcategory map is total, exclusive, and
   compatible with the generated index. The audit also removes one selector
   from an in-memory copy and requires the placement assertion to fail.
*/
'use strict';

const fs = require('fs');
const path = require('path');
const PINS = require('./pins.js');  // the counts these checks expect, research/pins.json

const ROOT = path.resolve(__dirname, '..');
// Counts move only when a decision is promoted from gap to live, and the move is recorded here.
// 2026-08-13, the content waves of 13 August. Two rows added, Reusable nappies and Clothing rental, both being the reuse route beside the thing it replaces, which is the comparison this catalogue exists to make. Ten decisions promoted from gap to live across health, transport, travel, money, home, family and clothing. 206 -> 208 rows, 96 -> 110 live paths, 88 -> 102 datasets, 110 -> 98 gaps.
// 2026-08-12, the first content wave: over-the-counter medicine, used cars and dog food went live. Rows
// and subcategories unchanged; the three simply crossed from gaps to live.
// 2026-08-13, content wave four. Six decisions promoted (cat food, vet services, video streaming, podcast apps, menstrual cups and discs, electric toothbrushes) and three rows added for the ones the legacy tree had never named. 207 -> 210 rows, 109 -> 115 live, 101 -> 107 datasets, 98 -> 95 gaps. CARE 22 -> 26, LEARN 5 -> 7.
// 2026-08-13, content wave five. Four decisions promoted: online courses, language learning, volunteering and crowdfunding platforms, the last needing a new row. 210 -> 211 rows, 115 -> 119 live, 107 -> 111 datasets, 95 -> 92 gaps. LEARN 7 -> 9, GIVE & ACT 2 -> 4.
// 2026-08-13, content wave six. Bicycles, e-bikes, B Corporations and secondhand marketplaces. 211 -> 212 rows, 119 -> 123 live, 111 -> 115 datasets, 92 -> 89 gaps. MOVE 3 -> 5, GIVE & ACT 4 -> 6.
// 2026-08-13, wave seven. Washing machines, headphones and earbuds, ride-hailing: one each for the three thinnest needs. 212 -> 213 rows, 123 -> 126 live, 115 -> 118 datasets.
// 2026-08-14, Phase 10 serial promotion. Four already-built decisions gained new rows: off-grid power systems and direct-drive solar under KEEP A HOME; self-hosting platforms and federated social servers under CONNECT. 213 -> 217 rows, 126 -> 130 live paths, 118 -> 122 datasets; gaps remain 87.
// 2026-09-23: email and search left the shared digital-services dataset in the split, the same
// kind of move as messaging and browsers on 2026-08-26. Rows stay 217, live paths stay 130.
const EXPECTED = {
  needs: 8,
  categories: 18,
  // 40 on 2026-09-29: the later-life care subcategory joined under Health and wellbeing.
  subcategories: PINS.get('subcategories'),  // research/pins.json from 2026-11-28;  // 2026-11-17: an Unions subcategory joined Organizations and shared action, so trade unions (need give-and-act) has a place
  rows: PINS.get('taxonomyRows'),  // research/pins.json from 2026-11-28;  // 2026-11-17: a Trade unions row under Companies & makers; 259 on 2026-10-23: 34 rows for the Open Food Facts and Open Beauty Facts decisions; 225 on 2026-10-13: a Hybrid and plug-in hybrid cars row under Cars; 224 on 2026-09-29, six new rows in the ten-cid promotion
  livePaths: PINS.get('livePaths'),  // research/pins.json from 2026-11-28;  // 2026-11-17: Heat pumps (ENERGY STAR) and Trade unions (Certification Officer); 179 on 2026-10-23: 2026-10-23: 33 food and 2 personal-care decisions from Open Food Facts and Open Beauty Facts; 144 on 2026-10-13: new-cars and hybrids from the same adapter; 142 on 2026-10-12, electric-vehicles from the fueleconomy.gov adapter; 141 on 2026-09-29, the ten-cid promotion
  // 124 on 2026-08-26: messaging and browsers flipped from digital-services facets to their
  // own datasets, the first two of the nine-way split. Rows stay 217, live paths stay 130.
  // 126 on 2026-09-23: email and search flipped the same way, the next two of the split.
  // Moved 2026-09-29: cloud storage and notes flipped from digital-services facets to their
  // own datasets, wave two of the nine-way split; video calls, maps and social networks remain.
  liveDatasets: PINS.get('liveDecisions'),  // research/pins.json from 2026-11-28;  // 2026-11-17: Heat pumps and Trade unions; 179 on 2026-10-23: 2026-10-23: 33 food and 2 personal-care decisions from Open Food Facts and Open Beauty Facts; 144 on 2026-10-13: new-cars and hybrids; 142 on 2026-10-12, electric-vehicles; 141 on 2026-09-29, the final digital-services splits landed and the parent dataset retired
  // 83 on 2026-09-29: four old gap rows gained datasets in the ten-cid promotion.
  gaps: PINS.get('gaps'),  // research/pins.json from 2026-11-28;  // 2026-11-17: the waiting Heat pumps row gained its dataset; 80 on 2026-10-23: 2026-10-23: the waiting Meat & poultry row gained its dataset; 81 on 2026-10-13: the Cars gap row became New cars; 82 on 2026-10-12, electric-vehicles moved from gap to live
};

function readJson(rel) {
  return JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function slug(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function sourceRows(ontology) {
  const rows = [];
  for (const [domainIndex, domain] of (ontology.domains || []).entries()) {
    for (const [rowIndex, row] of (domain.categories || []).entries()) {
      rows.push({
        ...row,
        domain: domain.label,
        sourceKey: `${domainIndex}:${rowIndex}`,
      });
    }
  }
  return rows;
}

function presentationLeaves(ontology) {
  const leaves = [];
  for (const category of (ontology.presentation && ontology.presentation.categories) || []) {
    for (const subcategory of category.subcategories || []) leaves.push({ category, subcategory });
  }
  return leaves;
}

function selectorMatches(row, selector) {
  if (!selector || row.domain !== selector.domain) return false;
  if (selector.groups && !selector.groups.includes(row.group)) return false;
  if (selector.labels && !selector.labels.includes(row.label)) return false;
  return true;
}

function matchingLeaves(row, leaves) {
  return leaves.filter(({ category, subcategory }) => (
    row.need === category.need
    && (subcategory.selectors || []).some((selector) => selectorMatches(row, selector))
  ));
}

function duplicateValues(values) {
  const seen = new Set();
  const duplicates = new Set();
  for (const value of values) {
    if (seen.has(value)) duplicates.add(value);
    seen.add(value);
  }
  return [...duplicates];
}

function inspect(ontology, index, options = {}) {
  const errors = [];
  const expect = (condition, message) => { if (!condition) errors.push(message); };
  const needs = ontology.needs || [];
  const presentation = ontology.presentation || {};
  const categories = presentation.categories || [];
  const leaves = presentationLeaves(ontology);
  const rows = sourceRows(ontology);
  const liveRows = rows.filter((row) => row.cid);
  const gaps = rows.filter((row) => !row.cid);
  const liveIds = new Set(liveRows.map((row) => row.cid));
  const needIds = new Set(needs.map((need) => need.id));

  expect(needs.length === EXPECTED.needs, `expected ${EXPECTED.needs} needs, found ${needs.length}`);
  expect(categories.length === EXPECTED.categories, `expected ${EXPECTED.categories} presentation categories, found ${categories.length}`);
  expect(PINS.pin('subcategories', leaves.length), `expected ${EXPECTED.subcategories} subcategories, found ${leaves.length}`);
  expect(PINS.pin('taxonomyRows', rows.length), `expected ${EXPECTED.rows} source rows, found ${rows.length}`);
  expect(PINS.pin('livePaths', liveRows.length), `expected ${EXPECTED.livePaths} live paths, found ${liveRows.length}`);
  expect(PINS.pin('liveDecisions', liveIds.size), `expected ${EXPECTED.liveDatasets} live datasets, found ${liveIds.size}`);
  expect(PINS.pin('gaps', gaps.length), `expected ${EXPECTED.gaps} gaps, found ${gaps.length}`);

  expect(presentation.version === 1, `presentation version must be 1, found ${presentation.version}`);
  expect(presentation.leafState && presentation.leafState.liveWhen === 'cid is present', 'presentation live state must be derived from cid presence');
  expect(presentation.leafState && presentation.leafState.gapWhen === 'cid is absent', 'presentation gap state must be derived from cid absence');
  expect(presentation.leafState && presentation.leafState.gapLabel === 'Not yet covered', 'presentation gap label must be Not yet covered');
  expect(/fail the build/i.test(String(presentation.leafState && presentation.leafState.gapIdRule)), 'presentation gap ID rule must fail the build on collision');

  for (const duplicate of duplicateValues(needs.map((need) => need.id))) errors.push(`duplicate need id ${duplicate}`);
  for (const duplicate of duplicateValues(categories.map((category) => category.id))) errors.push(`duplicate presentation category id ${duplicate}`);
  for (const duplicate of duplicateValues(leaves.map(({ subcategory }) => subcategory.id))) errors.push(`duplicate presentation subcategory id ${duplicate}`);

  for (const category of categories) {
    expect(needIds.has(category.need), `${category.id}: unknown need ${category.need || '(missing)'}`);
    expect(Array.isArray(category.subcategories) && category.subcategories.length > 0, `${category.id}: no subcategories`);
  }

  for (const { category, subcategory } of leaves) {
    const prefix = `${category.id}/${subcategory.id}`;
    expect(Array.isArray(subcategory.selectors) && subcategory.selectors.length > 0, `${prefix}: selectors must be non-empty`);
    for (const selector of subcategory.selectors || []) {
      expect(typeof selector.domain === 'string' && selector.domain.length > 0, `${prefix}: selector domain missing`);
      if (selector.groups) {
        expect(Array.isArray(selector.groups) && selector.groups.length > 0, `${prefix}: groups must be a non-empty array`);
        expect(duplicateValues(selector.groups).length === 0, `${prefix}: duplicate group in selector`);
      }
      if (selector.labels) {
        expect(Array.isArray(selector.labels) && selector.labels.length > 0, `${prefix}: labels must be a non-empty array`);
        expect(duplicateValues(selector.labels).length === 0, `${prefix}: duplicate label in selector`);
      }
    }
  }

  const assignments = new Map();
  for (const row of rows) {
    const matches = matchingLeaves(row, leaves);
    assignments.set(row.sourceKey, matches);
    expect(matches.length === 1, `source row ${row.domain} / ${row.label} matches ${matches.length} presentation subcategories`);
    if (matches.length === 1) {
      expect(matches[0].category.need === row.need, `${row.domain} / ${row.label}: presentation need disagrees with source need`);
    }
    const derivedState = row.cid ? 'live' : presentation.leafState && presentation.leafState.gapLabel;
    expect(row.cid ? derivedState === 'live' : derivedState === 'Not yet covered', `${row.domain} / ${row.label}: invalid derived leaf state`);
  }

  for (const { category, subcategory } of leaves) {
    const memberCount = [...assignments.values()].filter((matches) => (
      matches.length === 1
      && matches[0].category.id === category.id
      && matches[0].subcategory.id === subcategory.id
    )).length;
    expect(memberCount > 0, `${category.id}/${subcategory.id}: orphan subcategory`);
  }

  for (const need of needs) {
    expect(categories.some((category) => category.need === need.id), `${need.id}: no presentation category`);
    expect(rows.some((row) => row.need === need.id), `${need.id}: no source rows`);
  }

  const gapIds = gaps.map((row) => slug(row.label));
  for (const gap of gaps) expect(slug(gap.label).length > 0, `${gap.domain} / ${gap.label}: empty derived gap id`);
  for (const duplicate of duplicateValues(gapIds)) errors.push(`duplicate derived gap id ${duplicate}`);

  if (options.checkIndex !== false) {
    const generatedCategories = (index && index.categories) || [];
    const generatedIds = generatedCategories.map((category) => category.id);
    expect(JSON.stringify(index && index.ontology) === JSON.stringify(ontology), 'generated index ontology differs from content/ontology.json');
    expect(PINS.pin('liveDecisions', generatedCategories.length), `generated index expected ${EXPECTED.liveDatasets} categories, found ${generatedCategories.length}`);
    for (const duplicate of duplicateValues(generatedIds)) errors.push(`generated index duplicate category ${duplicate}`);
    const generatedSet = new Set(generatedIds);
    for (const id of liveIds) expect(generatedSet.has(id), `live dataset ${id} missing from generated index`);
    for (const id of generatedSet) expect(liveIds.has(id), `generated dataset ${id} has no live source row`);
    for (const generated of generatedCategories) {
      const sources = liveRows.filter((row) => row.cid === generated.id);
      expect(sources.length > 0, `${generated.id}: generated category has no source row`);
      if (!sources.length) continue;
      expect(sources.every((row) => row.need === generated.need), `${generated.id}: generated need disagrees with source row`);
      const destinations = new Set(sources.flatMap((row) => (assignments.get(row.sourceKey) || []).map(({ subcategory }) => subcategory.id)));
      expect(destinations.size === 1, `${generated.id}: facet rows split across ${destinations.size} subcategories`);
    }
  }

  return {
    errors,
    receipt: {
      needs: needs.length,
      categories: categories.length,
      subcategories: leaves.length,
      rows: rows.length,
      livePaths: liveRows.length,
      liveDatasets: liveIds.size,
      gaps: gaps.length,
    },
  };
}

function main() {
  const ontology = readJson('content/ontology.json');
  const index = readJson('app/data/index.json');
  const result = inspect(ontology, index);

  console.log('Presentation ontology audit');
  console.log(`  ${result.receipt.needs} needs -> ${result.receipt.categories} categories -> ${result.receipt.subcategories} subcategories`);
  console.log(`  ${result.receipt.rows} source rows: ${result.receipt.livePaths} live paths / ${result.receipt.liveDatasets} datasets + ${result.receipt.gaps} not-yet-covered gaps`);

  if (result.errors.length) {
    console.log(`PRESENTATION ONTOLOGY AUDIT FAILED (${result.errors.length})`);
    for (const error of result.errors) console.log(`  FAIL ${error}`);
    process.exit(1);
  }

  const broken = clone(ontology);
  const firstSubcategory = broken.presentation.categories[0].subcategories[0];
  firstSubcategory.selectors = [];
  const bite = inspect(broken, index, { checkIndex: false });
  const placementFailure = bite.errors.some((error) => /selectors must be non-empty|matches 0 presentation subcategories/.test(error));
  if (!placementFailure) {
    console.log('PRESENTATION ONTOLOGY AUDIT FAILED (mutation did not trigger placement failure)');
    process.exit(1);
  }

  const restored = inspect(ontology, index);
  if (restored.errors.length) {
    console.log('PRESENTATION ONTOLOGY AUDIT FAILED (source did not pass after in-memory mutation proof)');
    process.exit(1);
  }

  console.log(`  bite proof: removed selectors from ${firstSubcategory.id}; placement audit failed; source reread passes`);
  console.log('PRESENTATION ONTOLOGY AUDIT PASS');
}

main();
