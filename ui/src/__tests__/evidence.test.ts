import { describe, expect, it } from "vitest";
import { describeEvidence, evidenceLabel, rationaleSourceLabel } from "../lib/evidence";
import { initialRunState, runReducer } from "../state/useCheckoutRun";

describe("describeEvidence", () => {
  it("shows the raw value for a model contribution and explains the contribution", () => {
    const v = describeEvidence("risk", {
      signal: "customer_chargeback_count",
      value: -1.36,
      weight: 1,
      kind: "contribution",
      raw_value: 0,
    });
    expect(v.label).toBe("Customer chargebacks");
    expect(v.display).toBe("0");
    expect(v.effect).toBe("lowers the score");
    expect(v.tip).toContain("Model contribution -1.36");
    expect(v.tip).toContain("not the input's own value");
  });

  it("never presents a bare negative contribution as a count when no raw value is returned", () => {
    const v = describeEvidence("risk", { signal: "velocity_1h", value: -1.475, weight: 1 });
    expect(v.display).toBe("model contribution -1.48");
    expect(v.tip).toContain("raw input value was not returned");
  });

  it("formats measures, route scores, rules and success rates", () => {
    expect(
      describeEvidence("fraud", { signal: "shared_device_ring_size", value: 5, kind: "measure" }),
    ).toMatchObject({ label: "Customers sharing this device", display: "5" });
    expect(
      describeEvidence("routing", { signal: "processor_b", value: 0.898, kind: "route_score" }),
    ).toMatchObject({ label: "processor_b", display: "route score 0.90" });
    expect(
      describeEvidence("policy", { signal: "sanctioned_geo", value: 1, kind: "rule" }).display,
    ).toBe("triggered");
    expect(
      describeEvidence("checkout_personalization", {
        signal: "card",
        value: 0.3333,
        kind: "success_rate",
      }).display,
    ).toBe("33% success");
  });

  it("falls back by agent when an older API sends no kind", () => {
    expect(describeEvidence("fraud", { signal: "velocity_1h", value: 3 }).display).toBe("3");
  });

  it("humanises unknown signals and labels only known rationale sources", () => {
    expect(evidenceLabel("some_new_signal")).toBe("some new signal");
    expect(rationaleSourceLabel("offline")?.text).toBe("Auto-generated (offline mode)");
    expect(rationaleSourceLabel("structured")).toBeNull();
    expect(rationaleSourceLabel(undefined)).toBeNull();
  });
});

describe("trace failures", () => {
  it("a failed trace load leaves the phase and result untouched", () => {
    const good = { ...initialRunState, phase: "complete" as const, activeId: "txn_1" };
    const failed = runReducer(good, { type: "explain_failed", message: "boom" });
    expect(failed.phase).toBe("complete");
    expect(failed.error).toBeNull();
    expect(failed.explainError).toBe("boom");
  });

  it("ignores a late trace for a transaction that is no longer shown", () => {
    const state = { ...initialRunState, activeId: "txn_new" };
    const next = runReducer(state, {
      type: "explain",
      explain: {
        transaction_id: "txn_old",
        inputs: { customer_id: null, amount: null },
        verdicts: [],
        strategy: null,
        final_decision: { decision: null, composite_score: null, status: null },
      },
    });
    expect(next.explain).toBeNull();
  });
});
