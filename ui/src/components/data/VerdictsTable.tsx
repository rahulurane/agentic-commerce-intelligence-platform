import type { AgentVerdict } from "../../api/types";
import { agentInfo } from "../../domain/agents";
import { describeEvidence, rationaleSourceLabel } from "../../lib/evidence";
import { formatScore } from "../../lib/format";
import StatusBadge from "../ui/StatusBadge";

interface Props {
  verdicts: AgentVerdict[];
}

/** Every agent verdict with its full rationale and evidence, in plain terms. */
export default function VerdictsTable({ verdicts }: Props) {
  if (verdicts.length === 0) {
    return <p className="muted">No agent verdicts have been stored for this transaction yet.</p>;
  }
  return (
    <div className="table-scroll">
      <table className="data-table">
        <caption className="sr-only">Per-agent verdicts with rationale and evidence</caption>
        <thead>
          <tr>
            <th scope="col">Agent</th>
            <th scope="col">Score</th>
            <th scope="col">Hint</th>
            <th scope="col">Rationale</th>
            <th scope="col">Evidence</th>
          </tr>
        </thead>
        <tbody>
          {verdicts.map((v) => {
            const source = rationaleSourceLabel(v.rationale_source);
            return (
              <tr key={v.agent}>
                <th scope="row">{agentInfo(v.agent)?.name ?? v.agent}</th>
                <td>{formatScore(v.score)}</td>
                <td>
                  {v.hint && ["APPROVE", "CHALLENGE", "DECLINE"].includes(v.hint.toUpperCase()) ? (
                    <StatusBadge decision={v.hint} />
                  ) : (
                    (v.hint ?? "n/a")
                  )}
                </td>
                <td>
                  {v.rationale ?? "n/a"}
                  {source && <span className="data-table__source"> ({source.text})</span>}
                  {v.model_version && <span className="muted"> model {v.model_version}</span>}
                </td>
                <td>
                  {(v.evidence ?? []).length === 0 ? (
                    <span className="muted">none</span>
                  ) : (
                    <ul className="data-table__evidence">
                      {(v.evidence ?? []).map((e, i) => {
                        const d = describeEvidence(v.agent, e);
                        return (
                          <li key={`${e.signal}-${i}`} title={d.tip}>
                            {d.label}: <strong>{d.display}</strong>
                            {d.effect ? ` (${d.effect})` : ""}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
