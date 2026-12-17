#!/usr/bin/env python3
"""Credit union offices by town, from the NCUA's quarterly list of every office of every insured credit union.

The National Credit Union Administration publishes, each quarter, a zip of its Call Report data.
One file in it, "Credit Union Branch Information.txt", lists each office with its town and state
and the credit union's charter number. This script turns that file into one small file per state,
in the same shape as the bank offices written by fetch_fdic_offices.py, so the app can show the
credit unions in a town beside the banks.

  --write            fetch the newest quarter and rewrite app/data/places/us-credit-union-offices/
  --check            compare the files with their own index, and look for a newer quarter
  --check --offline  compare the files with their own index only

Credit unions are rated in content/lenses/banking.json as a kind (one entry, "credit-union"),
not one by one, so no office here links to a rating of its own.
"""

from __future__ import annotations

import argparse
import csv
import datetime
import io
import json
import re
import sys
import urllib.error
import urllib.request
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "content" / "places" / "us-credit-union-offices.json"
OUT = ROOT / "app" / "data" / "places" / "us-credit-union-offices"
LENS = ROOT / "content" / "lenses" / "banking.json"
ZIP_URL = "https://ncua.gov/files/publications/analysis/call-report-data-{year}-{month:02d}.zip"
BRANCH_FILE = "Credit Union Branch Information.txt"

sys.path.insert(0, str(Path(__file__).resolve().parent))
from fetch_fdic_offices import STATES, dump  # noqa: E402  the same state names and file writer

# Written in capitals by the NCUA and kept that way here: initials, not words.
INITIALS = {"USA", "US", "IBEW", "TVA", "VA", "NY", "UAW", "UFCW", "NEA", "AFL", "CIO", "IAM", "ILA",
            "UMW", "USF", "UNO", "CU", "FCU", "II", "III", "IV", "PO", "DC", "UP", "UT", "UCLA", "USC", "MIT"}
SMALL = {"of", "and", "the", "for", "at", "in", "de", "del", "la"}
SHORT = {"ST", "MT", "FT", "DR", "JR", "SR"}  # abbreviations, not initials: St. Louis, Mt. Vernon


def plain_case(text: str, initials: bool) -> str:
    """NCUA writes names and many towns in capitals. Put them in ordinary capitals without guessing at words."""
    words = []
    for i, word in enumerate(" ".join(str(text).split()).split(" ")):
        bare = re.sub(r"[^A-Za-z]", "", word)
        if re.fullmatch(r"\d+(ST|ND|RD|TH)[.,]?", word.upper()):
            words.append(word.lower())
        elif initials and bare.upper() not in SHORT and (word.upper() in INITIALS or "." in word.strip(".") or (len(bare) > 1 and not re.search(r"[AEIOUYaeiouy]", bare))):
            words.append(word.upper())
        elif i and word.lower() in SMALL and initials:
            words.append(word.lower())
        else:
            words.append(re.sub(r"[A-Za-z]+(?:['`’][A-Za-z]+)*", lambda m: m.group(0)[0].upper() + m.group(0)[1:].lower(), word))
    out = " ".join(words)
    if initials and len(words) == 1 and len(out) <= 3 and out.isalpha():
        return out.upper()  # a whole name of three letters or fewer is a set of initials
    return re.sub(r"\bMc([a-z])", lambda m: "Mc" + m.group(1).upper(), out)


def town_key(town: str) -> str:
    return re.sub(r"[^a-z0-9]+", "", town.lower())


def quarters(today: datetime.date, back: int = 6) -> list[tuple[int, int]]:
    year, month = today.year, (today.month - 1) // 3 * 3
    out = []
    for _ in range(back):
        if month == 0:
            year, month = year - 1, 12
        out.append((year, month))
        month -= 3
    return out


def get(url: str) -> bytes | None:
    request = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    try:
        with urllib.request.urlopen(request, timeout=180) as response:
            body = response.read()
    except urllib.error.HTTPError as error:
        if error.code == 404:
            return None
        raise
    return body if body[:2] == b"PK" else None


def newest() -> tuple[str, bytes]:
    for year, month in quarters(datetime.date.today()):
        url = ZIP_URL.format(year=year, month=month)
        body = get(url)
        if body:
            return url, body
    raise SystemExit("NCUA: no quarterly file found for the last six quarters")


def read_rows(body: bytes) -> list[dict]:
    with zipfile.ZipFile(io.BytesIO(body)) as archive:
        with archive.open(BRANCH_FILE) as handle:
            return list(csv.DictReader(io.TextIOWrapper(handle, encoding="utf-8-sig")))


def cycle_of(rows: list[dict]) -> str:
    stamps = {row["CYCLE_DATE"].split(" ")[0] for row in rows}
    if len(stamps) != 1:
        raise SystemExit(f"NCUA list: more than one quarter in one file: {sorted(stamps)}")
    month, day, year = (int(part) for part in stamps.pop().split("/"))
    return datetime.date(year, month, day).isoformat()


