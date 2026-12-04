import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { ExplainView } from "../api/types";
import TraceTab from "../components/data/TraceTab";

const explain: ExplainView = {
  transaction_id: "txn_1",
  inputs: { customer_id: "cus_1", amount: 10 },
  verdicts: [{ agent: "routing", score: 0.9, hint: "ROUTE" }],
  strategy: "weighted",
  final_decision: { decision: "APPROVE", composite_score: 0.1, status: "COMPLETE" },
};

describe("TraceTab", () => {
  it("shows the routing hint as ROUTE, not Pending", () => {
    render(<TraceTab explain={explain} loading={false} error={null} onRetry={vi.fn()} />);
    expect(screen.getByText("ROUTE")).toBeInTheDocument();
    expect(screen.queryByText("Pending")).toBeNull();
  });
});
