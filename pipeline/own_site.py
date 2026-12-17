"""Which cited sources are the maker's own website.

An entry's score facts cite sources. When one of them is the website of the thing being rated (chase.com
on the JPMorgan Chase entry), that source is the maker's account of itself. It is a source, and it is
shown, but it is not independent of the maker, so it does not count toward "independent sources".

The maker's site is read from the entry's own links, never guessed from the source list:
  1. the first link labelled as the maker's site ("Website", "Official site", "Product page", ...);
  2. failing that, the first link that is neither a known outside publisher (a register, a rater, a
     retailer, a store, a public body) nor labelled as one ("B Corp profile", "EPA listing", ...);
  3. and its code account, when a link labelled "Source" or "Repository" points to one on a code host.
Sites are compared by registrable domain (support.apple.com is apple.com), except on shared hosts
(github.com, youtube.com, ...) where the account is the site: github.com/mozilla is not github.com/signalapp.

A mirror of this rule lives in research/own_site_audit.js and checks every built entry against it.
"""
from urllib.parse import urlparse

OWN_LABELS = {
    'website', 'official site', 'official website', 'homepage', 'home page', 'home',
    'product page', 'product', 'brand page', 'about', 'company website',
}

# Hosts where one domain carries many unrelated accounts. The first path segment names the account.
SHARED_PATH_HOSTS = {
    'github.com', 'gitlab.com', 'codeberg.org', 'sourceforge.net', 'bitbucket.org',
    'facebook.com', 'instagram.com', 'linkedin.com', 'x.com', 'twitter.com', 'youtube.com',
    'medium.com', 'tiktok.com', 'threads.net', 'mastodon.social', 'patreon.com',
}
# Hosts where the subdomain is the account (signal.github.io, someone.substack.com).
SHARED_SUBDOMAIN_HOSTS = {'github.io', 'gitlab.io', 'substack.com', 'blogspot.com', 'wordpress.com', 'netlify.app', 'pages.dev'}

# Outside publishers that appear among entries' links: registers, raters, test labs, retailers and stores.
# A link to one of these is never taken as the maker's own site unless it is labelled as such.
OUTSIDE_PUBLISHERS = {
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
}
# Public bodies and universities by suffix.
OUTSIDE_SUFFIXES = (
    '.gov', '.mil', '.edu', '.int', '.gov.uk', '.gov.au', '.gov.ie', '.gc.ca', '.govt.nz', '.gouv.fr',
    '.europa.eu', '.nhs.uk', '.ac.uk', '.police.uk',
)
# Words in a link label that say the page is someone else's account of the maker.
OUTSIDE_LABEL_WORDS = (
    'profile', 'rating', 'listing', 'report', 'register', 'registration', 'review', 'test', 'directory',
    'search', 'recall', 'study', 'analysis', 'scorecard', 'evaluation', 'inspection', 'database', 'query',
    'record', 'entry', 'b corp', 'b lab', 'epa', 'open beauty facts', 'open food facts', 'fda', 'cfpb',
    'ftc', 'sec ', 'wikipedia', 'consumer reports', 'ewg', 'leaping bunny', 'peta', 'good on you',
    'citizens advice', 'giving green', 'givewell', 'retail', 'target', 'walmart', 'amazon', 'costco',
    'app store', 'google play', 'f-droid', 'settlement', 'enforcement', 'coverage', 'case page', 'filing',
)

_TWO_LEVEL = {'co', 'com', 'org', 'net', 'gov', 'ac', 'edu', 'gouv', 'govt', 'nhs', 'police'}


def host_of(url):
    if not isinstance(url, str) or not url.strip():
        return None, ''
    raw = url.strip()
    try:
        parsed = urlparse(raw if '://' in raw else 'https://' + raw)
    except Exception:
        return None, ''
    host = (parsed.netloc or '').lower().split('@')[-1].split(':')[0].rstrip('.')
    if host.startswith('www.'):
        host = host[4:]
    return (host or None), (parsed.path or '')


def registrable(host):
    if not host:
        return None
    parts = host.split('.')
    if len(parts) <= 2:
        return host
    if parts[-2] in _TWO_LEVEL and len(parts[-1]) == 2:
        return '.'.join(parts[-3:])
    return '.'.join(parts[-2:])


def site_key(url):
    """The unit that counts as one publisher: a registrable domain, or an account on a shared host."""
    host, path = host_of(url)
    if not host:
        return None
    reg = registrable(host)
    if reg in SHARED_SUBDOMAIN_HOSTS:
        return host
    if reg in SHARED_PATH_HOSTS:
        seg = [s for s in path.split('/') if s]
        return reg + '/' + seg[0].lower() if seg else reg
    return reg


def is_outside_publisher(url):
    host, _ = host_of(url)
    if not host:
        return False
    if host in OUTSIDE_PUBLISHERS or registrable(host) in OUTSIDE_PUBLISHERS:
        return True
    return any(host.endswith(sfx) or host == sfx[1:] for sfx in OUTSIDE_SUFFIXES)


def _label(link):
    return str(link.get('label') or '').strip().lower()


CODE_HOSTS = {'github.com', 'gitlab.com', 'codeberg.org', 'sourcehut.org', 'sr.ht', 'framagit.org', 'bitbucket.org', 'sourceforge.net'}
CODE_LABELS = {'source', 'source code', 'repository', 'repo', 'github', 'gitlab', 'codeberg', 'code', 'open source'}


def own_site_key(entity):
    """The site key of the maker's own website, from the entry's links, or None when no link is one."""
    links = [l for l in (entity.get('links') or []) if isinstance(l, dict) and l.get('url')]
    for link in links:
        if _label(link) in OWN_LABELS:
            return site_key(link['url'])
    for link in links:
        label = _label(link)
        if is_outside_publisher(link['url']):
            continue
        if any(word in label for word in OUTSIDE_LABEL_WORDS):
            continue
        return site_key(link['url'])
    return None


def own_site_keys(entity):
    """Every site that is the maker's own: its website, plus its code account when a link labels one."""
    keys = set()
    main = own_site_key(entity)
    if main:
        keys.add(main)
    for link in entity.get('links') or []:
        if not isinstance(link, dict) or not link.get('url'):
            continue
        host, _ = host_of(link['url'])
        if _label(link) in CODE_LABELS and registrable(host) in CODE_HOSTS:
            key = site_key(link['url'])
            if key and '/' in key:
                keys.add(key)
    return keys


def independence(entity, source_urls):
    """Split cited source URLs into the maker's own site and independent publishers.

    Returns (independent_keys, own_present): the distinct publishers other than the maker, and whether
    any cited source is the maker's own site."""
    own = own_site_keys(entity)
    independent = set()
    own_present = False
    for url in source_urls:
        key = site_key(url)
        if not key:
            continue
        host, _ = host_of(url)
        reg = registrable(host)
        # The maker's account matches by account; the platform itself (a bare key) owns every page on it.
        if key in own or reg in own:
            own_present = True
        else:
            # Counted by registrable domain, so two pages of one publisher (or two accounts on one
            # platform) never count twice: the count can understate, never overstate.
            independent.add(reg)
    return independent, own_present
