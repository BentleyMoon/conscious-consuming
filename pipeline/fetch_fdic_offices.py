#!/usr/bin/env python3
"""Bank offices by town, from the FDIC's public list of every office of every insured bank.

The FDIC publishes each office with its street address, town and state, and the bank's
certificate number. This script turns that list into one small file per state, so the app
can answer "which banks have an office in my town" without sending the reader's town to
anyone: the file for a state is fetched whole and searched on the device.

  --write            fetch the list and rewrite app/data/places/us-bank-offices/
  --based            add where each bank is based (its main office, from the FDIC's institution
                     records) to the files already written, without fetching the offices again
  --check            compare the files with their own index, and with the FDIC's current total
  --check --offline  compare the files with their own index only

Credit unions are not in this list: they are insured by the NCUA, which keeps its own.
The reviewed part is content/places/us-bank-offices.json: which of the banks rated in
content/lenses/banking.json is which FDIC certificate. A certificate is only accepted when
the FDIC's name for it matches the name written there, byte for byte.
"""

from __future__ import annotations

import argparse
import datetime
import json
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "content" / "places" / "us-bank-offices.json"
OUT = ROOT / "app" / "data" / "places" / "us-bank-offices"
LENS = ROOT / "content" / "lenses" / "banking.json"
API = "https://api.fdic.gov/banks/locations"
INSTITUTIONS = "https://api.fdic.gov/banks/institutions"
RECORD = "https://banks.data.fdic.gov/bankfind-suite/bankfind/details/{cert}"
FIELDS = "NAME,CERT,CITY,STALP,UNINUM"
PAGE = 10000
DRIFT = 0.01

STATES = {
    "AL": "Alabama", "AK": "Alaska", "AZ": "Arizona", "AR": "Arkansas", "CA": "California",
    "CO": "Colorado", "CT": "Connecticut", "DE": "Delaware", "DC": "District of Columbia",
    "FL": "Florida", "GA": "Georgia", "HI": "Hawaii", "ID": "Idaho", "IL": "Illinois",
    "IN": "Indiana", "IA": "Iowa", "KS": "Kansas", "KY": "Kentucky", "LA": "Louisiana",
    "ME": "Maine", "MD": "Maryland", "MA": "Massachusetts", "MI": "Michigan", "MN": "Minnesota",
    "MS": "Mississippi", "MO": "Missouri", "MT": "Montana", "NE": "Nebraska", "NV": "Nevada",
    "NH": "New Hampshire", "NJ": "New Jersey", "NM": "New Mexico", "NY": "New York",
    "NC": "North Carolina", "ND": "North Dakota", "OH": "Ohio", "OK": "Oklahoma", "OR": "Oregon",
    "PA": "Pennsylvania", "RI": "Rhode Island", "SC": "South Carolina", "SD": "South Dakota",
    "TN": "Tennessee", "TX": "Texas", "UT": "Utah", "VT": "Vermont", "VA": "Virginia",
    "WA": "Washington", "WV": "West Virginia", "WI": "Wisconsin", "WY": "Wyoming",
    "PR": "Puerto Rico", "GU": "Guam", "VI": "U.S. Virgin Islands", "AS": "American Samoa",
    "MP": "Northern Mariana Islands", "FM": "Micronesia", "MH": "Marshall Islands", "PW": "Palau",
}


