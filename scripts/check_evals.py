"""Validate the deterministic structure and fixture paths of skill evaluation data."""

import json
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]


def require(condition: bool, message: str) -> None:
    """Raise a readable validation error regardless of Python optimization settings."""
    if not condition:
        raise ValueError(message)


def read_json(path: Path) -> Any:
    """Read a JSON dataset and attach its path to decoding errors."""
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as error:
        raise ValueError(f"{path}: {error}") from error


def check_fixture(folder: Path, value: object) -> None:
    """Keep fixture references within their skill's evaluation directory."""
    require(isinstance(value, str) and bool(value.strip()), f"{folder}: invalid fixture reference")
    if not isinstance(value, str):
        return
    if folder.name == "project-discovery" and value == "CodeRitual repository at the revision under evaluation":
        return
    fixture = (folder / value).resolve()
    require(fixture.is_relative_to(folder) and fixture.exists(), f"{folder}: missing or external fixture {value}")


def check_skill(name: str) -> None:
    """Validate one skill's independent behavior and activation datasets."""
    folder = ROOT / "evals" / name
    behavior = read_json(folder / "behavior.json")
    require(isinstance(behavior, dict) and behavior.get("skill_name") == name,
            f"{name}: behavior dataset must identify the skill")
    rows = behavior.get("evals")
    require(isinstance(rows, list) and len(rows) >= 2, f"{name}: at least two behavior cases are required")
    ids: set[int] = set()
    for row in rows:
        require(isinstance(row, dict), f"{name}: behavior case must be an object")
        case_id = row.get("id")
        require(type(case_id) is int and case_id not in ids, f"{name}: invalid or duplicate case ID")
        ids.add(case_id)
        require(isinstance(row.get("prompt"), str) and bool(row["prompt"].strip()), f"{name}: missing prompt")
        checks = row.get("expectations")
        require(isinstance(checks, list) and bool(checks) and
                all(isinstance(check, str) and check.strip() for check in checks), f"{name}: missing expectations")
        check_fixture(folder, row.get("fixture"))

    prompts = read_json(folder / "activation.json")
    require(isinstance(prompts, list), f"{name}: activation dataset must be a list")
    labels: dict[str, set[bool]] = {"development": set(), "held-out": set()}
    for row in prompts:
        require(isinstance(row, dict), f"{name}: activation case must be an object")
        split, label, query = row.get("split"), row.get("should_trigger"), row.get("query")
        require(isinstance(split, str) and split in labels and type(label) is bool and
                isinstance(query, str) and bool(query.strip()), f"{name}: invalid activation case")
        labels[split].add(label)
        if "fixture" in row:
            check_fixture(folder, row["fixture"])
    require(all(values == {True, False} for values in labels.values()),
            f"{name}: each activation split needs positive and negative prompts")


if __name__ == "__main__":
    try:
        catalog = sorted(path.parent.name for path in (ROOT / "skills").glob("*/SKILL.md"))
        require(bool(catalog), "No public skills found")
        for skill in catalog:
            check_skill(skill)
    except ValueError as error:
        raise SystemExit(str(error)) from error
    print(f"Verified evaluation datasets for {len(catalog)} public skills.")
