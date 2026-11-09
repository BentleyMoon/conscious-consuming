#!/usr/bin/env python3
"""Parse one openFDA food-enforcement snapshot into pet-product recall observations.

The capture query matches words, so it also returns "PET bottle" drinks, "Diet" sodas and hot-dog buns. A record is
kept only when its product description names a pet product (PET_PRODUCT below) and does not match a known false
phrase (NOT_PET). Kept and excluded records are both written, with the rule that decided each, so the filter can be
reviewed. Observations are scalar facts with the recall number as the source pointer: no prose, no criterion choice,
no score, and no entity mapping (that is a separate reviewed step).
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from tracked_io import write_text  # noqa: E402
from snapshot import verify_snapshot  # noqa: E402

# Held, not in observations/: build_evidence.py joins everything there and needs a reviewed mapping. These records
# have none, and the endpoint lacks FDA's pet-food recalls (see limits), so they must not become evidence.
OBSERVATIONS = HERE / "observations-held"
PARSER = {"id": "openfda-enforcement-parser", "version": "0.1.0"}
PET_PRODUCT = re.compile(r"\b(dog|cat|pet)s?\s+(food|treats?|kibble|diet|chews?)\b|\bfor\s+(dogs|cats|pets)\b|\bfreshpet\b", re.I)
NOT_PET = re.compile(r"\bpet\s+bottle\b|\bhot\s+dogs?\b|\bchili\s+cheese\s+dogs?\b", re.I)
FIELDS = ("recall_number", "event_id", "recalling_firm", "product_description", "classification", "status",
          "report_date", "recall_initiation_date", "reason_for_recall", "distribution_pattern", "voluntary_mandated")


FIRM = re.compile(r"\b(dog|cat|pet)s?\s+(food|treats?)\s+(inc|co|llc|company|corp)\b", re.I)


def classify(description: str) -> str:
    text = NOT_PET.sub(" ", description)
    if not PET_PRODUCT.search(text):
        return "excluded: non-pet phrase" if NOT_PET.search(description) else "excluded: no pet product named"
    if not PET_PRODUCT.search(FIRM.sub(" ", text)):
        return "review: pet-food firm named, product may be an ingredient"
    return "kept: pet product"


def parse(manifest_path: Path) -> dict:
    manifest = verify_snapshot(manifest_path)
    payload = json.loads((manifest_path.parent / manifest["response"]["payload"]).read_text(encoding="utf-8"))
    records = payload.get("results", [])
    if payload.get("meta", {}).get("results", {}).get("total") != len(records):
        raise ValueError("snapshot is a partial page; capture all matched records before parsing")
    kept, excluded = [], []
    for record in records:
        decision = classify(record.get("product_description", ""))
        row = {key: record.get(key) for key in FIELDS}
        row["filter"] = decision
        (excluded if decision.startswith("excluded") else kept).append(row)
    return {
        "format": "open-values-register-observations", "version": "1.0.0", "registerId": "openfda-recalls",
        "snapshot": {"manifest": str(manifest_path.relative_to(HERE.parents[1])).replace("\\", "/"),
                     "snapshotId": manifest["snapshotId"], "payloadSha256": manifest["response"]["sha256"]},
        "parser": PARSER, "targets": [],
        "filter": {"pet_product": PET_PRODUCT.pattern, "not_pet": NOT_PET.pattern},
        "counts": {"matched_by_query": len(records), "kept": len(kept), "excluded": len(excluded)},
        "observations": kept, "excluded": excluded,
        "limits": ["A record here means FDA published an enforcement report; absence of a brand means only that this "
                   "query on this date found none, never that a product is safe.",
                   "openFDA food enforcement lacks FDA's pet-food recalls: recalls by Hill's Pet Nutrition (2019), "
                   "Midwestern Pet Foods (2020-21) and Diamond Pet Foods (2012) return no records (checked 2026-11-08). "
                   "This endpoint cannot support any absence statement for pet food; FDA's recall list on fda.gov can.", "No entity mapping yet: targets is empty until a reviewed map exists."],
    }


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("manifest", type=Path)
    args = ap.parse_args(argv)
    result = parse(args.manifest.resolve())
    out = OBSERVATIONS / f"openfda-recalls-{result['snapshot']['snapshotId']}.observations.json"
    write_text(out, json.dumps(result, indent=2, ensure_ascii=False) + "\n")
    print(out.name, result["counts"])
    return 0


if __name__ == "__main__":
    sys.exit(main())
