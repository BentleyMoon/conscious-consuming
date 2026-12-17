#!/usr/bin/env python3
"""Community development lenders by town, from the CDFI Fund's list of certified CDFIs.

The United States Treasury's CDFI Fund certifies banks, credit unions, loan funds and venture funds
whose main purpose is serving low-income people and places, and publishes the list as a spreadsheet
with each one's name, type, town, state and website. This script turns that spreadsheet into one
small file per state, in the same shape as the bank offices written by fetch_fdic_offices.py, so the
banking page can show the community development lenders based in a reader's town beside the banks
and credit unions with an office there.

The list gives one address per lender, so each counts once, in the town of that address.

  --write [--xlsx FILE]  read the newest list (or a downloaded one) and rewrite app/data/places/us-cdfi/
  --check                compare the files with their own index, and look for a newer list
  --check --offline      compare the files with their own index only

The spreadsheet is read with the standard library: an .xlsx file is a zip of XML.
"""

from __future__ import annotations

import argparse
import datetime
import io
import json
import re
import sys
import urllib.request
import zipfile
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "content" / "places" / "us-cdfi.json"
OUT = ROOT / "app" / "data" / "places" / "us-cdfi"
LINK = re.compile(r'href="?([^"\s>]*CDFI_Cert_List[^"\s>]*[.]xlsx)', re.I)  # the page writes attributes unquoted
MAIN = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"

sys.path.insert(0, str(Path(__file__).resolve().parent))
from fetch_fdic_offices import STATES, dump  # noqa: E402  the same state names and file writer
from fetch_ncua_branches import plain_case, town_key  # noqa: E402  the same name and town casing

# The list's own words for each type, and how the page says them.
KINDS = {
    "loan fund": "loan fund",
    "credit union": "credit union",
    "bank or thrift": "bank",
    "bank": "bank",
    "depository institution holding company": "bank holding company",
    "bank holding company": "bank holding company",
    "venture capital": "venture fund",
    "venture capital fund": "venture fund",
}


def get(url: str) -> bytes:
    request = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(request, timeout=120) as response:
        return response.read()


def newest_url(page: str) -> str:
    html = get(page).decode("utf-8", "replace")
    found = LINK.findall(html)
    if not found:
        raise SystemExit(f"CDFI Fund: no certified list linked from {page}")
    url = found[0]
    return url if url.startswith("http") else "https://www.cdfifund.gov" + url


def read_rows(body: bytes) -> tuple[str, list[dict]]:
    """Return the list's 'as of' date and its rows, keyed by the header row's own column names."""
    with zipfile.ZipFile(io.BytesIO(body)) as book:
        shared = [
            "".join(t.text or "" for t in si.iter(MAIN + "t"))
            for si in ET.fromstring(book.read("xl/sharedStrings.xml")).findall(MAIN + "si")
        ]
        sheet = ET.fromstring(book.read("xl/worksheets/sheet1.xml"))
    table = []
    for row in sheet.iter(MAIN + "row"):
        cells = {}
        for cell in row.findall(MAIN + "c"):
            col = re.match(r"[A-Z]+", cell.get("r")).group(0)
            value, inline = cell.find(MAIN + "v"), cell.find(MAIN + "is")
            if cell.get("t") == "s" and value is not None:
                cells[col] = shared[int(value.text)]
            elif inline is not None:
                cells[col] = "".join(t.text or "" for t in inline.iter(MAIN + "t"))
            elif value is not None:
                cells[col] = value.text or ""
        table.append(cells)
    as_of = ""
    header_at = None
    for i, cells in enumerate(table):
        text = " ".join(cells.values())
        m = re.search(r"as of ([A-Z][a-z]+ \d{1,2}, \d{4})", text)
        if m and not as_of:
            as_of = datetime.datetime.strptime(m.group(1), "%B %d, %Y").date().isoformat()
        if "Organization Name" in cells.values():
            header_at = i
            break
    if header_at is None or not as_of:
        raise SystemExit("CDFI list: the header row or the 'as of' date was not found; the layout has changed")
    header = {col: name.strip() for col, name in table[header_at].items()}
    rows = []
    for cells in table[header_at + 1:]:
        row = {header[col]: str(v).strip() for col, v in cells.items() if col in header}
        if row.get("Organization Name"):
            rows.append(row)
    return as_of, rows


