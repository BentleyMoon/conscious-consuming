// THE SKY MASTHEAD, for every site in the family. Draws the real sky behind any element marked
// data-sky-mast, from the clock, for Seattle by default or wherever the reader picks: any town on
// Earth, coordinates, or a spot on the Moon, Mars, Mercury, Venus or Pluto. It marks the element
// data-skyfield="day" or "night" by how bright the drawn sky actually is, and the family tokens
// (tokens.css) turn its text dark or light to match, which is how a page goes dark at night.
//
// Began 2026-09-28 as the Institute front page's own script (public/js/sky.js); moved here
// 2026-09-29 when Bentley asked for more places, other worlds, and the sky on every site.
//
// Markup it reads, inside the element with data-sky-mast:
//   <canvas data-sky-canvas>            where the sky is drawn (SkyField.astro renders it)
//   <p data-sky-receipt>                the caption: what is drawn, computed from what
// Optional: data-sky-anchor="0.55" puts the facing direction that far across a wide screen, and a
// visible descendant with data-sky-horizon="0.28" puts the horizon that far down that element (a drawn
// landscape whose ground line is not the foot of the masthead).
// Nothing leaves the page. The reader's choice of place is kept in this browser only.

import { observe, SOLAR_DAY } from './astro.js';
import { createGazetteer, read, suggest, toPlace, WORLDS, LANDMARKS, fold } from './places.js';
import { ZONES } from './zones.js';

const HOME = { name: 'Seattle', lat: 47.61, lon: -122.33, tz: 'America/Los_Angeles', body: 'earth' };
// THE SKY OPENS WHERE THE READER IS (2026-10-13). Seattle told every reader where Bentley lived; he
// travels. The browser knows its own time zone without asking where anyone is, so the first view is the
// biggest place in that zone (zones.js, built by scripts/build-sky-zones.mjs). Seattle stays only as the
// fallback for a browser that will not say its zone.
function zoneHome() {
  let tz;
  try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch (e) { return null; }
  const z = tz && ZONES[tz];
  return z ? { name: z[0], lat: z[1], lon: z[2], tz, body: 'earth', zone: true } : null;
}
const START = zoneHome() || HOME;
const KEY = 'fi-sky-place';

