/* The map on Home: every decision on the map, one square each, by need, and the names behind them.

   VERSION THIRTEEN, 2026-10-29. Bentley: "give the wheel back to the page, and we need a redesign on
   that widget." Versions six to twelve drew the catalogue on a canvas and took the mouse wheel to
   walk its rungs (needs, areas, kinds, decisions, evidence). A reader who meant to scroll the page
   was walked down the ontology instead, and below the first rung the cells carried no names. The
   rewrite keeps what those versions were right about and drops the canvas:

   - COLOUR IS THE NEED. The eight hues and the light that keeps a lit mark at 3:1 on its ground
     (NEED_COLORS, PLATE_LIGHT, checked by research/contrast_audit.js) are unchanged.
   - THE WHOLE GROUND, NOT ONLY WHAT IS BUILT. Every one of the map's decisions is a square: lit
     when it is compared, an outline when it is named and open, hatched when it is held, faint when
     it is out of scope. Within each area the lit squares come first, so an area reads as its own
     coverage bar. This is the honest-coverage idea of versions eight to twelve, at a glance.
   - THE MEASURES CROSS THE TREE. The filter row (LENSES) lights the compared decisions that carry
     a measure, as before, and every count is computed from the data at mount.

   What changed is the interaction, to the pattern a reader already knows: an overview, then the
   details on demand (Shneiderman 1996). The eight need cards are buttons; choosing one lists that
   need's decisions by name below, grouped by area and field, each compared one a link with its
   number of options. There is no wheel handler, no canvas and no hover-only state, so the page
   scrolls, a keyboard reaches everything in reading order, and a screen reader hears names
   instead of a canvas (WCAG 2.1.1, 1.3.1; NN/g on scrolljacking). The map's data is fetched only
   when the map mounts, never in the boot payload. */

