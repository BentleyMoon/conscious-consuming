// READING WHAT A PERSON TYPES INTO THE SKY'S PLACE BOX. Written 2026-09-29, when Bentley asked for "a
// better system of detecting inputs so that many places can be selected, some cheeky ones like
// moons, planets and the sun".
//
// It understands, in this order:
//   - worlds and places on them: "the moon", "mars", "Jezero crater", "mars 5S 137E"; and polite
//     refusals for the ones nobody can stand on ("the sun", "jupiter")
//   - a few named spots on Earth worth seeing the sky from (Mauna Kea, Point Nemo, Null Island)
//   - coordinates written almost any way: 47.6, -122.3 / 47.6N 122.3W / 47°36'22"N 122°19'55"W /
//     a Google Maps, OpenStreetMap or geo: link / a plus code
//   - a place name, with or without its state, province or country: "Portland, Maine", "paris
//     texas", "Koln", "Bombay", "San Jose Costa Rica", a time zone like "Europe/Berlin", a country
//     ("Japan" is its capital), a region ("Oregon" is its biggest city); misspellings within a letter
//     or two
// The place list is GeoNames (CC BY 4.0), loaded only when someone opens the box. Nothing leaves the
// page: every lookup happens here.

const SPECIAL = { 'ł': 'l', 'Ł': 'l', 'ø': 'o', 'Ø': 'o', 'æ': 'ae', 'Æ': 'ae', 'ß': 'ss', 'đ': 'd', 'Đ': 'd', 'ı': 'i', 'œ': 'oe', 'Œ': 'oe', 'þ': 'th', 'ð': 'd' };
export const fold = (x) => String(x).replace(/[łŁøØæÆßđĐıœŒþð]/g, (c) => SPECIAL[c]).normalize('NFD').replace(/[̀-ͯ]/g, '')
  .toLowerCase().replace(/[’'`.]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

// ---------------------------------------------------------------------------------------------
// OTHER WORLDS. Sites are planetocentric latitude and east longitude, rounded; the caption says
// "about" for all of them.
export const WORLDS = {
  moon: { name: 'the Moon', home: 'Tranquility Base', sites: [
    ['Tranquility Base', 0.67, 23.47, 'where Apollo 11 landed', ['apollo 11', 'sea of tranquility', 'mare tranquillitatis', 'tranquility']],
    ['Shackleton crater', -89.9, 0, 'at the south pole, where the sun only ever skims the horizon', ['lunar south pole', 'moon south pole']],
    ['Tycho crater', -43.3, -11.2, 'the bright rayed crater', ['tycho']],
    ['Copernicus crater', 9.6, -20.1, '', ['copernicus']],
    ['Von Kármán crater', -45.4, 177.6, 'on the far side, where Chang’e 4 landed and Earth never rises', ['von karman', 'far side', 'dark side', 'dark side of the moon', 'change 4']],
  ] },
  mars: { name: 'Mars', home: 'Jezero crater', sites: [
    ['Jezero crater', 18.44, 77.45, 'where Perseverance is', ['jezero', 'perseverance']],
    ['Gale crater', -5.4, 137.8, 'where Curiosity is', ['gale', 'curiosity']],
    ['Olympus Mons', 18.65, 226.2, 'the tallest volcano in the solar system', ['olympus']],
    ['Hellas Planitia', -42.4, 70.5, '', ['hellas']],
  ] },
  mercury: { name: 'Mercury', home: 'Caloris Planitia', sites: [
    ['Caloris Planitia', 30.5, 170.2, '', ['caloris']],
  ] },
  venus: { name: 'Venus', home: 'Maxwell Montes', sites: [
    ['Maxwell Montes', 65.2, 3.3, '', ['maxwell']],
  ] },
  pluto: { name: 'Pluto', home: 'Sputnik Planitia', sites: [
    ['Sputnik Planitia', 20, 175, 'the heart', ['sputnik', 'the heart', 'tombaugh regio']],
  ] },
};
const WORLD_WORDS = {
  moon: ['moon', 'the moon', 'luna', 'lunar', 'selene', 'moonbase', 'moon base'],
  mars: ['mars', 'the red planet', 'red planet', 'barsoom'],
  mercury: ['mercury'],
  venus: ['venus'],
  pluto: ['pluto', 'planet pluto'],
};
// The ones nobody can stand on, answered instead of drawn.
export const REFUSALS = [
  [['sun', 'the sun', 'sol', 'helios'], 'No. The sun’s visible surface is about 5,500 °C and there is nothing to stand on. Try the Moon.'],
  [['jupiter'], 'Jupiter has no ground: you would sink through thousands of kilometres of cloud. Try Mars.'],
  [['saturn'], 'Saturn would float in a big enough bathtub, and you still couldn’t stand on it. Try the Moon.'],
  [['uranus'], 'Uranus has no surface to stand on, and it rolls around the sun on its side anyway. Try Pluto.'],
  [['neptune'], 'Neptune has no surface, and winds over 2,000 km/h. Try Pluto, which holds still.'],
  [['earth', 'the earth', 'planet earth', 'the world', 'terra'], 'You’re on it. Type a town, a city, or coordinates.'],
  [['iss', 'the iss', 'space station', 'international space station'], 'It moves at about 28,000 km/h. Pick somewhere that holds still.'],
  [['europa', 'io', 'ganymede', 'callisto', 'titan', 'enceladus', 'triton', 'phobos', 'deimos', 'charon'], 'Not that moon yet. The Moon, Mars, Mercury, Venus and Pluto are open.'],
  [['space', 'outer space', 'the void', 'heaven', 'the sky'], 'Somewhere with a horizon, please. Try the Moon.'],
];

// ---------------------------------------------------------------------------------------------
// NAMED SPOTS ON EARTH worth seeing the sky from. [name, lat, lon, time zone, words, note]
export const LANDMARKS = [
  ['the North Pole', 90, 0, 'UTC', ['north pole'], 'where every direction is south'],
  ['the South Pole', -90, 0, 'Pacific/Auckland', ['south pole', 'amundsen scott'], 'where every direction is north'],
  ['Null Island', 0, 0, 'UTC', ['null island', '0 0'], 'the point in the Gulf of Guinea where map data with no coordinates ends up'],
  ['Point Nemo', -48.88, -123.39, 'Pacific/Pitcairn', ['point nemo', 'nemo', 'oceanic pole of inaccessibility'], 'the spot in the ocean farthest from any land'],
  ['Mount Everest', 27.99, 86.93, 'Asia/Kathmandu', ['everest', 'mt everest', 'sagarmatha', 'chomolungma'], ''],
  ['Mauna Kea', 19.82, -155.47, 'Pacific/Honolulu', ['mauna kea', 'maunakea'], 'where the big telescopes are'],
  ['the Atacama', -23.03, -67.75, 'America/Santiago', ['atacama', 'alma', 'chajnantor'], 'the driest desert, and some of the darkest skies'],
  ['Greenwich', 51.48, 0, 'Europe/London', ['greenwich', 'royal observatory', 'prime meridian'], 'where longitude starts'],
  ['Stonehenge', 51.18, -1.83, 'Europe/London', ['stonehenge'], ''],
  ['the Pyramids of Giza', 29.98, 31.13, 'Africa/Cairo', ['giza', 'pyramids', 'great pyramid'], ''],
  ['Chichén Itzá', 20.68, -88.57, 'America/Merida', ['chichen itza'], ''],
  ['Machu Picchu', -13.16, -72.55, 'America/Lima', ['machu picchu'], ''],
  ['Uluru', -25.34, 131.04, 'Australia/Darwin', ['uluru', 'ayers rock'], ''],
  ['Louisa, Virginia', 38.02, -78.0, 'America/New_York', ['twin oaks', 'louisa', 'louisa virginia'], ''],
  ['McMurdo Station', -77.85, 166.67, 'Antarctica/McMurdo', ['mcmurdo', 'mcmurdo station'], ''],
];

// Nicknames GeoNames does not carry as names.
const NICKNAMES = { nyc: 'New York City', la: 'Los Angeles', sf: 'San Francisco', dc: 'Washington', philly: 'Philadelphia', vegas: 'Las Vegas', 'hk': 'Hong Kong', 'kl': 'Kuala Lumpur', cdmx: 'Mexico City', 'st pete': 'Saint Petersburg' };
const NICK_REGION = { dc: 'US.DC', philly: 'US.PA', vegas: 'US.NV', la: 'US.CA', sf: 'US.CA', nyc: 'US.NY' };

const COUNTRY_ALIASES = {
  usa: 'US', us: 'US', america: 'US', 'united states of america': 'US', 'the us': 'US', 'the usa': 'US', 'the states': 'US',
  uk: 'GB', britain: 'GB', 'great britain': 'GB', 'the uk': 'GB', 'united kingdom': 'GB',
  holland: 'NL', 'the netherlands': 'NL', 'czech republic': 'CZ', korea: 'KR', 'south korea': 'KR', 'north korea': 'KP',
  russia: 'RU', uae: 'AE', emirates: 'AE', drc: 'CD', 'cote divoire': 'CI', 'ivory coast': 'CI', burma: 'MM', persia: 'IR',
  'the philippines': 'PH', turkiye: 'TR', 'east timor': 'TL', eswatini: 'SZ', swaziland: 'SZ', vatican: 'VA',
};
// Postal abbreviations where GeoNames numbers the regions.
const REGION_ABBR = {
  CA: { AB: '01', BC: '02', MB: '03', NB: '04', NL: '05', NS: '07', ON: '08', PE: '09', PEI: '09', QC: '10', PQ: '10', SK: '11', YT: '12', NT: '13', NU: '14' },
  AU: { ACT: '01', NSW: '02', NT: '03', QLD: '04', SA: '05', TAS: '06', VIC: '07', WA: '08' },
};

// ---------------------------------------------------------------------------------------------
// COORDINATES, however they arrive.
const inRange = (lat, lon) => Math.abs(lat) <= 90 && Math.abs(lon) <= 180;

function fromLink(s) {
  const pats = [
    /@(-?\d{1,3}(?:\.\d+)?),\s*(-?\d{1,3}(?:\.\d+)?)/, // google maps /@lat,lon,zoom
    /[?&](?:q|ll|query|center|destination|daddr|mlat)=(-?\d{1,3}(?:\.\d+)?)(?:,|%2C|&mlon=)\s*(-?\d{1,3}(?:\.\d+)?)/i,
    /#map=\d+(?:\.\d+)?\/(-?\d{1,3}(?:\.\d+)?)\/(-?\d{1,3}(?:\.\d+)?)/, // openstreetmap
    /^geo:(-?\d{1,3}(?:\.\d+)?),(-?\d{1,3}(?:\.\d+)?)/i,
  ];
  for (const p of pats) {
    const m = s.match(p);
    if (m && inRange(+m[1], +m[2])) return { lat: +m[1], lon: +m[2] };
  }
  return null;
}

// Plus codes (Open Location Code). Full codes decode on their own; short ones need a nearby place.
const OLC = '23456789CFGHJMPQRVWX';
function olcDecode(code) {
  const c = code.toUpperCase().replace('+', '').replace(/0+$/, '');
  let lat = -90, lon = -180, res = 20;
  for (let i = 0; i < Math.min(c.length, 10); i += 2) {
    lat += OLC.indexOf(c[i]) * res;
    lon += OLC.indexOf(c[i + 1]) * res;
    if (i + 2 < Math.min(c.length, 10)) res /= 20;
  }
  return { lat: lat + res / 2, lon: lon + res / 2 };
}
function olcEncode(lat, lon) {
  let la = Math.min(89.99999, Math.max(-90, lat)) + 90, lo = ((lon + 180) % 360 + 360) % 360, out = '', res = 20;
  for (let i = 0; i < 5; i++) {
    const a = Math.floor(la / res), b = Math.floor(lo / res);
    out += OLC[a] + OLC[b]; la -= a * res; lo -= b * res; res /= 20;
    if (i === 3) out += '+';
  }
  return out;
}
export function plusCode(text, near) {
  const s = text.trim().toUpperCase();
  const full = s.match(/^([23456789CFGHJMPQRVWX]{8}\+[23456789CFGHJMPQRVWX]{2,3})\b/);
  if (full) return olcDecode(full[1]);
  const short = s.match(/^([23456789CFGHJMPQRVWX]{4,6}\+[23456789CFGHJMPQRVWX]{2,3})\b/);
  if (short && near) {
    // The short code leaves out the first pairs; borrow them from the place named after it, then
    // pick whichever of the neighbouring cells lies nearest that place.
    const missing = 8 - short[1].indexOf('+');
    const res = Math.pow(20, 2 - missing / 2);
    const p = olcDecode(olcEncode(near.lat, near.lon).slice(0, missing) + short[1]);
    if (p.lat - near.lat > res / 2) p.lat -= res; else if (near.lat - p.lat > res / 2) p.lat += res;
    if (p.lon - near.lon > res / 2) p.lon -= res; else if (near.lon - p.lon > res / 2) p.lon += res;
    return p;
  }
  return null;
}

/** Coordinates written as decimals or degrees, minutes and seconds, with or without N/S/E/W. */
export function parseCoordinates(text) {
  const link = fromLink(text.trim());
  if (link) return { ...link, note: '' };
  let s = ' ' + text.toLowerCase()
    .replace(/[′’‘`]/g, "'").replace(/[″“”]|''/g, '"').replace(/[º˚]/g, '°')
    .replace(/\b(degrees?|deg)\b/g, '°').replace(/\b(north)\b/g, 'n').replace(/\b(south)\b/g, 's')
    .replace(/\b(east)\b/g, 'e').replace(/\b(west)\b/g, 'w').replace(/\blat(itude)?\b|\blon(g|gitude)?\b|[:=]/g, ' ') + ' ';
  // A decimal comma, as in "47,6 -122,3", only when there are exactly two such numbers.
  if (/^\s*-?\d+,\d+\s*[;\s]\s*-?\d+,\d+\s*$/.test(s)) s = s.replace(/(\d),(\d)/g, '$1.$2');
  if (/[a-df-mo-rt-vx-z]/.test(s.replace(/\b[nsew]\b/g, ''))) return null; // other letters: not coordinates
  const letters = s.match(/[nsew](?![a-z])/g) || [];
  const groupOf = (part) => (part.match(/-?\d+(?:\.\d+)?/g) || []).map(Number);
  const value = (nums) => {
    if (!nums.length || nums.length > 3) return NaN;
    const [d, m = 0, sec = 0] = nums;
    return Math.sign(d || 1) * (Math.abs(d) + m / 60 + sec / 3600);
  };
  let parts;
  if (letters.length === 2) {
    // Split at the letters, whether they come before each number ("N47 W122") or after it.
    const prefix = /^\s*[nsew](?![a-z])/.test(s);
    const pieces = s.split(/([nsew])(?![a-z])/).filter((x) => x !== undefined);
    parts = [];
    let cur = '';
    let letter = null;
    for (const p of pieces) {
      if (/^[nsew]$/.test(p)) {
        if (prefix) { if (letter !== null || cur.trim()) parts.push([letter, cur]); letter = p; cur = ''; }
        else { parts.push([p, cur]); cur = ''; }
      } else cur += p;
    }
    if (prefix) parts.push([letter, cur]);
    parts = parts.filter(([, c]) => /\d/.test(c)).map(([l, c]) => {
      let v = Math.abs(value(groupOf(c.replace(/[,;/]/g, ' '))));
      if (l === 's' || l === 'w') v = -v;
      return { l, v };
    });
    if (parts.length !== 2 || parts.some((p) => !isFinite(p.v))) return null;
    let [a, b] = parts;
    if ('ew'.includes(a.l) && 'ns'.includes(b.l)) [a, b] = [b, a];
    if (!'ns'.includes(a.l) || !'ew'.includes(b.l)) return null;
    return inRange(a.v, b.v) ? { lat: a.v, lon: b.v, note: '' } : null;
  }
  if (letters.length) return null;
  // No letters: split on a comma, semicolon or slash if there is one, otherwise share the numbers.
  const split = s.split(/[,;/]/).filter((x) => /\d/.test(x));
  let nums;
  if (split.length === 2) nums = [groupOf(split[0]), groupOf(split[1])];
  else {
    const all = groupOf(s);
    if (all.length === 2 || all.length === 4 || all.length === 6) nums = [all.slice(0, all.length / 2), all.slice(all.length / 2)];
    else return null;
  }
  let lat = value(nums[0]), lon = value(nums[1]);
  if (!isFinite(lat) || !isFinite(lon)) return null;
  if (Math.abs(lat) > 90 && Math.abs(lon) <= 90) return { lat: lon, lon: lat, note: 'Read as longitude, then latitude.' };
  return inRange(lat, lon) ? { lat, lon, note: '' } : null;
}
export const coordName = (lat, lon) =>
  `${Math.abs(lat).toFixed(2)}°${lat >= 0 ? 'N' : 'S'}, ${Math.abs(lon).toFixed(2)}°${lon >= 0 ? 'E' : 'W'}`;

// ---------------------------------------------------------------------------------------------
// THE PLACE LIST. Loaded in two parts; each call to addRows adds a part to the index.
export function createGazetteer() {
  const g = { tz: [], countries: {}, regions: {}, entries: [], byKey: new Map(), keys: [], sorted: true, countryByName: new Map(), regionByName: new Map() };
  const put = (key, entry, alt) => {
    if (!key) return;
    let list = g.byKey.get(key);
    if (!list) { list = []; g.byKey.set(key, list); g.keys.push(key); }
    list.push({ entry, alt });
  };
  g.addTables = (m) => {
    g.tz = m.tz; g.countries = m.countries; g.regions = m.regions;
    for (const [cc, [name]] of Object.entries(m.countries)) { g.countryByName.set(fold(name), cc); g.countryByName.set(cc.toLowerCase(), cc); }
    for (const [alias, cc] of Object.entries(COUNTRY_ALIASES)) g.countryByName.set(alias, cc);
    for (const [code, name] of Object.entries(m.regions)) {
      const k = fold(name);
      if (!g.regionByName.has(k)) g.regionByName.set(k, []);
      g.regionByName.get(k).push(code);
    }
  };
  g.addRows = (text) => {
    for (const line of text.split('\n')) {
      const [name, other, lat, lon, cc, a1, pop, tzi] = line.split('|');
      const e = { name, lat: lat / 100, lon: lon / 100, cc, a1, pop: +pop, tz: g.tz[+tzi] };
      g.entries.push(e);
      put(fold(name), e, false);
      if (other) for (const o of other.split(';')) put(fold(o), e, true);
    }
    g.sorted = false;
  };
  return g;
}

export function describePlace(g, e) {
  const region = g.regions[`${e.cc}.${e.a1}`];
  const country = g.countries[e.cc] ? g.countries[e.cc][0] : e.cc;
  const bits = [e.name];
  if (region && fold(region) !== fold(e.name)) bits.push(region);
  bits.push(country);
  return bits.join(', ');
}

// Does a qualifier ("maine", "tx", "france", "uk") fit this place?
function fits(g, e, q) {
  if (!q) return true;
  const cc = g.countryByName.get(q);
  if (cc && cc === e.cc) return true;
  const region = g.regions[`${e.cc}.${e.a1}`];
  if (region && fold(region) === q) return true;
  if (e.cc === 'US' && q.length === 2 && q === e.a1.toLowerCase()) return true;
  const abbr = REGION_ABBR[e.cc];
  if (abbr && abbr[q.toUpperCase()] === e.a1) return true;
  if (e.cc === 'GB' && ['england', 'scotland', 'wales', 'northern ireland'].includes(q)) return region && fold(region) === q;
  return false;
}
const isQualifier = (g, q) => g.countryByName.has(q) || g.regionByName.has(q)
  || (q.length === 2 && /^[a-z]{2}$/.test(q)) || Object.values(REGION_ABBR).some((m) => m[q.toUpperCase()]);

const best = (list) => list.slice().sort((a, b) => (a.alt - b.alt) || (b.entry.pop - a.entry.pop))[0];

// Edits between two names, counting a swapped pair of letters as one; stops early past max.
function editDistance(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev2 = null, prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let low = i;
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (prev2 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) cur[j] = Math.min(cur[j], prev2[j - 2] + 1);
      low = Math.min(low, cur[j]);
    }
    if (low > max) return max + 1;
    prev2 = prev; prev = cur;
  }
  return prev[b.length];
}

function exact(g, name, q) {
  const list = g.byKey.get(name);
  if (!list) return null;
  const ok = list.filter((x) => fits(g, x.entry, q));
  return ok.length ? best(ok) : null;
}

/** Up to n suggestions for what has been typed so far, biggest places first. */
export function suggest(g, text, n = 6, keep = () => true) {
  const q = fold(text);
  if (q.length < 2) return [];
  if (!g.sorted) { g.keys.sort(); g.sorted = true; }
  const out = new Map();
  let lo = 0, hi = g.keys.length;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (g.keys[mid] < q) lo = mid + 1; else hi = mid; }
  const found = [];
  for (let i = lo; i < g.keys.length && g.keys[i].startsWith(q) && found.length < 400; i++) {
    for (const x of g.byKey.get(g.keys[i])) found.push(x);
  }
  found.sort((a, b) => (a.alt - b.alt) || (b.entry.pop - a.entry.pop));
  for (const x of found) {
    if (!keep(x.entry)) continue;
    if (!out.has(x.entry)) out.set(x.entry, describePlace(g, x.entry));
    if (out.size >= n) break;
  }
  return [...out.entries()].map(([entry, label]) => ({ entry, label }));
}

/**
 * Read one typed line. Returns { place } to show, { refuse: message } for a world nobody can stand
 * on, or { miss: message }. A place is { name, lat, lon, tz, body, note }.
 */
export function read(g, text, context = {}) {
  const raw = String(text || '').trim();
  const q = fold(raw);
  if (!q) return { miss: '' };

  // Home, near you, anywhere.
  if (['home', 'reset', 'back'].includes(q) && context.home) return { place: context.home };
  if (['here', 'near me', 'nearby', 'my location', 'where i am', 'near you'].includes(q)) {
    const near = context.near && context.near();
    return near ? { place: near } : { miss: 'This page cannot tell where you are, and does not ask. Type your town instead.' };
  }
  if (['random', 'anywhere', 'surprise me', 'somewhere', 'wherever'].includes(q) && g.entries.length) {
    const big = g.entries.filter((e) => e.pop >= 100);
    return { place: toPlace(g, big[Math.floor(Math.random() * big.length)], 'Picked at random.') };
  }

  // Worlds.
  for (const [lines, message] of REFUSALS) if (lines.includes(q)) return { refuse: message };
  const onWorld = readWorld(raw, q);
  if (onWorld) return onWorld;

  for (const [name, lat, lon, tz, words, note] of LANDMARKS) {
    if (words.includes(q) || fold(name) === q || fold(name.replace(/^the /i, '')) === q) return { place: { name, lat, lon, tz, body: 'earth', note } };
  }

  // Coordinates and links.
  const shortCode = raw.match(/^\s*([23456789CFGHJMPQRVWX]{4,6}\+[23456789CFGHJMPQRVWX]{2,3})[\s,]+(.+)$/i);
  if (shortCode && g.entries.length) {
    const near = read(g, shortCode[2], context).place;
    const p = near && near.body === 'earth' && plusCode(shortCode[1], near);
    if (p) return { place: { name: `${shortCode[1].toUpperCase()} near ${near.name}`, lat: p.lat, lon: p.lon, tz: near.tz, body: 'earth', note: '' } };
  }
  const pc = plusCode(raw, null);
  if (pc) return { place: { name: coordName(pc.lat, pc.lon), lat: pc.lat, lon: pc.lon, tz: null, body: 'earth', note: '' } };
  const c = parseCoordinates(raw);
  if (c) return { place: { name: coordName(c.lat, c.lon), lat: c.lat, lon: c.lon, tz: null, body: 'earth', note: c.note } };

  // A time zone name.
  if (/^[a-z]+\/[a-z_\/-]+$/i.test(raw) && g.entries.length) {
    const inZone = g.entries.filter((e) => e.tz && e.tz.toLowerCase() === raw.toLowerCase());
    if (inZone.length) {
      const e = inZone.reduce((a, b) => (b.pop > a.pop ? b : a));
      return { place: toPlace(g, e, `The biggest city in ${raw}.`) };
    }
  }
  if (!g.entries.length) return { miss: 'The list of places is still loading. Try again in a moment.' };

  // A place name, with a qualifier after a comma or at the end.
  const attempts = [];
  const comma = raw.split(',');
  if (comma.length > 1) attempts.push([fold(comma[0]), fold(comma.slice(1).join(' '))]);
  attempts.push([q, '']);
  const words = q.split(' ');
  for (let k = 1; k <= 3 && k < words.length; k++) {
    const tail = words.slice(-k).join(' ');
    if (isQualifier(g, tail)) attempts.push([words.slice(0, -k).join(' '), tail]);
  }
  for (const [name0, qual] of attempts) {
    const name = NICKNAMES[name0] ? fold(NICKNAMES[name0]) : name0.replace(/^st /, 'saint ').replace(/^mt /, 'mount ').replace(/^ft /, 'fort ');
    if (NICK_REGION[name0]) {
      const e = (g.byKey.get(name) || []).map((x) => x.entry).find((x) => `${x.cc}.${x.a1}` === NICK_REGION[name0]);
      if (e) return { place: toPlace(g, e, '') };
    }
    // "St Louis" is both "Saint Louis" and "St. Louis": try both and keep the bigger place.
    const hits = [exact(g, name, qual), name !== name0 ? exact(g, name0, qual) : null].filter(Boolean);
    const hit = hits.sort((a, b) => b.entry.pop - a.entry.pop)[0];
    // A small town that shares its name with a state or country gives way to it ("Oregon").
    if (hit && !qual && hit.entry.pop < 50 && (g.regionByName.has(q) || g.countryByName.has(q))) continue;
    if (hit) return { place: toPlace(g, hit.entry, '') };
  }
  // A country on its own is its capital; a state or province is its biggest city.
  const cc = g.countryByName.get(q);
  if (cc && g.countries[cc]) {
    const capital = g.countries[cc][1];
    const e = capital && (g.byKey.get(fold(capital)) || []).map((x) => x.entry).find((x) => x.cc === cc);
    if (e) return { place: toPlace(g, e, `${g.countries[cc][0]}: its capital.`) };
  }
  const regionCodes = g.regionByName.get(q);
  if (regionCodes) {
    const inRegion = g.entries.filter((e) => regionCodes.includes(`${e.cc}.${e.a1}`));
    if (inRegion.length) {
      const e = inRegion.reduce((a, b) => (b.pop > a.pop ? b : a));
      return { place: toPlace(g, e, `${g.regions[regionCodes[0]]}: its biggest city.`) };
    }
  }
  // The start of a name, then a near miss.
  const [first] = suggest(g, attempts[0][0] || q, 1, (e) => fits(g, e, attempts[0][1]));
  if (first && (attempts[0][0] || q).length >= 3) return { place: toPlace(g, first.entry, '') };
  const target = attempts[0][0] || q;
  if (target.length >= 4) {
    const max = target.length >= 8 ? 2 : 1;
    let found = null, foundD = max + 1;
    for (const key of g.keys) {
      if (key[0] !== target[0] || Math.abs(key.length - target.length) > max) continue;
      const d = editDistance(key, target, max);
      if (d < foundD || (d === foundD && found && best(g.byKey.get(key)).entry.pop > found.entry.pop)) { foundD = d; found = best(g.byKey.get(key)); }
    }
    if (found && foundD <= max) return { place: toPlace(g, found.entry, `The closest name to “${raw}”.`) };
  }
  return { miss: `Couldn’t find “${raw}”. Try a nearby town, a country, or coordinates like 35.7, 139.7.` };
}

// In a caption: "Portland, Oregon" in the countries that name their states, "Paris, France" elsewhere.
const BY_REGION = new Set(['US', 'CA', 'AU']);
export function toPlace(g, e, note) {
  const region = g.regions[`${e.cc}.${e.a1}`];
  const country = g.countries[e.cc] ? g.countries[e.cc][0] : e.cc;
  const second = BY_REGION.has(e.cc) && region && fold(region) !== fold(e.name) ? region : country;
  return { name: `${e.name}, ${second}`, lat: e.lat, lon: e.lon, tz: e.tz, body: 'earth', note: note || '' };
}

// "mars", "the moon", "Jezero crater", "mars 5S 137E", "moon -45, 177".
function readWorld(raw, q) {
  for (const [body, info] of Object.entries(WORLDS)) {
    for (const [name, lat, lon, note, words] of info.sites) {
      if (fold(name) === q || words.includes(q) || `${fold(name)} ${body}` === q || `${fold(name)} on ${body}` === q) {
        return { place: { name, lat, lon, tz: null, body, note } };
      }
    }
    const lead = WORLD_WORDS[body].find((w) => q === w || q.startsWith(w + ' '));
    if (!lead) continue;
    const rest = raw.replace(new RegExp('^\\s*(the\\s+)?' + lead.replace(/^the /, '').replace(/ /g, '\\s+') + '[\\s,:]*', 'i'), '');
    if (!rest.trim()) {
      const [name, lat, lon, note] = info.sites[0];
      return { place: { name, lat, lon, tz: null, body, note } };
    }
    const c = parseCoordinates(rest);
    if (c) return { place: { name: `${coordName(c.lat, c.lon)} on ${info.name}`, lat: c.lat, lon: c.lon, tz: null, body, note: '' } };
    const site = info.sites.find(([name, , , , words]) => fold(name) === fold(rest) || words.includes(fold(rest)));
    if (site) return { place: { name: site[0], lat: site[1], lon: site[2], tz: null, body, note: site[3] } };
    return { miss: `Nowhere called “${rest.trim()}” on ${info.name} that this knows. Try ${info.sites.map((s) => s[0]).join(', ')}, or coordinates.` };
  }
  return null;
}
