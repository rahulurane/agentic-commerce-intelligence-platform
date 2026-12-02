"""Regression tests for the demo warm-up gate (cold-start consumer-group join)."""

from __future__ import annotations

import sys
from pathlib import Path
from typing import Any

import httpx

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import demo  # noqa: E402
from seed import SCENARIOS  # noqa: E402


class _Clock:
    def __init__(self) -> None:
        self.t = 0.0

    def now(self) -> float:
        return self.t

    def sleep(self, s: float) -> None:
        self.t += s


def _client(partials: list[bool], bodies: list[dict[str, Any]]) -> httpx.Client:
    answers = iter(partials)

    def handler(request: httpx.Request) -> httpx.Response:
        import json

        bodies.append(json.loads(request.content))
        return httpx.Response(200, json={"decision": "CHALLENGE", "partial": next(answers)})

    return httpx.Client(transport=httpx.MockTransport(handler))


def test_warmup_retries_until_all_verdicts_arrive() -> None:
    clock, bodies = _Clock(), []
    with _client([True, True, False], bodies) as c:
        ok = demo.wait_until_ready(c, "http://x", 60, 2, clock.sleep, clock.now)
    assert ok and len(bodies) == 3
    keys = {b["idempotency_key"] for b in bodies}
    assert len(keys) == 3
    scenario_keys = {f"idem_demo_{s.name}" for s in SCENARIOS}
    assert not keys & scenario_keys
    assert {b["customer_id"] for b in bodies}.isdisjoint({s.customer_id for s in SCENARIOS})


def test_warmup_times_out_when_agents_never_answer() -> None:
    clock = _Clock()
    with _client([True] * 100, []) as c:
        assert not demo.wait_until_ready(c, "http://x", 10, 2, clock.sleep, clock.now)


def test_partial_decision_reports_agents_not_ready() -> None:
    scenario = SCENARIOS[0]
    failures = demo._check_scenario(scenario, {"decision": "CHALLENGE", "partial": True})
    assert any("agents not ready" in f for f in failures)
