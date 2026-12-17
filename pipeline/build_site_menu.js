#!/usr/bin/env node
/* One top menu on every Values Commons page (design audit, 31 Oct 2026: eighteen pages carried sixteen menus,
   with three names for the values file). The menu is the front page's: what the site offers, in the same words
   everywhere. This step writes it into the masthead of each page below; each page keeps its own brand mark
   and colours. Run with --check to fail when a page has drifted.

   Pages that belong together (the three group tools; the apps list and its how-to-start page) also link to each
   other in a row under the masthead, since the site menu does not name them. The app and the guides keep their own bar for now: they are the app's pages, with search and settings. */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const CHECK = process.argv.includes('--check');

const MENU = [
  ['passport/index.html', 'Your values file'],
  ['app/g/index.html', 'Guides'],
  ['about/index.html', 'How it works'],
  ['standard/index.html', 'For builders'],
  ['app/index.html', 'Open the app &rarr;', true],
];
const PAGES = [
  'index.html',
  'about/index.html',
  'passport/index.html',
  'instances/index.html',
  'instances/new/index.html',
  'assembly/index.html',
  'slate/index.html',
  'workshop/index.html',
  'weave/index.html',
  'tour/index.html',
  'funders/index.html',
  'awards/index.html',
  'contribute/index.html',
];
const ROWS = [
  ['Group decision tools', [
    ['assembly/index.html', 'Group values'],
    ['workshop/index.html', 'Fact repair'],
    ['slate/index.html', 'Shared plan'],
  ]],
  ['Apps that use the standard', [
    ['instances/index.html', 'The apps'],
    ['instances/new/index.html', 'Start a new app'],
  ]],
];
function siblingRow(rel) {
  const row = ROWS.find(([, links]) => links.some(([href]) => href === rel));
  if (!row) return '';
  const up = '../'.repeat(rel.split('/').length - 1);
  const links = row[1].map(([href, label]) => `<a href="${up}${href}"${href === rel ? ' aria-current="page"' : ''}>${label}</a>`).join('');
  return `\n<nav class="siblings" aria-label="${row[0]}"><div class="wrap"><span>${row[0]}</span>${links}</div></nav>`
    + '<style>nav.siblings{border-bottom:1px solid var(--line,#ddd);font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;font-size:.86rem}'
    + 'nav.siblings .wrap{display:flex;flex-wrap:wrap;gap:.5rem 1.25rem;align-items:baseline;padding-top:.5rem;padding-bottom:.5rem}'
    + 'nav.siblings span{color:var(--muted,#555)}nav.siblings a[aria-current]{font-weight:600;text-decoration:none;color:inherit}</style>';
}
// Sizes from research/design_system_audit.js (1rem, 0.86rem); no uppercase, no letter-spacing. The last link,
// Open the app, takes the page's accent on every page, as on the front page.
const STYLE = '<style>.masthead nav.sitemenu{font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}'
  + '.masthead nav.sitemenu a{font-family:inherit;font-size:1rem;letter-spacing:0;text-transform:none}'
  + '.masthead nav.sitemenu a.open,.masthead nav.sitemenu a.go{color:var(--accent);font-weight:600}'
  + '@media (max-width:40rem){.masthead nav.sitemenu a{font-size:.86rem}}</style>';

function menuFor(rel, cls, openCls) {
  const up = '../'.repeat(rel.split('/').length - 1);
  const links = MENU.map(([href, label, open]) => {
    const current = href === rel ? ' aria-current="page"' : '';
    const c = open ? ` class="${openCls}"` : '';
    return `      <a${c} href="${up}${href}"${current}>${label}</a>`;
  }).join('\n');
  return `<nav class="${cls}" aria-label="Values Commons">\n${links}\n    </nav>${STYLE}`;
}

let drift = 0;
for (const rel of PAGES) {
  const file = path.join(ROOT, rel);
  const before = fs.readFileSync(file, 'utf8');
  const head = before.match(/<header class="masthead">[\s\S]*?<\/header>/);
  if (!head) { console.error(`  FAIL ${rel}: no <header class="masthead">`); drift++; continue; }
  const nav = head[0].match(/<nav class="([^"]*)"[^>]*>([\s\S]*?)<\/nav>(?:<style>\.masthead nav\.sitemenu[\s\S]*?<\/style>)?/);
  if (!nav) { console.error(`  FAIL ${rel}: its masthead has no <nav>`); drift++; continue; }
  const classes = nav[1].split(/\s+/).filter((c) => c && c !== 'sitemenu');
  const cls = [...classes, 'sitemenu'].join(' ');
  // keep the class the page already gives its call-to-action link, so it keeps its colour
  const prior = nav[2].match(/<a class="(open|go|skipit)"/);
  const openCls = prior && prior[1] !== 'skipit' ? prior[1] : 'open';
  const newHead = head[0].replace(nav[0], () => menuFor(rel, cls, openCls));
  // drop a sibling row this step wrote before, then write the current one
  const rest = before.slice(before.indexOf(head[0]) + head[0].length)
    .replace(/^\n<nav class="siblings"[\s\S]*?<\/nav><style>nav\.siblings[\s\S]*?<\/style>/, '');
  const after = before.slice(0, before.indexOf(head[0])) + newHead + siblingRow(rel) + rest;
  if (after !== before) {
    drift++;
    if (CHECK) console.error(`  FAIL ${rel}: its top menu differs from the site menu; run node pipeline/build_site_menu.js`);
    else fs.writeFileSync(file, after);
  }
}
if (CHECK) {
  if (drift) { console.error('SITE MENU CHECK FAIL'); process.exit(1); }
  console.log(`SITE MENU CHECK PASS (${PAGES.length} pages)`);
} else console.log(`build_site_menu: ${PAGES.length} pages${drift ? `, ${drift} written` : ', all current'}`);
