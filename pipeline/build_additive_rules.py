#!/usr/bin/env python3
"""Food additives whose rules differ between the EU and the US, and the food entries that list them.

Reads the dated research files in research/additives/ (the rules, each with its official record and a passage from
it, and which food entries list each additive in Open Food Facts) and writes app/data/additives/eu-us-rules.json,
which a food entry's page reads to show both rules side by side.

  --write    rewrite app/data/additives/eu-us-rules.json from the research files
  --check    the file matches the research files, every entry it names is on the site, and no dated rule has passed
"""

from __future__ import annotations

import argparse
import datetime
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RULES = ROOT / "research" / "additives" / "status-2026-11-28.json"
PRODUCTS = ROOT / "research" / "additives" / "products-2026-11-28.json"
OUT = ROOT / "app" / "data" / "additives" / "eu-us-rules.json"
STATUSES = {"banned", "warning-label", "limited-uses", "allowed", "not-authorised"}


def build() -> dict:
    rules = json.loads(RULES.read_text(encoding="utf-8"))
    products = json.loads(PRODUCTS.read_text(encoding="utf-8"))
    keep = ("status", "detail", "since", "until", "source", "quote")
    return {
        "format": "ovs-additive-rules",
        "version": "0.1.0",
        "id": "eu-us-food-additives",
        "what": "Food additives whose legal status differs between the European Union and the United States, each "
                "with the official record for both, and the food entries on this site that list them.",
        "sources": "EU: Regulation (EC) No 1333/2008 and the acts that amend it, on EUR-Lex. US: Title 21 of the "
                   "Code of Federal Regulations (eCFR) and the Federal Register.",
        "productsFrom": products["from"],
        "seen": products["seen"],
        "limits": "Only additives whose rules differ are listed, and only at the EU and federal US level; state laws "
                  "are not included. An entry is listed when Open Food Facts records the additive in its ingredients, "
                  "which can be out of date or incomplete. A rule says what is permitted, not whether an additive is "
                  "harmful in the amounts used.",
        "additives": [
            {"e": r["e"], "name": r["name"], "usName": r["usName"],
             "eu": {k: r["eu"][k] for k in keep if r["eu"].get(k) is not None},
             "us": {k: r["us"][k] for k in keep if r["us"].get(k) is not None}}
            for r in rules
        ],
        "products": products["products"],
    }


def site_codes() -> set[str]:
    idx = json.loads((ROOT / "app" / "data" / "index.json").read_text(encoding="utf-8"))
    cats = idx["categories"] if isinstance(idx["categories"], list) else list(idx["categories"].values())
    codes = set()
    for c in cats:
        f = ROOT / "app" / "data" / (c.get("file") or f"{c.get('id') or c.get('slug')}.json")
        if f.exists():
            codes.update(str(p.get("code")) for p in json.loads(f.read_text(encoding="utf-8")).get("products", []))
    return codes


def check() -> list[str]:
    errors = []
    if not OUT.exists():
        return ["app/data/additives/eu-us-rules.json is missing: run --write"]
    have = json.loads(OUT.read_text(encoding="utf-8"))
    want = build()
    if {k: v for k, v in have.items()} != want:
        errors.append("app/data/additives/eu-us-rules.json differs from the research files: run --write")
    today = datetime.date.today().isoformat()
    known = {a["e"] for a in want["additives"]}
    for a in want["additives"]:
        for side in ("eu", "us"):
            r = a[side]
            if r.get("status") not in STATUSES:
                errors.append(f"{a['e']} {side}: unknown status {r.get('status')!r}")
            if not str(r.get("source", "")).startswith("https://"):
                errors.append(f"{a['e']} {side}: no official record")
            if len(str(r.get("quote", "")).split()) >= 25:
                errors.append(f"{a['e']} {side}: the passage is 25 words or longer")
            if r.get("until") and r["until"] <= today:
                errors.append(f"{a['e']} {side}: the rule changed on {r['until']}; update research/additives and the page")
    codes = site_codes()
    for code, es in want["products"].items():
        if code not in codes:
            errors.append(f"entry {code} is not on the site")
        if set(es) - known:
            errors.append(f"entry {code} lists an additive with no rule: {sorted(set(es) - known)}")
    return errors


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--write", action="store_true")
    ap.add_argument("--check", action="store_true")
    args = ap.parse_args()
    if args.write:
        OUT.parent.mkdir(parents=True, exist_ok=True)
        OUT.write_text(json.dumps(build(), ensure_ascii=False, indent=1) + "\n", encoding="utf-8", newline="\n")
    errors = check()
    print("EU and US additive rules")
    for e in errors:
        print("  FAIL " + e)
    if errors:
        return 1
    d = json.loads(OUT.read_text(encoding="utf-8"))
    print(f"  {len(d['additives'])} additives, {len(d['products'])} food entries that list one; files in step")
    return 0


if __name__ == "__main__":
    sys.exit(main())
