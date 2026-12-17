#!/usr/bin/env python3
"""Farmers markets by town, from USDA's National Farmers Market Directory.

USDA's Agricultural Marketing Service keeps the Local Food Directories (farmers markets, CSAs, food hubs, on-farm
markets), built with Michigan State University. Its data sharing page offers each directory whole, without a key:
the "Download Selected Directory Data" button there. Every listing has its own page at USDA with the season, days and
contact details. This script turns the downloaded farmers market file into one small file per state in the
ovs-places format, so the app can show the markets in a reader's town on the "near you" page for farmers markets.

The download refuses requests that do not come from a web browser, so --write reads a file saved from that button
(the file is JSON, though the page calls it CSV) and does not fetch one itself.

  --write --file FILE [--places GAZ] [--cycle YYYY-MM-DD]
        rewrite app/data/places/us-farmers-markets/ from a saved file; GAZ is the Census Bureau's Gazetteer place
        file, used only to place a market whose address gives no town, by its coordinates
  --check   compare the files with their own index and the source record (always offline)
"""

from __future__ import annotations

import argparse
import collections
import datetime
import json
import math
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "content" / "places" / "us-farmers-markets.json"
OUT = ROOT / "app" / "data" / "places" / "us-farmers-markets"

sys.path.insert(0, str(Path(__file__).resolve().parent))
from fetch_fdic_offices import STATES, dump  # noqa: E402  the same state names and file writer

FACTS = [
    {"key": "snap", "label": "Takes SNAP (EBT)", "kind": "flag", "only": True},
    {"key": "wic", "label": "Takes WIC farmers market benefits", "kind": "flag", "only": True},
    {"key": "senior", "label": "Takes senior farmers market coupons", "kind": "flag", "only": True},
    {"key": "indoor", "label": "Indoors for some or all of the season", "kind": "flag"},
]

BY_NAME = {v.lower(): k for k, v in STATES.items()}
STATE_TOKEN = re.compile(r"(?:^|[,\s])(" + "|".join(sorted((re.escape(n) for n in BY_NAME), key=len, reverse=True))
                         + r"|[A-Z]{2}\.?)(?:[,\s]+[A-Z]{2})?(?:[,\s]+(\d{5})(?:-\d{4})?)?(?=$|[\s,])", re.I)
# Words the Census Bureau puts after a place's name (its legal/statistical area description).
LSAD = re.compile(r"\s+(city \(balance\)|town \(balance\)|city and borough|consolidated government \(balance\)|metropolitan government \(balance\)|"
                  r"unified government \(balance\)|urban county|city|town|village|borough|CDP|municipality|"
                  r"comunidad|zona urbana|corporation|plantation|charter township|township|county)$", re.I)


def clean(text: str | None) -> str:
    return " ".join(str(text or "").split())


def town_name(raw: str) -> str:
    raw = clean(raw).strip(" ,.")
    return raw.title() if raw.isupper() or raw.islower() else raw


def split_address(raw: str, names: dict[str, set[str]] | None = None) -> tuple[str, str, str, str]:
    """(street, town, state code, zip) from one text field. The directory's addresses come in several shapes:
    '7350 Pine Creek Road, Colorado Springs, Colorado 80919', '2220 Ventura Blvd, Camarillo, CA, USA',
    '101 W. Main Street Waxahachie, TX 75165' (the town run into the street), 'Flagstaff AZ 86004, US', and some
    with a note on parking after the ZIP code. names: the Census place names of the state, lower case, used to find a
    town run into the street."""
    text = re.sub(r"[,\s]+(USA|US|United States)\s*$", "", clean(raw), flags=re.I)
    st, zip5, before = "", "", ""
    for m in STATE_TOKEN.finditer(text):
        token = m.group(1)
        if len(token.rstrip(".")) == 2 and not token.isupper():
            continue  # "In", "Or", "Me" are words; a state code is written in capitals
        code = BY_NAME.get(token.lower().rstrip("."), token.upper() if token.upper() in STATES else "")
        if not code:
            continue
        tail = text[m.end():]
        # A state counts when a ZIP code, a comma or the end follows it, so "Washington Street" is not a state.
        if m.group(2) or not tail.strip() or tail.lstrip().startswith(","):
            st, zip5, before = code, m.group(2) or "", text[: m.start()]
    if not st:
        return "", "", "", ""
    before = before.strip(" ,")
    street, town = "", ""
    if "," in before:
        street, town = before.rsplit(",", 1)
        if re.search(r"\d", town):  # the last part is a street: look for a town at its end
            street, town = before, ""
    else:
        street = before
    known = (names or {}).get(st, set())
    if town and known and town.strip().lower() not in known:
        # A town written with a note before it ("behind Regions Bank Jacksonville") or a Census area word after it.
        bare = LSAD.sub("", town.strip())
        if bare.lower() in known:
            town = bare
        else:
            words = town.split()
            for n in range(min(4, len(words) - 1), 0, -1):
                cand = " ".join(words[-n:]).strip(" ,.")
                if cand.lower() in known:
                    town = cand
                    break
    if not town and known:
        words = street.split()
        for n in range(min(4, len(words)), 0, -1):
            cand = " ".join(words[-n:]).strip(" ,.")
            if cand.lower() in known:
                street, town = " ".join(words[:-n]), cand
                break
    if not town and street and not re.search(r"\d", street) and "," not in street:
        street, town = "", street
    return clean(street).strip(" ,"), town_name(town), st, zip5


