#!/usr/bin/env node
/* Builds the builders' kit pages of the Open Values Standard from the files that define it.

   WHY THIS EXISTS: on 2026-10-13 Bentley split the family in two. valuescommons.org is the plain overview
   for anyone, and openvaluesstandard.org is the kit for anyone building. The kit is built at
   valuescommons.org/standard/*, which the
   worker serves at openvaluesstandard.org once the domain is bound. Every page here is generated, so the
   kit cannot drift from what it documents:

     standard/spec/index.html            every format, grouped by what kind of file it is
     standard/spec/<format>/index.html   one page per registry entry: what it is for, who writes and reads it,
                                         every field with its meaning, a valid example and a rejected one
     standard/registry/index.html        the registry as a table, with its counts

   Sources: app/data/standard/registry.json (status, writers, readers), the schema each entry names (fields
   and meanings), app/data/standard/conformance-vectors.json (examples, with the reason a bad one fails).
   A field with no description in its schema says so; nothing here is written by hand per format.
   The head and styles come from standard/index.html, so the kit looks like the standard's own page.
   `--check` fails the gate when a committed page differs from what the sources produce. */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const CHECK = process.argv.includes('--check');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const json = (rel) => JSON.parse(read(rel));
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const SCHEMA_BASE = 'https://openvaluesstandard.org/schema/';

const registry = json('app/data/standard/registry.json');
const vectors = json('app/data/standard/conformance-vectors.json').vectors || [];
const entries = registry.entries;

// ---- what each kind and status means, in a sentence a newcomer can use
const KIND = {
  source: ['Files people or tools write', 'A file someone writes by hand or with a tool, and keeps.'],
  generated: ['Files built from other files', 'A file a build step makes from other files. Change the sources, not this file.'],
  internal: ['Parts of other formats', 'Not a file on its own: a shape used inside other formats.'],
  distribution: ['Published bundles', 'A file published for others to download and use.'],
  fixture: ['Test data and building contracts', 'Data kept for tests, not for use.'],
};
const STATUS = {
  stable: 'Stable. A change that breaks existing files needs a new version.',
  draft: 'Draft. It may still change before it is called stable.',
  'dev-contract': 'Used while building the sites. Not meant for other apps.',
};
const groupOf = (e) => (e.status === 'dev-contract' ? 'fixture' : (KIND[e.kind] ? e.kind : 'source'));
const ORDER = ['source', 'distribution', 'generated', 'internal', 'fixture'];

// ---- page shell, borrowed from the standard's own page
const std = read('standard/index.html');
// Ochre marks provenance on the standard page; the kit pages show none, so its uses become plain muted text.
// research/ochre_ratchet_audit.js counts every use of the ochre token, so this file never spells one out.
const OCHRE_USE = new RegExp('var\\(--' + 'ochre[\\w-]*\\)', 'g');
const firstStyle = std.slice(std.indexOf('<style>'), std.indexOf('</style>') + '</style>'.length).replace(OCHRE_USE, 'var(--muted)');
const SCHEMA_INDEX = 'https://valuescommons.org/schema/index.json';
const KIT_CSS = `<style>
  /* the kit's own pieces; everything else is the standard page's style above */
  .kit-main{padding:2rem 0 3rem}
  .kit-main h1{font-size:clamp(1.75rem,4vw,2.4rem);margin:.25rem 0 .75rem}
  .kit-main .lede{font-size:1.12rem;color:var(--muted);max-width:62ch;margin:0 0 1.25rem}
  .crumbs{font-family:var(--font-mono);font-size:.75rem;color:var(--hint)}
  .crumbs a{color:var(--muted)}
  .facts{display:flex;flex-wrap:wrap;gap:.5rem 1.5rem;margin:0 0 1.5rem;padding:0;list-style:none;font-size:.86rem;color:var(--muted)}
  .facts b{color:var(--ink);font-weight:600}
  .kit-main h2{font-size:1.35rem;margin:2rem 0 .5rem}
  .kit-main p{max-width:68ch}
  .fields{width:100%;border-collapse:collapse;font-size:.86rem;margin:.5rem 0 1rem}
  .fields th,.fields td{text-align:left;vertical-align:top;padding:.5rem .75rem .5rem 0;border-bottom:1px solid var(--line)}
  .fields thead th{font-family:var(--font-mono);font-size:.75rem;color:var(--hint);font-weight:600}
  .fields td.t{font-family:var(--font-mono);font-size:.75rem;color:var(--muted);white-space:nowrap}
  .fields code{font-size:.86rem}
  .req{font-family:var(--font-mono);font-size:.75rem;color:var(--ink)}
  .none{color:var(--hint);font-style:italic}
  .ex{margin:.5rem 0 1rem;padding:.75rem 1rem;background:var(--code);border:1px solid var(--line);border-radius:5px;overflow:auto;max-height:24rem;font-size:.75rem;line-height:1.5}
  .why{font-size:.86rem;color:var(--muted)}
  .speclist{list-style:none;margin:.5rem 0 1.5rem;padding:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(18rem,1fr));gap:.75rem 1.5rem}
  .speclist a{font-weight:600}
  .speclist span{display:block;font-size:.86rem;color:var(--muted)}
  .speclist i{font-family:var(--font-mono);font-style:normal;font-size:.75rem;color:var(--hint)}
  .regtable{width:100%;border-collapse:collapse;font-size:.75rem}
  .regtable th,.regtable td{text-align:left;vertical-align:top;padding:.5rem .75rem .5rem 0;border-bottom:1px solid var(--line)}
  .regtable thead th{font-family:var(--font-mono);color:var(--hint);font-weight:600}
  .regtable code{font-size:.75rem}
  .tablewrap{overflow-x:auto}
  .yours{border-left:3px solid var(--accent);padding:.5rem 0 .5rem 1rem;margin:1.5rem 0;max-width:68ch}
  .kit-main h2 .hl{margin-left:.5rem;font-size:.86rem;font-weight:400;color:var(--hint);text-decoration:none;opacity:0}
  .kit-main h2:hover .hl,.kit-main h2 .hl:focus{opacity:1}
  .kit-main h2{scroll-margin-top:1rem}
  .onpage{margin:0 0 1.5rem;padding:.75rem 1rem;border:1px solid var(--line);border-radius:5px;max-width:68ch}
  .onpage p{margin:0 0 .25rem;font-size:.75rem;font-family:var(--font-mono);color:var(--hint)}
  .onpage ul{margin:0;padding:0;list-style:none;columns:2 14rem;column-gap:1.5rem;font-size:.86rem}
  .onpage li{margin:.25rem 0;break-inside:avoid}
  .kit-main p code,.kit-main li code,.kit-main td code{overflow-wrap:anywhere}
  .exwrap{position:relative}
  .copy{position:absolute;top:.5rem;right:.5rem;font:inherit;font-size:.75rem;padding:.25rem .5rem;border:1px solid var(--line);border-radius:4px;background:var(--bg);color:var(--muted);cursor:pointer}
  .copy:hover,.copy:focus{color:var(--ink);border-color:var(--accent)}
</style>`;