def write(url: str, as_of: str, rows: list[dict], source: dict) -> dict:
    names: dict[str, str] = {}
    kinds: dict[str, str] = {}
    sites: dict[str, str] = {}
    by_state: dict[str, dict[str, list[str]]] = {}
    shown: dict[tuple[str, str], str] = {}
    unplaced = 0
    unknown_kinds = set()
    for n, row in enumerate(sorted(rows, key=lambda r: r["Organization Name"].lower()), start=1):
        state, town = row.get("State", "").strip().upper(), " ".join(row.get("City", "").split())
        if state not in STATES or not town:
            unplaced += 1
            continue
        key = str(n)
        name = row["Organization Name"].rstrip("`'").strip()
        names[key] = plain_case(name, initials=True) if name.isupper() else name
        kind = row.get("Financial Institution Type", "").strip().lower()
        if kind not in KINDS:
            unknown_kinds.add(kind)
        kinds[key] = KINDS.get(kind, kind)
        site = row.get("Organization Website", "").strip()
        if site and site not in {"-", "N/A"}:
            sites[key] = site if site.startswith("http") else "https://" + site
        label = shown.setdefault((state, town_key(town)), plain_case(town, initials=False) if town.isupper() or town.islower() else town)
        by_state.setdefault(state, {}).setdefault(label, []).append(key)
    if unknown_kinds:
        print(f"  note: types not in the word list, shown as written: {sorted(unknown_kinds)}")

    index_states = {}
    for state, towns in sorted(by_state.items()):
        keys = sorted({k for ks in towns.values() for k in ks}, key=int)
        dump(OUT / f"{state}.json", {
            "state": state,
            "banks": {k: names[k] for k in keys},
            "kinds": {k: kinds[k] for k in keys},
            "sites": {k: sites[k] for k in keys if k in sites},
            "towns": {town: sorted(([k, 1] for k in ks), key=lambda pair: names[pair[0]].lower()) for town, ks in sorted(towns.items())},
        })
        index_states[state] = {"name": STATES[state], "offices": len(keys), "banks": len(keys), "towns": len(towns)}
    for stale in OUT.glob("*.json"):
        if stale.stem != "index" and stale.stem not in by_state:
            stale.unlink()
    index = {
        "by": source["by"], "what": source["what"], "source": source["source"], "api": url,
        "licence": source["licence"], "limits": source["limits"],
        "seen": datetime.date.today().isoformat(), "cycle": as_of,
        "offices": sum(s["offices"] for s in index_states.values()),
        "banks": sum(s["banks"] for s in index_states.values()),
        "towns": sum(s["towns"] for s in index_states.values()),
        "unplaced": unplaced, "states": index_states, "rated": {}, "oneAddress": True,
    }
    dump(OUT / "index.json", index)
    return index


def check(offline: bool) -> list[str]:
    errors: list[str] = []
    index_path = OUT / "index.json"
    if not index_path.exists():
        return ["app/data/places/us-cdfi/index.json is missing: run --write"]
    index = json.loads(index_path.read_text(encoding="utf-8"))
    total = 0
    for state, want in index["states"].items():
        path = OUT / f"{state}.json"
        if not path.exists():
            errors.append(f"{state}.json is missing")
            continue
        data = json.loads(path.read_text(encoding="utf-8"))
        got = sum(len(pairs) for pairs in data["towns"].values())
        if got != want["offices"] or len(data["towns"]) != want["towns"] or len(data["banks"]) != want["banks"]:
            errors.append(f"{state}.json does not match the index")
        for pairs in data["towns"].values():
            for key, _ in pairs:
                if key not in data["banks"] or key not in data["kinds"]:
                    errors.append(f"{state}.json names lender {key} without a name or type")
        total += got
    if total != index["offices"]:
        errors.append("the state files do not add up to the index totals")
    source = json.loads(SOURCE.read_text(encoding="utf-8"))
    if source["limits"] != index["limits"] or source["licence"] != index["licence"]:
        errors.append("content/places/us-cdfi.json has changed since the files were written: run --write")
    if not offline:
        try:
            url = newest_url(source["source"])
            if url != index["api"]:
                errors.append(f"the CDFI Fund links a newer list ({url}), the files were written from {index['api']}: run --write")
        except Exception as error:  # the publisher being down is not a fault in the files
            print(f"  could not reach the CDFI Fund ({error}); offline checks only")
    return errors


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--write", action="store_true")
    parser.add_argument("--check", action="store_true")
    parser.add_argument("--offline", action="store_true")
    parser.add_argument("--xlsx", help="read this downloaded list instead of fetching one")
    parser.add_argument("--url", help="the address the downloaded list came from")
    args = parser.parse_args()
    source = json.loads(SOURCE.read_text(encoding="utf-8"))
    if args.write:
        if args.xlsx:
            url, body = args.url or source["source"], Path(args.xlsx).read_bytes()
        else:
            url = newest_url(source["source"])
            body = get(url)
        as_of, rows = read_rows(body)
        index = write(url, as_of, rows, source)
        print(f"wrote {len(index['states'])} state files: {index['offices']} lenders in {index['towns']} towns, list as of {index['cycle']}; {index['unplaced']} without a US state")
    if args.check or not args.write:
        errors = check(args.offline)
        print("Community development lenders by town")
        for error in errors:
            print("  FAIL " + error)
        if errors:
            return 1
        index = json.loads((OUT / "index.json").read_text(encoding="utf-8"))
        print(f"  {index['offices']} certified lenders in {index['towns']} towns, list as of {index['cycle']}, read {index['seen']}; files in step")
    return 0


if __name__ == "__main__":
    sys.exit(main())
