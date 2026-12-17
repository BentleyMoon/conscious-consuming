#!/usr/bin/env python3
"""Health center sites by town, from HRSA's list of health center and look-alike sites.

The Health Resources and Services Administration publishes, daily and without a key, every active site of a
federally funded health center (a federally qualified health center, FQHC) and of a health center look-alike:
its name, street address, town, state, ZIP code, telephone, website, hours a week and setting (at a school,
mobile, seasonal). This script turns that file into one small file per state in the ovs-places format, so the
app can show the health centers in a reader's town on the "near you" page for primary care.

  --write [--csv FILE]   read the current file (or a downloaded one) and rewrite app/data/places/us-health-centers/
  --check                compare the files with their own index, and with the publisher's file date
  --check --offline      compare the files with their own index only
"""

from __future__ import annotations

import argparse
import csv
import datetime
import io
import json
import sys
import urllib.request
from email.utils import parsedate_to_datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "content" / "places" / "us-health-centers.json"
OUT = ROOT / "app" / "data" / "places" / "us-health-centers"
UA = "ValuesCommons-places/1.0 (+https://valuescommons.org)"

sys.path.insert(0, str(Path(__file__).resolve().parent))
from fetch_fdic_offices import STATES, dump  # noqa: E402  the same state names and file writer

FACTS = [
    {"key": "school", "label": "At a school", "kind": "flag"},
    {"key": "mobile", "label": "A mobile unit", "kind": "flag"},
    {"key": "seasonal", "label": "Open part of the year", "kind": "flag"},
    {"key": "hours", "label": "Hours a week", "kind": "number"},
]


def get(url: str, method: str = "GET") -> tuple[bytes, str]:
    req = urllib.request.Request(url, headers={"User-Agent": UA}, method=method)
    with urllib.request.urlopen(req, timeout=120) as res:
        stamp = res.headers.get("Last-Modified") or ""
        return (res.read() if method == "GET" else b""), stamp


def day_of(stamp: str) -> str:
    try:
        return parsedate_to_datetime(stamp).date().isoformat()
    except Exception:
        return datetime.date.today().isoformat()


def town_name(raw: str) -> str:
    raw = " ".join(raw.split())
    return raw.title() if raw.isupper() or raw.islower() else raw


def site_link(raw: str) -> str:
    raw = raw.strip()
    if not raw or " " in raw or "." not in raw:
        return ""
    return raw if raw.lower().startswith(("http://", "https://")) else "https://" + raw


def read_rows(body: bytes) -> list[dict]:
    return list(csv.DictReader(io.StringIO(body.decode("utf-8-sig"))))


def write(rows: list[dict], source: dict, cycle: str) -> dict:
    states: dict[str, dict] = {}
    unplaced = 0
    seen_ids: set[str] = set()
    for row in rows:
        if row.get("Site Status Description") != "Active":
            continue
        st = row.get("Site State Abbreviation", "").strip()
        town = town_name(row.get("Site City", ""))
        if st not in STATES or not town:
            unplaced += 1
            continue
        pid = row.get("BPHC Assigned Number", "").strip() or f"row{len(seen_ids)}"
        while pid in seen_ids:
            pid += "x"
        seen_ids.add(pid)
        try:
            hours = round(float(row.get("Operating Hours per Week") or 0), 1)
        except ValueError:
            hours = 0
        where = row.get("Health Center Location Type Description", "")
        # A flag is written only when it holds; a place without it does not have it.
        facts = {k: True for k, on in (
            ("school", row.get("Health Center Service Delivery Site Location Setting Description") == "Co-located with School"),
            ("mobile", where == "Mobile"),
            ("seasonal", where == "Seasonal"),
        ) if on}
        if hours > 0:
            facts["hours"] = int(hours) if hours == int(hours) else hours
        place = {
            "name": " ".join(row.get("Site Name", "").split()),
            "kind": "Look-alike" if "Look-Alike" in row.get("Health Center Type", "") else "Health center",
            "operator": town_name(row.get("Health Center Name", "")),
            "address": " ".join(row.get("Site Address", "").split()),
            "zip": row.get("Site Postal Code", "").strip()[:5],
            "phone": row.get("Site Telephone Number", "").strip(),
            "site": site_link(row.get("Site Web Address", "")),
            "facts": facts,
        }
        place = {k: v for k, v in place.items() if v or k in ("name", "facts")}
        s = states.setdefault(st, {"places": {}, "towns": {}})
        s["places"][pid] = place
        s["towns"].setdefault(town, []).append(pid)
    for old in OUT.glob("*.json"):
        old.unlink()
    summary = {}
    for st, s in sorted(states.items()):
        for ids in s["towns"].values():
            ids.sort(key=lambda i: s["places"][i]["name"].lower())
        dump(OUT / f"{st}.json", {"format": "ovs-places", "version": "0.1.0", "id": source["id"], "state": st,
                                   "places": s["places"], "towns": s["towns"]})
        summary[st] = {"name": STATES[st], "places": len(s["places"]), "towns": len(s["towns"])}
    index = {
        "format": "ovs-places", "version": "0.1.0", "id": source["id"], "decision": source["decision"],
        "by": source["by"], "what": source["what"], "source": source["source"], "api": source["api"],
        "licence": source["licence"], "limits": source["limits"], "law": source.get("law"),
        "seen": datetime.date.today().isoformat(), "cycle": cycle, "facts": FACTS,
        "places": sum(v["places"] for v in summary.values()), "towns": sum(v["towns"] for v in summary.values()),
        "unplaced": unplaced, "states": summary,
    }
    dump(OUT / "index.json", index)
    return index