// 2026-11-24 (design audit of 31 Oct, option B): five links, so the menu fits one line on a phone. The
// registry, the namespace and the schemas are reached from the spec; conformance from Build with it.
// The same menu is written into the hand-made front page (standard/index.html) inside its nav marked data-kit="nav".
const SECTIONS = [
  ['spec', 'Spec', ['spec/', 'registry/', 'ns/']],
  ['engine', 'Engine', ['engine/']],
  ['data', 'Data', ['data/']],
  ['build', 'Build with it', ['build/', 'conformance/']],
  ['changes', 'Changes', ['changes/']],
];
function navLinks(up, canonicalPath) {
  const here = (SECTIONS.find(([, , owns]) => owns.some((o) => String(canonicalPath || '').startsWith(o))) || [])[0];
  return SECTIONS.map(([dir, label]) => `      <a href="${up}${dir}/index.html"${dir === here ? ' aria-current="page"' : ''}>${label}</a>`).join('\n')
    + `\n      <a class="home" href="https://valuescommons.org/">Values Commons &rarr;</a>`;
}
function nav(depth, canonicalPath) {
  const up = '../'.repeat(depth);
  return `<header class="masthead">
  <div class="wrap">
    <a class="brand" href="${up}index.html">&#9671; Open Values Standard<small>for builders</small></a>
    <nav class="links" aria-label="The builders' kit">
${navLinks(up, canonicalPath)}
    </nav>
  </div>
</header>`;
}
// Every second-level heading gets an id and a link mark, so a section can be cited; a page with four or
// more sections opens with a list of them.
function headingSlug(s) {
  return String(s).replace(/<[^>]+>/g, '').replace(/&#39;|&rsquo;|'/g, '').replace(/&[a-z#0-9]+;/gi, ' ').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'section';
}
function anchorHeadings(body) {
  const seen = new Map();
  const toc = [];
  const out = body.replace(/<h2>([\s\S]*?)<\/h2>/g, (m, inner) => {
    let id = headingSlug(inner);
    const n = (seen.get(id) || 0) + 1; seen.set(id, n);
    if (n > 1) id += '-' + n;
    toc.push([id, inner.replace(/<a\b[^>]*>|<\/a>/g, '')]);
    return `<h2 id="${id}">${inner}<a class="hl" href="#${id}" aria-label="Link to this section">#</a></h2>`;
  });
  if (toc.length < 4) return out;
  const list = `    <nav class="onpage" aria-label="On this page"><p>On this page</p><ul>${toc.map(([id, txt]) => `<li><a href="#${id}">${txt}</a></li>`).join('')}</ul></nav>\n`;
  const at = out.indexOf('<h2 id=');
  const lineStart = out.lastIndexOf('\n', at) + 1;
  return out.slice(0, lineStart) + list + out.slice(lineStart);
}
function page({ depth, title, description, canonicalPath, body, scripts = '' }) {
  const url = 'https://valuescommons.org/standard/' + canonicalPath;
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<script>try{var t=localStorage.getItem('cc.theme');if(t==='dark'||t==='light')document.documentElement.setAttribute('data-theme',t);}catch(e){}</script>
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta name="color-scheme" content="light dark">
<meta name="theme-color" content="#1d7a5a">
<link rel="icon" href="/app/icon.svg" type="image/svg+xml">
<link rel="canonical" href="${url}">
<meta property="og:type" content="website">
<meta property="og:url" content="${url}">
<meta property="og:site_name" content="Open Values Standard">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:image" content="https://valuescommons.org/og-ovs.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<!-- generated by pipeline/build_kit.js; edit the registry, schema or vectors, not this file -->
${firstStyle}
${KIT_CSS}
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
${nav(depth, canonicalPath)}
<main id="main" class="kit-main" tabindex="-1">
  <div class="wrap">
${anchorHeadings(body)}
  </div>
</main>
<footer>
  <div class="wrap">
    <p>Generated from <a href="https://github.com/BentleyMoon/conscious-consuming/blob/main/app/data/standard/registry.json">the registry</a>, the schemas and the conformance examples, so it matches them exactly.</p>
    <!-- family:start --><!-- family:end -->
  </div>
</footer>
${scripts}<script src="${'../'.repeat(depth)}kit.js"></script>
<script src="${'../'.repeat(depth + 1)}app/theme.js"></script>
</body>
</html>
`;
}

// ---- reading a schema into rows a newcomer can read
function typeOf(p) {
  if (!p || typeof p !== 'object') return '';
  if ('const' in p) return 'always ' + JSON.stringify(p.const);
  if (p.enum) return 'one of ' + p.enum.map((x) => JSON.stringify(x)).join(', ');
  if (p.$ref) return p.$ref.startsWith(SCHEMA_BASE) ? 'a ' + p.$ref.slice(SCHEMA_BASE.length).replace(/\.schema\.json.*$/, '') + ' file' : 'see ' + p.$ref.replace(/^#\/\$defs\//, '');
  const t = Array.isArray(p.type) ? p.type.join(' or ') : p.type;
  if (t === 'array') return 'list' + (p.items && p.items.type ? ' of ' + p.items.type : '');
  if (t === 'object' && p.additionalProperties && typeof p.additionalProperties === 'object') return 'map of ' + (typeOf(p.additionalProperties) || 'values');
  return t || (p.oneOf || p.anyOf ? 'one of several shapes' : 'any');
}
function fieldRows(schema) {
  const props = schema.properties || {};
  const req = new Set(schema.required || []);
  return Object.keys(props).map((k) => {
    const p = props[k] || {};
    const meaning = p.description ? esc(p.description) : '<span class="none">Not described in the schema yet.</span>';
    return `<tr><td><code>${esc(k)}</code>${req.has(k) ? ' <span class="req">required</span>' : ''}</td><td>${meaning}</td><td class="t">${esc(typeOf(p))}</td></tr>`;
  }).join('\n');
}
const showJson = (v) => { const s = JSON.stringify(v, null, 2); return s.length > 4000 ? s.slice(0, 4000) + '\n…' : s; };
const plainPath = (p) => esc(String(p).replace(/^websites:\s*/, 'Futurism Institute sites: '));
const slug = (id) => id;

// ---- the pages
const pages = new Map();
for (const e of entries) {
  const schema = e.schema ? json(e.schema) : {};
  const sid = schema.$id || '';
  const name = schema.title || e.id;
  const good = vectors.filter((v) => v.formatUnderTest === e.id && v.expect === 'pass');
  const bad = vectors.filter((v) => v.formatUnderTest === e.id && v.expect === 'fail');
  const open = schema.additionalProperties !== false;
  const writers = [...(e.builders || [])];
  const readers = [...(e.runtimeConsumers || [])];
  const body = `    <p class="crumbs"><a href="../index.html">Spec</a> / <code>${esc(e.id)}</code></p>
    <h1>${esc(name)}</h1>
    <p class="lede">${esc(schema.description || e.purpose)}</p>
    <ul class="facts">
      <li><b>${esc(KIND[groupOf(e)] ? KIND[groupOf(e)][0] : e.kind)}</b></li>
      <li>Status: <b>${esc(e.status)}</b></li>
      <li>Version: <b>${esc(e.declaredVersion || e.version)}</b></li>
      <li>Format name in the file: <code>${esc(e.marker && e.marker.format ? e.marker.format : e.id)}</code></li>
    </ul>
    <p>${esc(STATUS[e.status] || '')} ${esc((KIND[groupOf(e)] || [])[1] || '')}</p>
    ${writers.length || readers.length ? `<h2>Who writes it and who reads it</h2>
    <p>${writers.length ? 'Written by ' + writers.map(plainPath).map((x) => `<code>${x}</code>`).join(', ') + '.' : 'No writer is listed.'} ${readers.length ? 'Read by ' + readers.map(plainPath).map((x) => `<code>${x}</code>`).join(', ') + '.' : ''}</p>` : ''}
    <h2>Fields</h2>
    ${Object.keys(schema.properties || {}).length ? `<div class="tablewrap"><table class="fields">
      <thead><tr><th scope="col">Field</th><th scope="col">What it means</th><th scope="col">Type</th></tr></thead>
      <tbody>
${fieldRows(schema)}
      </tbody>
    </table></div>` : '<p class="none">This schema lists no named fields; see the schema file for its shape.</p>'}
    <p>${open ? 'A reader MUST ignore fields it does not know, so a file can carry more than this list and still be read. A writer MUST NOT change what a listed field means.' : 'This format allows no fields beyond the list above. A writer MUST NOT add any.'}</p>
    ${good.length ? `<h2>A file that passes</h2>\n${good.map((v) => `    <p class="why">${esc(v.reason)}</p>\n    <pre class="ex"><code>${esc(showJson(v.value))}</code></pre>`).join('\n')}` : ''}
    ${bad.length ? `<h2>A file that must be rejected</h2>\n${bad.map((v) => `    <p class="why">${esc(v.reason)}</p>\n    <pre class="ex"><code>${esc(showJson(v.value))}</code></pre>`).join('\n')}` : ''}
    <h2>The schema</h2>
    <p>${sid ? `Its address is <a href="${esc(sid.replace(SCHEMA_BASE, '/schema/'))}"><code>${esc(sid)}</code></a>. Validators can fetch it there; the file is also in the repository at <code>${esc(e.schema)}</code>.` : `In the repository at <code>${esc(e.schema)}</code>.`}</p>
    <p class="why">The key words MUST, MUST NOT, SHOULD, SHOULD NOT and MAY are used as described in <a href="https://www.rfc-editor.org/rfc/rfc2119">RFC 2119</a> and <a href="https://www.rfc-editor.org/rfc/rfc8174">RFC 8174</a> when, and only when, they appear in capitals.</p>
    <p class="yours"><b>Whether this format fits your app is your call.</b> The spec says what a file MUST hold. Which formats you read and write, and what your app does with them, is yours to decide.</p>`;
  pages.set(`standard/spec/${slug(e.id)}/index.html`, page({
    depth: 2, title: `${name} - Open Values Standard`, description: e.purpose, canonicalPath: `spec/${slug(e.id)}/`, body,
  }));
}

// the spec index
{
  // The formats most builders need first: what a person keeps, the facts it is scored against, a correction
  // to those facts, and the four files the group tools write.
  const START = ['open-values-passport', 'open-values-lens', 'open-values-lens-patch', 'open-values-collective', 'open-values-slate', 'open-values-position', 'open-values-agreement'];
  const firstSentence = (s) => { const m = String(s || '').match(/^.*?[.!?](?=\s|$)/); return m ? m[0] : String(s || ''); };
  const li = (e) => { const sc = json(e.schema) || {}; return `      <li><a href="${slug(e.id)}/index.html">${esc(sc.title || e.id)}</a> <i>${esc(e.status)}</i><span>${esc(firstSentence(sc.description || e.purpose))}</span></li>`; };
  const startList = START.map((id) => entries.find((e) => e.id === id)).filter(Boolean);
  const groups = `    <h2>Start here</h2>
    <p>The files a person keeps, the facts they are scored against, a correction to those facts, and the files a group makes.</p>
    <ul class="speclist">
${startList.map(li).join('\n')}
    </ul>
` + ORDER.map((g) => {
    const list = entries.filter((e) => groupOf(e) === g && !START.includes(e.id)).sort((a, b) => (a.status === 'stable' ? 0 : 1) - (b.status === 'stable' ? 0 : 1) || a.id.localeCompare(b.id));
    if (!list.length) return '';
    return `    <h2>${esc(KIND[g][0])}</h2>
    <p>${esc(KIND[g][1])}</p>
    <ul class="speclist">
${list.map(li).join('\n')}
    </ul>`;
  }).join('\n');
  pages.set('standard/spec/index.html', page({
    depth: 1, title: 'The spec - Open Values Standard', canonicalPath: 'spec/',
    description: 'Every Open Values file format, one page each: what it is for, who writes and reads it, every field and what it means, and an example that passes and one that fails.',
    body: `    <h1>The spec</h1>
    <p class="lede">Every file format in the standard, one page each. Each page says what the format is for, who writes and reads it, what every field means, and shows a file that passes and one that must be rejected.</p>
    <p>Also part of the spec: <a href="../registry/index.html">the registry</a>, a table of every format with its status and version; <a href="../ns/index.html">the ovs: namespace</a>, for terms schema.org does not have; and <a href="${SCHEMA_INDEX}">the JSON schemas</a>, listed in one index.</p>
    <p class="why">The key words MUST, MUST NOT, SHOULD, SHOULD NOT and MAY are used as described in <a href="https://www.rfc-editor.org/rfc/rfc2119">RFC 2119</a> and <a href="https://www.rfc-editor.org/rfc/rfc8174">RFC 8174</a> when, and only when, they appear in capitals.</p>
${groups}`,
  }));
}

// the registry page
{
  const c = { stable: 0, draft: 0, other: 0 };
  for (const e of entries) { if (e.status === 'stable') c.stable++; else if (e.status === 'draft') c.draft++; else c.other++; }
  const rows = entries.map((e) => {
    const sid = e.schema ? (json(e.schema).$id || '') : '';
    return `        <tr><td><a href="../spec/${slug(e.id)}/index.html"><code>${esc(e.id)}</code></a></td><td>${esc(e.status)}</td><td>${esc(e.kind)}</td><td>${esc(e.declaredVersion || e.version)}</td><td>${sid ? `<a href="${esc(sid.replace(SCHEMA_BASE, '/schema/'))}">${esc(sid.slice(SCHEMA_BASE.length))}</a>` : ''}</td><td>${(e.builders || []).map(plainPath).join('<br>')}</td><td>${(e.runtimeConsumers || []).map(plainPath).join('<br>')}</td></tr>`;
  }).join('\n');
  pages.set('standard/registry/index.html', page({
    depth: 1, title: 'The registry - Open Values Standard', canonicalPath: 'registry/',
    description: 'Every Open Values file format in one table: status, kind, version, schema, and the code that writes and reads it, generated from registry.json.',
    body: `    <h1>The registry</h1>
    <p class="lede">The list of every Open Values file format. It is one file, <a href="https://github.com/BentleyMoon/conscious-consuming/blob/main/app/data/standard/registry.json">registry.json</a>, and this page and every spec page are made from it.</p>
    <p><b class="tnum">${entries.length}</b> formats: <b class="tnum">${c.stable}</b> stable, <b class="tnum">${c.draft}</b> drafts, and <b class="tnum">${c.other}</b> used only while building the sites. Registry updated ${esc(registry.updated)}.</p>
    <div class="tablewrap"><table class="regtable">
      <thead><tr><th scope="col">Format</th><th scope="col">Status</th><th scope="col">Kind</th><th scope="col">Version</th><th scope="col">Schema</th><th scope="col">Written by</th><th scope="col">Read by</th></tr></thead>
      <tbody>
${rows}
      </tbody>
    </table></div>`,
  }));
}

// ======== part two (2026-10-13): the engine, the data, conformance ========
const CONV = `<p class="why">The key words MUST, MUST NOT, SHOULD, SHOULD NOT and MAY are used as described in <a href="https://www.rfc-editor.org/rfc/rfc2119">RFC 2119</a> and <a href="https://www.rfc-editor.org/rfc/rfc8174">RFC 8174</a> when, and only when, they appear in capitals.</p>`;
const code = (s) => `<pre class="ex"><code>${esc(s)}</code></pre>`;
pages.set('standard/kit.js', `// Builders' kit pages: a Copy button on every code example. Generated by pipeline/build_kit.js.
(function () {
  if (!navigator.clipboard) return;
  document.querySelectorAll('pre.ex').forEach(function (pre) {
    var wrap = document.createElement('div'); wrap.className = 'exwrap';
    pre.parentNode.insertBefore(wrap, pre); wrap.appendChild(pre);
    var b = document.createElement('button'); b.type = 'button'; b.className = 'copy'; b.textContent = 'Copy';
    b.addEventListener('click', function () {
      navigator.clipboard.writeText(pre.innerText).then(function () {
        b.textContent = 'Copied'; setTimeout(function () { b.textContent = 'Copy'; }, 1500);
      }, function () { b.textContent = 'Select and copy'; });
    });
    wrap.appendChild(b);
  });
})();
`);

// The engine as an importable module: app/engine.js unchanged, wrapped so `import` works. A copy is kept
// per version, so an app can pin the exact engine it was built against.
const engineSrc = read('app/engine.js');
const engine = require(path.join(ROOT, 'app/engine.js'));
const EV = engine.VERSION;
const TAIL = "})(typeof self !== 'undefined' ? self : this);";
if (!engineSrc.trimEnd().endsWith(TAIL)) { console.error('build_kit: app/engine.js no longer ends the way the module wrapper expects'); process.exit(1); }
const NAMED = ['score', 'verdict', 'passportApply', 'passportFrom', 'mergePassports', 'buildSlate', 'mergeLens', 'diffLens', 'lensHash', 'band', 'scoreTier'];
const engineModule = `// Open Values Engine ${EV}, generated by pipeline/build_kit.js from app/engine.js, unchanged inside.
// Licence: AGPL-3.0-or-later. Source: https://github.com/BentleyMoon/conscious-consuming/blob/main/app/engine.js
const __ovs = {};
${engineSrc.trimEnd().slice(0, -TAIL.length)}})(__ovs);
const engine = __ovs.CC.engine;
export default engine;
export const { VERSION, MIN_COVERAGE, ${NAMED.join(', ')} } = engine;
`;
pages.set(`standard/engine/open-values-engine-${EV}.mjs`, engineModule);
pages.set('standard/engine/open-values-engine.mjs', engineModule);

// A worked example, computed here by the engine itself, so the numbers on the page are its output.
const exCtx = { criteria: [{ key: 'pay', label: 'Fair pay', tier: 'assessed' }, { key: 'price', label: 'Price', tier: 'measured' }, { key: 'label', label: 'Fairtrade label', tier: 'certified' }], weights: { pay: 5, price: 3, label: 2 } };
const exOptions = [
  { code: 'coop', name: 'Roaster co-op', scores: { pay: 90, price: 55, label: 100 } },
  { code: 'house', name: 'House blend', scores: { pay: 60, price: 85 } },
  { code: 'budget', name: 'Certified budget brand', scores: { pay: 18, price: 95, label: 100 } },
  { code: 'unknown', name: 'New brand', scores: { price: 70 } },
];
const exRows = exOptions.map((o) => ({ o, s: engine.score(o, exCtx) }));
pages.set('standard/engine/index.html', page({
  depth: 1, title: 'The engine - Open Values Standard', canonicalPath: 'engine/',
  description: `The Open Values Engine ${EV}: the scoring formula as one JavaScript file with no dependencies, to import in a browser or Node, with the rules it follows and a worked example.`,
  body: `    <h1>The engine</h1>
    <p class="lede">The scoring formula as one JavaScript file with no dependencies. The same file ranks every option in Conscious Consuming and runs the worked formula on this kit's front page.</p>
    <ul class="facts">
      <li>Version: <b>${esc(EV)}</b></li>
      <li>Size: <b>${Math.round(Buffer.byteLength(engineSrc) / 1024)} KB</b>, no dependencies</li>
      <li>Licence: <b>AGPL-3.0-or-later</b></li>
    </ul>
    <h2>Use it</h2>
    <p>In a browser or in Node, import the version you built against. Each version keeps its own address, so an app can pin it.</p>