(function (global) {
  'use strict';
  var CC = global.CC = global.CC || {};

  var NEED_COLORS = {
    nourish: '#6b8f3d', move: '#2f9e83', connect: '#2f7fa6', protect: '#5560b0',
    learn: '#8455a8', care: '#b05c72', 'give-and-act': '#c06544', 'keep-a-home': '#a87a2f'
  };
  /* The light: a compared decision is its need's hue moved a quarter of the way toward the ink on
     paper (toward white on the dark theme); the ground under the squares is the background moved
     slightly toward the hue. bandLit is the run behind a label. Contrast-checked on every build. */
  var PLATE_LIGHT = { lit: 0.25, ground: [0.08, 0.1], bandLit: [0.3, 0.42] };

  /* The filter layers. Groups of criteria keys the catalogue actually measures, in the reader's
     words. Membership is computed per decision at mount from its own criteria list, so a new
     category joins the right lenses by carrying the right measures and an empty lens drops itself. */
  var LENSES = [
    { id: 'climate', label: 'Climate & nature', keys: ['environment', 'palm_oil', 'forest', 'rainforest_alliance', 'packaging'] },
    { id: 'animals', label: 'Animals', keys: ['cruelty_free', 'vegan'] },
    { id: 'health', label: 'Health', keys: ['nutrition_grade', 'low_sugar', 'processing', 'protein', 'organic', 'health', 'wellbeing'] },
    { id: 'people', label: 'People & labour', keys: ['ethics', 'fair_trade', 'labor', 'artist_pay', 'respect', 'nonprofit'] },
    { id: 'privacy', label: 'Privacy & openness', keys: ['privacy', 'openness', 'transparency', 'security', 'independence'] },
    { id: 'wallet', label: 'Your wallet', keys: ['economical', 'fees', 'price'] },
    /* 'permanence' joined on 2026-08-13: a streaming catalogue that quietly loses the film you paid
       for fails the same value as a phone that cannot be repaired. */
    { id: 'lasts', label: 'Built to last', keys: ['longevity', 'durability', 'repairability', 'permanence'] }
  ];

  var STATE_ORDER = { built: 0, open: 1, held: 2, refused: 3 };
  var STATE_WORD = { built: 'compared', open: 'named, not compared yet', held: 'held', refused: 'out of scope' };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function plural(n, word) { return n + ' ' + word + (n === 1 ? '' : 's'); }
  function sentence(t) { t = String(t || '').toLowerCase(); return t.charAt(0).toUpperCase() + t.slice(1); }

  function hexRgb(hex) {
    var m = /^#?([0-9a-f]{6})$/i.exec(String(hex || '').trim());
    if (!m) return null;
    var n = parseInt(m[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function cssRgb(css) {
    var hex = hexRgb(css);
    if (hex) return hex;
    var m = String(css || '').match(/(\d+(?:\.\d+)?)/g);
    return m && m.length >= 3 ? [+m[0], +m[1], +m[2]] : [247, 243, 234];
  }
  function mix(a, b, t) { return a.map(function (v, i) { return Math.round(v * (1 - t) + b[i] * t); }); }
  function rgb(c) { return 'rgb(' + c.join(',') + ')'; }
  function lum(c) {
    var v = c.map(function (x) { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); });
    return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
  }

  /* The lit and ground colours for each need in the theme now showing. */
  function palette() {
    var cs = getComputedStyle(document.documentElement);
    var bg = cssRgb(cs.getPropertyValue('--bg').trim() || '#F7F3EA');
    var ink = cssRgb(cs.getPropertyValue('--ink').trim() || '#16170f');
    var dark = lum(bg) < 0.2, ti = dark ? 1 : 0, out = {};
    Object.keys(NEED_COLORS).forEach(function (need) {
      var hue = hexRgb(NEED_COLORS[need]);
      out[need] = {
        hue: rgb(hue),
        lit: rgb(mix(hue, dark ? [255, 255, 255] : ink, PLATE_LIGHT.lit)),
        ground: rgb(mix(bg, hue, PLATE_LIGHT.ground[ti])),
        band: rgb(mix(mix(bg, hue, PLATE_LIGHT.ground[ti]), hue, PLATE_LIGHT.bandLit[ti]))
      };
    });
    return out;
  }

  /* need -> area (the map's realms) -> field -> decisions, in the map's own order. */
  function buildWorld(map, catalog, ontology) {
    var byCid = {};
    (catalog || []).forEach(function (c) { byCid[c.id] = c; });
    var needs = ((ontology && ontology.needs) || []).map(function (n) {
      return { id: n.id, label: sentence(n.label || n.id), reads: n.reads || '', areas: [], cells: [] };
    });
    var needById = {};
    needs.forEach(function (n) { needById[n.id] = n; });
    (map.realms || []).forEach(function (realm) {
      var need = needById[realm.need];
      if (!need) return;
      var area = { id: realm.id, label: realm.label, fields: [], cells: [] };
      (realm.fields || []).forEach(function (field) {
        var f = { id: field.id, label: field.label, cells: [] };
        (field.families || []).forEach(function (family) {
          (family.decisions || []).forEach(function (decision) {
            var live = decision.state === 'built' && decision.cid ? byCid[decision.cid] : null;
            var keys = live ? (live.criteria || []).map(function (c) { return c.key; }) : [];
            var lenses = {};
            LENSES.forEach(function (l) { lenses[l.id] = keys.some(function (k) { return l.keys.indexOf(k) >= 0; }); });
            var cell = {
              id: decision.id, label: decision.label, state: decision.state, need: need.id,
              // Only a compared decision is a link; open, held and refused ground is named, not routed.
              route: live ? '#decide/' + encodeURIComponent(decision.cid) : null,
              count: live ? Number(live.n) || 0 : 0, lenses: lenses
            };
            f.cells.push(cell);
          });
        });
        f.cells.sort(function (a, b) { return STATE_ORDER[a.state] - STATE_ORDER[b.state] || a.label.localeCompare(b.label); });
        area.fields.push(f);
        area.cells = area.cells.concat(f.cells);
      });
      area.cells = area.cells.slice().sort(function (a, b) { return STATE_ORDER[a.state] - STATE_ORDER[b.state]; });
      need.areas.push(area);
      need.cells = need.cells.concat(area.cells);
    });
    return needs.filter(function (n) { return n.cells.length; });
  }

  function countOf(cells, state) {
    var n = 0;
    for (var i = 0; i < cells.length; i++) if (cells[i].state === state) n++;
    return n;
  }

  function squareClass(cell, lens) {
    var c = 'atl-sq atl-' + (cell.state in STATE_ORDER ? cell.state : 'open');
    if (lens && cell.state === 'built' && !cell.lenses[lens]) c += ' atl-dim';
    return c;
  }

  function cardHTML(need, chosen, lens) {
    var built = countOf(need.cells, 'built');
    var squares = need.areas.map(function (area) {
      return '<span class="atl-area" title="' + esc(area.label) + ': ' + countOf(area.cells, 'built') + ' of ' + area.cells.length + ' compared">' +
        area.cells.map(function (cell) {
          return '<i class="' + squareClass(cell, lens) + '" title="' + esc(cell.label) + ', ' + STATE_WORD[cell.state] + '"></i>';
        }).join('') + '</span>';
    }).join('');
    return '<button type="button" class="atl-card need-' + esc(need.id) + '" data-need="' + esc(need.id) + '" aria-pressed="' + (chosen ? 'true' : 'false') +
      '" aria-controls="atl-panel"><span class="atl-name">' + esc(need.label) + '</span>' +
      '<span class="atl-count">' + built + ' of ' + need.cells.length + ' compared</span>' +
      '<span class="atl-squares" aria-hidden="true">' + squares + '</span></button>';
  }

  function panelHTML(need, lens) {
    var lensLabel = '';
    LENSES.forEach(function (l) { if (l.id === lens) lensLabel = l.label; });
    var areas = need.areas.map(function (area) {
      var fields = area.fields.map(function (field) {
        var shown = field.cells.filter(function (c) { return c.state === 'built' && (!lens || c.lenses[lens]); });
        var rest = field.cells.filter(function (c) { return c.state !== 'built'; });
        var hidden = field.cells.filter(function (c) { return c.state === 'built' && lens && !c.lenses[lens]; }).length;
        if (!shown.length && !rest.length) return '';
        var links = shown.map(function (c) {
          return '<li><a href="' + esc(c.route) + '">' + esc(c.label) + '</a>' +
            (c.count ? ' <span class="atl-n">' + c.count + '</span>' : '') + '</li>';
        }).join('');
        var openList = rest.length ? '<details class="atl-open"><summary>' +
          (shown.length ? rest.length + ' more not compared yet' : plural(rest.length, 'decision') + ', none compared yet') +
          '</summary><ul>' + rest.map(function (c) {
            return '<li class="atl-' + esc(c.state) + '">' + esc(c.label) + (c.state === 'open' ? '' : ' <span class="atl-n">' + STATE_WORD[c.state] + '</span>') + '</li>';
          }).join('') + '</ul></details>' : '';
        var lensNote = hidden ? '<p class="atl-n">' + hidden + ' compared without ' + esc(lensLabel.toLowerCase()) + '</p>' : '';
        return '<div class="atl-field"><h4>' + esc(field.label) + '</h4>' + (links ? '<ul class="atl-links">' + links + '</ul>' : '') + lensNote + openList + '</div>';
      }).join('');
      if (!fields) return '';
      return '<section class="atl-col"><h3>' + esc(area.label) + ' <span class="atl-n">' + countOf(area.cells, 'built') + ' of ' + area.cells.length + '</span></h3>' + fields + '</section>';
    }).join('');
    return '<div class="atl-panel-head"><h2 id="atl-panel-h">' + esc(need.label) + '</h2>' +
      (need.reads ? '<p>' + esc(need.reads) + '</p>' : '') +
      '<a class="atl-more" href="#need/' + encodeURIComponent(need.id) + '">Every ' + esc(need.label) + ' decision, grouped by kind</a></div>' +
      '<div class="atl-cols">' + areas + '</div>';
  }

  function mount(containerId, getCatalog, opts) {
    var box = document.getElementById(containerId);
    if (!box) return;
    var readCatalog = typeof getCatalog === 'function' ? getCatalog : function () { return global.CATALOG; };
    var ontology = global.CC_BUNDLE && global.CC_BUNDLE.ontology;
    opts = opts || {};
    var state = { need: (opts.state && opts.state.need) || null, lens: (opts.state && opts.state.lens) || null };
    var save = typeof opts.save === 'function' ? opts.save : function () {};
    box.innerHTML = '<p class="atl-loading">Loading the map&hellip;</p>';
    global.fetch('./data/map.json').then(function (response) {
      if (!response.ok) throw new Error('HTTP ' + response.status);
      return response.json();
    }).then(function (map) {
      var world = buildWorld(map, readCatalog(), ontology);
      if (!world.length) throw new Error('empty map');
      if (!state.need || !world.some(function (n) { return n.id === state.need; })) state.need = world[0].id;
      var lenses = LENSES.map(function (l) {
        var n = 0;
        world.forEach(function (need) { need.cells.forEach(function (c) { if (c.state === 'built' && c.lenses[l.id]) n++; }); });
        return { id: l.id, label: l.label, count: n };
      }).filter(function (l) { return l.count > 0; });
      var totals = { all: 0, built: 0 };
      world.forEach(function (need) { totals.all += need.cells.length; totals.built += countOf(need.cells, 'built'); });

      function draw(focusNeed) {
        var colors = palette(), chosen = null;
        world.forEach(function (n) { if (n.id === state.need) chosen = n; });
        box.innerHTML =
          '<div class="atl-top"><p class="atl-sum">' + totals.built + ' of ' + totals.all.toLocaleString('en-US') +
            ' decisions on the map are compared. Each square is one decision.</p>' +
          '<div class="atl-lenses" role="group" aria-label="Light the decisions that measure">' +
            '<span class="atl-lenses-h">Light what measures</span>' +
            lenses.map(function (l) {
              return '<button type="button" class="atl-lens" data-lens="' + l.id + '" aria-pressed="' + (state.lens === l.id) + '">' + esc(l.label) + ' <span class="atl-n">' + l.count + '</span></button>';
            }).join('') + '</div></div>' +
          '<div class="atl-cards" role="group" aria-label="Needs">' + world.map(function (n) { return cardHTML(n, n.id === state.need, state.lens); }).join('') + '</div>' +
          '<p class="atl-key" aria-hidden="true"><span><i class="atl-sq atl-built"></i>compared</span><span><i class="atl-sq atl-open"></i>named, not compared yet</span>' +
            '<span><i class="atl-sq atl-held"></i>held</span><span><i class="atl-sq atl-refused"></i>out of scope</span></p>' +
          '<section class="atl-panel" id="atl-panel" aria-labelledby="atl-panel-h">' + (chosen ? panelHTML(chosen, state.lens) : '') + '</section>';
        box.querySelectorAll('.atl-card').forEach(function (card) {
          var c = colors[card.dataset.need];
          if (!c) return;
          card.style.setProperty('--need', c.hue);
          card.style.setProperty('--need-lit', c.lit);
          card.style.setProperty('--need-ground', c.ground);
        });
        var panel = box.querySelector('.atl-panel'), pc = chosen && colors[chosen.id];
        if (panel && pc) { panel.style.setProperty('--need', pc.hue); panel.style.setProperty('--need-ground', pc.ground); }
        box.querySelectorAll('.atl-card').forEach(function (card) {
          card.addEventListener('click', function () {
            state.need = card.dataset.need;
            save(state);
            draw(card.dataset.need);
            var h = document.getElementById('atl-panel-h');
            // On a narrow screen the list sits below all eight cards, so take the reader to it.
            if (h && global.innerWidth < 700) h.scrollIntoView({ block: 'start', behavior: 'smooth' });
          });
        });
        box.querySelectorAll('.atl-lens').forEach(function (b) {
          b.addEventListener('click', function () {
            state.lens = state.lens === b.dataset.lens ? null : b.dataset.lens;
            save(state);
            draw(null);
            var again = box.querySelector('.atl-lens[data-lens="' + b.dataset.lens + '"]');
            if (again) again.focus();
          });
        });
        if (focusNeed) {
          var card = box.querySelector('.atl-card[data-need="' + focusNeed + '"]');
          if (card) card.focus({ preventScroll: true });
        }
      }
      draw(null);
      CC.homeLens.redraw = function () { draw(null); };
    }).catch(function () {
      box.innerHTML = '<p class="atl-loading">The map did not load. <a href="#map">Browse by need</a> instead.</p>';
    });
  }

  CC.homeLens = CC.homeLens || {};
  CC.homeLens.mount = mount;
  CC.homeLens.lensDefs = LENSES;
})(typeof window !== 'undefined' ? window : this);
