// THE SKY'S ASTRONOMY, for an observer on Earth, the Moon, Mars, Mercury, Venus or Pluto.
//
// Written 2026-09-29 when the sky masthead went to every site and Bentley asked for "some cheeky
// ones like moons, planets and the sun". Everything is computed in the reader's browser from the
// clock. The formulas are the standard low-precision ones, chosen so every mark is good to about a
// degree, which is finer than any drawing here:
//   - planets: JPL's Keplerian elements for approximate positions, table 1 (valid 1800 to 2050),
//     E. M. Standish, https://ssd.jpl.nasa.gov/planets/approx_pos.html
//   - the Moon: the largest terms of Meeus's lunar theory (Astronomical Algorithms, chapter 47)
//   - which way each world points: the IAU working group's rotation elements (Archinal and others,
//     2011 and 2018); for the Moon, a frame whose prime meridian faces Earth, which ignores a few
//     degrees of libration
//   - stars: J2000 places, with no precession (about a third of a degree by now)
// Directions are unit vectors in the J2000 equatorial frame; distances in astronomical units.

export const D2R = Math.PI / 180;
const J2000 = 2451545.0;
const wrap360 = (x) => ((x % 360) + 360) % 360;

export const julian = (date) => date.getTime() / 86400000 + 2440587.5;

