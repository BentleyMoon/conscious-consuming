# Values Commons

[Values Commons](https://valuescommons.org/) ranks choices using the weights you give to price, working conditions, environmental effects and other criteria. This repository contains the scoring code, the data behind the rankings and the Open Values Standard.

This snapshot uses data counted on 16 December 2026. The November snapshot counted distinct source domains. The current count excludes sites run by the maker and counts related domains from one publisher once. A change in that number alone cannot show whether coverage improved.

## Where to start

- [Scoring engine](app/engine.js) and [decision rules](app/decision.js) show how the weights affect a ranking. Missing data pulls the score toward 50. An option with too little evidence drops out of the ranking. A very low score on a heavily weighted measure can cap the result. Missing certification alone cannot trigger a cap.
- [Data](app/data/) cover 183 categories and 41,913 entries. The provenance audit found four entries without a source. [Methods](docs/METHODS.md) describes the November accuracy review and its limits.
- The [guide collection](content/guides/) contains 142 guides on choosing or switching products and services.
- [Standard](standard/) contains the schemas, engine and validator. Read the [version 0.1 specification](docs/STANDARD-v0.md) or browse the [current registry](https://valuescommons.org/standard/).
- [Checks](research/) cover scoring rules, accessibility and agreement between published counts and the data. Start with the [scoring tests](research/engine_score_test.js).
- [Other applications](instances/) show where the same engine can be used. [Kosplora](kosplora/) is an example for education.
- The [Model Context Protocol server](mcp.js) supports read-only searches and retrieval at https://valuescommons.org/mcp. The reader’s browser calculates the overall score.

## Running it

Use Node.js 22, Python 3.12 and Pillow. Install dependencies first. The ranking engine runs locally.

```bash
npm ci
python -m pip install Pillow
npm run verify:full        # public source checks
python pipeline/build_site.py --public --site-base https://example.org/app
```

For the package checks, run `npm run audit:release-modes`, then `npm run status:write` and `npm run verify:full`.
GitHub runs the suite on pushes to main and on pull requests (`.github/workflows/verify.yml`), with no
credentials and no deploy step. A handful of audits also check the working notes that this copy
does not carry, such as that a runbook still names the commands it documents. Here those checks are
skipped, and every skip names the document it needed; the list is in
`research/public_copy.js`, and nothing outside it is excused.

You can rebuild the comparison pages and awards ledger separately.

```bash
node pipeline/build_cards.js     # builds the 4,295 comparison pages
node pipeline/build_awards.js    # the awards ledger
```

## When the ranking withholds a result

**442 measures are published as withheld.** A category needs at least eight entries for an award. At least nine in ten entries must have a sourced score on the measure.

## Source coverage

Counted on 16 December 2026, from the data in this repository.

| Measure | Count | How to recount it |
| --- | --- | --- |
| Entries | 41,913 | every `products` entry in `app/data/*.json` |
| Entries resting on more than one independent source domain | 966 | `provenanceSummary.independentSourceCount > 1`. The maker's own site is not counted, and one publisher's domains count once |
| Verdict pages built | 4,295 | `node pipeline/build_cards.js` |
| Verdict pages offered to search engines | 565 | more than one source domain and a check dated to the month, `verdictIsIndexable` in `pipeline/build_cards.js` |

966 of the 41,913 entries rest on more than one independent source under this rule. The remaining entries include 39,043 with one qualifying publisher, 1,900 with links but no qualifying outside publisher, and four with no source. Two publishers can rely on the same evidence.

83 food and drink categories are scored from open-data proxies. The environmental score uses Green-Score ratings. The ethics score uses certification labels. An absent label scores zero, which can disadvantage an uncertified producer.

82 categories use individual source pages for every measure. Software proposes scores from those pages. The [methods report](docs/METHODS.md) explains how the scores are checked. The [source records](research/quoted/2026-11-28/checks.json) include the text, citation, check date and page hash for 76 quotations.

## Send a correction

Email **futurisminstitute@gmail.com** with the page, your source and the change you propose. The [workshop](https://valuescommons.org/workshop/) can produce a small JSON patch in your browser. Attach it to your email if you use it. To contribute a change to the code or data, see [CONTRIBUTING.md](CONTRIBUTING.md).

## Scope and licences

This public copy includes the engine, data, audits, standard and selected documents. The individual assessments from the November accuracy review remain outside the export.

The code uses **AGPL-3.0-or-later**, the data **ODbL-1.0** and the guides and documents **CC BY-SA 4.0**. See [the licensing notes](LICENSING.md) for attribution and third-party data terms.
