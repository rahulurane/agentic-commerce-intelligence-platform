"""Deterministic, human-readable offline rationale for agent verdicts.

Used when no real LLM wrote the rationale (no cloud credentials, the gateway answered
from its mock provider, or the gateway call failed). The sentence is BUILT ONLY FROM
values the agent really has: its score, decision hint, evidence rows, the shared
representation and the configured thresholds. Nothing is invented: when a value is not
present the clause that would use it is simply omitted.

The real-LLM path (Gemini adapter) never goes through this module.
"""

from __future__ import annotations

from collections.abc import Sequence
from typing import Any

from acip_common.config import Settings
from acip_common.schemas import SharedRepresentation

# Friendly names for the model features / signals that appear as evidence.
_LABELS: dict[str, str] = {
    "amount_zscore": "amount vs. usual spend",
    "velocity_1h": "transactions in the last hour",
    "method_age_days": "payment method age in days",
    "geo_mismatch": "geography mismatch",
    "shared_device_ring_size": "customers sharing this device",
    "customer_txn_count_30d": "transactions in the last 30 days",
    "customer_chargeback_count": "chargebacks on record",
}


def _num(value: float) -> str:
    """Format a count/amount without trailing zeros (``5`` not ``5.0``)."""
    if float(value).is_integer():
        return str(int(value))
    return f"{value:.2f}"


def _risk(score: float, hint: str, evidence: Sequence[dict[str, Any]], settings: Settings) -> str:
    level = {"APPROVE": "low", "CHALLENGE": "elevated", "DECLINE": "high"}.get(hint, "scored")
    # Only the two inputs that moved the score most (non-zero contributions), so the
    # sentence stays short and never claims a direction for an input that had no effect.
    movers = sorted(
        (r for r in evidence if r.get("raw_value") is not None and float(r.get("value", 0.0)) != 0),
        key=lambda r: abs(float(r.get("value", 0.0))),
        reverse=True,
    )[:2]
    drivers: list[str] = []
    for row in movers:
        signal = str(row.get("signal", ""))
        label = _LABELS.get(signal, signal.replace("_", " "))
        direction = "raises" if float(row.get("value", 0.0)) > 0 else "lowers"
        drivers.append(f"{label} {_num(float(row['raw_value']))} {direction} it")
    head = f"Risk score {score:.2f} ({level} risk; approve up to {settings.approve_max:.2f}"
    head += f", decline above {settings.challenge_max:.2f})"
    if drivers:
        return f"{head}. Biggest drivers: {'; '.join(drivers)}."
    return f"{head}."


def _evidence_value(evidence: Sequence[dict[str, Any]], signal: str) -> float | None:
    for row in evidence:
        if row.get("signal") == signal:
            return float(row.get("value", 0.0))
    return None


def _fraud(score: float, hint: str, evidence: Sequence[dict[str, Any]], settings: Settings) -> str:
    ring = _evidence_value(evidence, "shared_device_ring_size")
    velocity = _evidence_value(evidence, "velocity_1h")
    facts: list[str] = []
    if ring is not None:
        facts.append(
            f"{_num(ring)} customer{'' if ring == 1 else 's'} "
            f"{'shares' if ring == 1 else 'share'} this device"
        )
    if velocity is not None:
        facts.append(f"{_num(velocity)} transaction{'' if velocity == 1 else 's'} in the last hour")
    because = " and ".join(facts) if facts else "the scored signals"
    if score >= settings.fraud_block_threshold:
        verdict = "so this is flagged as a likely fraud ring and blocked"
    elif hint == "CHALLENGE":
        verdict = "so it is borderline and needs a step-up check"
    else:
        verdict = "so no fraud pattern is flagged"
    return f"Fraud score {score:.2f}: {because}, {verdict}."


def _routing(evidence: Sequence[dict[str, Any]], rep: SharedRepresentation) -> str:
    if not evidence:
        return "No candidate routes were available to rank."
    rates = {r.processor: r.success_rate for r in rep.candidate_routes}
    parts = []
    for row in evidence:
        name = str(row.get("signal"))
        text = f"{name} {float(row.get('value', 0.0)):.2f}"
        if name in rates:
            text += f" (success rate {rates[name] * 100:.0f}%)"
        parts.append(text)
    chosen = str(evidence[0].get("signal"))
    if len(parts) == 1:
        return f"Only {parts[0]} is available, so it is the chosen route."
    return f"Chose {chosen} as the best route. Scores: {'; '.join(parts[:2])}."


def _policy(
    score: float, evidence: Sequence[dict[str, Any]], rep: SharedRepresentation, settings: Settings
) -> str:
    if not evidence:
        return (
            "No policy rule was violated (sanctioned geographies and the "
            f"{settings.policy_amount_hard_cap:,.0f} amount hard cap), "
            "so the transaction is allowed."
        )
    clauses = []
    for row in evidence:
        rule = str(row.get("signal"))
        if rule == "sanctioned_geo":
            geos = [g for g in (rep.home_geo, rep.txn_geo) if g]
            clauses.append(f"sanctioned geography ({', '.join(geos)})" if geos else rule)
        elif rule == "amount_over_hard_cap":
            clauses.append(
                f"amount {rep.transaction.amount:,.2f} is above the "
                f"{settings.policy_amount_hard_cap:,.0f} hard cap"
            )
        else:
            clauses.append(rule.replace("_", " "))
    return f"Policy violation: {'; '.join(clauses)}. This is a hard decline."


def _merchant(
    evidence: Sequence[dict[str, Any]], rep: SharedRepresentation, settings: Settings
) -> str:
    amount = rep.transaction.amount
    cur = rep.transaction.currency
    if _evidence_value(evidence, "force_challenge"):
        return (
            f"Amount {amount:,.2f} {cur} is at or above the merchant's "
            f"{settings.merchant_high_value_challenge:,.0f} high-value limit, so a step-up "
            "challenge is advised."
        )
    return (
        f"Amount {amount:,.2f} {cur} is below the merchant's "
        f"{settings.merchant_high_value_challenge:,.0f} high-value limit, so no extra "
        "constraint is applied."
    )


def _personalization(evidence: Sequence[dict[str, Any]]) -> str:
    if not evidence:
        return "No payment-method history is available to rank."
    top = evidence[0]
    return (
        f"{top.get('signal')} has the best success rate on record "
        f"({float(top.get('value', 0.0)) * 100:.0f}%), so it is recommended."
    )


def build_offline_rationale(
    *,
    agent: str,
    score: float,
    hint: str,
    evidence: Sequence[dict[str, Any]],
    representation: SharedRepresentation,
    settings: Settings,
) -> str:
    """Return a deterministic one/two-sentence rationale from the verdict's real values."""
    if agent == "risk":
        return _risk(score, hint, evidence, settings)
    if agent == "fraud":
        return _fraud(score, hint, evidence, settings)
    if agent == "routing":
        return _routing(evidence, representation)
    if agent == "policy":
        return _policy(score, evidence, representation, settings)
    if agent == "merchant":
        return _merchant(evidence, representation, settings)
    if agent == "checkout_personalization":
        return _personalization(evidence)
    signals = ", ".join(str(e.get("signal")) for e in evidence) or "no evidence rows"
    return f"{agent} scored {score:.2f} ({hint}) from: {signals}."


__all__ = ["build_offline_rationale"]