export function radec(raDeg, decDeg) {
  const a = raDeg * D2R, d = decDeg * D2R;
  return [Math.cos(d) * Math.cos(a), Math.cos(d) * Math.sin(a), Math.sin(d)];
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a) => Math.sqrt(dot(a, a));
const unit = (a) => { const l = len(a); return [a[0] / l, a[1] / l, a[2] / l]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

const EPS = 23.43928 * D2R; // the obliquity of the ecliptic at J2000
const eclipticToEquatorial = ([x, y, z]) => [x, y * Math.cos(EPS) - z * Math.sin(EPS), y * Math.sin(EPS) + z * Math.cos(EPS)];

// a (au), e, I, L, longitude of perihelion, longitude of node (degrees), then each one's rate per
// Julian century. "earth" is the Earth-Moon barycentre, which is Earth to within 4,700 km.
const ELEMENTS = {
  mercury: [0.38709927, 0.20563593, 7.00497902, 252.25032350, 77.45779628, 48.33076593,
    0.00000037, 0.00001906, -0.00594749, 149472.67411175, 0.16047689, -0.12534081],
  venus: [0.72333566, 0.00677672, 3.39467605, 181.97909950, 131.60246718, 76.67984255,
    0.00000390, -0.00004107, -0.00078890, 58517.81538729, 0.00268329, -0.27769418],
  earth: [1.00000261, 0.01671123, -0.00001531, 100.46457166, 102.93768193, 0.0,
    0.00000562, -0.00004392, -0.01294668, 35999.37244981, 0.32327364, 0.0],
  mars: [1.52371034, 0.09339410, 1.84969142, -4.55343205, -23.94362959, 49.55953891,
    0.00001847, 0.00007882, -0.00813131, 19140.30268499, 0.44441088, -0.29257343],
  jupiter: [5.20288700, 0.04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909,
    -0.00011607, -0.00013253, -0.00183714, 3034.74612775, 0.21252668, 0.20469106],
  saturn: [9.53667594, 0.05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448,
    -0.00125060, -0.00050991, 0.00193609, 1222.49362201, -0.41897216, -0.28867794],
  uranus: [19.18916464, 0.04725744, 0.77263783, 313.23810451, 170.95427630, 74.01692503,
    -0.00196176, -0.00004397, -0.00242939, 428.48202785, 0.40805281, 0.04240589],
  neptune: [30.06992276, 0.00859048, 1.77004347, -55.12002969, 44.96476227, 131.78422574,
    0.00026291, 0.00005105, 0.00035372, 218.45945325, -0.32241464, -0.00508664],
  pluto: [39.48211675, 0.24882730, 17.14001206, 238.92903833, 224.06891629, 110.30393684,
    -0.00031596, 0.00005170, 0.00004818, 145.20780515, -0.04062942, -0.01183482],
};

/** Heliocentric position of a planet, J2000 equatorial, in au. */
export function helio(name, jd) {
  const T = (jd - J2000) / 36525;
  const k = ELEMENTS[name];
  const a = k[0] + k[6] * T, e = k[1] + k[7] * T, I = (k[2] + k[8] * T) * D2R;
  const L = k[3] + k[9] * T, peri = k[4] + k[10] * T, node = k[5] + k[11] * T;
  const w = (peri - node) * D2R, O = node * D2R;
  let M = wrap360(L - peri); if (M > 180) M -= 360; M *= D2R;
  let E = M + e * Math.sin(M);
  for (let i = 0; i < 8; i++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
  const xp = a * (Math.cos(E) - e), yp = a * Math.sqrt(1 - e * e) * Math.sin(E);
  const cw = Math.cos(w), sw = Math.sin(w), cO = Math.cos(O), sO = Math.sin(O), cI = Math.cos(I), sI = Math.sin(I);
  return eclipticToEquatorial([
    (cw * cO - sw * sO * cI) * xp + (-sw * cO - cw * sO * cI) * yp,
    (cw * sO + sw * cO * cI) * xp + (-sw * sO + cw * cO * cI) * yp,
    sw * sI * xp + cw * sI * yp,
  ]);
}

/** The Moon seen from Earth's centre: J2000 equatorial, in au. */
export function moonGeo(jd) {
  const T = (jd - J2000) / 36525;
  const Lp = 218.3164477 + 481267.88123421 * T;
  const D = (297.8501921 + 445267.1114034 * T) * D2R;
  const M = (357.5291092 + 35999.0502909 * T) * D2R;
  const Mp = (134.9633964 + 477198.8675055 * T) * D2R;
  const F = (93.2720950 + 483202.0175233 * T) * D2R;
  const lon = Lp + 6.289 * Math.sin(Mp) + 1.274 * Math.sin(2 * D - Mp) + 0.658 * Math.sin(2 * D)
    + 0.214 * Math.sin(2 * Mp) - 0.186 * Math.sin(M) - 0.114 * Math.sin(2 * F)
    - 1.3970 * T; // back from the equinox of date to J2000
  const lat = 5.128 * Math.sin(F) + 0.281 * Math.sin(Mp + F) + 0.278 * Math.sin(Mp - F) + 0.173 * Math.sin(2 * D - F);
  const km = 385001 - 20905 * Math.cos(Mp) - 3699 * Math.cos(2 * D - Mp) - 2956 * Math.cos(2 * D);
  const r = km / 149597870.7, l = lon * D2R, b = lat * D2R;
  return eclipticToEquatorial([r * Math.cos(b) * Math.cos(l), r * Math.cos(b) * Math.sin(l), r * Math.sin(b)]);
}

// Which way each world points: its north pole (right ascension, declination) and the angle of its
// prime meridian, W, from d days and T centuries after J2000. Positive pole and east longitude,
// so a site's longitude is read the way that world's maps print it.
const ROTATION = {
  mercury: (d, T) => [281.0103 - 0.0328 * T, 61.4155 - 0.0049 * T, 329.5988 + 6.1385108 * d],
  venus: (d) => [272.76, 67.16, 160.20 - 1.4813688 * d],
  mars: (d, T) => [317.68143 - 0.1061 * T, 52.88650 - 0.0609 * T, 176.630 + 350.89198226 * d],
  pluto: (d) => [132.993, -6.163, 302.695 + 56.3625225 * d],
};
// How long each world's day is, sunrise to sunrise, in Earth days (the synodic day).
export const SOLAR_DAY = { earth: 1, moon: 29.530589, mercury: 175.9421, venus: 116.75, mars: 1.0274912, pluto: 6.38723 };

// The body-fixed axes as J2000 vectors: [x toward the prime meridian, y toward 90 east, z the pole].
function axes(body, jd, moonFromEarth) {
  const T = (jd - J2000) / 36525;
  if (body === 'moon') {
    const z = radec(269.9949 + 0.0031 * T, 66.5392 + 0.0130 * T);
    const toEarth = unit(moonFromEarth.map((v) => -v));
    const x = unit(sub(toEarth, z.map((v) => v * dot(toEarth, z))));
    return [x, cross(z, x), z];
  }
  const [a, dd, W] = ROTATION[body](jd - J2000, T);
  const z = radec(a, dd);
  const node = radec(a + 90, 0); // where the body's equator crosses the J2000 equator
  const q = cross(z, node);
  const w = W * D2R;
  const x = node.map((v, i) => Math.cos(w) * v + Math.sin(w) * q[i]);
  return [x, cross(z, x), z];
}

/**
 * Everything one observer sees: the sun, Earth or the Moon, the planets and the stars, each as
 * altitude and azimuth in degrees (azimuth from north through east), plus what the caption needs.
 * place: { body, lat, lon } with east longitude; stars: [[name, raHours, decDeg, mag], ...].
 */
export function observe(place, date, stars) {
  const body = place.body || 'earth';
  const jd = julian(date);
  const earth = helio('earth', jd);
  const moon = moonGeo(jd);
  const here = body === 'earth' ? earth : body === 'moon' ? [earth[0] + moon[0], earth[1] + moon[1], earth[2] + moon[2]] : helio(body, jd);

  // The observer's up, east and north as J2000 vectors.
  const lat = place.lat * D2R, lon = place.lon * D2R;
  let X, Y, Z;
  if (body === 'earth') {
    const gmst = wrap360(280.46061837 + 360.98564736629 * (jd - J2000)) * D2R;
    X = [Math.cos(gmst), Math.sin(gmst), 0]; Y = [-Math.sin(gmst), Math.cos(gmst), 0]; Z = [0, 0, 1];
  } else {
    [X, Y, Z] = axes(body, jd, moon);
  }
  const at = (u, v, w) => [u * X[0] + v * Y[0] + w * Z[0], u * X[1] + v * Y[1] + w * Z[1], u * X[2] + v * Y[2] + w * Z[2]];
  const up = at(Math.cos(lat) * Math.cos(lon), Math.cos(lat) * Math.sin(lon), Math.sin(lat));
  const east = at(-Math.sin(lon), Math.cos(lon), 0);
  const north = at(-Math.sin(lat) * Math.cos(lon), -Math.sin(lat) * Math.sin(lon), Math.cos(lat));
  const horizontal = (v) => {
    const u = unit(v);
    return { alt: Math.asin(Math.max(-1, Math.min(1, dot(u, up)))) / D2R, az: wrap360(Math.atan2(dot(u, east), dot(u, north)) / D2R) };
  };

  const toSun = here.map((v) => -v);
  const sun = { ...horizontal(toSun), au: len(here) };
  // Local solar time in that world's own hours: the sun's hour angle, measured west from the
  // meridian around the world's own pole. Noon when it crosses the meridian.
  const s0 = unit(toSun);
  const meridian = unit(sub(up, Z.map((v) => v * dot(up, Z))));
  const s1 = sub(s0, Z.map((v) => v * dot(s0, Z)));
  sun.hourAngle = Math.atan2(-dot(s1, east), dot(s1, meridian)) / D2R;
  sun.solarHours = wrap360(180 + sun.hourAngle) / 15;

  const out = { body, sun, planets: [], stars: [] };

  // The Moon, from Earth; Earth, from anywhere else.
  if (body === 'earth') {
    // Lit fraction from the moon's elongation from the sun, as seen from here.
    const elong = Math.acos(dot(unit(moon), unit(toSun)));
    out.moon = { ...horizontal(moon), lit: (1 - Math.cos(elong)) / 2 };
  } else {
    const toEarth = sub(earth, here);
    const e = horizontal(toEarth);
    // Earth's phase from here: the angle at Earth between the sun and the observer.
    const i = Math.acos(dot(unit(earth.map((v) => -v)), unit(sub(here, earth))));
    out.earth = { ...e, lit: (1 + Math.cos(i)) / 2, au: len(toEarth) };
  }

  // Planets, with a rough brightness from distance alone: H + 5 log10(r * delta).
  const H = { mercury: -0.6, venus: -4.4, earth: -3.9, mars: -1.5, jupiter: -9.4, saturn: -8.9 };
  for (const name of Object.keys(H)) {
    if (name === body || name === 'earth') continue;
    const p = helio(name, jd);
    const v = sub(p, here);
    out.planets.push({ name: name[0].toUpperCase() + name.slice(1), ...horizontal(v), mag: H[name] + 5 * Math.log10(len(p) * len(v)) });
  }

  for (const s of stars) out.stars.push({ name: s[0], mag: s[3], ...horizontal(radec(s[1] * 15, s[2])) });
  return out;
}
