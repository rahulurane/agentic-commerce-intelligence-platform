import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import AgentCards from "../components/agents/AgentCards";
import type { AgentVerdict } from "../api/types";

const cardFor = (name: string) =>
  screen.getByRole("heading", { name }).closest("li") as HTMLElement;

describe("AgentCards", () => {
  it("renders six idle cards before any run", () => {
    render(<AgentCards verdicts={[]} phase="idle" />);
    expect(screen.getAllByRole("heading", { level: 4 })).toHaveLength(6);
    expect(screen.getAllByText("Standing by")).toHaveLength(6);
  });

  it("shows evaluating while the POST is in flight", () => {
    render(<AgentCards verdicts={[]} phase="evaluating" />);
    expect(screen.getAllByText("Evaluating")).toHaveLength(6);
  });

  it("shows waiting for agents without a verdict yet", () => {
    const verdicts: AgentVerdict[] = [{ agent: "risk", score: 0.12, hint: "APPROVE" }];
    render(<AgentCards verdicts={verdicts} phase="verdicts_pending" />);
    expect(within(cardFor("Risk")).getByText("Verdict received")).toBeInTheDocument();
    expect(within(cardFor("Fraud")).getByText("Waiting for verdict")).toBeInTheDocument();
  });

  it("shows missing for agents with no stored verdict once settled", () => {
    const verdicts: AgentVerdict[] = [{ agent: "risk", score: 0.12, hint: "APPROVE" }];
    render(<AgentCards verdicts={verdicts} phase="partial" />);
    expect(within(cardFor("Policy")).getByText("No verdict stored yet")).toBeInTheDocument();
  });

  it("marks degraded via degraded_agents and via verdict.degraded", () => {
    const verdicts: AgentVerdict[] = [
      { agent: "risk", score: 0.1, hint: "APPROVE" },
      { agent: "fraud", score: 0.2, hint: "APPROVE", degraded: true },
    ];
    render(<AgentCards verdicts={verdicts} phase="partial" degradedAgents={["risk"]} />);
    expect(within(cardFor("Risk")).getByText("Degraded")).toBeInTheDocument();
    expect(within(cardFor("Fraud")).getByText("Degraded")).toBeInTheDocument();
    expect(within(cardFor("Fraud")).getAllByText(/Fallback explanation/)[0]).toBeInTheDocument();
  });

  it("badges VETO on policy and fraud only, ADVISORY on the other three", () => {
    render(<AgentCards verdicts={[]} phase="idle" />);
    for (const name of ["Policy", "Fraud"]) {
      expect(within(cardFor(name)).getByText(/VETO capable/)).toBeInTheDocument();
    }
    for (const name of ["Routing", "Merchant", "Personalization"]) {
      expect(within(cardFor(name)).getByText(/ADVISORY/)).toBeInTheDocument();
      expect(within(cardFor(name)).queryByText(/VETO/)).toBeNull();
    }
    expect(within(cardFor("Risk")).queryByText(/VETO|ADVISORY/)).toBeNull();
  });

  it("highlights drivers", () => {
    const verdicts: AgentVerdict[] = [{ agent: "fraud", score: 0.95, hint: "DECLINE" }];
    render(<AgentCards verdicts={verdicts} phase="complete" drivers={["fraud"]} />);
    expect(within(cardFor("Fraud")).getByText(/Drove this outcome/)).toBeInTheDocument();
    expect(within(cardFor("Risk")).queryByText(/Drove this outcome/)).toBeNull();
  });

  it("shows rationale, evidence in plain terms and the offline label", () => {
    const verdicts: AgentVerdict[] = [
      {
        agent: "risk",
        score: 0.1,
        hint: "APPROVE",
        rationale: "Risk score 0.10 (low risk).",
        rationale_source: "offline",
        confidence: 0.9,
        evidence: [
          {
            signal: "customer_chargeback_count",
            value: -1.36,
            weight: 1,
            kind: "contribution",
            raw_value: 0,
          },
        ],
      },
      { agent: "fraud", score: 0.2, hint: "APPROVE" },
    ];
    render(<AgentCards verdicts={verdicts} phase="complete" />);
    const risk = within(cardFor("Risk"));
    expect(risk.getByText("Risk score 0.10 (low risk).")).toBeInTheDocument();
    expect(risk.getByText(/Auto-generated \(offline mode\)/)).toBeInTheDocument();
    expect(risk.getByText("Customer chargebacks")).toBeInTheDocument();
    expect(risk.getByText("lowers risk")).toBeInTheDocument();
    // The model contribution is explained in the tooltip, never shown as the count.
    expect(risk.queryByText(/-1\.36/)).toBeNull();
    expect(risk.getByText("Customer chargebacks").closest("li")).toHaveAttribute(
      "title",
      expect.stringContaining("Model contribution -1.36"),
    );
    expect(within(cardFor("Fraud")).queryByText(/Auto-generated/)).toBeNull();
  });

  it("shows one evidence chip plus a short '+N more' chip", () => {
    const ev = (signal: string) => ({ signal, value: 0.5, kind: "contribution", raw_value: 2 });
    const verdicts: AgentVerdict[] = [
      {
        agent: "risk",
        score: 0.1,
        hint: "APPROVE",
        evidence: [ev("velocity_1h"), ev("amount_zscore"), ev("geo_mismatch")],
      },
    ];
    render(<AgentCards verdicts={verdicts} phase="complete" />);
    const risk = within(cardFor("Risk"));
    expect(risk.getByText("Transactions in the last hour")).toBeInTheDocument();
    expect(risk.queryByText("Amount vs. usual spend")).toBeNull();
    expect(risk.getByText("+2 more")).toBeInTheDocument();
  });
  it("does not label a real LLM rationale as auto-generated", () => {
    const verdicts: AgentVerdict[] = [
      {
        agent: "risk",
        score: 0.1,
        hint: "APPROVE",
        rationale: "Looks fine.",
        rationale_source: "llm",
      },
    ];
    render(<AgentCards verdicts={verdicts} phase="complete" />);
    expect(within(cardFor("Risk")).queryByText(/Auto-generated/)).toBeNull();
    expect(within(cardFor("Risk")).getByText(/AI-written/)).toBeInTheDocument();
  });

  it("shows the personalization method as a recommendation, not raw text", () => {
    const verdicts: AgentVerdict[] = [
      {
        agent: "checkout_personalization",
        score: 0,
        hint: "APPROVE",
        rationale: "card",
        rationale_source: "structured",
        evidence: [{ signal: "card", value: 0.333, weight: 1, kind: "success_rate" }],
      },
    ];
    render(<AgentCards verdicts={verdicts} phase="complete" />);
    const card = within(cardFor("Personalization"));
    expect(card.getByText("card", { selector: "strong" })).toBeInTheDocument();
    expect(card.getByText("33% success")).toBeInTheDocument();
  });

  it("keeps the general description reachable for every agent", () => {
    render(<AgentCards verdicts={[]} phase="idle" />);
    for (const name of ["Risk", "Fraud", "Routing", "Policy", "Merchant", "Personalization"]) {
      expect(screen.getByRole("button", { name: `About ${name} agent` })).toBeInTheDocument();
    }
    const tips = screen
      .getAllByRole("tooltip", { hidden: true })
      .filter((t) => /General description:/.test(t.textContent ?? ""));
    expect(tips).toHaveLength(6);
  });
});
