/* Which cited sources are the maker's own website: a second, separately written copy of
   pipeline/own_site.py, so the audits can check the generated counts instead of trusting them.
   The rule, in words: the maker's site is read from the entry's own links (the first one labelled
   as the maker's site, else the first that is not an outside publisher or labelled as one), plus its
   code account when a link labelled "Source" or "Repository" points to a code host. Sites compare by
   registrable domain, or by account on shared hosts. */
'use strict';

const OWN_LABELS = new Set(['website', 'official site', 'official website', 'homepage', 'home page', 'home',
  'product page', 'product', 'brand page', 'about', 'company website']);
const SHARED_PATH_HOSTS = new Set(['github.com', 'gitlab.com', 'codeberg.org', 'sourceforge.net', 'bitbucket.org',
  'facebook.com', 'instagram.com', 'linkedin.com', 'x.com', 'twitter.com', 'youtube.com',
  'medium.com', 'tiktok.com', 'threads.net', 'mastodon.social', 'patreon.com']);
const SHARED_SUBDOMAIN_HOSTS = new Set(['github.io', 'gitlab.io', 'substack.com', 'blogspot.com', 'wordpress.com', 'netlify.app', 'pages.dev']);
const OUTSIDE_PUBLISHERS = new Set([
  'openbeautyfacts.org', 'openfoodfacts.org', 'openproductsfacts.org', 'openpetfoodfacts.org',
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
  'unesco.org', 'unicef.org', 'who.int', 'oecd.org', 'smartlabel.org', 'eprel.ec.europa.eu',
]);
const OUTSIDE_SUFFIXES = ['.gov', '.mil', '.edu', '.int', '.gov.uk', '.gov.au', '.gov.ie', '.gc.ca', '.govt.nz', '.gouv.fr',
  '.europa.eu', '.nhs.uk', '.ac.uk', '.police.uk'];
const OUTSIDE_LABEL_WORDS = ['profile', 'rating', 'listing', 'report', 'register', 'registration', 'review', 'test', 'directory',
  'search', 'recall', 'study', 'analysis', 'scorecard', 'evaluation', 'inspection', 'database', 'query',
  'record', 'entry', 'b corp', 'b lab', 'epa', 'open beauty facts', 'open food facts', 'fda', 'cfpb',
  'ftc', 'sec ', 'wikipedia', 'consumer reports', 'ewg', 'leaping bunny', 'peta', 'good on you',
  'citizens advice', 'giving green', 'givewell', 'retail', 'target', 'walmart', 'amazon', 'costco',
  'app store', 'google play', 'f-droid', 'settlement', 'enforcement', 'coverage', 'case page', 'filing'];
const CODE_HOSTS = new Set(['github.com', 'gitlab.com', 'codeberg.org', 'sourcehut.org', 'sr.ht', 'framagit.org', 'bitbucket.org', 'sourceforge.net']);
const CODE_LABELS = new Set(['source', 'source code', 'repository', 'repo', 'github', 'gitlab', 'codeberg', 'code', 'open source']);
const TWO_LEVEL = new Set(['co', 'com', 'org', 'net', 'gov', 'ac', 'edu', 'gouv', 'govt', 'nhs', 'police']);

function hostOf(url) {
  if (typeof url !== 'string' || !url.trim()) return { host: null, path: '' };
  const raw = url.trim();
  // Same reading as Python's urlparse for the URLs in this data: scheme, then authority up to / ? #.
  const m = /^(?:[a-z][a-z0-9+.-]*:)?\/\/([^/?#]*)([^?#]*)/i.exec(raw.includes('://') ? raw : 'https://' + raw);
  if (!m) return { host: null, path: '' };
  let host = m[1].toLowerCase().split('@').pop().split(':')[0].replace(/\.$/, '');
  if (host.startsWith('www.')) host = host.slice(4);
  return { host: host || null, path: m[2] || '' };
}

function registrable(host) {
  if (!host) return null;
  const parts = host.split('.');
  if (parts.length <= 2) return host;
  if (TWO_LEVEL.has(parts[parts.length - 2]) && parts[parts.length - 1].length === 2) return parts.slice(-3).join('.');
  return parts.slice(-2).join('.');
}

function siteKey(url) {
  const { host, path } = hostOf(url);
  if (!host) return null;
  const reg = registrable(host);
  if (SHARED_SUBDOMAIN_HOSTS.has(reg)) return host;
  if (SHARED_PATH_HOSTS.has(reg)) {
    const seg = path.split('/').filter(Boolean);
    return seg.length ? reg + '/' + seg[0].toLowerCase() : reg;
  }
  return reg;
}

function isOutsidePublisher(url) {
  const { host } = hostOf(url);
  if (!host) return false;
  if (OUTSIDE_PUBLISHERS.has(host) || OUTSIDE_PUBLISHERS.has(registrable(host))) return true;
  return OUTSIDE_SUFFIXES.some(sfx => host.endsWith(sfx) || host === sfx.slice(1));
}

const labelOf = link => String((link && link.label) || '').trim().toLowerCase();

function ownSiteKey(entity) {
  const links = ((entity && entity.links) || []).filter(l => l && typeof l === 'object' && l.url);
  for (const link of links) if (OWN_LABELS.has(labelOf(link))) return siteKey(link.url);
  for (const link of links) {
    const label = labelOf(link);
    if (isOutsidePublisher(link.url)) continue;
    if (OUTSIDE_LABEL_WORDS.some(w => label.includes(w))) continue;
    return siteKey(link.url);
  }
  return null;
}

function ownSiteKeys(entity) {
  const keys = new Set();
  const main = ownSiteKey(entity);
  if (main) keys.add(main);
  for (const link of (entity && entity.links) || []) {
    if (!link || typeof link !== 'object' || !link.url) continue;
    if (CODE_LABELS.has(labelOf(link)) && CODE_HOSTS.has(registrable(hostOf(link.url).host))) {
      const key = siteKey(link.url);
      if (key && key.includes('/')) keys.add(key);
    }
  }
  return keys;
}

function independence(entity, sourceUrls) {
  const own = ownSiteKeys(entity);
  const independent = new Set();
  let ownPresent = false;
  for (const url of sourceUrls) {
    const key = siteKey(url);
    if (!key) continue;
    const reg = registrable(hostOf(url).host);
    if (own.has(key) || own.has(reg)) ownPresent = true;
    else independent.add(reg);
  }
  return { independent, ownPresent };
}

/* The source line, word for word as pipeline/build_datasets.py provenance_chip_text writes it. */
function chipText(summary) {
  const domains = (summary && summary.sourceDomainCount) || 0;
  const independent = summary && Number.isFinite(summary.independentSourceCount) ? summary.independentSourceCount : domains;
  const own = Boolean(summary && summary.ownSiteCited);
  if (own && independent >= 1) return `${independent + 1} sources, ${independent} independent of the maker`;
  if (own) return 'One source: the maker’s own site';
  if (independent > 1) return `${independent} independent sources`;
  if (domains >= 1) return `One source: ${(summary && summary.primarySource) || 'source'}`;
  return 'Source links missing';
}

module.exports = { hostOf, registrable, siteKey, isOutsidePublisher, ownSiteKey, ownSiteKeys, independence, chipText };
