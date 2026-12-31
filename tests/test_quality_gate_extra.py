import math

import pytest

from gates.quality import check, run_gates, verdict


@pytest.mark.parametrize("value", [None, math.nan, math.inf])
def test_missing_or_nonfinite_warning_measure_blocks_release(value):
    result = check("kb_stale", value, {"max": 0, "level": "warn"})
    assert not result["ok"]
    assert result["level"] == "fail"
    assert verdict([result]) == ("RED: 1 gate(s) failed", 1)


@pytest.mark.parametrize("rule", [{}, {"min": 0, "max": 1}, {"min": 0, "level": "typo"}])
def test_invalid_rules_are_rejected(rule):
    with pytest.raises(ValueError):
        check("invalid", 0, rule)


def test_empty_rules_cannot_pass():
    with pytest.raises(ValueError):
        run_gates({}, {})