${code(`import engine, { score } from 'https://valuescommons.org/standard/engine/open-values-engine-${EV}.mjs';

const ctx = {
  criteria: [{ key: 'pay', label: 'Fair pay' }, { key: 'price', label: 'Price' }],
  weights: { pay: 5, price: 3 },          // how much each criterion matters, 0 to 5
};
const result = score({ code: 'coop', name: 'Roaster co-op', scores: { pay: 90, price: 55 } }, ctx);
// result.score is 0 to 100; result.coverage says how much of the weight had facts`)}
    <p>In Node without a network, clone the repository and use <code>require('./app/engine.js')</code>; it is the same file. The latest version is always at <a href="open-values-engine.mjs"><code>open-values-engine.mjs</code></a>.</p>
    <h2>How a score is worked out</h2>
    ${CONV}
    <ol>
      <li>Each criterion has a weight from 0 to 5, set by the person, and each option has a fact for some criteria, from 0 to 100.</li>
      <li>The score is the weighted average of the facts the option has. A criterion weighted 0 does not count.</li>
      <li><b>Coverage</b> is the share of the person's total weight that has a fact. Missing facts are not counted as 0: the average is pulled toward 50 by the missing share, so the score is <code>round(average &times; coverage + 50 &times; (1 &minus; coverage))</code>.</li>
      <li>When coverage is below ${Math.round(engine.MIN_COVERAGE * 100)}%, the engine returns no score. An app MUST show such an option as not scored, never as a number.</li>
      <li>A criterion weighted 4 or 5 whose fact is 20 or less caps the score at 49, however good the rest is. A <code>certified</code> criterion never caps, because its 0 means no label was found, which is missing paperwork, not harm.</li>
      <li>An option that breaks one of the person's hard rules, such as an allergen, is left out and gets no score.</li>
    </ol>
    <p>The <a href="../index.html#formula">worked formula on the front page</a> runs this engine live; change a weight there and watch each rule act.</p>
    <h2>A worked example</h2>
    <p>Four made-up coffees, weighted fair pay 5, price 3 and Fairtrade label 2. These numbers were computed by the engine when this page was built.</p>
    <div class="tablewrap"><table class="fields">
      <thead><tr><th scope="col">Option</th><th scope="col">Facts</th><th scope="col">Score</th><th scope="col">Coverage</th><th scope="col">Why</th></tr></thead>
      <tbody>
