import type { ExplainView } from "../../api/types";
import { decisionLabel } from "../../decision";
import { agentInfo } from "../../domain/agents";
import { formatScore } from "../../lib/format";
import StatusBadge from "../ui/StatusBadge";
import JsonBlock from "./JsonBlock";

interface Props {
  explain: ExplainView | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}

/** The stored decision trace (GET /explain), loaded automatically. */
export default function TraceTab({ explain, loading, error, onRetry }: Props) {
  if (!explain) {
    return (
      <div role="status">
        {loading ? (
          <p className="muted">
            <span className="spinner" aria-hidden="true" /> Loading the stored decision trace.
          </p>
        ) : (
          <>
            <p className="muted">
              {error ?? "The stored trace has not been loaded."} The trace is read from Postgres
              after the agents report.
            </p>
            <button type="button" className="btn btn--sm" onClick={onRetry}>
              Retry loading trace
            </button>
          </>
        )}
      </div>
    );
  }
  return (
    <div className="trace">
      <dl className="trace__facts">
        <div>
          <dt>Customer</dt>
          <dd>{explain.inputs.customer_id ?? "n/a"}</dd>
        </div>
        <div>
          <dt>Amount</dt>
          <dd>{explain.inputs.amount ?? "n/a"}</dd>
        </div>
        <div>
          <dt>Strategy</dt>
          <dd>{explain.strategy ?? "n/a"}</dd>
        </div>
        <div>
          <dt>Final decision</dt>
          <dd className="trace__final">
            <StatusBadge decision={explain.final_decision.decision} />
            <span>
              {explain.final_decision.composite_score != null &&
                `score ${formatScore(explain.final_decision.composite_score)}`}
              {explain.final_decision.status ? ` · ${explain.final_decision.status}` : ""}
            </span>
          </dd>
        </div>
      </dl>
      {explain.verdicts.length > 0 && (
        <table className="data-table data-table--compact">
          <caption className="sr-only">Agent verdicts in the stored trace</caption>
          <thead>
            <tr>
              <th scope="col">Agent</th>
              <th scope="col">Score</th>
              <th scope="col">Hint</th>
            </tr>
          </thead>
          <tbody>
            {explain.verdicts.map((v) => (
              <tr key={v.agent}>
                <th scope="row">{agentInfo(v.agent)?.name ?? v.agent}</th>
                <td>{formatScore(v.score)}</td>
                <td>
                  {v.hint
                    ? v.hint.toUpperCase() === "ROUTE"
                      ? "ROUTE"
                      : decisionLabel(v.hint)
                    : "n/a"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <JsonBlock title="Stored trace (raw JSON)" data={explain} what="decision trace JSON" />
    </div>
  );
}