def fetch_page(offset: int, limit: int = PAGE) -> dict:
    query = urllib.parse.urlencode({
        "fields": FIELDS, "limit": limit, "offset": offset, "sort_by": "UNINUM", "sort_order": "ASC",
    })
    request = urllib.request.Request(API + "?" + query, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(request, timeout=120) as response:
        return json.load(response)


def fetch_all() -> list[dict]:
    rows: list[dict] = []
    offset = 0
    while True:
        page = fetch_page(offset)
        got = [item["data"] for item in page["data"]]
        rows += got
        offset += len(got)
        if not got or offset >= page["meta"]["total"]:
            break
        time.sleep(1)
    if len({row["UNINUM"] for row in rows}) != len(rows):
        raise SystemExit("FDIC list: the same office arrived twice; not writing")
    return rows


def fetch_based() -> dict[str, list[str]]:
    """Where each insured bank is based: the town and state of its main office, from the FDIC's institution records."""
    based: dict[str, list[str]] = {}
    offset, total = 0, None
    while total is None or offset < total:
        query = urllib.parse.urlencode({"fields": "CERT,CITY,STALP", "limit": PAGE, "offset": offset, "sort_by": "CERT", "sort_order": "ASC"})
        request = urllib.request.Request(INSTITUTIONS + "?" + query, headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(request, timeout=120) as response:
            page = json.load(response)
        total = page["meta"]["total"]
        for item in page["data"]:
            row = item["data"]
            town = " ".join(str(row.get("CITY") or "").split())
            if town and row.get("STALP"):
                based[str(row["CERT"])] = [town, row["STALP"]]
        offset += PAGE
        if not page["data"]:
            break
    return based


def add_based(based: dict[str, list[str]]) -> int:
    """Write each state file's "based" map for the banks it names; returns how many banks had no record."""
    missing: set[str] = set()
    for path in sorted(OUT.glob("*.json")):
        if path.stem == "index":
            continue
        data = json.loads(path.read_text(encoding="utf-8"))
        data["based"] = {cert: based[cert] for cert in data["banks"] if cert in based}
        missing |= {cert for cert in data["banks"] if cert not in based}
        dump(path, data)
    index_path = OUT / "index.json"
    index = json.loads(index_path.read_text(encoding="utf-8"))
    index["based"] = {
        "what": "Where each bank is based: the town and state of its main office, as the FDIC records it. For a national bank this is the address on its charter, which can differ from where it is run.",
        "api": INSTITUTIONS, "record": RECORD, "seen": datetime.date.today().isoformat(), "missing": len(missing),
    }
    dump(index_path, index)
    return len(missing)


def dump(path: Path, value: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    text = json.dumps(value, ensure_ascii=False, separators=(",", ":"), sort_keys=True) + "\n"
    with open(path, "w", encoding="utf-8", newline="\n") as handle:
        handle.write(text)


def write(rows: list[dict], source: dict) -> dict:
    names: dict[str, str] = {}
    for row in rows:
        names.setdefault(str(row["CERT"]), row["NAME"])
    lens_codes = {p["code"] for p in json.loads(LENS.read_text(encoding="utf-8"))["products"]}
    rated: dict[str, str] = {}
    for code, entry in source["rated"].items():
        cert = str(entry["cert"])
        if code not in lens_codes:
            raise SystemExit(f"{code} is in the crosswalk but not in the banking list")
        if names.get(cert) != entry["fdicName"]:
            raise SystemExit(f"{code}: certificate {cert} is {names.get(cert)!r} at the FDIC, not {entry['fdicName']!r}")
        rated[cert] = code

    by_state: dict[str, dict[str, dict[str, int]]] = {}
    unplaced = 0
    for row in rows:
        town = " ".join(str(row.get("CITY") or "").split())
        if not town or not row.get("STALP"):
            unplaced += 1  # offices abroad carry no state code (London, Nassau, Singapore) and are left out
            continue
        counts = by_state.setdefault(row["STALP"], {}).setdefault(town, {})
        cert = str(row["CERT"])
        counts[cert] = counts.get(cert, 0) + 1

    unknown = sorted(set(by_state) - set(STATES))
    if unknown:
        raise SystemExit(f"FDIC list: state codes with no name here: {unknown}")

    index_states = {}
    for state, towns in sorted(by_state.items()):
        certs = sorted({cert for counts in towns.values() for cert in counts}, key=int)
        dump(OUT / f"{state}.json", {
            "state": state,
            "banks": {cert: names[cert] for cert in certs},
            "towns": {town: sorted(([cert, n] for cert, n in counts.items()), key=lambda pair: (-pair[1], names[pair[0]]))
                      for town, counts in sorted(towns.items())},
        })
        index_states[state] = {
            "name": STATES[state],
            "offices": sum(n for counts in towns.values() for n in counts.values()),
            "banks": len(certs),
            "towns": len(towns),
        }
    for stale in OUT.glob("*.json"):
        if stale.stem != "index" and stale.stem not in by_state:
            stale.unlink()

    index = {
        "by": source["by"], "what": source["what"], "source": source["source"], "api": API,
        "licence": source["licence"],
        "limits": source["limits"] + (f" The {unplaced} offices these banks keep outside the United States are left out." if unplaced else ""),
        "seen": datetime.date.today().isoformat(),
        "offices": sum(s["offices"] for s in index_states.values()),
        "banks": len(names),
        "towns": sum(s["towns"] for s in index_states.values()),
        "unplaced": unplaced,
        "states": index_states,
        "rated": rated,
    }
    dump(OUT / "index.json", index)
    return index


def check(offline: bool) -> list[str]:
    errors: list[str] = []
    index_path = OUT / "index.json"
    if not index_path.exists():
        return ["app/data/places/us-bank-offices/index.json is missing: run --write"]
    index = json.loads(index_path.read_text(encoding="utf-8"))
    offices = banks_seen = 0
    all_banks: set[str] = set()
    for state, want in index["states"].items():
        path = OUT / f"{state}.json"
        if not path.exists():
            errors.append(f"{state}.json is missing")
            continue
        data = json.loads(path.read_text(encoding="utf-8"))
        got = sum(n for pairs in data["towns"].values() for _, n in pairs)
        if got != want["offices"] or len(data["towns"]) != want["towns"] or len(data["banks"]) != want["banks"]:
            errors.append(f"{state}.json does not match the index")
        for pairs in data["towns"].values():
            for cert, _ in pairs:
                if cert not in data["banks"]:
                    errors.append(f"{state}.json names certificate {cert} without a bank name")
        if "based" in index:
            for cert, where in data.get("based", {}).items():
                if cert not in data["banks"] or len(where) != 2 or where[1] not in STATES:
                    errors.append(f"{state}.json: where certificate {cert} is based is not a town and a known state")
        offices += got
        all_banks |= set(data["banks"])
    if offices != index["offices"] or len(all_banks) != index["banks"]:
        errors.append("the state files do not add up to the index totals")
    source = json.loads(SOURCE.read_text(encoding="utf-8"))
    want_rated = {str(entry["cert"]): code for code, entry in source["rated"].items()}
    if want_rated != index["rated"]:
        errors.append("the crosswalk in content/places/us-bank-offices.json has changed since the files were written")
    lens_codes = {p["code"] for p in json.loads(LENS.read_text(encoding="utf-8"))["products"]}
    for code in index["rated"].values():
        if code not in lens_codes:
            errors.append(f"{code} is no longer in the banking list")
    if not offline:
        try:
            total = fetch_page(0, 1)["meta"]["total"]
            held = index["offices"] + index.get("unplaced", 0)
            if abs(total - held) > DRIFT * held:
                errors.append(f"the FDIC now lists {total} offices, the files were written from {held}: run --write")
        except Exception as error:  # the publisher being down is not a fault in the files
            print(f"  could not reach the FDIC ({error}); offline checks only")
    return errors


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--write", action="store_true")
    parser.add_argument("--check", action="store_true")
    parser.add_argument("--based", action="store_true")
    parser.add_argument("--offline", action="store_true")
    args = parser.parse_args()
    source = json.loads(SOURCE.read_text(encoding="utf-8"))
    if args.write:
        index = write(fetch_all(), source)
        print(f"wrote {len(index['states'])} state files: {index['offices']} offices, {index['banks']} banks, {index['towns']} towns")
    if args.write or args.based:
        missing = add_based(fetch_based())
        print(f"added where each bank is based; {missing} banks have no institution record")
    if args.check or not (args.write or args.based):
        errors = check(args.offline)
        print("Bank offices by town")
        for error in errors:
            print("  FAIL " + error)
        if errors:
            return 1
        index = json.loads((OUT / "index.json").read_text(encoding="utf-8"))
        print(f"  {index['offices']} offices of {index['banks']} banks in {index['towns']} towns, read {index['seen']}; "
              f"{index.get('unplaced', 0)} offices abroad, which carry no state, are left out; files in step")
    return 0


if __name__ == "__main__":
    sys.exit(main())