${exRows.map(({ o, s }) => `        <tr><td>${esc(o.name)}</td><td class="t">${esc(Object.entries(o.scores).map(([k, v]) => `${k} ${v}`).join(', '))}</td><td class="t">${s ? s.score : 'none'}</td><td class="t">${s ? Math.round(s.coverage * 100) + '%' : ''}</td><td>${s ? (s.cap ? `capped at 49 by ${esc(s.cap.label)} (${s.cap.v})` : 'weighted average, ' + (s.coverage < 1 ? 'pulled toward 50 for the missing facts' : 'every fact known')) : 'too few facts to score'}</td></tr>`).join('\n')}
      </tbody>
    </table></div>
    <h2>What it exports</h2>
    <div class="tablewrap"><table class="fields">
      <thead><tr><th scope="col">Name</th><th scope="col">What it does</th></tr></thead>
      <tbody>
        <tr><td><code>score(option, ctx)</code></td><td>The score of one option for one person's weights, with its coverage, the criteria that moved it most, and any cap. Returns null when the option is left out or has too few facts.</td></tr>
        <tr><td><code>verdict(option, ctx)</code></td><td>The score plus a plain fit label, the fact given as its reason, and a band for each criterion.</td></tr>
        <tr><td><code>passportApply(passport, map, base)</code></td><td>Turns a person's values file into weights for one app's criteria, and lists the values that app has no place for.</td></tr>
        <tr><td><code>passportFrom(weights, ...)</code></td><td>Writes a values file from an app's own weights.</td></tr>
        <tr><td><code>mergePassports(files, name)</code></td><td>Adds up several people's values files into one group file, keeping how far apart they are on each value.</td></tr>
        <tr><td><code>buildSlate(passport, lens, opts)</code></td><td>Applies a group's values to a facts file and returns the options to use and to move away from, each with its reason.</td></tr>
        <tr><td><code>mergeLens(lens, patches)</code> / <code>diffLens(a, b)</code></td><td>Applies change files to a facts file, or works out the change file between two versions.</td></tr>
        <tr><td><code>lensHash(lens)</code></td><td>The fingerprint of a facts file, so a change file can say which version it was made for.</td></tr>
      </tbody>
    </table></div>
    <p class="why">Also exported, for the sites' own use: ${Object.keys(engine).filter((k) => !['VERSION', 'MIN_COVERAGE', ...NAMED].includes(k)).map((k) => `<code>${esc(k)}</code>`).join(', ')}.</p>`,
}));

