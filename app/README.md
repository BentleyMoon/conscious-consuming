# Conscious Consuming

Choose a category and change the weights to see how your priorities affect the ranking. The browser calculates each score locally.

The [dataset index](data/index.json) lists the current categories. The [repository overview](../README.md) gives source counts and limitations.

## The views (hash-routed)

- `#home`: masthead, search, doors, the commons map, principles.
- `#explore[/cid[/facet]]`: the values tool: presets + sliders + sort + region, with the **living ranking** (cards glide as you change weights).
- `#guides` / `#guide/<slug>`: readable, sourced explainers.
- `#browse`: the fundamental-category **ontology** (live vs honestly "growing").
- `#discover[/value|label|region/<key>]`: the **faceted index**: slice the whole commons by a value (Vegan, Cruelty-free, Economical, Privacy…), label (Organic, Fair Trade…), or region.
- `#contribute`: local-first suggestions (export → send).
- `#lab`: experimental features behind flags (values fingerprint · "if you pick one" · explain-the-score · posture buttons · compare).
- `#compare`: pin up to 4 entries side by side.

## Structure

```
app/
├─ index.html      # shell + view sections
├─ styles.css      # the design system
├─ app.js          # all logic (engine, router, views, lab)
├─ data.js         # window.CC_BUNDLE — datasets + ontology (generated)
├─ guides.js       # window.CC_GUIDES (generated)
├─ i18n.js         # localization (en + es seed); English is the fallback
├─ sw.js           # service worker — installable + offline (real deploys only; off on localhost)
├─ manifest.webmanifest, icon.svg
└─ data/           # per-category JSON + index.json (also bundled into data.js)
```

The [pipeline](../pipeline/README.md) builds the datasets. The app reads files from the site as you navigate. Optional barcode searches can send a barcode to Open Food Facts.

## Run locally

From the repository root, run `python -m http.server 8848 --bind 127.0.0.1 --directory app` and visit http://127.0.0.1:8848/. See the [main README](../README.md) for verification and build instructions.

## Attribution
Food © Open Food Facts · personal care © Open Beauty Facts · prices © Open Prices, all under the **Open Database License (ODbL)**. Source-based lenses are assessments with stated reasoning, not measured data. Always confirm allergens on the physical label.