// Bright stars, J2000: name, right ascension (hours), declination (degrees), visual magnitude.
const STARS = [
  ['Sirius', 6.7525, -16.716, -1.46], ['Arcturus', 14.2612, 19.182, -0.05], ['Vega', 18.6156, 38.784, 0.03],
  ['Capella', 5.2782, 45.998, 0.08], ['Rigel', 5.2423, -8.202, 0.13], ['Procyon', 7.655, 5.225, 0.34],
  ['Betelgeuse', 5.9195, 7.407, 0.42], ['Altair', 19.8464, 8.868, 0.76], ['Aldebaran', 4.5987, 16.509, 0.86],
  ['Antares', 16.4901, -26.432, 0.96], ['Spica', 13.4199, -11.161, 0.97], ['Pollux', 7.7553, 28.026, 1.14],
  ['Fomalhaut', 22.9608, -29.622, 1.16], ['Deneb', 20.6905, 45.28, 1.25], ['Regulus', 10.1395, 11.967, 1.35],
  ['Castor', 7.5767, 31.888, 1.58], ['Shaula', 17.5601, -37.104, 1.62], ['Bellatrix', 5.4189, 6.35, 1.64],
  ['Elnath', 5.4382, 28.608, 1.65], ['Alnilam', 5.6036, -1.202, 1.69], ['Alnitak', 5.6793, -1.943, 1.77],
  ['Alioth', 12.9005, 55.96, 1.76], ['Dubhe', 11.0621, 61.751, 1.79], ['Mirfak', 3.4054, 49.861, 1.79],
  ['Kaus Australis', 18.4029, -34.385, 1.85], ['Alkaid', 13.7923, 49.313, 1.86], ['Polaris', 2.5303, 89.264, 1.98],
  ['Alphard', 9.4598, -8.659, 1.98], ['Hamal', 2.1195, 23.463, 2.0], ['Nunki', 18.9211, -26.297, 2.05],
  ['Alpheratz', 0.1398, 29.091, 2.06], ['Rasalhague', 17.5822, 12.56, 2.08], ['Kochab', 14.8451, 74.156, 2.08],
  ['Saiph', 5.7959, -9.67, 2.09], ['Algol', 3.1361, 40.956, 2.1], ['Denebola', 11.8177, 14.572, 2.14],
  ['Mizar', 13.3988, 54.925, 2.23], ['Sadr', 20.3705, 40.257, 2.23], ['Eltanin', 17.9434, 51.489, 2.23],
  ['Mintaka', 5.5334, -0.299, 2.23], ['Schedar', 0.6751, 56.537, 2.24], ['Caph', 0.1529, 59.15, 2.28],
  ['Merak', 11.0307, 56.382, 2.37], ['Scheat', 23.0629, 28.083, 2.42], ['Phecda', 11.8972, 53.695, 2.44],
  ['Navi', 0.9451, 60.717, 2.47], ['Markab', 23.0793, 15.205, 2.49], ['Ruchbah', 1.4303, 60.235, 2.68],
  ['Algenib', 0.2206, 15.184, 2.83], ['Albireo', 19.512, 27.96, 3.08], ['Megrez', 12.2571, 57.033, 3.31],
  ['Segin', 1.9066, 63.67, 3.37], ['Diphda', 0.7265, -17.987, 2.04], ['Enif', 21.7364, 9.875, 2.39],
  ['Sadalsuud', 21.526, -5.571, 2.87], ['Sadalmelik', 22.0964, -0.32, 2.95], ['Deneb Algedi', 21.784, -16.127, 2.87],
  ['Ankaa', 0.4381, -42.306, 2.4], ['Menkar', 3.038, 4.09, 2.54], ['Almach', 2.065, 42.33, 2.1],
  ['Mirach', 1.1622, 35.621, 2.05], ['Alphecca', 15.5781, 26.715, 2.22], ['Izar', 14.7498, 27.074, 2.37],
  ['Zubenelgenubi', 14.848, -16.042, 2.75], ['Dschubba', 16.0056, -22.622, 2.29], ['Sabik', 17.173, -15.725, 2.43],
  ['Unukalhai', 15.7378, 6.426, 2.63], ['Acrux', 12.4433, -63.099, 0.77], ['Mimosa', 12.7953, -59.689, 1.25],
  ['Gacrux', 12.5194, -57.113, 1.64], ['Imai', 12.2524, -58.749, 2.79], ['Rigil Kentaurus', 14.6601, -60.834, -0.27],
  ['Hadar', 14.0637, -60.373, 0.61], ['Canopus', 6.3992, -52.696, -0.74], ['Achernar', 1.6286, -57.237, 0.46],
];
// Figures a reader might know, drawn faintly between stars that are both above the horizon.
const FIGURES = [
  ['Dubhe', 'Merak'], ['Merak', 'Phecda'], ['Phecda', 'Megrez'], ['Megrez', 'Dubhe'], ['Megrez', 'Alioth'],
  ['Alioth', 'Mizar'], ['Mizar', 'Alkaid'],
  ['Betelgeuse', 'Bellatrix'], ['Bellatrix', 'Mintaka'], ['Betelgeuse', 'Alnitak'], ['Mintaka', 'Alnilam'],
  ['Alnilam', 'Alnitak'], ['Alnitak', 'Saiph'], ['Mintaka', 'Rigel'],
  ['Caph', 'Schedar'], ['Schedar', 'Navi'], ['Navi', 'Ruchbah'], ['Ruchbah', 'Segin'],
  ['Deneb', 'Sadr'], ['Sadr', 'Albireo'],
  ['Alpheratz', 'Scheat'], ['Scheat', 'Markab'], ['Markab', 'Algenib'], ['Algenib', 'Alpheratz'],
  ['Alpheratz', 'Mirach'], ['Mirach', 'Almach'],
  ['Acrux', 'Gacrux'], ['Mimosa', 'Imai'],
];