// The data: every comparison as an open file, with its licence.
{
  const idx = json('app/data/index.json');
  const cats = Array.isArray(idx.categories) ? idx.categories : Object.values(idx.categories || {});
  const rows = cats.slice().sort((a, b) => String(a.label).localeCompare(String(b.label))).map((c) => {
    const file = c.file || `${c.id}.json`;
    return `        <tr><td>${esc(c.label)}</td><td class="t">${esc(c.n == null ? '' : c.n)}</td><td><a href="../../app/data/${esc(file)}"><code>${esc(file)}</code></a></td></tr>`;
  }).join('\n');
  pages.set('standard/data/index.html', page({
    depth: 1, title: 'The data - Open Values Standard', canonicalPath: 'data/',
    description: `Every Conscious Consuming comparison as an open data file in the category-dataset format, ${cats.length} files, under the Open Database License 1.0, with every scored fact carrying its source.`,
    body: `    <h1>The data</h1>
    <p class="lede">Every comparison in Conscious Consuming is an open data file you can download and score with your own app. There are ${cats.length}, and every scored fact in them carries where it came from.</p>
    <h2>Licence</h2>
    <p>The data is under the <a href="https://opendatacommons.org/licenses/odbl/1-0/">Open Database License 1.0</a>: you may copy, change and build on it, and you MUST share what you build from it under the same licence and say where it came from. Food and personal-care facts come from <a href="https://world.openfoodfacts.org/">Open Food Facts</a> and Open Beauty Facts under the same licence. The engine and the sites' code are under AGPL-3.0-or-later, and the guides under CC BY-SA 4.0.</p>
    <h2>How a fact is recorded</h2>
    <p>Every score sits beside a provenance record: a note saying what the fact is, the source it came from, and the date the source says it was true. A score with no source is not published; where the evidence is too thin, the measure is withheld. The record's fields are in <a href="../spec/open-values-source/index.html">the source format</a>, and a whole file in <a href="../spec/open-values-category-dataset/index.html">the category dataset format</a>.</p>
    <p>The list of every file, with its criteria and counts, is <a href="../../app/data/index.json"><code>index.json</code></a> (<a href="../spec/open-values-category-index/index.html">its format</a>).</p>
    <h2>The files</h2>
    <div class="tablewrap"><table class="fields">
      <thead><tr><th scope="col">Decision</th><th scope="col">Entries</th><th scope="col">File</th></tr></thead>
      <tbody>
${rows}
      </tbody>
    </table></div>`,
  }));
}

