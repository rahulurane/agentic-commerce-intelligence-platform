import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import type { RunResult } from "../../domain/journey";
import type { RunState } from "../../state/useCheckoutRun";
import JsonBlock from "./JsonBlock";
import TraceTab from "./TraceTab";
import VerdictsTable from "./VerdictsTable";

export type DataTabId = "journey" | "request" | "response" | "verdicts" | "trace";

const TABS: { id: DataTabId; label: string }[] = [
  { id: "journey", label: "Decision journey" },
  { id: "request", label: "Request sent" },
  { id: "response", label: "Raw response" },
  { id: "verdicts", label: "Agent verdicts" },
  { id: "trace", label: "Decision trace" },
];

interface Props {
  state: RunState;
  result: RunResult | null;
  onLoadTrace: () => void;
  /** The journey stepper + stage detail (first tab). */
  journey: ReactNode;
}

/** The Data area: journey plus the real request, response, verdicts and stored trace. */
export default function DataTabs({ state, result, onLoadTrace, journey }: Props) {
  const [tab, setTab] = useState<DataTabId>("journey");
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});

  function onKey(e: KeyboardEvent<HTMLButtonElement>, index: number) {
    let next = index;
    if (e.key === "ArrowRight") next = (index + 1) % TABS.length;
    else if (e.key === "ArrowLeft") next = (index - 1 + TABS.length) % TABS.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = TABS.length - 1;
    else return;
    e.preventDefault();
    setTab(TABS[next].id);
    refs.current[TABS[next].id]?.focus();
  }

  let body: ReactNode;
  switch (tab) {
    case "request":
      body = state.request ? (
        <JsonBlock
          title="POST /v1/checkout: request body sent"
          data={state.request}
          what="request JSON"
        />
      ) : (
        <p className="muted">
          This transaction was loaded from history, so the original request is not available.
        </p>
      );
      break;
    case "response":
      body = state.response ? (
        <JsonBlock
          title="POST /v1/checkout: raw response"
          data={state.response}
          what="response JSON"
        />
      ) : state.transaction ? (
        <JsonBlock
          title="GET /v1/transactions/{id}: stored view (loaded from history)"
          data={state.transaction}
          what="transaction JSON"
        />
      ) : (
        <p className="muted">Run a checkout to see the raw response.</p>
      );
      break;
    case "verdicts":
      body = (
        <>
          <VerdictsTable verdicts={result?.verdicts ?? []} />
          {result && result.verdicts.length > 0 && (
            <JsonBlock title="Verdicts (raw JSON)" data={result.verdicts} what="verdicts JSON" />
          )}
        </>
      );
      break;
    case "trace":
      body = (
        <TraceTab
          explain={state.explain}
          loading={state.explainLoading}
          error={state.explainError}
          onRetry={onLoadTrace}
        />
      );
      break;
    default:
      body = journey;
  }

  return (
    <section className="card data-tabs" aria-label="Data" data-tour="data">
      <div role="tablist" aria-label="Data views" className="tabs">
        {TABS.map((t, i) => (
          <button
            key={t.id}
            ref={(el) => {
              refs.current[t.id] = el;
            }}
            type="button"
            role="tab"
            id={`tab-${t.id}`}
            aria-selected={tab === t.id}
            aria-controls="data-panel"
            tabIndex={tab === t.id ? 0 : -1}
            className={`tabs__tab${tab === t.id ? " is-active" : ""}`}
            onClick={() => setTab(t.id)}
            onKeyDown={(e) => onKey(e, i)}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div
        id="data-panel"
        role="tabpanel"
        aria-labelledby={`tab-${tab}`}
        className="tabs__panel"
        tabIndex={-1}
      >
        {body}
      </div>
    </section>
  );
}
