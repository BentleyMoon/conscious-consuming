#!/usr/bin/env python3
"""Carry outside evaluations of AI models into the ai-assistants lens.

Three records are kept as files under content/outside/, each read from its publisher's own page or file:

  impactbench-label.json   MIT Media Lab's AI Nutrition Label: fourteen graded behaviours and an overall
                           score for each tested model, for adult and for teenage users.
  nist-assessments.json    The model assessments NIST's Center for AI Standards and Innovation has published.
  fmti.json                Stanford's Foundation Model Transparency Index: how many of 100 disclosure
                           indicators each developer met, counted from the score file it publishes (CC BY 4.0).

This script writes them into the lens three ways. "Good for you" becomes the label's overall score for
adult users, times 100, averaged across a company's tested models. Each tested product gets an `outside`
list naming the records that cover it. The records themselves go once into `meta.outside`, which the
entry page reads to draw the label and the assessments.

    python pipeline/refresh_impactbench.py            report what would change, and check the publisher
    python pipeline/refresh_impactbench.py --write    write the lens
    python pipeline/refresh_impactbench.py --offline  skip the network checks
    python pipeline/refresh_impactbench.py --check    fail if the lens is out of step with the records

The network checks are a maintenance step, not part of npm run build. The label page is drawn by script,
so its grades cannot be fetched as a file; what can be fetched is the per-check file the benchmark
publishes, and a model's mean there must stay close to the overall score kept in the snapshot. When it
drifts, or a newer release appears, a person reads the label page again and updates the snapshot. The
mapping from models to products is never guessed.
"""
import json
import os
import statistics as st
import sys
import urllib.error
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from tracked_io import write_text  # noqa: E402

ROOT = os.path.normpath(os.path.join(HERE, '..'))
LENS = os.path.join(ROOT, 'content', 'lenses', 'ai-assistants.json')
LABEL = os.path.join(ROOT, 'content', 'outside', 'impactbench-label.json')
NIST = os.path.join(ROOT, 'content', 'outside', 'nist-assessments.json')
FMTI = os.path.join(ROOT, 'content', 'outside', 'fmti.json')
BASE = 'https://impactbench-bucket.cyborglab.org'
RELEASE = 'data-v1'           # the files behind label version 1.0.1
DRIFT = 0.015

ATTRIBUTION_TAIL = (
    " Good for you is MIT Media Lab's AI Nutrition Label, from its ImpactBench benchmark, which tests from "
    "outside the companies how a model treats the person using it. The score is the label's overall score "
    "for adult users. It is given only for the seven products whose models were tested, and each of their "
    "pages shows the label's fourteen grades for adults and for teenagers. MIT's grade bands are five "
    "points wide, so read a smaller gap as a tie."
)
ATTRIBUTION_MARK = ' Good for you '


def fetch_text(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'Conscious Consuming refresh (valuescommons.org)'})
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read().decode('utf-8-sig')


def fetch(url):
    return json.loads(fetch_text(url))


def half_up(x):
    return int(x + 0.5)


def join(names):
    return names[0] if len(names) == 1 else ', '.join(names[:-1]) + ' and ' + names[-1]


def graded(models, who):
    return join([f"{m['name']} {m[who]['overall']} ({m[who]['score']:.2f})" for m in models])


def label_note(label, models):
    many = len(models) > 1
    return (
        f"MIT Media Lab's AI Nutrition Label (ImpactBench v{label['version']}) grades {graded(models, 'adult')} "
        f"overall for adult users: the share of 807 behaviour checks {'each' if many else 'it'} passed in "
        f"simulated conversations. {'The score here is the average of the tested models. ' if many else ''}"
        f"For teenagers the label gives {graded(models, 'teen')}. The label grades models, not apps, so the app "
        f"may route to other models; a language model judges the conversations and people review samples. "
        f"The fourteen grades are on this page."
    )


def meta_outside(label, nist, fmti):
    listed = [r for r in nist['records'] if r['products']]
    unlisted = [r for r in nist['records'] if not r['products']]
    return {
        label['id']: {
            'kind': 'label', 'by': label['by'], 'what': label['what'], 'version': label['version'],
            'source': label['source'], 'paper': label['paper'], 'seen': label['seen'],
            'method': label['method'], 'limits': label['limits'], 'groups': label['groups'],
            'rows': label['rows'],
            'models': {m['id']: {'name': m['name'], 'maker': m['maker'], 'adult': m['adult'], 'teen': m['teen']}
                       for m in label['models']},
        },
        nist['id']: {
            'kind': 'assessments', 'by': nist['by'], 'unit': nist['unit'], 'what': nist['what'],
            'source': nist['index'], 'seen': nist['seen'], 'limits': nist['limits'],
            'records': {r['id']: {k: r[k] for k in ('title', 'date', 'subject', 'source', 'findings')} for r in listed},
            'unlisted': [{k: r[k] for k in ('title', 'date', 'subject', 'maker', 'source')} for r in unlisted],
        },
        fmti['id']: {
            'kind': 'index', 'by': fmti['by'], 'what': fmti['what'], 'edition': fmti['edition'],
            'source': fmti['source'], 'licence': fmti['licence'], 'seen': fmti['seen'],
            'method': fmti['method'], 'limits': fmti['limits'], 'parts': fmti['parts'], 'of': fmti['of'],
            'developers': fmti['developers'], 'mean': fmti['mean'],
            'companies': {c: fmti['companies'][c] for c in fmti['products']},
            'unlisted': fmti['unlisted'],
        },
    }