// Each world's sky, keyed to the sun's altitude in degrees: [altitude, top, horizon]. Earth's blue,
// Mars's butterscotch day and blue sunset, and black skies where there is no air to scatter light.
const SKIES = {
  earth: [[-90, [5, 7, 26], [13, 17, 48]], [-18, [5, 7, 26], [13, 17, 48]], [-12, [7, 10, 34], [24, 34, 89]],
    [-6, [12, 18, 54], [44, 58, 122]], [-2, [26, 36, 88], [96, 90, 150]], [2, [58, 94, 168], [196, 170, 170]],
    [8, [120, 164, 226], [214, 226, 242]], [90, [157, 191, 238], [227, 237, 248]]],
  mars: [[-90, [8, 7, 12], [16, 12, 16]], [-16, [8, 7, 12], [16, 12, 16]], [-8, [18, 16, 26], [40, 34, 44]],
    [-2, [40, 40, 60], [96, 80, 76]], [3, [120, 94, 76], [176, 136, 104]], [15, [158, 118, 88], [204, 160, 120]],
    [90, [172, 128, 94], [212, 170, 130]]],
  venus: [[-90, [22, 10, 4], [36, 16, 6]], [-10, [22, 10, 4], [36, 16, 6]], [0, [70, 36, 12], [110, 56, 20]],
    [20, [128, 72, 28], [178, 108, 44]], [90, [150, 90, 36], [196, 128, 56]]],
  airless: [[-90, [3, 3, 7], [8, 8, 14]], [90, [3, 3, 7], [8, 8, 14]]],
};
const GROUND = { earth: null, moon: [96, 96, 100], mars: [98, 50, 32], mercury: [70, 66, 62], venus: [70, 42, 24], pluto: [150, 132, 116] };
const GLOW = { earth: [240, 150, 90], mars: [120, 160, 225] };
const SUN_R = { earth: 11, moon: 11, mars: 8 };
const WORDS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];