def write(url: str, rows: list[dict], source: dict) -> dict:
    kind = source["ratedAsKind"]
    if kind not in {p["code"] for p in json.loads(LENS.read_text(encoding="utf-8"))["products"]}:
        raise SystemExit(f"{kind} is not in the banking list")
    # A site number repeats across credit unions; the pair of charter and site is what names one office.
    if len({(row["CU_NUMBER"], row["SiteId"]) for row in rows}) != len(rows):
        raise SystemExit("NCUA list: the same office arrived twice; not writing")

    names: dict[str, str] = {}
    by_state: dict[str, dict[str, dict[str, int]]] = {}
    shown: dict[tuple[str, str], str] = {}
    unplaced = 0
    for row in rows:
        state = row["PhysicalAddressStateCode"].strip()
        town = " ".join(row["PhysicalAddressCity"].split())
        if row["PhysicalAddressCountry"].strip() != "United States" or not state or not town:
            unplaced += 1  # offices on bases abroad (Germany, Japan, Italy) carry no state and are left out
            continue
        number = str(int(row["CU_NUMBER"]))
        names.setdefault(number, plain_case(row["CU_NAME"], initials=True))
        label = shown.setdefault((state, town_key(town)), plain_case(town, initials=False))
        counts = by_state.setdefault(state, {}).setdefault(label, {})
        counts[number] = counts.get(number, 0) + 1

    unknown = sorted(set(by_state) - set(STATES))
    if unknown:
        raise SystemExit(f"NCUA list: state codes with no name here: {unknown}")

    index_states = {}
    for state, towns in sorted(by_state.items()):
        numbers = sorted({number for counts in towns.values() for number in counts}, key=int)
        dump(OUT / f"{state}.json", {
            "state": state,
            "banks": {number: names[number] for number in numbers},
            "towns": {town: sorted(([number, n] for number, n in counts.items()), key=lambda pair: (-pair[1], names[pair[0]]))
                      for town, counts in sorted(towns.items())},
        })
        index_states[state] = {
            "name": STATES[state],
            "offices": sum(n for counts in towns.values() for n in counts.values()),
            "banks": len(numbers),
            "towns": len(towns),
        }
    for stale in OUT.glob("*.json"):
        if stale.stem != "index" and stale.stem not in by_state:
            stale.unlink()

    index = {
        "by": source["by"], "what": source["what"], "source": source["source"], "api": url,
        "licence": source["licence"],
        "limits": source["limits"] + (f" The {unplaced} offices these credit unions keep outside the United States are left out." if unplaced else ""),
        "seen": datetime.date.today().isoformat(),
        "cycle": cycle_of(rows),
        "offices": sum(s["offices"] for s in index_states.values()),
        "banks": len(names),
        "towns": sum(s["towns"] for s in index_states.values()),
        "unplaced": unplaced,
        "states": index_states,
        "rated": {},
        "ratedAsKind": kind,
    }
    dump(OUT / "index.json", index)
    return index


def check(offline: bool) -> list[str]:
    errors: list[str] = []
    index_path = OUT / "index.json"
    if not index_path.exists():
        return ["app/data/places/us-credit-union-offices/index.json is missing: run --write"]
    index = json.loads(index_path.read_text(encoding="utf-8"))
    offices = 0
    everyone: set[str] = set()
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
            for number, _ in pairs:
                if number not in data["banks"]:
                    errors.append(f"{state}.json names charter {number} without a credit union name")
        offices += got
        everyone |= set(data["banks"])
    if offices != index["offices"] or len(everyone) != index["banks"]:
        errors.append("the state files do not add up to the index totals")
    source = json.loads(SOURCE.read_text(encoding="utf-8"))
    if source["ratedAsKind"] != index.get("ratedAsKind"):
        errors.append("content/places/us-credit-union-offices.json has changed since the files were written")
    if index.get("ratedAsKind") not in {p["code"] for p in json.loads(LENS.read_text(encoding="utf-8"))["products"]}:
        errors.append(f"{index.get('ratedAsKind')} is no longer in the banking list")
    if not offline:
        try:
            held = datetime.date.fromisoformat(index["cycle"])
            for year, month in quarters(datetime.date.today()):
                if (year, month) <= (held.year, held.month):
                    break
                request = urllib.request.Request(ZIP_URL.format(year=year, month=month), headers={"User-Agent": "Mozilla/5.0", "Range": "bytes=0-1"})
                try:
                    with urllib.request.urlopen(request, timeout=60) as response:
                        if response.read(2) == b"PK":
                            errors.append(f"the NCUA has published {year}-{month:02d}, the files were written from {index['cycle']}: run --write")
                            break
                except urllib.error.HTTPError:
                    continue
        except Exception as error:  # the publisher being down is not a fault in the files
            print(f"  could not reach the NCUA ({error}); offline checks only")
    return errors


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--write", action="store_true")
    parser.add_argument("--check", action="store_true")
    parser.add_argument("--offline", action="store_true")
    parser.add_argument("--zip", help="read this downloaded quarterly zip instead of fetching one")
    args = parser.parse_args()
    source = json.loads(SOURCE.read_text(encoding="utf-8"))
    if args.write:
        if args.zip:
            url, body = source["file"], Path(args.zip).read_bytes()
        else:
            url, body = newest()
        index = write(url, read_rows(body), source)
        print(f"wrote {len(index['states'])} state files: {index['offices']} offices, {index['banks']} credit unions, {index['towns']} towns, quarter ending {index['cycle']}")
    if args.check or not args.write:
        errors = check(args.offline)
        print("Credit union offices by town")
        for error in errors:
            print("  FAIL " + error)
        if errors:
            return 1
        index = json.loads((OUT / "index.json").read_text(encoding="utf-8"))
        print(f"  {index['offices']} offices of {index['banks']} credit unions in {index['towns']} towns, quarter ending {index['cycle']}, read {index['seen']}; "
              f"{index.get('unplaced', 0)} offices abroad are left out; files in step")
    return 0


if __name__ == "__main__":
    sys.exit(main())