def read_places(path: Path | None) -> dict[str, list[tuple[str, float, float]]]:
    """Census Gazetteer places by state: (name without its area word, latitude, longitude)."""
    out: dict[str, list[tuple[str, float, float]]] = collections.defaultdict(list)
    if not path:
        return out
    with open(path, encoding="utf-8") as handle:
        head = [h.strip() for h in handle.readline().split("\t")]
        for line in handle:
            row = dict(zip(head, (c.strip() for c in line.split("\t"))))
            try:
                out[row["USPS"]].append((LSAD.sub("", row["NAME"]), float(row["INTPTLAT"]), float(row["INTPTLONG"])))
            except (KeyError, ValueError):
                continue
    return out


def grid_of(gaz: dict[str, list[tuple[str, float, float]]]) -> dict[tuple[int, int], list[tuple[str, str, float, float]]]:
    grid: dict[tuple[int, int], list[tuple[str, str, float, float]]] = collections.defaultdict(list)
    for st, places in gaz.items():
        for name, lat, lon in places:
            grid[(math.floor(lat), math.floor(lon))].append((st, name, lat, lon))
    return grid


def nearest(grid: dict, lat: float, lon: float, st: str = "") -> tuple[str, str, float]:
    """The Census place whose inner point is nearest (state, name, km), within the state when one is known."""
    best, km = ("", ""), 1e9
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            for pst, name, plat, plon in grid.get((math.floor(lat) + dy, math.floor(lon) + dx), ()):
                if st and pst != st:
                    continue
                d = math.hypot((plat - lat) * 111.0, (plon - lon) * 111.0 * math.cos(math.radians(lat)))
                if d < km:
                    best, km = (pst, name), d
    return best[0], best[1], km


def facts_of(row: dict) -> dict:
    fnap = clean(row.get("FNAP")) + ";" + clean(row.get("SNAP_option"))
    indoor = clean(row.get("location_indoor")).lower()
    on = {
        "snap": "SNAP" in fnap or "EBT" in fnap,
        "wic": "WIC" in fnap,
        "senior": "Senior Farmers Market" in fnap,
        "indoor": indoor.startswith(("yes", "part", "entire")),
    }
    return {k: True for k, v in on.items() if v}  # a flag is written only when the listing records it


