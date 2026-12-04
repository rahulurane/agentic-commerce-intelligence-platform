"""Offline rationale: built only from real score/evidence/representation values."""

from __future__ import annotations

from datetime import UTC, datetime
from typing import Any

import httpx
import pytest

from acip_agent_common.graph import ScoreResult, build_agent_graph, run_agent_graph
from acip_agent_common.offline_rationale import build_offline_rationale
from acip_common.config import Settings
from acip_common.schemas import (
    CandidateRoute,
    DecisionHint,
    Evidence,
    MethodType,
    SharedRepresentation,
    TransactionCore,
    TxnEvaluateRequestedPayload,
)

SETTINGS = Settings()


def _rep(amount: float = 120.0, **kw: Any) -> SharedRepresentation:
    return SharedRepresentation(
        transaction_id="txn_1",
        built_at=datetime.now(tz=UTC),
        transaction=TransactionCore(
            amount=amount,
            currency="USD",
            method_type=MethodType.CARD,
            merchant_id="m",
            customer_id="c",
        ),
        candidate_routes=[
            CandidateRoute(processor="processor_a", success_rate=0.97),
            CandidateRoute(processor="processor_b", success_rate=0.4),
        ],
        **kw,
    )


def _ev(signal: str, value: float, **kw: Any) -> dict[str, Any]:
    return Evidence(signal=signal, value=value, weight=1.0, **kw).model_dump(mode="json")


def _text(agent: str, score: float, hint: str, evidence: list[dict[str, Any]], **kw: Any) -> str:
    return build_offline_rationale(
        agent=agent,
        score=score,
        hint=hint,
        evidence=evidence,
        representation=kw.pop("rep", _rep()),
        settings=SETTINGS,
    )


def test_fraud_uses_real_ring_and_velocity() -> None:
    text = _text(
        "fraud",
        1.0,
        "DECLINE",
        [_ev("shared_device_ring_size", 5.0), _ev("velocity_1h", 4.0)],
    )
    assert "Fraud score 1.00" in text
    assert "5 customers share this device" in text
    assert "4 transactions in the last hour" in text
    assert "fraud ring" in text


def test_fraud_clean_does_not_claim_ring() -> None:
    text = _text(
        "fraud", 0.1, "APPROVE", [_ev("shared_device_ring_size", 1.0), _ev("velocity_1h", 1.0)]
    )
    assert "1 customer shares this device" in text
    assert "no fraud pattern" in text
    assert "ring" not in text.replace("fraud ring", "") or "likely fraud ring" not in text


def test_risk_drivers_use_raw_values_and_direction() -> None:
    text = _text(
        "risk",
        0.12,
        "APPROVE",
        [
            _ev("customer_chargeback_count", -1.36, kind="contribution", raw_value=0.0),
            _ev("amount_zscore", 0.4, kind="contribution", raw_value=1.5),
        ],
    )
    assert "Risk score 0.12 (low risk" in text
    assert "chargebacks on record 0 lowers it" in text
    assert "1.50 raises it" in text
    assert "-1.36" not in text
    assert "Biggest drivers" in text


def test_risk_keeps_only_two_biggest_and_skips_zero_contribution() -> None:
    text = _text(
        "risk",
        0.4,
        "CHALLENGE",
        [
            _ev("amount_zscore", 0.1, kind="contribution", raw_value=1.0),
            _ev("velocity_1h", 0.9, kind="contribution", raw_value=7.0),
            _ev("method_age_days", -0.5, kind="contribution", raw_value=3.0),
            _ev("geo_mismatch", 0.0, kind="contribution", raw_value=0.0),
        ],
    )
    assert "transactions in the last hour 7 raises it" in text
    assert "payment method age in days 3 lowers it" in text
    assert "usual spend" not in text
    assert "geography" not in text


