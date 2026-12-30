"""Rank unique constructions. The evidence remains in the decision record."""
import argparse
import json
from pathlib import Path

WEIGHTS = {"fit": 30, "distinction": 25, "function": 20, "hook": 15, "craft": 10}


def rank(records, sketch=False):
    if not isinstance(records, list) or not records:
        raise ValueError("Expected a nonempty array")
    fields = ("fit", "distinction", "hook") if sketch else tuple(WEIGHTS)
    maximum = 5 * sum(WEIGHTS[key] for key in fields)
    seen = set()
    ranked = []
    rejected = []

    for item in records:
        if not isinstance(item, dict):
            raise ValueError("Candidate must be an object")
        name = item.get("id")
        if not isinstance(name, str) or not name.strip() or name in seen:
            raise ValueError(f"Missing or duplicate ID {name!r}")
        seen.add(name)

        gates = item.get("gates", {})
        if not isinstance(gates, dict) or (not sketch and not gates):
            raise ValueError(f"{name} needs applicable gates")
        if any(not key.strip() or state not in ("pass", "fail", "pending")
               for key, state in gates.items()):
            raise ValueError(f"{name} has an invalid gate")
        failed = [key for key, state in gates.items() if state == "fail"]
        if failed:
            rejected.append({"id": name, "failed": failed})
            continue

        scores = item.get("scores")
        if not isinstance(scores, dict) or set(scores) != set(fields):
            raise ValueError(f"{name} requires scores for {fields}")
        ratings = [scores[key] for key in fields]
        if any(type(value) is not int or not 1 <= value <= 5 for value in ratings):
            raise ValueError(f"{name} needs integer scores from 1 through 5")

        weighted = sum(scores[key] * WEIGHTS[key] for key in fields)
        pending = [key for key, state in gates.items() if state == "pending"]
        order = (-weighted, *(-n for n in ratings), name)
        ranked.append((order, {"id": name, "total": round(100 * weighted / maximum, 2),
                              "pending": pending}))
    return {"ranking": [row for _, row in sorted(ranked)],
            "rejected": sorted(rejected, key=lambda row: row["id"])}


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("file", type=Path)
    parser.add_argument("--sketch", action="store_true")
    args = parser.parse_args()
    try:
        result = rank(json.loads(args.file.read_text()), args.sketch)
    except (OSError, ValueError) as error:
        parser.error(str(error))
    print(json.dumps(result, indent=2))
