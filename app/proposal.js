/* A reader's proposal to change the structure: where a list sits, what it is called, what it measures.

   Bentley, 2023: "i want users to be able to vote on modifications for the meta-structure". This file
   turns what a reader writes into a record in the Open Values proposal format
   (app/data/standard/schemas/proposal.schema.json): the file it would change and that file's hash, the
   change itself, why, what would get better and what could go wrong. Backing is counted in public, by
   the thumbs-up on the posted issue; nothing here is a binding vote.

   Pure functions only, so research/proposal_audit.js can check every kind of proposal against the schema.
*/
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) { root.CC = root.CC || {}; root.CC.proposal = api; }
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  const KINDS = [
    { id: 'move-need', label: 'Move it under another need' },
    { id: 'move-group', label: 'Put it in another group' },
    { id: 'rename', label: 'Call it something else' },
    { id: 'add-measure', label: 'Measure something it does not' },
    { id: 'drop-measure', label: 'Stop measuring something' },
    { id: 'other', label: 'Something else about its place' },
  ];
  const NOT_STATED = 'Not stated by the person proposing.';
  const LIMIT = 'A proposal, not a vote. Backing is counted in public, by the thumbs-up on the posted issue.';

  const clean = v => String(v == null ? '' : v).replace(/\s+/g, ' ').trim();
  const quoted = v => '“' + clean(v) + '”';

  function slug(text) {
    return clean(text).toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40).replace(/-+$/, '');
  }

  // A short, stable fingerprint of the words, so the same proposal keeps the same id.
  function shortHash(text) {
    let h = 5381;
    for (const ch of String(text)) h = ((h * 33) ^ ch.codePointAt(0)) >>> 0;
    return h.toString(16).padStart(8, '0').slice(0, 6);
  }

  // A display name must not carry contact details: the governance audit rejects them anywhere in a record.
  function displayProblem(name) {
    const n = clean(name);
    if (/@/.test(n)) return 'Leave out email addresses: the name is shown in public.';
    if (/\d[\d\s().-]{6,}\d/.test(n)) return 'Leave out phone numbers: the name is shown in public.';
    if (n.length > 60) return 'Keep the name under 60 characters.';
    return '';
  }

  function needLabel(ctx, id) {
    const n = (ctx.needs || []).find(x => x.id === id);
    return n ? n.label : id;
  }
  function measureLabel(ctx, key) {
    const c = (ctx.criteria || []).find(x => x.key === key);
    return c ? c.label : key;
  }

  /* SUGGEST AN ENTRY (2026-12-01). Bentley, 2023: "a Wikipedia like structure for user submitted content".
     A reader names something a list is missing: its name, an optional town, its own website, one outside
     source, and why it belongs. The outside source is a page by someone other than the maker. The maker's
     account of itself is not evidence that it belongs, so a source on the entry's own website is refused.
     Sites are compared the way pipeline/own_site.py compares them (support.apple.com is apple.com; on a
     shared host such as github.com the account is the site); research/suggest_entry_audit.js keeps the
     two rules the same. */
  const ADD_ENTRY = 'add-entry';
  const ENTRY_LIMIT = 'Nothing is added to the list until the outside source has been read and bears the entry out.';
  const SHARED_PATH_HOSTS = ['github.com', 'gitlab.com', 'codeberg.org', 'sourceforge.net', 'bitbucket.org',
    'facebook.com', 'instagram.com', 'linkedin.com', 'x.com', 'twitter.com', 'youtube.com',
    'medium.com', 'tiktok.com', 'threads.net', 'mastodon.social', 'patreon.com'];
  const SHARED_SUBDOMAIN_HOSTS = ['github.io', 'gitlab.io', 'substack.com', 'blogspot.com', 'wordpress.com', 'netlify.app', 'pages.dev'];
  const TWO_LEVEL = ['co', 'com', 'org', 'net', 'gov', 'ac', 'edu', 'gouv', 'govt', 'nhs', 'police'];

  /* A web address as typed, made whole: "example.org/x" becomes "https://example.org/x". '' if it is not one. */
  function webAddress(text) {
    let t = clean(text);
    if (!t || /\s/.test(t)) return '';
    if (!/^[a-z][a-z0-9+.-]*:/i.test(t)) t = 'https://' + t.replace(/^\/+/, '');
    if (!/^https?:\/\//i.test(t)) return '';
    const m = /^(https?:\/\/)([^/?#]+)(.*)$/i.exec(t);
    if (!m) return '';
    const host = m[2].toLowerCase().split('@').pop().split(':')[0].replace(/\.$/, '');
    if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(host) || !/[a-z]/.test(host.split('.').pop())) return '';
    return m[1].toLowerCase() + host + (m[3] || '');
  }

  function hostOf(url) {
    const m = /^https?:\/\/([^/?#]+)([^?#]*)/i.exec(webAddress(url));
    if (!m) return { host: '', path: '' };
    let host = m[1].toLowerCase();
    if (host.indexOf('www.') === 0) host = host.slice(4);
    return { host, path: m[2] || '' };
  }
  function registrable(host) {
    const parts = host.split('.');
    if (parts.length <= 2) return host;
    if (TWO_LEVEL.includes(parts[parts.length - 2]) && parts[parts.length - 1].length === 2) return parts.slice(-3).join('.');
    return parts.slice(-2).join('.');
  }
  /* The unit that counts as one publisher: a registrable domain, or an account on a shared host. */
  function siteKey(url) {
    const { host, path } = hostOf(url);
    if (!host) return '';
    const reg = registrable(host);
    if (SHARED_SUBDOMAIN_HOSTS.includes(reg)) return host;
    if (SHARED_PATH_HOSTS.includes(reg)) {
      const seg = path.split('/').filter(Boolean);
      return seg.length ? reg + '/' + seg[0].toLowerCase() : reg;
    }
    return reg;
  }
  const EMAIL = /[^\s@]+@[^\s@]+\.[a-z]{2,}/i;

  function entryMissing(d) {
    if (!clean(d.name)) return 'Write the name of what is missing.';
    if (!clean(d.website)) return 'Give its own website.';
    if (!webAddress(d.website)) return 'Its website should be a web address, such as example.org.';
    if (!clean(d.source)) return 'Give one outside source: a page by someone other than the maker that shows it.';
    if (!webAddress(d.source)) return 'The outside source should be a web address, such as a register or a review page.';
    if (siteKey(d.source) === siteKey(d.website)) {
      return 'That page is on its own website (' + siteKey(d.website) + '). The maker’s own site does not count as an outside source. Give a page by someone else, such as a register, a certifier, a test or a news report.';
    }
    if (!clean(d.why)) return 'Say why it belongs on this list.';
    if ([d.name, d.town, d.why].some(v => EMAIL.test(clean(v)))) return 'Leave out email addresses: the suggestion is shown in public.';
    return displayProblem(d.display);
  }

  /* A SECOND SOURCE FOR A NOTE (2026-12-01). Bentley, 2023: "a Wikipedia like structure for user submitted
     content"; 2026-06-23: "make the organization itself immune from being paid off". The design is
     research/second-source/README.md ("The design"). A reader gives a page by someone other than the maker
     that bears out part of a note, the passage copied from it, and which part. The record is an Open Values
     proposal with the existing add-item operation at /products/<i>/provenance/<key>/also in the list's lens
     file, the shape research/second-source/attach.mjs writes. The draft kind below names the form, not an
     operation. Three addresses are refused: a page on the maker's own site, the page the note already
     cites, and a review or affiliate site. A page from a publisher the entry already cites is accepted and
     marked. research/second_source_form_audit.js checks all of this. */
  const SECOND_SOURCE = 'second-source';
  const SOURCE_LIMIT = 'Nothing is shown on the note until a second person, not the one who sent it, has read the page and recorded an attestation.';
  const QUOTE_WORDS = 25;
  // Copied from research/second-source/check.py (REVIEW_OR_AFFILIATE, commit 75341908d, 2026-12-01): sites
  // that earn when a reader opens an account or buys through them, or that publish customer reviews.
  const REVIEW_OR_AFFILIATE = ['nerdwallet.com', 'bankrate.com', 'forbes.com', 'investopedia.com', 'moneysavingexpert.com',
    'moneysupermarket.com', 'comparethemarket.com', 'gocompare.com', 'uswitch.com', 'finder.com',
    'trustpilot.com', 'yelp.com', 'europeanpurpose.com', 'thepointsguy.com', 'creditkarma.com'];
  // From the same file (SAME_PUBLISHER): domains one publisher runs, so a page on either is that publisher's.
  const SAME_PUBLISHER = { 'investor.gov': 'sec.gov', 'service.gov.uk': 'companies-house' };

  /* The maker's own site, read from the entry's links by the rule in pipeline/own_site.py (own_site_keys):
     the first link labelled as the maker's site, else the first link that is not an outside publisher or
     labelled as one, plus a code account labelled as the source. The sets are that file's, word for word;
     research/second_source_form_audit.js compares them set by set and entry by entry. */
  const OWN_LABELS = ['website', 'official site', 'official website', 'homepage', 'home page', 'home',
    'product page', 'product', 'brand page', 'about', 'company website'];
  const OUTSIDE_PUBLISHERS = ['openbeautyfacts.org', 'openfoodfacts.org', 'openproductsfacts.org', 'openpetfoodfacts.org',
    'fueleconomy.gov', 'bcorporation.net', 'bcorp.net', 'consumerreports.org', 'ewg.org', 'ifixit.com',
    'four-paws.org', 'leapingbunny.org', 'peta.org', 'crueltyfreeinternational.org', 'fairwear.org',
    'givewell.org', 'givinggreen.earth', 'fossilfreefunds.org', 'asyousow.org', 'goodonyou.eco',
    'citizensadvice.org.uk', 'which.co.uk', 'nsfsport.com', 'quality-supplements.org', 'usp.org',
    'stand.earth', 'bankingonclimatechaos.org', 'eff.org', 'tacticaltech.org', 'privacyguides.org',
    'wikipedia.org', 'wikidata.org', 'archive.org', 'w3.org', 'owasp.org', 'creativecommons.org',
    'newslit.org', 'newsguardtech.com', 'mediabiasfactcheck.com', 'allsides.com', 'adfontesmedia.com',
    'nrdc.org', 'greenpeace.org', 'ethicalconsumer.org', 'rankabrand.org', 'knowthechain.org',
    'target.com', 'walmart.com', 'costco.com', 'amazon.com', 'amazon.co.uk', 'ebay.com', 'backmarket.com',
    'thredup.com', 'instacart.com', 'sainsburys.co.uk', 'tesco.com', 'asda.com', 'waitrose.com',
    'marksandspencer.com', 'ocado.com', 'boots.com', 'superdrug.com', 'ulta.com', 'sephora.com',
    'apps.apple.com', 'play.google.com', 'addons.mozilla.org', 'chromewebstore.google.com',
    'apps.microsoft.com', 'f-droid.org', 'flathub.org', 'pubmed.ncbi.nlm.nih.gov',
    'pharmacyregulation.org', 'cqc.org.uk', 'asa.org.uk', 'ofgem.gov.uk', 'dataprotection.ie',
    'unesco.org', 'unicef.org', 'who.int', 'oecd.org', 'smartlabel.org', 'eprel.ec.europa.eu'];
  const OUTSIDE_SUFFIXES = ['.gov', '.mil', '.edu', '.int', '.gov.uk', '.gov.au', '.gov.ie', '.gc.ca', '.govt.nz', '.gouv.fr',
    '.europa.eu', '.nhs.uk', '.ac.uk', '.police.uk'];
  const OUTSIDE_LABEL_WORDS = ['profile', 'rating', 'listing', 'report', 'register', 'registration', 'review', 'test', 'directory',
    'search', 'recall', 'study', 'analysis', 'scorecard', 'evaluation', 'inspection', 'database', 'query',
    'record', 'entry', 'b corp', 'b lab', 'epa', 'open beauty facts', 'open food facts', 'fda', 'cfpb',
    'ftc', 'sec ', 'wikipedia', 'consumer reports', 'ewg', 'leaping bunny', 'peta', 'good on you',
    'citizens advice', 'giving green', 'givewell', 'retail', 'target', 'walmart', 'amazon', 'costco',
    'app store', 'google play', 'f-droid', 'settlement', 'enforcement', 'coverage', 'case page', 'filing'];
  const CODE_HOSTS = ['github.com', 'gitlab.com', 'codeberg.org', 'sourcehut.org', 'sr.ht', 'framagit.org', 'bitbucket.org', 'sourceforge.net'];
  const CODE_LABELS = ['source', 'source code', 'repository', 'repo', 'github', 'gitlab', 'codeberg', 'code', 'open source'];

  function isOutsidePublisher(url) {
    const { host } = hostOf(url);
    if (!host) return false;
    if (OUTSIDE_PUBLISHERS.includes(host) || OUTSIDE_PUBLISHERS.includes(registrable(host))) return true;
    return OUTSIDE_SUFFIXES.some(sfx => host.endsWith(sfx) || host === sfx.slice(1));
  }
  const linkLabel = link => String((link && link.label) || '').trim().toLowerCase();
  function ownSiteKeys(entity) {
    const links = ((entity && entity.links) || []).filter(l => l && typeof l === 'object' && l.url);
    const keys = [];
    let main = '';
    for (const link of links) if (!main && OWN_LABELS.includes(linkLabel(link))) main = siteKey(link.url);
    if (!main) for (const link of links) {
      if (isOutsidePublisher(link.url) || OUTSIDE_LABEL_WORDS.some(w => linkLabel(link).includes(w))) continue;
      main = siteKey(link.url);
      break;
    }
    if (main) keys.push(main);
    for (const link of links) {
      if (!CODE_LABELS.includes(linkLabel(link)) || !CODE_HOSTS.includes(registrable(hostOf(link.url).host))) continue;
      const key = siteKey(link.url);
      if (key && key.includes('/') && !keys.includes(key)) keys.push(key);
    }
    return keys;
  }

  /* Two addresses are the same page when they differ only in scheme, "www.", letter case of the host, a
     trailing slash or the part after "#". */
  function pageOf(url) {
    const m = /^https?:\/\/([^/?#]+)([^#]*)/i.exec(webAddress(url));
    return m ? m[1].replace(/^www\./, '') + m[2].replace(/\/+(\?|$)/, '$1') : '';
  }
  function publisherOf(url) {
    const reg = registrable(hostOf(url).host);
    return SAME_PUBLISHER[reg] || siteKey(url);
  }
  const words = text => clean(text).split(' ').filter(Boolean).length;

  /* The three refused addresses. Returns '' when the page may be sent. */
  function addressRefusal(d) {
    const page = webAddress(d.source);
    if (!page) return '';
    const key = siteKey(page), reg = registrable(hostOf(page).host), own = d.own || [];
    if (own.includes(key) || own.includes(reg)) {
      return `That page is on ${clean(d.name) || 'the maker'}’s own website (${own[0] || reg}). The maker’s own site does not count as a second source. Give a page by someone else, such as a register, a regulator, a certifier or a news report.`;
    }
    if (d.first && pageOf(page) === pageOf(d.first)) return 'That is the page this note already cites. Give a different page that bears the note out.';
    if (REVIEW_OR_AFFILIATE.includes(reg)) {
      return `That page is on ${reg}, a review or comparison site, and is refused as a source: such sites earn when a reader signs up or buys through them, or publish customer reviews. Give a page by someone else, such as a register, a regulator or a news report.`;
    }
    return '';
  }

  /* Accepted, with one line: a page from a publisher the entry already cites would not add an independent one. */
  function samePublisher(d) {
    const page = webAddress(d.source);
    if (!page || addressRefusal(d)) return '';
    const pub = publisherOf(page);
    if (d.first && publisherOf(d.first) === pub) return `This page is from the same publisher as the note’s source (${siteKey(d.first)}), so it would not add an independent publisher.`;
    const other = (d.cited || []).find(u => publisherOf(u) === pub);
    return other ? `This page is from ${siteKey(other)}, a publisher this entry already cites, so it would not add an independent publisher.` : '';
  }

  function sourceMissing(d) {
    if (!clean(d.source)) return 'Give the address of the page.';
    if (!webAddress(d.source)) return 'The page should be a web address, such as https://www.example.org/report.';
    const refused = addressRefusal(d);
    if (refused) return refused;
    if (!clean(d.quote)) return 'Copy the passage from that page that bears the note out.';
    const n = words(d.quote);
    if (n >= QUOTE_WORDS) return `The passage is ${n} words. Keep it under ${QUOTE_WORDS} words by copying only the words that bear the note out.`;
    if (!clean(d.bearsOut)) return 'Say which part of the note the passage bears out.';
    if ([d.quote, d.bearsOut].some(v => EMAIL.test(clean(v)))) return 'Leave out email addresses: the suggestion is shown in public.';
    return displayProblem(d.display);
  }
  /* Which field a gap belongs to, so the form can move focus there. */
  function sourceGapField(d) {
    if (!webAddress(d.source) || addressRefusal(d)) return 'source';
    if (!clean(d.quote) || words(d.quote) >= QUOTE_WORDS || EMAIL.test(clean(d.quote))) return 'quote';
    if (!clean(d.bearsOut) || EMAIL.test(clean(d.bearsOut))) return 'part';
    return 'display';
  }

  /* The record for a second source, in the shape research/second-source/attach.mjs writes. `structure` is
     app/data/proposals.json's structure block; d.i is the entry's place in the lens file's products. */
  function sourceRecord(d, ctx, structure, today, status) {
    const st = structure || {};
    const lensSha = (st.lenses || {})[ctx.cid] || '';
    const part = clean(d.bearsOut).replace(/[.]+$/, '');
    const value = { source: webAddress(d.source), quote: clean(d.quote), bearsOut: part, kind: 'quoted' };
    const display = clean(d.display) || 'A reader';
    const id = ('proposal-second-source-' + slug(ctx.cid + '-' + d.code + '-' + d.key)).slice(0, 58).replace(/-+$/, '') + '-' +
      shortHash([ctx.cid, d.code, d.key, value.source, value.quote].join('|'));
    return {
      format: 'open-values-proposal',
      version: '0.1.0',
      id,
      status: status || 'draft',
      target: { path: `content/lenses/${ctx.cid}.json`, format: st.lensFormat || 'open-values-lens', baseSha256: lensSha, baseHash: lensSha.slice(0, 8) },
      author: { type: 'pseudonymous', id: slug(display) || 'reader', display },
      created: today,
      updated: today,
      rationale: `A page by someone other than the maker bears out this part of the note: ${part}.`,
      operations: [{
        op: 'add-item',
        path: `/products/${d.i}/provenance/${d.key}/also`,
        summary: `Add a second source to the ${d.key} note on ${d.code}, for: ${part}.`,
        impact: 'The note would show the passage of a second page beside the first, so the reader can check the part the first page does not hold.',
        risk: 'If the passage does not bear out the part, or the page later changes, the note would show support it does not have.',
        value,
      }],
      signature: { method: 'none', verified: false },
      limits: [SOURCE_LIMIT],
    };
  }

  /* Everything a kind needs before it can be written down. Returns '' when complete. */
  function missing(draft, ctx) {
    const d = draft || {};
    if (d.kind === ADD_ENTRY) return entryMissing(d);
    if (d.kind === SECOND_SOURCE) return sourceMissing(d);
    if (!KINDS.some(k => k.id === d.kind)) return 'Choose what should change.';
    if (d.kind === 'move-need' && (!d.need || d.need === ctx.need)) return 'Choose a different need.';
    if (d.kind === 'move-group' && !clean(d.group)) return 'Name the group it belongs in.';
    if (d.kind === 'rename' && !clean(d.name)) return 'Write the name it should have.';
    if (d.kind === 'add-measure' && !clean(d.measure)) return 'Say what it should measure.';
    if (d.kind === 'drop-measure' && !(ctx.criteria || []).some(c => c.key === d.measureKey)) return 'Choose the measure to stop.';
    if (d.kind === 'other' && !clean(d.change)) return 'Describe the change.';
    if (!clean(d.why)) return 'Say why. A proposal without a reason cannot be weighed.';
    return displayProblem(d.display);
  }

  /* The change in one plain sentence, as a reader would say it. */
  function describe(draft, ctx) {
    const d = draft || {}, L = ctx.label;
    switch (d.kind) {
      case 'move-need': return `Move ${L} from ${needLabel(ctx, ctx.need)} to ${needLabel(ctx, d.need)}.`;
      case 'move-group': return `Put ${L} in the group ${quoted(d.group)}` + (ctx.group ? ` instead of ${quoted(ctx.group)}.` : '.');
      case 'rename': return `Call ${L} ${quoted(d.name)}.`;
      case 'add-measure': return `Measure ${clean(d.measure).replace(/[.]+$/, '')} for ${L}.` + (clean(d.source) ? ` Facts could come from ${clean(d.source).replace(/[.]+$/, '')}.` : '');
      case 'drop-measure': return `Stop measuring ${measureLabel(ctx, d.measureKey)} for ${L}.`;
      case 'other': return clean(d.change).replace(/([^.!?])$/, '$1.');
      case ADD_ENTRY: return `Add ${clean(d.name).replace(/[.]+$/, '')}` + (clean(d.town) ? ` (${clean(d.town).replace(/[.]+$/, '')})` : '') + ` to ${L}.`;
      case SECOND_SOURCE: return `Add a second source to the ${clean(d.keyLabel || d.key)} note on ${clean(d.name)} in ${L}.`;
      default: return '';
    }
  }

  function title(draft, ctx) {
    const d = draft || {};
    if (d.kind === SECOND_SOURCE) return `Second source: the ${clean(d.keyLabel || d.key)} note on ${clean(d.name)} in ${ctx.label}`;
    return (d.kind === ADD_ENTRY ? 'Suggested entry: ' : 'Proposal: ') + describe(d, ctx).replace(/[.]$/, '');
  }

  /* The record in the Open Values proposal format. `structure` is app/data/proposals.json's structure block. */
  function record(draft, ctx, structure, today, status) {
    const d = draft || {};
    if (d.kind === ADD_ENTRY) return entryRecord(d, ctx, structure, today, status);
    if (d.kind === SECOND_SOURCE) return sourceRecord(d, ctx, structure, today, status);
    const st = structure || {};
    const place = (st.places || {})[ctx.cid] || null;
    const lensSha = (st.lenses || {})[ctx.cid] || null;
    const onLens = (d.kind === 'add-measure' || d.kind === 'drop-measure') && lensSha;
    const target = onLens
      ? { path: `content/lenses/${ctx.cid}.json`, format: st.lensFormat || 'open-values-lens', baseSha256: lensSha, baseHash: lensSha.slice(0, 8) }
      : Object.assign({}, st.ontology || {});
    const at = place || '/domains';
    const summary = describe(d, ctx);
    let op, path;
    switch (d.kind) {
      case 'move-need': op = 'set-field'; path = place ? at + '/need' : at; break;
      case 'move-group': op = 'set-field'; path = place ? at + '/group' : at; break;
      case 'rename': op = 'set-field'; path = place ? at + '/label' : at; break;
      case 'add-measure': op = onLens ? 'add-item' : 'note'; path = onLens ? '/criteria' : at; break;
      case 'drop-measure': op = onLens ? 'remove-item' : 'note'; path = onLens ? '/criteria' : at; break;
      default: op = 'note'; path = at;
    }
    const operation = { op, path, summary, impact: clean(d.better) || NOT_STATED, risk: clean(d.worse) || NOT_STATED };
    if (d.kind === 'move-need') operation.value = d.need;
    if (d.kind === 'move-group') operation.value = clean(d.group);
    if (d.kind === 'rename') operation.value = clean(d.name);
    if (d.kind === 'drop-measure') operation.criterion = d.measureKey;
    if (d.kind === 'add-measure' && clean(d.source)) operation.evidence = clean(d.source);
    const display = clean(d.display) || 'A reader';
    const id = ('proposal-' + slug(ctx.cid + '-' + d.kind)).slice(0, 52).replace(/-+$/, '') + '-' + shortHash([ctx.cid, d.kind, summary, clean(d.why)].join('|'));
    return {
      format: 'open-values-proposal',
      version: '0.1.0',
      id,
      status: status || 'draft',
      target,
      author: { type: 'pseudonymous', id: slug(display) || 'reader', display },
      created: today,
      updated: today,
      rationale: clean(d.why),
      operations: [operation],
      signature: { method: 'none', verified: false },
      limits: [LIMIT],
    };
  }

  /* The record for a suggested entry. A list with a lens file (content/lenses/<cid>.json) gets the entry
     added to that file's products; a list built from an open register has no such file, so the record
     points at the list's place in content/ontology.json, as the other proposals do. */
  function entryRecord(d, ctx, structure, today, status) {
    const st = structure || {};
    const place = (st.places || {})[ctx.cid] || '/domains';
    const lensSha = (st.lenses || {})[ctx.cid] || null;
    const target = lensSha
      ? { path: `content/lenses/${ctx.cid}.json`, format: st.lensFormat || 'open-values-lens', baseSha256: lensSha, baseHash: lensSha.slice(0, 8) }
      : Object.assign({}, st.ontology || {});
    const entry = { name: clean(d.name), website: webAddress(d.website) };
    if (clean(d.town)) entry.town = clean(d.town);
    const summary = describe(d, ctx);
    const operation = {
      op: ADD_ENTRY,
      path: lensSha ? '/products' : place,
      summary,
      impact: `Readers choosing from ${ctx.label} would see ${entry.name} among the options.`,
      risk: 'If the outside source does not bear it out, the list would carry an entry it cannot support.',
      entry,
      source: webAddress(d.source),
    };
    const display = clean(d.display) || 'A reader';
    const id = ('proposal-' + slug(ctx.cid + '-add-' + d.name)).slice(0, 52).replace(/-+$/, '') + '-' + shortHash([ctx.cid, ADD_ENTRY, entry.name, entry.website, operation.source, clean(d.why)].join('|'));
    return {
      format: 'open-values-proposal',
      version: '0.1.0',
      id,
      status: status || 'draft',
      target,
      author: { type: 'pseudonymous', id: slug(display) || 'reader', display },
      created: today,
      updated: today,
      rationale: clean(d.why),
      operations: [operation],
      signature: { method: 'none', verified: false },
      limits: [ENTRY_LIMIT],
    };
  }

  /* The issue body: the change in words first, then the record for anyone who wants to check it. */
  function issueBody(draft, ctx, rec, from) {
    const d = draft || {};
    if (d.kind === ADD_ENTRY) {
      const out = [
        describe(d, ctx),
        '',
        'Name: ' + clean(d.name),
        'Town: ' + (clean(d.town) || 'Not given'),
        'Its own website: ' + webAddress(d.website),
        'Outside source: ' + webAddress(d.source),
        'Why it belongs: ' + clean(d.why),
        '',
        ENTRY_LIMIT,
      ];
      if (from) out.push('', 'From: ' + from);
      out.push('', 'The record, in the open proposal format:', '', '```json', JSON.stringify(rec, null, 2), '```');
      return out.join('\n');
    }
    if (d.kind === SECOND_SOURCE) {
      const out = [
        describe(d, ctx),
        '',
        'The note: ' + clean(d.note),
        'Its source: ' + clean(d.first),
        'Second page: ' + webAddress(d.source),
        'The passage on it: ' + quoted(d.quote),
        'The part of the note it bears out: ' + clean(d.bearsOut),
      ];
      const same = samePublisher(d);
      if (same) out.push(same);
      out.push('', SOURCE_LIMIT);
      if (from) out.push('', 'From: ' + from);
      out.push('', 'The record, in the open proposal format:', '', '```json', JSON.stringify(rec, null, 2), '```');
      return out.join('\n');
    }
    const lines = [
      describe(d, ctx),
      '',
      'Why: ' + clean(d.why),
      'What would get better: ' + (clean(d.better) || NOT_STATED),
      'What could go wrong: ' + (clean(d.worse) || NOT_STATED),
      '',
      'Backing is counted by the thumbs-up on this issue. A proposal, not a vote.',
    ];
    if (from) lines.push('', 'From: ' + from);
    lines.push('', 'The record, in the open proposal format:', '', '```json', JSON.stringify(rec, null, 2), '```');
    return lines.join('\n');
  }

  return { KINDS, LIMIT, ADD_ENTRY, ENTRY_LIMIT, missing, describe, title, record, issueBody, displayProblem, slug, webAddress, siteKey,
    SECOND_SOURCE, SOURCE_LIMIT, QUOTE_WORDS, REVIEW_OR_AFFILIATE, ownSiteKeys, addressRefusal, samePublisher, sourceGapField,
    OWN_SITE_SETS: { OWN_LABELS, OUTSIDE_PUBLISHERS, OUTSIDE_SUFFIXES, OUTSIDE_LABEL_WORDS, CODE_HOSTS, CODE_LABELS } };
});