def check(offline: bool) -> list[str]:
    errors: list[str] = []
    index_path = OUT / "index.json"
    if not index_path.exists():
        return ["app/data/places/us-health-centers/index.json is missing: run --write"]
    index = json.loads(index_path.read_text(encoding="utf-8"))
    keys = {f["key"] for f in index["facts"]}
    total = 0
    for st, want in index["states"].items():
        path = OUT / f"{st}.json"
        if not path.exists():
            errors.append(f"{st}.json is missing")
            continue
        data = json.loads(path.read_text(encoding="utf-8"))
        listed = [i for ids in data["towns"].values() for i in ids]
        if len(data["places"]) != want["places"] or len(data["towns"]) != want["towns"] or sorted(listed) != sorted(data["places"]):
            errors.append(f"{st}.json does not match the index, or a place sits in no town or in two")
        for pid, p in data["places"].items():
            if not p.get("name") or set(p.get("facts", {})) - keys:
                errors.append(f"{st}.json place {pid} has no name or a fact the index does not declare")
                break
        total += len(data["places"])
    if total != index["places"]:
        errors.append("the state files do not add up to the index total")
    source = json.loads(SOURCE.read_text(encoding="utf-8"))
    for k in ("limits", "licence", "by", "what", "law"):
        if source.get(k) != index.get(k):
            errors.append(f"content/places/us-health-centers.json ({k}) has changed since the files were written: run --write")
    if not offline:
        try:
            _, stamp = get(source["api"], method="HEAD")
            if stamp and day_of(stamp) > index["cycle"]:
                print(f"  HRSA's file is dated {day_of(stamp)}; these were written from {index['cycle']} (refresh with --write)")
        except Exception as error:  # the publisher being down is not a fault in the files
            print(f"  could not reach HRSA ({error}); offline checks only")
    return errors


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--write", action="store_true")
    parser.add_argument("--check", action="store_true")
    parser.add_argument("--offline", action="store_true")
    parser.add_argument("--csv", help="read this downloaded file instead of fetching one")
    parser.add_argument("--cycle", help="the date of the downloaded file (YYYY-MM-DD)")
    args = parser.parse_args()
    source = json.loads(SOURCE.read_text(encoding="utf-8"))
    if args.write:
        if args.csv:
            body, cycle = Path(args.csv).read_bytes(), args.cycle or datetime.date.today().isoformat()
        else:
            body, stamp = get(source["api"])
            cycle = day_of(stamp)
        index = write(read_rows(body), source, cycle)
        print(f"wrote {len(index['states'])} state files: {index['places']} sites in {index['towns']} towns, file of {index['cycle']}; {index['unplaced']} without a US state or town")
    if args.check or not args.write:
        errors = check(args.offline)
        print("Health center sites by town")
        for error in errors:
            print("  FAIL " + error)
        if errors:
            return 1
        index = json.loads((OUT / "index.json").read_text(encoding="utf-8"))
        print(f"  {index['places']} sites in {index['towns']} towns, file of {index['cycle']}, read {index['seen']}; files in step")
    return 0


if __name__ == "__main__":
    sys.exit(main())