def apply(lens, label, nist, fmti):
    """Returns the list of score moves; mutates lens."""
    by_id = {m['id']: m for m in label['models']}
    by_code = {p['code']: p for p in lens['products']}
    unknown = sorted(set(label['products']) - set(by_code))
    if unknown:
        raise SystemExit(f'refresh_impactbench: the lens has no product {unknown}; a person must re-map')
    moved = []
    for p in lens['products']:
        p.pop('outside', None)
    for code, ids in label['products'].items():
        models = [by_id[i] for i in ids]
        score = half_up(st.mean(m['adult']['score'] for m in models) * 100)
        p = by_code[code]
        old = p['scores'].get('wellbeing')
        if old != score:
            moved.append(f'{code}: {old} -> {score}')
        p['scores']['wellbeing'] = score
        p['provenance']['wellbeing'] = {'note': label_note(label, models), 'source': label['source'],
                                        'asof': label['seen'][:7]}
        p['outside'] = [{'id': label['id'], 'models': ids}]
    for r in nist['records']:
        for code in r['products']:
            if code not in by_code:
                raise SystemExit(f'refresh_impactbench: NIST record {r["id"]} names unknown product {code}')
            by_code[code].setdefault('outside', []).append({'id': nist['id'], 'record': r['id']})
    for company, codes in fmti['products'].items():
        if company not in fmti['companies']:
            raise SystemExit(f'refresh_impactbench: the transparency index has no developer {company}')
        for code in codes:
            if code not in by_code:
                raise SystemExit(f'refresh_impactbench: the transparency index names unknown product {code}')
            by_code[code].setdefault('outside', []).append({'id': fmti['id'], 'company': company})
    lens['meta']['outside'] = meta_outside(label, nist, fmti)
    head = lens['meta']['attribution'].split(ATTRIBUTION_MARK)[0].rstrip()
    lens['meta']['attribution'] = head + ATTRIBUTION_TAIL
    return moved


def check_publisher(label):
    """Compare the snapshot with the per-check file the benchmark publishes. Returns warnings."""
    out = []
    try:
        bench = fetch(f'{BASE}/{RELEASE}/benchmark-data.json')
    except (urllib.error.URLError, ValueError, OSError) as e:
        return [f'could not read the published file ({e}); nothing checked']
    for m in label['models']:
        row = bench.get(f"{m['id']}|adult")
        if not row:
            out.append(f"{m['name']} is no longer in the published file; read the label page again")
            continue
        mean = st.mean(row.values())
        if abs(mean - m['adult']['score']) > DRIFT:
            out.append(f"{m['name']}: published mean {mean:.3f} against {m['adult']['score']:.2f} kept here; "
                       f"read the label page again")
    extra = sorted({k.split('|')[0] for k in bench} - {m['id'] for m in label['models']})
    if extra:
        out.append(f'tested but not in the snapshot: {extra}')
    n = int(RELEASE.split('-v')[1])
    try:
        fetch(f'{BASE}/data-v{n + 1}/models.json')
        out.append(f'a newer release exists (data-v{n + 1}); read its notes, then update the snapshot')
    except (urllib.error.URLError, ValueError, OSError):
        pass
    return out


def check_index(fmti):
    """Count the index's published score file again and compare with the totals kept here. Returns warnings."""
    try:
        lines = [ln for ln in fetch_text(fmti['file']).splitlines() if ln.strip()]
    except (urllib.error.URLError, ValueError, OSError) as e:
        return [f'could not read the transparency index file ({e}); nothing checked']
    import csv
    rows = list(csv.reader(lines))
    out = []
    for i, company in enumerate(rows[0][1:]):
        total = sum(int(r[i + 1]) for r in rows[1:])
        kept = fmti['companies'].get(company)
        if not kept:
            out.append(f'transparency index: {company} is scored but not in the snapshot')
        elif kept['total'] != total:
            out.append(f"transparency index: {company} counts {total} against {kept['total']} kept here; rebuild the snapshot")
    return out


def main():
    write = '--write' in sys.argv
    label = json.load(open(LABEL, encoding='utf-8'))
    nist = json.load(open(NIST, encoding='utf-8'))
    fmti = json.load(open(FMTI, encoding='utf-8'))
    lens = json.load(open(LENS, encoding='utf-8'))
    before = json.dumps(lens, ensure_ascii=False, sort_keys=True)
    moved = apply(lens, label, nist, fmti)
    changed = json.dumps(lens, ensure_ascii=False, sort_keys=True) != before

    print(f"refresh_impactbench: label v{label['version']} seen {label['seen']}, "
          f"{len(label['products'])} products, {len(moved)} scores moved, lens {'differs' if changed else 'in step'}")
    for line in moved:
        print('  ' + line)
    if '--offline' not in sys.argv:
        for line in check_publisher(label) + check_index(fmti):
            print('  ' + line)
    if write and changed:
        write_text(LENS, json.dumps(lens, ensure_ascii=False, indent=2) + '\n')
        print('  lens written; rebuild and run the lens check')
    if '--check' in sys.argv and changed:
        raise SystemExit('refresh_impactbench: the lens is out of step with content/outside/; run with --write')


if __name__ == '__main__':
    main()