const wrap360 = (x) => ((x % 360) + 360) % 360;
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const rgb = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a == null ? 1 : a})`;
const worldName = (body) => (WORLDS[body] ? WORLDS[body].name : 'Earth');

function skyColours(body, h) {
  const keys = SKIES[body] || SKIES.airless;
  for (let i = 1; i < keys.length; i++) {
    if (h <= keys[i][0]) {
      const a = keys[i - 1], b = keys[i], t = (h - a[0]) / (b[0] - a[0]);
      const mix = (p, q) => p.map((v, k) => Math.round(v + (q[k] - v) * t));
      return { top: mix(a[1], b[1]), hor: mix(a[2], b[2]) };
    }
  }
  const last = keys[keys.length - 1];
  return { top: last[1], hor: last[2] };
}

// Days until the sun sets (or rises) on a slow-turning world, from its hour angle; the equator's
// answer, good enough for "about".
function untilTurn(place, sun) {
  const day = SOLAR_DAY[place.body];
  if (!day || day < 3 || Math.abs(place.lat) > 70) return '';
  const H = wrap360(sun.hourAngle);
  const up = sun.alt > 0;
  const deg = up ? (H < 180 ? 90 - H : 450 - H) : (H < 270 ? 270 - H : 630 - H);
  const days = Math.round((wrap360(deg) / 360) * day);
  if (days < 1) return up ? ', setting within a day' : ', rising within a day';
  return `, ${up ? 'setting' : 'rising'} in about ${days} Earth day${days === 1 ? '' : 's'}`;
}

function clock(now, tz) {
  try {
    return {
      t: new Intl.DateTimeFormat('en-US', { timeZone: tz || undefined, hour: 'numeric', minute: '2-digit' }).format(now).toLowerCase() + (tz ? '' : ' your time'),
      d: new Intl.DateTimeFormat('en-GB', { timeZone: tz || undefined, day: 'numeric', month: 'long' }).format(now),
    };
  } catch (e) {
    return { t: new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' }).format(now).toLowerCase() + ' your time',
      d: new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long' }).format(now) };
  }
}
const alt = (x, what) => (x.alt >= 0 ? `${what} ${Math.round(x.alt)}° up` : `${what} ${Math.round(-x.alt)}° below the horizon`);
const listing = (names) => names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;

export function placeLabel(place) {
  if (place.body === 'earth') return place.zone ? `Sky over ${place.name}, in your time zone` : `Sky over ${place.name}`;
  return `Sky from ${place.name}${place.name.includes(worldName(place.body)) ? '' : `, ${worldName(place.body)}`}`;
}

export function describe(place, now, o, facing) {
  const { t, d } = clock(now, place.body === 'earth' ? place.tz : null);
  const way = WORDS[Math.round(wrap360(facing) / 45) % 8];
  // Bentley, 2026-10-05: the caption was a paragraph. Where the sky is goes in the label (placeLabel);
  // this is the short line that opens under it.
  const head = `${t}, looking ${way}. `;
  const sun = o.sun;
  if (place.body === 'earth') {
    const moon = `moon ${Math.round(o.moon.lit * 100)}% lit and ${o.moon.alt >= 0 ? Math.round(o.moon.alt) + '° up' : 'below the horizon'}`;
    const seen = o.planets.filter((p) => p.alt > 2 && p.vis > 0.35).map((p) => p.name);
    return `${head}${alt(sun, 'Sun')}, ${moon}${seen.length ? `, ${listing(seen)} up` : ''}.`;
  }
  const e = o.earth;
  if (place.body === 'moon') {
    const earth = e.alt >= 0 ? `Earth ${Math.round(e.alt)}° up and ${Math.round(e.lit * 100)}% lit, where it always hangs from here` : 'Earth never rises here';
    return `${head}${alt(sun, 'Sun')} in a black sky${untilTurn(place, sun)}, ${earth}. Roughly, to a few degrees.`;
  }
  if (place.body === 'mars') {
    const h = Math.floor(sun.solarHours), m = Math.floor((sun.solarHours - h) * 60);
    const dark = sun.alt < -6;
    const earth = e.alt > 0 ? `Earth ${Math.round(e.alt)}° up${dark ? ', a bright blue star' : ', lost in the daylight'}` : 'Earth below the horizon';
    return `${head}${alt(sun, 'Sun')}, local solar time ${h}:${String(m).padStart(2, '0')}, ${earth}. Phobos and Deimos not drawn.`;
  }
  if (place.body === 'mercury') {
    const wide = (1 / sun.au).toFixed(1);
    return `${head}${alt(sun, 'Sun')}${sun.alt > 0 ? `, ${wide} times as wide as it looks from Earth,` : ''} in a black sky${untilTurn(place, sun)}.`;
  }
  if (place.body === 'venus') {
    const lit = sun.alt > 0
      ? `The sun is ${Math.round(sun.alt)}° up${untilTurn(place, sun)}, behind cloud so thick it is only a brightening. Nothing else shows`
      : `The sun is ${Math.round(-sun.alt)}° below the horizon${untilTurn(place, sun)}, and it is dark and very hot`;
    return `${t}: about 465 °C, and 92 times Earth’s air pressure. ${lit}.`;
  }
  if (place.body === 'pluto') {
    const moons = Math.round(Math.pow(10, 0.4 * (-12.74 - (-26.74 + 5 * Math.log10(sun.au)))) / 10) * 10;
    return `${head}${alt(sun, 'Sun')}, a star about ${moons} times brighter than a full moon, in a black sky${untilTurn(place, sun)}.`;
  }
  return `${head}${alt(sun, 'Sun')}.`;
}

// ---------------------------------------------------------------------------------------------
class Sky {
  constructor(mast) {
    this.mast = mast;
    this.canvas = mast.querySelector('[data-sky-canvas]') || mast.querySelector('canvas');
    this.receipt = mast.querySelector('[data-sky-receipt]');
    this.anchor = parseFloat(mast.getAttribute('data-sky-anchor')) || 0.5;
    this.here = START;
    try {
      const kept = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (kept && isFinite(kept.lat) && isFinite(kept.lon)) this.here = { body: 'earth', ...kept };
    } catch (e) { /* storage refused: stay in the reader's time zone */ }
    this.g = createGazetteer();
    this.loading = null;
    this.picker();
    this.draw();
    this.timer = setInterval(() => this.draw(), 60000);
    let pending = 0;
    window.addEventListener('resize', () => { cancelAnimationFrame(pending); pending = requestAnimationFrame(() => this.draw()); });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) clearInterval(this.timer);
      else { this.draw(); this.timer = setInterval(() => this.draw(), 60000); }
    });
  }

  facing(o) {
    if (this.here.body === 'venus') return o.sun.alt > 0 ? o.sun.az : this.here.lat >= 0 ? 180 : 0;
    if (o.sun.alt > 0) return o.sun.az;
    const other = o.moon || o.earth;
    if (other && other.alt > 3) return other.az;
    return this.here.lat >= 0 ? 180 : 0;
  }

  draw() {
    const now = new Date();
    const here = this.here;
    const o = observe(here, now, STARS);
    const facing = this.facing(o);
    const sunAlt = o.sun.alt;
    const body = here.body;
    const airless = !SKIES[body];

    // How visible each star and planet is: after dusk on worlds with air, always where there is none.
    const visible = (mag, a) => {
      let v;
      if (body === 'venus') return 0;
      if (airless) v = clamp((3.2 - mag) / 3, 0, 1) * (sunAlt > 0 ? 0.55 : 1);
      else v = clamp((-sunAlt - 5 + (2 - mag) * 1.8) / 9, 0, 1);
      return v * clamp(a / 8, 0.25, 1);
    };
    o.planets.forEach((p) => { p.vis = p.alt > 0 ? visible(p.mag, p.alt) : 0; });

    // The caption first: it is true whether or not there is room to draw.
    if (this.receipt) this.receipt.textContent = describe(here, now, o, facing);
    if (this.label) this.setLabel();
    const canvas = this.canvas;
    if (!canvas || !canvas.getContext) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = this.mast.clientWidth, H = this.mast.clientHeight;
    if (!W || !H) return;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    const c = canvas.getContext('2d');
    c.setTransform(dpr, 0, 0, dpr, 0, 0);

    let horizon = H - 26;
    const ground = [...this.mast.querySelectorAll('[data-sky-horizon]')].find((el) => el.getBoundingClientRect().height > 0);
    if (ground) {
      const r = ground.getBoundingClientRect();
      horizon = r.top - this.mast.getBoundingClientRect().top + r.height * (parseFloat(ground.getAttribute('data-sky-horizon')) || 0);
    }
    const ppd = horizon / 80; // pixels per degree, the same across and up
    const anchor = W >= 920 ? W * this.anchor : W / 2;
    const proj = (a, az) => ({ x: anchor + (wrap360(az - facing + 180) - 180) * ppd, y: horizon - a * ppd });

    const col = skyColours(airless ? 'airless' : body, sunAlt);
    const grad = c.createLinearGradient(0, 0, 0, horizon);
    grad.addColorStop(0, rgb(col.top)); grad.addColorStop(1, rgb(col.hor));
    c.fillStyle = grad; c.fillRect(0, 0, W, horizon);

    // Twilight: warm on Earth, blue on Mars, where the sun is, above or just below the horizon.
    const glow = GLOW[body];
    if (glow && sunAlt > -18 && sunAlt < 12) {
      const sp = proj(Math.max(sunAlt, 0), o.sun.az);
      const warmth = sunAlt < -6 ? (sunAlt + 18) / 12 * 0.25 : sunAlt < 2 ? 0.25 + (sunAlt + 6) / 8 * 0.45 : 0.7 - (sunAlt - 2) / 10 * 0.7;
      const g = c.createRadialGradient(sp.x, horizon, 0, sp.x, horizon, W * (body === 'mars' ? 0.3 : 0.45));
      g.addColorStop(0, rgb(glow, clamp(warmth, 0, 0.7))); g.addColorStop(1, rgb(glow, 0));
      c.fillStyle = g; c.fillRect(0, 0, W, horizon);
    }
    // On Venus the sun is only a brightening in the cloud.
    if (body === 'venus' && sunAlt > -4) {
      const sp = proj(Math.max(sunAlt, 0), o.sun.az);
      const g = c.createRadialGradient(sp.x, sp.y, 0, sp.x, sp.y, W * 0.5);
      g.addColorStop(0, 'rgba(255,200,120,0.35)'); g.addColorStop(1, 'rgba(255,200,120,0)');
      c.fillStyle = g; c.fillRect(0, 0, W, horizon);
    }

    // Stars, and the figures between them.
    const seen = {};
    for (const s of o.stars) {
      if (s.alt <= 0) continue;
      const vis = visible(s.mag, s.alt);
      if (vis <= 0.02) continue;
      const p = proj(s.alt, s.az);
      if (p.x < -10 || p.x > W + 10) continue;
      seen[s.name] = { ...p, vis };
    }
    c.lineWidth = 1;
    for (const [a0, b0] of FIGURES) {
      const a = seen[a0], b = seen[b0];
      if (!a || !b) continue;
      c.strokeStyle = `rgba(210,214,240,${0.16 * Math.min(a.vis, b.vis)})`;
      c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke();
    }
    for (const s of o.stars) {
      const p = seen[s.name];
      if (!p) continue;
      c.fillStyle = `rgba(246,242,228,${p.vis})`;
      c.beginPath(); c.arc(p.x, p.y, Math.max(0.7, 2.4 - 0.5 * s.mag), 0, 2 * Math.PI); c.fill();
    }

    // Planets, named, and Earth when it is a planet in someone else's sky.
    c.font = '12px system-ui, sans-serif';
    const dot = (x, name, tint, r0) => {
      if (x.alt <= 0 || x.vis <= 0.05) return;
      const p = proj(x.alt, x.az);
      if (p.x < -20 || p.x > W + 20) return;
      c.fillStyle = rgb(tint, x.vis);
      c.beginPath(); c.arc(p.x, p.y, r0, 0, 2 * Math.PI); c.fill();
      c.fillStyle = `rgba(226,230,246,${0.75 * x.vis})`;
      c.fillText(name, p.x + r0 + 5, p.y + 4);
    };
    for (const p of o.planets) dot(p, p.name, [252, 240, 214], clamp(2.6 - 0.35 * p.mag, 1.4, 4));
    if (o.earth && body !== 'moon') {
      o.earth.vis = visible(-3.9 + 5 * Math.log10(o.earth.au), o.earth.alt);
      dot(o.earth, 'Earth', [170, 205, 255], 3.2);
    }

    // The Moon from Earth, and Earth from the Moon: a disc lit on the sunward side.
    const disc = (x, R, lit, dark) => {
      const m = proj(x.alt, x.az);
      const sv = proj(o.sun.alt, o.sun.az);
      c.save(); c.translate(m.x, m.y); c.rotate(Math.atan2(sv.y - m.y, sv.x - m.x));
      c.fillStyle = dark;
      c.beginPath(); c.arc(0, 0, R, 0, 2 * Math.PI); c.fill();
      const tx = R * Math.abs(1 - 2 * x.lit);
      c.fillStyle = lit;
      c.beginPath();
      c.arc(0, 0, R, -Math.PI / 2, Math.PI / 2, false); // the limb on the sunward side
      c.ellipse(0, 0, tx, R, 0, Math.PI / 2, -Math.PI / 2, x.lit < 0.5);
      c.fill();
      c.restore();
    };
    if (o.moon && o.moon.alt > -1) disc(o.moon, 9, 'rgba(244,238,220,0.96)', 'rgba(30,34,70,0.55)');
    if (body === 'moon' && o.earth.alt > -2) disc(o.earth, 30, 'rgba(190,214,250,0.97)', 'rgba(16,22,44,0.9)');

    // The sun, when it is up (on Venus it has already been drawn as a brightening).
    if (sunAlt > -1 && body !== 'venus') {
      const s0 = proj(sunAlt, o.sun.az);
      const R = body === 'mercury' ? Math.round(11 / o.sun.au * 0.9) : body === 'pluto' ? 2.5 : SUN_R[body] || 11;
      const reach = airless ? R * 3.5 + 10 : 70;
      const halo = c.createRadialGradient(s0.x, s0.y, 0, s0.x, s0.y, reach);
      halo.addColorStop(0, 'rgba(255,240,205,0.9)');
      halo.addColorStop(airless ? 0.35 : 0.18, 'rgba(255,224,170,0.45)');
      halo.addColorStop(1, 'rgba(255,224,170,0)');
      c.fillStyle = halo; c.beginPath(); c.arc(s0.x, s0.y, reach, 0, 2 * Math.PI); c.fill();
      c.fillStyle = 'rgba(255,248,230,1)';
      c.beginPath(); c.arc(s0.x, s0.y, R, 0, 2 * Math.PI); c.fill();
    }

    // Which ink reads over it: judged from how bright the drawn sky actually is, not the clock.
    const lum = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    const L = 0.2126 * lum(col.top[0]) + 0.7152 * lum(col.top[1]) + 0.0722 * lum(col.top[2]);
    const day = L > 0.18;

    // The ground: dark on Earth, the world's own colour elsewhere, dimmer at night.
    const tone = GROUND[body];
    const earth = c.createLinearGradient(0, horizon, 0, H);
    if (!tone) {
      earth.addColorStop(0, day ? 'rgba(70,82,120,0.55)' : 'rgba(4,5,18,0.85)');
      earth.addColorStop(1, day ? 'rgba(70,82,120,0.8)' : 'rgba(4,5,18,1)');
    } else {
      const k = sunAlt > 0 ? 1 : 0.35;
      const t = tone.map((v) => Math.round(v * k));
      earth.addColorStop(0, rgb(t, 0.9)); earth.addColorStop(1, rgb(t.map((v) => Math.round(v * 0.6)), 1));
    }
    c.fillStyle = earth; c.fillRect(0, horizon, W, H - horizon);

    this.mast.setAttribute('data-skyfield', day ? 'day' : 'night');
    this.mast.setAttribute('data-sky-world', body);
  }

  choose(place, note) {
    this.here = place;
    try { localStorage.setItem(KEY, JSON.stringify(place)); } catch (e) { /* not kept */ }
    this.draw();
    if (this.msg) this.msg.textContent = note != null ? note : (place.note ? `${place.name}: ${place.note}.` : '');
  }

  // The places load when the reader first opens the box: the big cities first, the rest after.
  load() {
    if (this.loading) return this.loading;
    this.loading = import('./places-major.js').then((m) => {
      this.g.addTables(m); this.g.addRows(m.rows);
      this.addNear();
      return import('./places-minor.js');
    }).then((m) => { this.g.addRows(m.rows); }).catch(() => { this.loading = null; });
    return this.loading;
  }

  near() {
    let tz;
    try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch (e) { return null; }
    if (!tz || !this.g.entries.length) return null;
    const inZone = this.g.entries.filter((e) => e.tz === tz);
    if (!inZone.length) return null;
    return toPlace(this.g, inZone.reduce((a, b) => (b.pop > a.pop ? b : a)), 'The biggest place in your time zone. This page cannot see where you are, and does not ask.');
  }

  addNear() {
    const n = this.near();
    if (n && this.quick && fold(n.name.split(',')[0]) !== fold(START.name)) {
      this.quick.insertBefore(this.quickLink(`Near you: ${n.name.split(',')[0]}`, n), this.quick.firstChild);
    }
  }

  quickLink(text, place) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'sky-link'; b.textContent = text;
    b.addEventListener('click', () => this.choose(place));
    return b;
  }

  picker() {
    const receipt = this.receipt;
    const host = receipt && receipt.parentNode;
    if (!host) return;
    const uid = 'sky-' + Math.random().toString(36).slice(2, 8);
    const el = (tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text) x.textContent = text; return x; };

    const box = el('div', 'sky-place');
    const toggle = el('button', 'sky-link', 'See the sky somewhere else');
    toggle.type = 'button';
    toggle.setAttribute('aria-expanded', 'false');
    const form = el('form', 'sky-form');
    form.hidden = true;
    form.setAttribute('role', 'search');
    const label = el('label', null, 'A town, a country, coordinates, or another world');
    label.htmlFor = uid;
    const combo = el('div', 'sky-combo');
    const input = el('input');
    input.id = uid; input.type = 'text'; input.autocomplete = 'off'; input.spellcheck = false;
    input.placeholder = 'Tokyo, 35.7 139.7, or the Moon';
    input.setAttribute('role', 'combobox');
    input.setAttribute('aria-autocomplete', 'list');
    input.setAttribute('aria-expanded', 'false');
    input.setAttribute('aria-controls', uid + '-list');
    const list = el('div', 'sky-options');
    list.id = uid + '-list';
    list.setAttribute('role', 'listbox');
    list.hidden = true;
    combo.append(input, list);
    const go = el('button', 'sky-go', 'Show');
    go.type = 'submit';
    this.quick = el('div', 'sky-quick');
    this.quick.append(
      this.quickLink(`Back to ${START.name}`, START),
      this.quickLink('The Moon', { name: 'Tranquility Base', lat: 0.67, lon: 23.47, tz: null, body: 'moon', note: 'where Apollo 11 landed' }),
      this.quickLink('Mars', { name: 'Jezero crater', lat: 18.44, lon: 77.45, tz: null, body: 'mars', note: 'where Perseverance is' }),
    );
    this.msg = el('div', 'sky-msg');
    this.msg.setAttribute('aria-live', 'polite');
    const credit = el('div', 'sky-credit');
    credit.append('Places from ');
    const a = el('a', null, 'GeoNames');
    a.href = 'https://www.geonames.org/';
    credit.append(a, ', CC BY 4.0. Worked out in this page; nothing is sent.');

    // The options under the box: special places first, then towns, biggest first.
    let options = [], active = -1;
    const specials = (text) => {
      const q = fold(text);
      if (q.length < 2) return [];
      const out = [];
      for (const [body, info] of Object.entries(WORLDS)) {
        const [site, lat, lon, note] = info.sites[0];
        if (fold(info.name).replace(/^the /, '').startsWith(q) || fold(info.name).startsWith(q)) out.push({ label: `${info.name}, from ${site}`, place: { name: site, lat, lon, tz: null, body, note } });
        for (const [name, la, lo, nt] of info.sites) if (fold(name).startsWith(q) && name !== site) out.push({ label: `${name}, ${info.name}`, place: { name, lat: la, lon: lo, tz: null, body, note: nt } });
      }
      for (const [name, la, lo, tz, words, note] of LANDMARKS) {
        if (fold(name).replace(/^the /, '').startsWith(q) || words.some((w) => w.startsWith(q))) out.push({ label: name[0].toUpperCase() + name.slice(1), place: { name, lat: la, lon: lo, tz, body: 'earth', note } });
      }
      return out.slice(0, 3);
    };
    const close = () => { list.hidden = true; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); active = -1; };
    const mark = (i) => {
      active = i;
      [...list.children].forEach((o, k) => o.setAttribute('aria-selected', String(k === i)));
      if (i >= 0) input.setAttribute('aria-activedescendant', list.children[i].id); else input.removeAttribute('aria-activedescendant');
    };
    const render = () => {
      const text = input.value;
      options = [...specials(text), ...suggest(this.g, text, 6).map((s) => ({ label: s.label, place: toPlace(this.g, s.entry, '') }))].slice(0, 7);
      list.replaceChildren(...options.map((opt, i) => {
        const o = el('div', 'sky-option', opt.label);
        o.id = `${uid}-o${i}`;
        o.setAttribute('role', 'option');
        o.setAttribute('aria-selected', 'false');
        o.addEventListener('mousedown', (ev) => { ev.preventDefault(); pick(i); });
        return o;
      }));
      const open = options.length > 0;
      list.hidden = !open;
      input.setAttribute('aria-expanded', String(open));
      active = -1;
    };
    const pick = (i) => { const opt = options[i]; close(); input.value = ''; this.choose(opt.place); };

    input.addEventListener('input', () => { this.load().then(() => { if (document.activeElement === input) render(); }); render(); });
    input.addEventListener('keydown', (ev) => {
      if (ev.key === 'ArrowDown' && options.length) { ev.preventDefault(); if (list.hidden) render(); mark((active + 1) % options.length); }
      else if (ev.key === 'ArrowUp' && options.length) { ev.preventDefault(); mark(active <= 0 ? options.length - 1 : active - 1); }
      else if (ev.key === 'Escape') { if (!list.hidden) { ev.preventDefault(); close(); } }
      else if (ev.key === 'Enter' && active >= 0) { ev.preventDefault(); pick(active); }
    });
    input.addEventListener('blur', () => setTimeout(close, 120));
    form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      close();
      const answer = () => read(this.g, input.value, { home: HOME, near: () => this.near() });
      let r = answer();
      const finish = (res) => {
        if (res.place) { this.choose(res.place, res.place.note ? (res.place.note.endsWith('.') ? res.place.note : `${res.place.name}: ${res.place.note}.`) : ''); input.value = ''; }
        else this.msg.textContent = res.refuse || res.miss;
      };
      if (r.miss && !this.g.entries.length) { this.msg.textContent = 'Loading the list of places…'; this.load().then(() => finish(answer())); }
      else finish(r);
    });
    toggle.addEventListener('click', () => {
      const open = form.hidden;
      form.hidden = !open;
      toggle.setAttribute('aria-expanded', String(open));
      if (open) { input.focus(); this.load(); }
    });

    form.append(label, combo, go, this.quick, this.msg, credit);
    box.append(toggle, form);
    toggle.textContent = 'Another place';

    // Bentley, 2026-10-05: the caption only appears when asked for. A small label sits at the side of
    // the masthead; pointing at it (or focusing it) opens the caption and the place box, and a tap
    // pins it open on a phone, where there is nothing to point with. The masthead's own text no
    // longer carries a paragraph about the sky.
    const tag = el('div', 'sky-tag');
    const panel = el('div', 'sky-tag__panel');
    panel.id = uid + '-panel';
    this.label = el('button', 'sky-tag__label');
    this.setLabel = () => {
      // "Sky" alone on a phone; the place's name joins it where there is room.
      const where = el('span', 'sky-tag__where', placeLabel(this.here).slice(3));
      this.label.replaceChildren('Sky', where);
    };
    this.setLabel();
    this.label.type = 'button';
    this.label.setAttribute('aria-expanded', 'false');
    this.label.setAttribute('aria-controls', panel.id);
    receipt.classList.add('sky-tag__line');
    panel.append(receipt, box);
    tag.append(this.label, panel);
    this.mast.append(tag);
    const pin = (open) => { tag.toggleAttribute('data-open', open); this.label.setAttribute('aria-expanded', String(open)); };
    this.label.addEventListener('click', () => pin(!tag.hasAttribute('data-open')));
    toggle.addEventListener('click', () => pin(true));
    document.addEventListener('click', (e) => { if (!tag.contains(e.target)) { pin(false); form.hidden = true; toggle.setAttribute('aria-expanded', 'false'); } });
    tag.addEventListener('keydown', (e) => { if (e.key === 'Escape') { pin(false); this.label.focus(); } });
    if (host !== this.mast && !host.textContent.trim()) host.remove();
  }
}

export function mountSky() {
  for (const mast of document.querySelectorAll('[data-sky-mast]')) {
    if (!mast.__sky) mast.__sky = new Sky(mast);
  }
}
