"""Day 24, Challenge 2: quality gates. A change may merge only if the answers are still good enough.

Tests prove the code does what we wrote. A quality gate proves the ANSWERS are still good: it measures
the RAG assistant, the Text-to-SQL assistant and the knowledge base, compares each number with a limit
the client agreed, and fails the build when a "fail" limit is broken. A "warn" limit is reported only.
"""
from __future__ import annotations

import json
import math
from pathlib import Path

RULES_PATH = Path("config/gates.json")


def load_rules(path: Path = RULES_PATH) -> dict:
    """Given. {gate name: {"min" or "max": number, "level": "fail" or "warn", "why": text}}."""
    return json.loads(Path(path).read_text(encoding="utf-8"))["gates"]


# ---------- Challenge 2 ----------

def check(name: str, value, rule: dict) -> dict:
    """One gate. Compare one measured value with its rule."""
    if ("min" in rule) == ("max" in rule):
        raise ValueError(f"{name}: specify exactly one of min or max")
    level = rule.get("level", "fail")
    if level not in ("fail", "warn"):
        raise ValueError(f"{name}: unknown gate level {level!r}")
    minimum = "min" in rule
    limit = rule["min" if minimum else "max"]
    if not math.isfinite(limit):
        raise ValueError(f"{name}: limit must be finite")
    measurable = value is not None and math.isfinite(value)
    if not measurable:
        level = "fail"
    ok = measurable and (value >= limit if minimum else value <= limit)
    return {
        "gate": name,
        "value": value,
        "limit": f"{'>=' if minimum else '<='} {limit}",
        "level": level,
        "ok": ok,
    }


def run_gates(measures: dict, rules: dict) -> list[dict]:
    """Every gate in rules, in the order of rules."""
    if not rules:
        raise ValueError("No quality gate rules configured")
    return [check(name, measures.get(name), rule) for name, rule in rules.items()]


def verdict(results: list[dict]) -> tuple[str, int]:
    """The build's answer, and the exit code CI reads."""
    failed = 0
    warnings = 0
    for result in results:
        level = result["level"]
        if level not in ("fail", "warn"):
            raise ValueError(f"Unknown gate level {level!r}")
        if not result["ok"]:
            if level == "fail":
                failed += 1
            else:
                warnings += 1
    if failed:
        return f"RED: {failed} gate(s) failed", 1
    if warnings:
        return f"GREEN with {warnings} warning(s)", 0
    return "GREEN", 0