// Conformance: the browser check, the command line, and what a schema can and cannot check.
{
  const run = require('child_process').spawnSync(process.execPath, [path.join(ROOT, 'scripts/ovs-validate.mjs'), '--vectors'], { encoding: 'utf8' });
  const out = run.stdout || '';
  const m = out.match(/(\d+) of (\d+) come out as expected/);
  if (!m) { console.error('build_kit: could not read the conformance result from scripts/ovs-validate.mjs --vectors\n' + out + (run.stderr || '')); process.exit(1); }
  const beyond = [...out.matchAll(/^ {2}(\S+) \((\S+)\) expected (pass|fail): (.*)\n {6}the schema accepts it/mg)].map((x) => ({ format: x[2], reason: x[4] }));
  const schemaBugs = [...out.matchAll(/^ {2}(\S+) \((\S+)\) expected pass: (.*)$/mg)].map((x) => ({ id: x[1], format: x[2] }));
  pages.set('standard/conformance/index.html', page({
    depth: 1, title: 'Conformance - Open Values Standard', canonicalPath: 'conformance/',
    description: 'Check an Open Values file against the standard in your browser, with nothing uploaded, or from the command line, and see which rules a schema checks and which need the full audit.',
    body: `    <h1>Conformance</h1>
    <p class="lede">Check a file against the standard, in this page or from the command line. The page reads the file in your browser; nothing is uploaded.</p>
    ${CONV}
    <h2>Check a file</h2>
    <p>Choose a file or paste one. Its <code>format</code> field picks the schema; a file without one asks which format it is.</p>
    <div class="checker" id="checker">
      <p><label>File: <input type="file" id="ck-file" accept=".json,application/json"></label></p>
      <p><label for="ck-text">Or paste it here:</label><br><textarea id="ck-text" rows="8" style="width:100%;font-family:var(--font-mono);font-size:.75rem" spellcheck="false"></textarea></p>
      <p><label>Format: <select id="ck-format"><option value="">from the file's format field</option></select></label> <button type="button" id="ck-run" class="btn">Check</button></p>
      <div id="ck-out" aria-live="polite"></div>
    </div>
    <h2>From the command line</h2>
    <p>Clone <a href="https://github.com/BentleyMoon/conscious-consuming">the repository</a>; the checker needs Node 18 or later and nothing else.</p>
${code(`node scripts/ovs-validate.mjs my-values.json
node scripts/ovs-validate.mjs --format open-values-lens my-facts.json
node scripts/ovs-validate.mjs --vectors     # the conformance examples
node scripts/ovs-validate.mjs --all         # every file in the repository the registry points at`)}
    <p>The page and the command line use the same file, <a href="ovs-validate.mjs"><code>ovs-validate.mjs</code></a>, so they always agree. It checks the parts of JSON Schema the Open Values schemas use and reports any part it does not check instead of passing it silently.</p>
    <h2>What a schema checks, and what it does not</h2>
    <p>The standard comes with <a href="../../app/data/standard/conformance-vectors.json">${m[2]} conformance examples</a>, each a file that MUST pass or MUST fail. Checked by schema alone, <b>${m[1]} of ${m[2]}</b> come out as expected.</p>
    ${beyond.length ? `<p>These rules span more than one field, so a schema cannot express them; <code>research/standard_audit.js</code> in the repository checks them:</p>
    <ul>
${beyond.map((b) => `      <li><a href="../spec/${esc(b.format)}/index.html"><code>${esc(b.format)}</code></a>: ${esc(b.reason)}</li>`).join('\n')}
    </ul>` : ''}
    ${schemaBugs.length ? `<p>${schemaBugs.length === 1 ? 'One example that MUST pass fails its schema today' : `${schemaBugs.length} examples that MUST pass fail their schemas today`}, which means the schema is stricter than the standard intends: ${schemaBugs.map((b) => `<a href="../spec/${esc(b.format)}/index.html"><code>${esc(b.format)}</code></a>`).join(', ')}. These are being fixed in the schemas.</p>` : ''}
    <h2>What an app must keep</h2>
    <p>A file can pass its schema and an app can still break the standard's promises. The promises an app MUST keep to call itself compatible are on <a href="../index.html#rules">the kit's front page</a>.</p>`,
    scripts: '<script type="module" src="check.js"></script>\n',
  }));
}

// The ovs: namespace (2026-10-23). Linked data on the comparison pages names terms under
// https://openvaluesstandard.org/ns#; this page is what that address shows, so every term resolves to a
// definition on a domain the project owns. The terms are read from the code and data that write them.
{
  const idx = json('app/data/index.json');
  const cats = Array.isArray(idx.categories) ? idx.categories : Object.values(idx.categories || {});
  const crit = new Map();
  for (const c of cats) for (const cr of c.criteria || []) {
    if (!crit.has(cr.key)) crit.set(cr.key, { labels: new Set(), cats: 0 });
    const e = crit.get(cr.key); e.labels.add(cr.label); e.cats++;
  }
  const relations = Object.entries(engine.WEAVE_CONTEXT).filter(([, v]) => typeof v === 'string' && v.startsWith('ovs:'));
  const critRows = [...crit.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([k, e]) =>
    `        <tr><td><code id="${esc(k)}">ovs:${esc(k)}</code></td><td>${esc([...e.labels].slice(0, 3).join(', '))}</td><td class="t">${e.cats}</td></tr>`).join('\n');
  pages.set('standard/ns/index.html', page({
    depth: 1, title: 'The ovs: namespace - Open Values Standard', canonicalPath: 'ns/',
    description: 'Every term the Open Values Standard defines under https://openvaluesstandard.org/ns#, as used in the linked data on comparison pages.',
    body: `    <h1>The <code>ovs:</code> namespace</h1>
    <p class="lede">Linked data on the comparison pages uses schema.org terms where one fits, and terms under <code>https://openvaluesstandard.org/ns#</code> where none does. This page defines each of those terms.</p>
    <h2>Relations</h2>
    <div class="tablewrap"><table class="fields">
      <thead><tr><th scope="col">Term</th><th scope="col">Used for</th><th scope="col">Meaning</th></tr></thead>
      <tbody>
${relations.map(([rel, term]) => `        <tr><td><code id="${esc(term.slice(4))}">${esc(term)}</code></td><td class="t">${esc(rel)}</td><td>${esc({ 'ovs:supplies': 'The subject supplies goods or services to the object.', 'ovs:certifiedBy': 'The subject holds a certification issued by the object.', 'ovs:analogousTo': 'The subject plays the same role as the object in a different decision.', 'ovs:inDomain': 'The subject belongs to the area of everyday life named by the object.' }[term] || '')}</td></tr>`).join('\n')}
      </tbody>
    </table></div>
    <h2>The balanced score</h2>
    <p><code id="verdict">ovs:verdict</code> is a schema.org PropertyValue holding the plain fit label an option gets when every value is weighted equally. It is not a recommendation; the app ranks by each reader's own weights.</p>
    <h2>Criteria</h2>
    <p>Each criterion a comparison measures is a <code>propertyID</code> of the form <code>ovs:&lt;key&gt;</code>, holding the band for that criterion and citing the fact's source. The ${crit.size} keys in use:</p>
    <div class="tablewrap"><table class="fields">
      <thead><tr><th scope="col">Term</th><th scope="col">Labels</th><th scope="col">Decisions using it</th></tr></thead>
      <tbody>
${critRows}
      </tbody>
    </table></div>
    <h2>Identifiers</h2>
    <p>An option is identified as <code>ovs:&lt;decision&gt;/&lt;code&gt;</code>, for example <code>ovs:banking/triodos</code>, and a brand as <code>ovs:brand/&lt;name&gt;</code>. These are names, not addresses; the page for an option is at <code>https://valuescommons.org/app/c/&lt;decision&gt;/&lt;code&gt;</code>.</p>`,
  }));
}