def test_risk_without_raw_values_makes_no_driver_claims() -> None:
    text = _text("risk", 0.5, "CHALLENGE", [_ev("amount_zscore", 0.4)])
    assert "Biggest drivers" not in text
    assert "elevated" in text


def test_routing_names_chosen_and_real_success_rates() -> None:
    text = _text("routing", 0.9, "ROUTE", [_ev("processor_a", 0.93), _ev("processor_b", 0.41)])
    assert "Chose processor_a" in text
    assert "processor_a 0.93 (success rate 97%)" in text
    assert "processor_b 0.41 (success rate 40%)" in text


def test_policy_allowed_and_violations() -> None:
    assert "No policy rule was violated" in _text("policy", 0.0, "APPROVE", [])
    text = _text(
        "policy",
        1.0,
        "DECLINE",
        [_ev("sanctioned_geo", 1.0)],
        rep=_rep(home_geo="XX", txn_geo="US"),
    )
    assert "sanctioned geography (XX, US)" in text
    assert "hard decline" in text
    over = _text(
        "policy", 1.0, "DECLINE", [_ev("amount_over_hard_cap", 1.0)], rep=_rep(amount=12000.0)
    )
    assert "12,000.00" in over


def test_merchant_high_value_and_normal() -> None:
    high = _text("merchant", 0.0, "CHALLENGE", [_ev("force_challenge", 1.0)], rep=_rep(4800.0))
    assert "4,800.00 USD" in high and "step-up" in high
    low = _text("merchant", 0.0, "APPROVE", [])
    assert "below the merchant's" in low


def test_personalization_and_unknown_agent() -> None:
    text = _text("checkout_personalization", 0.0, "APPROVE", [_ev("card", 0.9)])
    assert "card has the best success rate" in text and "90%" in text
    assert "x scored 0.30 (APPROVE) from: a" in _text("x", 0.3, "APPROVE", [_ev("a", 1.0)])


def test_is_deterministic() -> None:
    ev = [_ev("shared_device_ring_size", 5.0)]
    assert _text("fraud", 0.9, "DECLINE", ev) == _text("fraud", 0.9, "DECLINE", ev)


def _gateway(monkeypatch: pytest.MonkeyPatch, provider: str) -> None:
    transport = httpx.MockTransport(
        lambda r: httpx.Response(
            200, json={"text": "Deterministic mock rationale: x", "provider": provider}
        )
    )
    real = httpx.Client

    def _factory(*a: Any, **k: Any) -> httpx.Client:
        k["transport"] = transport
        return real(*a, **k)

    monkeypatch.setattr("acip_agent_common.rationale.httpx.Client", _factory)


def _run(agent: str) -> Any:
    def _score(rep: SharedRepresentation, sig: dict[str, Any]) -> ScoreResult:
        return ScoreResult(
            score=0.9,
            decision_hint=DecisionHint.DECLINE,
            model_version="t",
            evidence=[Evidence(signal="shared_device_ring_size", value=5.0, weight=1.0)],
        )

    payload = TxnEvaluateRequestedPayload(
        representation=_rep(), expected_agents=[], deadline_ms=1000
    ).model_dump(mode="json")
    return run_agent_graph(
        compiled=build_agent_graph(),
        agent_name=agent,
        score_fn=_score,
        settings=SETTINGS,
        payload=payload,
        trace_id="t",
    ).verdict


def test_mock_gateway_text_replaced_by_offline_sentence(monkeypatch: pytest.MonkeyPatch) -> None:
    _gateway(monkeypatch, "mock")
    verdict = _run("fraud")
    assert verdict.rationale_source == "offline"
    assert "Deterministic mock rationale" not in verdict.rationale
    assert "5 customers share this device" in verdict.rationale


def test_real_provider_text_is_untouched(monkeypatch: pytest.MonkeyPatch) -> None:
    _gateway(monkeypatch, "gemini")
    verdict = _run("fraud")
    assert verdict.rationale_source == "llm"
    assert verdict.rationale.startswith("Deterministic mock rationale")