def write(rows: list[dict], source: dict, cycle: str, gaz: dict) -> dict:
    states: dict[str, dict] = {}
    unplaced, by_coords, kinds = [], 0, collections.Counter()
    seen_ids: set[str] = set()
    names = {st: {n.lower() for n, _, _ in places} for st, places in gaz.items()}
    grid = grid_of(gaz)
    for row in rows:
        pid = clean(row.get("listing_id"))
        if not pid or pid in seen_ids:
            continue
        seen_ids.add(pid)
        street, town, st, zip5 = split_address(row.get("location_address") or "", names)
        try:
            lat, lon = float(row.get("location_y")), float(row.get("location_x"))
        except (TypeError, ValueError):
            lat = lon = None
        if not town and lat is not None and grid:
            # No town in the address: the nearest Census place to the listing's own coordinates, within 15 km.
            pst, near, km = nearest(grid, lat, lon, st if st in STATES else "")
            if near and km <= 15:
                st, town = st if st in STATES else pst, near
                by_coords += 1
        if st not in STATES or not town:
            unplaced.append(pid)
            continue
        updated = clean(row.get("update_time"))[:10]
        web = clean(row.get("webscriping")) == "1"
        kinds["web" if web else "market"] += 1
        place = {
            "name": clean(row.get("listing_name")),
            "address": street,
            "zip": zip5,
            "facts": facts_of(row),
            "updated": updated if re.match(r"^\d{4}-\d{2}-\d{2}$", updated) else "",
            "web": web,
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
    years = collections.Counter(p.get("updated", "")[:4] for s in states.values() for p in s["places"].values()
                                if not p.get("web"))
    index = {
        "format": "ovs-places", "version": "0.1.0", "id": source["id"], "decision": source["decision"],
        "by": source["by"], "what": source["what"], "source": source["source"], "api": source["api"],
        "record": source["record"], "licence": source["licence"], "terms": source["terms"], "limits": source["limits"],
        "seen": datetime.date.today().isoformat(), "cycle": cycle, "facts": FACTS,
        "places": sum(v["places"] for v in summary.values()), "towns": sum(v["towns"] for v in summary.values()),
        "unplaced": len(unplaced), "placedByCoordinates": by_coords,
        "listings": {"web": kinds["web"], "market": kinds["market"],
                     "marketSince2025": sum(n for y, n in years.items() if y >= "2025")},
        "states": summary,
    }
    dump(OUT / "index.json", index)
    return index


def check() -> list[str]:
    errors: list[str] = []
    index_path = OUT / "index.json"
    if not index_path.exists():
        return ["app/data/places/us-farmers-markets/index.json is missing: run --write"]
    index = json.loads(index_path.read_text(encoding="utf-8"))
    keys = {f["key"] for f in index["facts"]}
    if "{id}" not in index.get("record", ""):
        errors.append("the index names no page per listing (record with {id}), so a market would carry no source of its own")
    total, web = 0, 0
    for st, want in index["states"].items():
        path = OUT / f"{st}.json"
        if not path.exists():
            errors.append(f"{st}.json is missing")
            continue
        data = json.loads(path.read_text(encoding="utf-8"))
        listed = [i for ids in data["towns"].values() for i in ids]
        if len(data["places"]) != want["places"] or len(data["towns"]) != want["towns"] or sorted(listed) != sorted(data["places"]):
            errors.append(f"{st}.json does not match the index, or a place sits in no town or in two")
        bad = [pid for pid, p in data["places"].items()
               # Each market's own source is its listing page at USDA, built from its listing id.
               if not p.get("name") or set(p.get("facts", {})) - keys or not pid.isdigit()]
        if bad:
            errors.append(f"{st}.json place {bad[0]} has no name, no USDA listing id, or a fact the index does not declare")
        web += sum(1 for p in data["places"].values() if p.get("web"))
        total += len(data["places"])
    if total != index["places"]:
        errors.append("the state files do not add up to the index total")
    if web != index["listings"]["web"] or total - web != index["listings"]["market"]:
        errors.append("the count of web-gathered listings does not match the index")
    source = json.loads(SOURCE.read_text(encoding="utf-8"))
    for k in ("limits", "licence", "by", "what", "record", "source"):
        if source.get(k) != index.get(k):
            errors.append(f"content/places/us-farmers-markets.json ({k}) has changed since the files were written: run --write")
    return errors


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--write", action="store_true")
    parser.add_argument("--check", action="store_true")
    parser.add_argument("--offline", action="store_true", help="accepted for symmetry with the other lists; --check never fetches")
    parser.add_argument("--file", help="the directory file saved from USDA's data sharing page")
    parser.add_argument("--places", help="the Census Gazetteer place file (2023_Gaz_place_national.txt)")
    parser.add_argument("--cycle", help="the date the file was saved (YYYY-MM-DD)")
    args = parser.parse_args()
    source = json.loads(SOURCE.read_text(encoding="utf-8"))
    if args.write:
        if not args.file:
            print("--write needs --file: save the farmers market file from " + source["source"])
            return 2
        rows = json.loads(Path(args.file).read_text(encoding="utf-8-sig"))
        index = write(rows, source, args.cycle or datetime.date.today().isoformat(),
                      read_places(Path(args.places) if args.places else None))
        print(f"wrote {len(index['states'])} state files: {index['places']} markets in {index['towns']} towns "
              f"({index['placedByCoordinates']} placed by coordinates), file of {index['cycle']}; "
              f"{index['unplaced']} without a US state or town")
    if args.check or not args.write:
        errors = check()
        print("Farmers markets by town")
        for error in errors:
            print("  FAIL " + error)
        if errors:
            return 1
        index = json.loads((OUT / "index.json").read_text(encoding="utf-8"))
        print(f"  {index['places']} markets in {index['towns']} towns, file of {index['cycle']}, read {index['seen']}; files in step")
    return 0


if __name__ == "__main__":
    sys.exit(main())
