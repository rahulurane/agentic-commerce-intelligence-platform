// Presentation of one agent evidence row. The backend sends three different kinds of
// number under the same field (model contributions, raw measurements, rule flags), so a
// bare "signal: value (weight)" reads as nonsense (for example a negative chargeback
// count). This maps each row to a friendly label, a value that means what it says, and a
// tooltip explaining what the number is. Nothing here computes or changes a decision.
import type { EvidenceItem } from "../api/types";

export type EvidenceKind = "contribution" | "measure" | "route_score" | "rule" | "success_rate";

export interface EvidenceView {
  label: string;
  /** The headline value, in human terms ("0", "5", "34%", "triggered"). */
  display: string;
  /** Short qualifier shown next to the value, or null. */
  effect: string | null;
  /** Full explanation for a tooltip / the data table. */
  tip: string;
}

const LABELS: Record<string, string> = {
  amount_zscore: "Amount vs. usual spend",
  velocity_1h: "Transactions in the last hour",
  method_age_days: "Payment method age (days)",
  geo_mismatch: "Home / transaction geography mismatch",
  shared_device_ring_size: "Customers sharing this device",
  customer_txn_count_30d: "Transactions in the last 30 days",
  customer_chargeback_count: "Customer chargebacks",
  sanctioned_geo: "Sanctioned geography",
  amount_over_hard_cap: "Amount over the hard cap",
  force_challenge: "Merchant step-up",
};

/** Kind to assume for older APIs that do not send `kind`, by agent. */
const DEFAULT_KIND: Record<string, EvidenceKind> = {
  risk: "contribution",
  fraud: "measure",
  routing: "route_score",
  policy: "rule",
  merchant: "rule",
  checkout_personalization: "success_rate",
};

export function evidenceLabel(signal: string): string {
  return LABELS[signal] ?? signal.replace(/_/g, " ");
}

function num(v: number): string {
  return Number.isInteger(v) ? String(v) : String(Number(v.toFixed(2)));
}

function contributionText(value: number): string {
  const sign = value > 0 ? "+" : value < 0 ? "-" : "";
  return `${sign}${Math.abs(value).toFixed(2)}`;
}

export function describeEvidence(agent: string, item: EvidenceItem): EvidenceView {
  const value = typeof item.value === "number" ? item.value : Number(item.value);
  const kind = (item.kind as EvidenceKind | null | undefined) ?? DEFAULT_KIND[agent] ?? "measure";
  const label = evidenceLabel(item.signal);
  if (Number.isNaN(value)) {
    return { label, display: String(item.value), effect: null, tip: "Reported by the agent." };
  }
  switch (kind) {
    case "contribution": {
      const up = value > 0;
      const effect = value === 0 ? "no effect" : up ? "raises risk" : "lowers risk";
      const tip = `Model contribution ${contributionText(value)} (log-odds): ${
        value === 0
          ? "this input did not move the score"
          : `this input ${up ? "raises" : "lowers"} the risk score`
      }. It is how much the model leaned on this input, not the input's own value.`;
      if (item.raw_value != null) {
        return { label, display: num(item.raw_value), effect, tip };
      }
      return {
        label,
        display: `model contribution ${contributionText(value)}`,
        effect,
        tip: `${tip} The raw input value was not returned by this API version.`,
      };
    }
    case "route_score":
      return {
        label: item.signal,
        display: `route score ${value.toFixed(2)}`,
        effect: null,
        tip: "Weighted blend of the route's success rate (70%), cost (15%) and latency (15%). Higher is better.",
      };
    case "rule":
      return {
        label,
        display:
          value >= 1
            ? item.signal === "force_challenge"
              ? "requested"
              : "triggered"
            : "not triggered",
        effect: null,
        tip: "A rule flag: 1 means the rule fired.",
      };
    case "success_rate":
      return {
        label: item.signal,
        display: `${Math.round(value * 100)}% success`,
        effect: null,
        tip: "Share of this customer's past attempts with this method that succeeded.",
      };
    default:
      return {
        label,
        display: num(value),
        effect: null,
        tip: "A measured value taken from the shared representation.",
      };
  }
}

/** Short label for where a rationale came from, or null when unknown. */
export function rationaleSourceLabel(
  source: string | null | undefined,
): { text: string; tip: string } | null {
  switch (source) {
    case "offline":
      return {
        text: "Auto-generated (offline mode)",
        tip: "No cloud AI model answered, so this sentence was built from this agent's real score and evidence values.",
      };
    case "llm":
      return { text: "AI-written", tip: "Written by the configured language model." };
    default:
      return null;
  }
}