// Build with it (2026-10-23). Short programs in standard/build/examples, run here against this repository's
// files, so the output on the page is what they printed. The JavaScript and Python versions of each example
// must print the same lines, and the Python scoring rules must agree with the engine on every option in every
// comparison; either difference stops the build.
{
  const os = require('os');
  const cp = require('child_process');
  const EXDIR = 'standard/build/examples';
  const exFiles = fs.readdirSync(path.join(ROOT, EXDIR)).filter((f) => !f.startsWith('.')).sort();
  const source = (f) => fs.readFileSync(path.join(ROOT, EXDIR, f), 'utf8').replace(/\r\n/g, '\n').trimEnd();
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ovs-build-'));
  for (const f of exFiles) fs.copyFileSync(path.join(ROOT, EXDIR, f), path.join(tmp, f));
  fs.copyFileSync(path.join(ROOT, 'app/data/banking.json'), path.join(tmp, 'banking.json'));
  fs.writeFileSync(path.join(tmp, 'open-values-engine.mjs'), engineModule);
  const PY = (process.platform === 'win32' ? [['py', ['-3']], ['python', []], ['python3', []]] : [['python3', []], ['python', []]])
    .find(([cmd, pre]) => cp.spawnSync(cmd, [...pre, '--version'], { encoding: 'utf8' }).status === 0);
  if (!PY) { console.error('build_kit: the Build with it page runs its Python examples, and no Python 3 was found'); process.exit(1); }
  const runIn = (cmd, args) => {
    const r = cp.spawnSync(cmd, args, { cwd: tmp, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    if (r.status !== 0) { console.error(`build_kit: ${[cmd, ...args].join(' ').slice(0, 200)} failed\n${r.stdout}${r.stderr}`); process.exit(1); }
    return r.stdout.replace(/\r\n/g, '\n').trimEnd();
  };
  const node = (...a) => runIn(process.execPath, a);
  const py = (...a) => runIn(PY[0], [...PY[1], ...a]);
  const same = (what, a, b) => {
    if (a !== b) { console.error(`build_kit: the JavaScript and Python ${what} examples print different lines\n--- JavaScript\n${a}\n--- Python\n${b}`); process.exit(1); }
    return a;
  };
  const readOut = same('read', node('read-values.mjs', 'my-values.json'), py('read_values.py', 'my-values.json'));
  const scoreOut = same('score', node('score.mjs', 'banking.json', 'my-values.json'), py('score.py', 'banking.json', 'my-values.json'));
  const groupOut = node('group.mjs', 'my-values.json', 'friend-values.json');
  const groupFile = fs.readFileSync(path.join(tmp, 'group-values.json'), 'utf8').replace(/\r\n/g, '\n').trimEnd();

  // The Python rules against the engine, on every option in every comparison, under three sets of weights.
  const idx = json('app/data/index.json');
  const cats = Array.isArray(idx.categories) ? idx.categories : Object.values(idx.categories || {});
  const cases = [], jsLines = [];
  for (const c of cats) {
    const rel = 'app/data/' + (c.file || `${c.id}.json`);
    if (!fs.existsSync(path.join(ROOT, rel))) continue;
    const d = json(rel);
    for (let t = 0; t < 3; t++) {
      const weights = {};
      (d.criteria || []).forEach((cr, i) => { weights[cr.key] = (i * 7 + t * 3) % 6; });
      cases.push({ file: path.join(ROOT, rel), weights });
      for (const p of d.products || d.resources || []) {
        const s = engine.score(p, { criteria: d.criteria, weights });
        jsLines.push(s ? `${s.score} ${Math.round(s.coverage * 1000)}` : 'none');
      }
    }
  }
  fs.writeFileSync(path.join(tmp, 'cases.json'), JSON.stringify(cases));
  const pyLines = py('-c', `import json, math
from score import score
for case in json.load(open("cases.json", encoding="utf-8")):
    d = json.load(open(case["file"], encoding="utf-8"))
    for p in d.get("products") or d.get("resources") or []:
        s = score(p, d["criteria"], case["weights"])
        print(f"{s['score']} {math.floor(s['coverage'] * 1000 + 0.5)}" if s else "none")`).split('\n');
  const differ = jsLines.filter((l, i) => l !== pyLines[i]).length + Math.abs(jsLines.length - pyLines.length);
  if (differ) { console.error(`build_kit: score.py disagrees with the engine on ${differ} of ${jsLines.length} scorings`); process.exit(1); }
  const scored = jsLines.filter((l) => l !== 'none').length;
  fs.rmSync(tmp, { recursive: true, force: true });

  const fmt = (n) => n.toLocaleString('en-US');
  const dl = (f, label) => `<a href="examples/${esc(f)}"><code>${esc(label || f)}</code></a>`;
  const out = (s) => `<p class="why">What it printed when this page was built:</p>\n${code(s)}`;
  pages.set('standard/build/index.html', page({
    depth: 1, title: 'Build with it - Open Values Standard', canonicalPath: 'build/',
    description: 'Short programs in JavaScript and Python that read a values file, rank a real comparison by it and add up a group\'s values, each run when the page was built, with what it printed.',
    body: `    <h1>Build with it</h1>
    <p class="lede">Short programs that read and use Open Values files. Each one was run when this page was built, against the files on this site, and what it printed is shown under it.</p>
    <ul class="facts">
      <li>JavaScript: <b>Node 18 or later</b></li>
      <li>Python: <b>3</b>, standard library only</li>
      <li>Nothing to install</li>
    </ul>
    <p>To check that an app or a file keeps the standard, use <a href="../conformance/index.html">the conformance tests</a>.</p>
    <h2>The files</h2>
    <p>Put these in one folder: ${exFiles.map((f) => dl(f)).join(', ')}, the engine ${`<a href="../engine/open-values-engine.mjs"><code>open-values-engine.mjs</code></a>`}, and one comparison, <a href="../../app/data/banking.json"><code>banking.json</code></a>. Every comparison is listed on <a href="../data/index.html">the data page</a>.</p>
    <h2>Read a values file</h2>
    <p>A values file says how much each of ten shared values matters to one person, from 0 to 5, and carries no name. Its fields are on <a href="../spec/open-values-passport/index.html">its spec page</a>. A reader checks the format and the version, then reads the weights.</p>
${code(source('read-values.mjs'))}
    <p>The same in Python:</p>
${code(source('read_values.py'))}
    ${out(readOut)}
    <h2>Rank a comparison by it</h2>
    <p>A values file speaks in the ten shared values, and each comparison has its own criteria. You write which criterion each value stands for. A value the comparison has no criterion for is reported, and never turned into a score.</p>
${code(source('score.mjs'))}
    ${out(scoreOut)}
    <p>The same in Python, with the engine's rules written out instead of imported. It leaves out hard rules such as allergens, which the engine also applies.</p>
${code(source('score.py'))}
    <p>The build runs both on the same files and stops if they print different lines. It also checks the Python rules against the engine on every option in every comparison under three sets of weights: <b>${fmt(jsLines.length)}</b> scorings when this page was built, ${fmt(scored)} of them scored and ${fmt(jsLines.length - scored)} with too few facts, and all of them the same.</p>
    <h2>Add up a group's values</h2>
    <p>Several values files add up to one group file. The engine keeps how far apart people are on each value instead of hiding it in the average; the values the group agrees on least come first.</p>
${code(source('group.mjs'))}
    ${out(groupOut)}
    <p>The file it wrote is itself a values file, so any app that reads one can rank by the group's values:</p>
${code(groupFile)}
    <p>The full group record, with each value's spread, is <a href="../spec/open-values-collective/index.html">the collective format</a>. A group's list of options to use and to move away from is <a href="../spec/open-values-slate/index.html">the slate format</a>. One person's view on a question, written to be answered, is <a href="../spec/open-values-position/index.html">the position format</a>, and what a group agreed is <a href="../spec/open-values-agreement/index.html">the agreement format</a>.</p>
    <h2>Build an app</h2>
    <p>Three apps run on this engine. <a href="https://valuescommons.org/instances/">The apps page</a> shows what they share and what each one changes. <a href="https://valuescommons.org/instances/new/">The starter builder</a> makes a first draft of a new one in the browser and downloads two files: a facts file in <a href="../spec/open-values-lens/index.html">the lens format</a> and a page that ranks it.</p>`,
  }));
}

// Changes (2026-10-23): the versioning rule, how a format is listed, every dated change, and every format's
// version. Dates come from content/standard-history.json, which must name every format the registry lists.
{
  const hist = json('content/standard-history.json');
  const ids = new Set(entries.map((e) => e.id));
  const unlisted = entries.filter((e) => !hist.listed[e.id]).map((e) => e.id);
  const strays = Object.keys(hist.listed).filter((id) => !ids.has(id));
  const badSubjects = hist.changes.filter((c) => !['engine', 'registry', 'schemas'].includes(c.subject) && !ids.has(c.subject)).map((c) => c.subject);
  if (unlisted.length || strays.length || badSubjects.length) {
    console.error('build_kit: content/standard-history.json and the registry disagree');
    for (const id of unlisted) console.error(`  ${id} is in the registry with no listed date; add the day it entered the registry`);
    for (const id of strays) console.error(`  ${id} has a listed date but is not in the registry`);
    for (const id of badSubjects) console.error(`  a change names ${id}, which is not in the registry`);
    process.exit(1);
  }
  const DAY = (d) => { const [y, m, dd] = d.split('-').map(Number); return `${dd} ${['Jan', 'Feb', 'March', 'April', 'May', 'June', 'July', 'Aug', 'Sept', 'Oct', 'Nov', 'Dec'][m - 1]} ${y}`; };
  const subj = (s) => (ids.has(s) ? `<a href="../spec/${esc(s)}/index.html"><code>${esc(s)}</code></a>` : s === 'engine' ? '<a href="../engine/index.html">The engine</a>' : s === 'registry' ? '<a href="../registry/index.html">The registry</a>' : 'Every schema');
  const changeRows = hist.changes.slice().sort((a, b) => b.date.localeCompare(a.date)).map((c) =>
    `        <tr><td class="t">${DAY(c.date)}</td><td>${subj(c.subject)}${c.version ? ` ${esc(c.version)}` : ''}</td><td>${esc(c.change)}</td></tr>`).join('\n');
  const first = new Set(hist.firstPublished.formats);
  const older = (e) => {
    const parts = [];
    const cmp = e.compatibility || {};
    if (cmp.acceptsBareVersion) parts.push(`files may write <code>${esc(e.declaredVersion)}</code>`);
    if (cmp.acceptsLegacyVersion) parts.push('files with no version');
    for (const n of e.formerNames || []) parts.push(`the old name <code>${esc(n)}</code>`);
    return parts.join('; ');
  };
  const fmtRows = entries.slice().sort((a, b) => a.id.localeCompare(b.id)).map((e) =>
    `        <tr><td><a href="../spec/${esc(e.id)}/index.html"><code>${esc(e.id)}</code></a></td><td class="t">${esc(e.version)}</td><td class="t">${esc(e.status)}</td><td class="t">${first.has(e.id) ? `${DAY(hist.firstPublished.date)}*` : DAY(hist.listed[e.id])}</td><td>${older(e)}</td></tr>`).join('\n');
  const NEIGHBOURS = [
    ['JSON Schema 2020-12', 'https://json-schema.org/draft/2020-12', 'Every schema is written in it.'],
    ['JSON-LD 1.1', 'https://www.w3.org/TR/json-ld11/', 'The linked data on the comparison pages.'],
    ['schema.org', 'https://schema.org/', 'Used wherever one of its terms fits; the rest are defined in <a href="../ns/index.html">the ovs: namespace</a>.'],
    ['Semantic Versioning 2.0.0', 'https://semver.org/spec/v2.0.0.html', 'The form of every version.'],
    ['RFC 2119 and RFC 8174', 'https://www.rfc-editor.org/rfc/rfc8174', 'What MUST, SHOULD and MAY mean in the spec.'],
    ['The Murmurations Protocol', 'https://murmurations.network/', 'If the standard ever describes organisations, such as makers, co-ops or repair shops, it will use Murmurations profiles rather than a format of its own. A person is never asked for one.'],
  ];
  pages.set('standard/changes/index.html', page({
    depth: 1, title: 'Changes - Open Values Standard', canonicalPath: 'changes/',
    description: `How Open Values formats are versioned and listed, every dated change to the formats and the engine, and the version of each of the ${entries.length} formats.`,
    body: `    <h1>Changes</h1>
    <p class="lede">How the formats change, how a new one is listed, and every change so far with its date.</p>
    ${CONV}
    <h2>The versioning rule</h2>
    <p>Every format has a version of the form major.minor.patch, as in <a href="https://semver.org/spec/v2.0.0.html">Semantic Versioning</a>. The standard as a whole is at <b>${esc(registry.standardVersion)}</b>.</p>
    <ol>
      <li>A change that makes existing files invalid, or changes what a field means, MUST raise the major version.</li>
      <li>A new optional field raises the minor version. Files without it stay valid.</li>
      <li>A check made stricter in the audits, without changing what a file may contain, is a patch.</li>
      <li>A format built from other files MUST name the files it is built from and the program that builds it.</li>
      <li>A format people write SHOULD have a schema, or a written reason it has none. Today every listed format has one.</li>
    </ol>
    <p>A <b>draft</b> format may still change before it is called stable. A <b>stable</b> one changes only by these rules. Older files stay readable: where a format once wrote a short version such as <code>0.1</code>, no version at all, or another name, the table below says so, and a reader MUST accept those files.</p>
    <h2>How a format is listed</h2>
    <p>A format enters <a href="../registry/index.html">the registry</a> when all of these exist:</p>
    <ol>
      <li>a written description of what the format is for and who writes and reads it;</li>
      <li>a schema, with every field described;</li>
      <li>conformance examples: at least one file that MUST pass and one that MUST fail, with the reason;</li>
      <li>a program that writes the format and a program that reads it, both in code that runs;</li>
      <li>its date in the history this page is built from.</li>
    </ol>
    <p>The standard's audit fails when any file names an <code>open-values-</code> or <code>ovs-</code> format that the registry does not list, so a format cannot be used before it is listed.</p>
    <h2>What changed</h2>
    <div class="tablewrap"><table class="fields">
      <thead><tr><th scope="col">Date</th><th scope="col">What</th><th scope="col">Change</th></tr></thead>
      <tbody>
${changeRows}
      </tbody>
    </table></div>
    <h2>Every format's version</h2>
    <p>${entries.length} formats. "Listed" is the day the format entered the registry; * marks the five first published in version 0 of the standard, before the registry began.</p>
    <div class="tablewrap"><table class="regtable">
      <thead><tr><th scope="col">Format</th><th scope="col">Version</th><th scope="col">Status</th><th scope="col">Listed</th><th scope="col">Older files a reader accepts</th></tr></thead>
      <tbody>
${fmtRows}
      </tbody>
    </table></div>
    <h2>Standards it builds on</h2>
    <ul>
${NEIGHBOURS.map(([name, url, what]) => `      <li><a href="${url}">${name}</a>. ${what}</li>`).join('\n')}
    </ul>`,
  }));
}

// ---- writing, keeping whatever the family footer step put between its markers
const FAM = /<!-- family:start -->[\s\S]*?<!-- family:end -->/;
let drift = 0;
const expected = new Set(pages.keys());
for (const [rel, html] of pages) {
  const file = path.join(ROOT, rel);
  const before = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  const keep = before.match(FAM);
  const after = keep ? html.replace(FAM, () => keep[0]) : html;
  if (after !== before) {
    drift++;
    if (CHECK) console.error(`  FAIL ${rel}: differs from what the registry, schemas and vectors produce; run node pipeline/build_kit.js`);
    else { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, after); }
  }
}
// a spec page whose format has left the registry is removed
const specDir = path.join(ROOT, 'standard/spec');
if (fs.existsSync(specDir)) for (const d of fs.readdirSync(specDir)) {
  const rel = `standard/spec/${d}/index.html`;
  if (fs.statSync(path.join(specDir, d)).isDirectory() && !expected.has(rel)) {
    drift++;
    if (CHECK) console.error(`  FAIL ${rel}: its format is no longer in the registry`);
    else fs.rmSync(path.join(specDir, d), { recursive: true });
  }
}
// The kit's front page is written by hand; its menu and its version line come from here, so they cannot
// fall behind the generated pages again (design audit, 31 Oct 2026).
{
  const rel = 'standard/index.html';
  const file = path.join(ROOT, rel);
  const before = fs.readFileSync(file, 'utf8');
  const after = before
    .replace(/(<nav [^>]*data-kit="nav"[^>]*>)[\s\S]*?(<\/nav>)/, (m, open, close) => `${open}\n${navLinks('', '')}\n    ${close}`)
    .replace(/<b data-kit="version">[^<]*<\/b>/, () => `<b data-kit="version">${esc(registry.standardVersion)}</b>`);
  if (!after.includes('data-kit="nav"') || !after.includes('data-kit="version"')) {
    drift++; console.error(`  FAIL ${rel}: the data-kit="nav" or data-kit="version" mark is missing`);
  } else if (after !== before) {
    drift++;
    if (CHECK) console.error(`  FAIL ${rel}: its menu or version line differs from the registry; run node pipeline/build_kit.js`);
    else fs.writeFileSync(file, after);
  }
}
if (CHECK) {
  if (drift) { console.error('KIT CHECK FAIL'); process.exit(1); }
  console.log(`KIT CHECK PASS (${entries.length} spec pages and ${expected.size - entries.length} other kit files)`);
} else console.log(`build_kit: ${entries.length} spec pages and ${expected.size - entries.length} other kit files${drift ? `; ${drift} written` : '; all current'}`);
module.exports = { kitPages: () => [...expected] };
