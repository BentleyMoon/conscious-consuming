#!/usr/bin/env python3
"""Public libraries by town, from the Public Libraries Survey of the Institute of Museum and Library Services.

Each year every state's library agency reports its public libraries to IMLS, which publishes one row per outlet:
central library, branch, bookmobile or books-by-mail service, with its name, street address, town, ZIP code,
telephone and public service hours. This script turns the outlet file into one small file per state in the
ovs-places format, so the app can show the public libraries in a reader's town on the "near you" page.

  --write [--zip FILE --cycle DATE]   read the survey's zip (or a downloaded one) and rewrite app/data/places/us-public-libraries/
  --check                             compare the files with their own index, and with the publisher's file date
  --check --offline                   compare the files with their own index only
"""

from __future__ import annotations

import argparse
import csv
import datetime
import io
import json
import re
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "content" / "places" / "us-public-libraries.json"
OUT = ROOT / "app" / "data" / "places" / "us-public-libraries"
OUTLETS = "CSV/pls_fy24_outlet_pud24i.csv"
SYSTEMS = "CSV/PLS_FY24_AE_pud24i.csv"

sys.path.insert(0, str(Path(__file__).resolve().parent))
from fetch_fdic_offices import STATES, dump  # noqa: E402  the same state names and file writer
from fetch_hrsa_sites import day_of, get, site_link, town_name  # noqa: E402  the same fetch and clean-up helpers

FACTS = [
    {"key": "hours", "label": "Hours a week", "kind": "number"},
]
SMALL = {"a", "an", "and", "at", "by", "for", "in", "of", "on", "the", "to"}
UPPER = {"ne", "nw", "se", "sw", "po", "us", "la"}  # compass points, PO Box, US Highway, LA County


def title(raw: str) -> str:
    """The survey writes names in capitals; show them in title case, keeping short joining words low."""
    raw = " ".join(raw.split())
    if not raw.isupper():
        return raw
    words = []
    for i, w in enumerate(raw.lower().split(" ")):
        if w.strip(".,") in UPPER and not (w == "la" and i + 1 < len(raw.split(" ")) and raw.split(" ")[i + 1].lower() not in ("county",)):
            words.append(w.upper())
        elif i and w in SMALL:
            words.append(w)
        elif re.fullmatch(r"(?:[a-z]\.){2,}", w):  # initials such as "d.c."
            words.append(w.upper())
        else:
            words.append("-".join(p[:1].upper() + p[1:] for p in w.split("-")))
    return " ".join(words).replace("Mc ", "Mc").replace("'S ", "'s ")


def phone(raw: str) -> str:
    d = re.sub(r"\D", "", raw or "")
    return f"{d[:3]}-{d[3:6]}-{d[6:]}" if len(d) == 10 else ""


def rows_of(z: zipfile.ZipFile, name: str) -> list[dict]:
    return list(csv.DictReader(io.StringIO(z.read(name).decode("cp1252"))))


def write(z: zipfile.ZipFile, source: dict, cycle: str) -> dict:
    systems = {r["FSCSKEY"]: title(r["LIBNAME"]) for r in rows_of(z, SYSTEMS)}
    states: dict[str, dict] = {}
    unplaced = left_out = 0
    for row in rows_of(z, OUTLETS):
        # Bookmobiles and books-by-mail services have no fixed address; "23" is the survey's code for temporarily closed.
        if row["C_OUT_TY"] not in ("CE", "BR") or row["STATSTRU"] == "23":
            left_out += 1
            continue
        st, town = row["STABR"].strip(), town_name(row["CITY"])
        if st not in STATES or not town:
            unplaced += 1
            continue
        facts = {}
        # Hours are shown only where the library reported them (flag R_24); the survey's estimates are left out.
        try:
            hours, weeks = float(row["HOURS"]), float(row["WKS_OPEN"])
        except ValueError:
            hours = weeks = 0
        if row["F_HOURS"] == "R_24" and row["F_WKSOPN"] == "R_24" and hours > 0 and weeks > 0:
            facts["hours"] = round(hours / weeks)
        name = title(row["LIBNAME"])
        place = {
            "name": name,
            "kind": "Central library" if row["C_OUT_TY"] == "CE" else "",
            "operator": systems.get(row["FSCSKEY"], ""),
            "address": title(row["ADDRESS"]),
            "zip": row["ZIP"].strip()[:5],
            "phone": phone(row["PHONE"]),
            "facts": facts,
        }
        place = {k: v for k, v in place.items() if v or k in ("name", "facts")}
        # LIBID is the state's own code and repeats across a system's branches; the survey's key and sequence do not.
        pid = f"{row['FSCSKEY']}-{row['FSCS_SEQ']}"
        s = states.setdefault(st, {"places": {}, "towns": {}})
        s["places"][pid] = place
        s["towns"].setdefault(town, []).append(pid)
    OUT.mkdir(parents=True, exist_ok=True)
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
    print(f"  left out {left_out} bookmobiles, books-by-mail services and temporarily closed outlets")
    return index


def check(offline: bool) -> list[str]:
    errors: list[str] = []
    index_path = OUT / "index.json"
    if not index_path.exists():
        return ["app/data/places/us-public-libraries/index.json is missing: run --write"]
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
            errors.append(f"content/places/us-public-libraries.json ({k}) has changed since the files were written: run --write")
    if not offline:
        try:
            _, stamp = get(source["api"], method="HEAD")
            if stamp and day_of(stamp) > index["cycle"]:
                print(f"  IMLS's file is dated {day_of(stamp)}; these were written from {index['cycle']} (refresh with --write)")
        except Exception as error:  # the publisher being down is not a fault in the files
            print(f"  could not reach IMLS ({error}); offline checks only")
    return errors


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--write", action="store_true")
    parser.add_argument("--check", action="store_true")
    parser.add_argument("--offline", action="store_true")
    parser.add_argument("--zip", help="read this downloaded zip instead of fetching one")
    parser.add_argument("--cycle", help="the date of the downloaded file (YYYY-MM-DD)")
    args = parser.parse_args()
    source = json.loads(SOURCE.read_text(encoding="utf-8"))
    if args.write:
        if args.zip:
            body, cycle = Path(args.zip).read_bytes(), args.cycle or datetime.date.today().isoformat()
        else:
            body, stamp = get(source["api"])
            cycle = day_of(stamp)
        index = write(zipfile.ZipFile(io.BytesIO(body)), source, cycle)
        print(f"wrote {len(index['states'])} state files: {index['places']} libraries in {index['towns']} towns, file of {index['cycle']}; {index['unplaced']} without a US state or town")
    if args.check or not args.write:
        errors = check(args.offline)
        print("Public libraries by town")
        for error in errors:
            print("  FAIL " + error)
        if errors:
            return 1
        index = json.loads((OUT / "index.json").read_text(encoding="utf-8"))
        print(f"  {index['places']} libraries in {index['towns']} towns, file of {index['cycle']}, read {index['seen']}; files in step")
    return 0


if __name__ == "__main__":
    sys.exit(main())
