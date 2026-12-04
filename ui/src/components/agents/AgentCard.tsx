import type { AgentVerdict } from "../../api/types";
import { FRAUD_BLOCK } from "../../config/thresholds";
import { TOOLTIPS } from "../../content/tooltips";
import type { AgentInfo } from "../../domain/agents";
import { describeEvidence, rationaleSourceLabel } from "../../lib/evidence";
import Icon from "../ui/Icon";
import InfoTip from "../ui/InfoTip";
import ScoreBar from "../ui/ScoreBar";
import StatusBadge from "../ui/StatusBadge";

export type AgentCardState =
  | "idle"
  | "evaluating"
  | "waiting"
  | "received"
  | "degraded"
  | "missing";

const STATE_LABEL: Record<AgentCardState, string> = {
  idle: "Standing by",
  evaluating: "Evaluating",
  waiting: "Waiting for verdict",
  received: "Verdict received",
  degraded: "Degraded",
  missing: "No verdict stored yet",
};

/** Evidence chips shown on the card; the rest are in the Verdicts data tab. */
const MAX_CHIPS = 1;

interface Props {
  info: AgentInfo;
  state: AgentCardState;
  verdict?: AgentVerdict;
  /** This agent is highlighted as having driven the outcome. */
  driver: boolean;
}

const KNOWN_HINTS = ["APPROVE", "CHALLENGE", "DECLINE"];

/** One agent: score, hint, short rationale and key evidence, all visible without clicking. */
export default function AgentCard({ info, state, verdict, driver }: Props) {
  const hasVerdict = state === "received" || state === "degraded";
  const hint = verdict?.hint ?? null;
  const rationale = verdict?.rationale?.trim() ? verdict.rationale.trim() : null;
  const structured =
    verdict?.rationale_source === "structured" ||
    (verdict?.rationale_source == null && info.key === "checkout_personalization");
  const source = structured ? null : rationaleSourceLabel(verdict?.rationale_source);
  const evidence = verdict?.evidence ?? [];
  const views = evidence.map((e) => describeEvidence(info.key, e));
  const confidence = verdict?.confidence;
  return (
    <li
      className={`agent-card agent-card--${state}${driver ? " agent-card--driver" : ""}`}
      aria-busy={state === "evaluating" || state === "waiting"}
      data-agent={info.key}
    >
      <div className="agent-card__head">
        <Icon name={info.icon} size={20} className="agent-card__icon" />
        <h4 className="agent-card__name">{info.name}</h4>
        {driver && (
          <span className="agent-card__driver">
            <Icon name="bolt" size={14} /> Drove this outcome
          </span>
        )}
        <span className={`agent-card__state agent-card__state--${state}`}>
          {state === "evaluating" || state === "waiting" ? (
            <span className="spinner" aria-hidden="true" />
          ) : null}
          {STATE_LABEL[state]}
        </span>
      </div>
      <div className="agent-card__badges">
        {info.badges.map((b) => (
          <span
            key={b}
            className={`badge ${b.startsWith("VETO") || b.startsWith("ADVISORY") ? "badge--outline" : "tone-neutral"}`}
          >
            {b}
          </span>
        ))}
        <InfoTip
          term={`${info.name} agent`}
          text={`${info.role} General description: it looks at ${info.looksAt.charAt(0).toLowerCase()}${info.looksAt.slice(1)}${info.power === "advisory" ? ` ${TOOLTIPS.advisory}` : ""}`}
        />
      </div>
      {!hasVerdict && <p className="agent-card__role">{info.role}</p>}
      {hasVerdict && (
        <>
          <div className="agent-card__score">
            <ScoreBar
              label={`${info.name} score`}
              value={verdict?.score ?? null}
              tick={info.key === "fraud" ? FRAUD_BLOCK : undefined}
              tickLabel={
                info.key === "fraud" ? `Default block threshold ${FRAUD_BLOCK}` : undefined
              }
            />
            <div className="agent-card__hint">
              {hint && KNOWN_HINTS.includes(hint.toUpperCase()) ? (
                <StatusBadge decision={hint} prefix="Hint" />
              ) : hint?.toUpperCase() === "ROUTE" ? (
                <span className="badge tone-neutral">Hint ROUTE</span>
              ) : (
                <span className="badge tone-neutral">No hint</span>
              )}
              {confidence != null && (
                <span className="muted">Confidence {confidence.toFixed(2)}</span>
              )}
              {state === "degraded" && (
                <span className="badge tone-warning">
                  <Icon name="alert-triangle" size={14} />
                  Fallback explanation
                  <InfoTip term="degraded" text={TOOLTIPS.degraded} />
                </span>
              )}
            </div>
          </div>
          {rationale && (
            <p className="agent-card__rationale" title={rationale}>
              {structured && info.key === "checkout_personalization" ? (
                <>
                  Recommends <strong>{rationale}</strong> as the payment method.
                </>
              ) : (
                rationale
              )}
            </p>
          )}
          {source && (
            <p className="agent-card__source">
              <Icon name="info" size={12} /> {source.text}
              <InfoTip term="auto-generated rationale" text={source.tip} />
            </p>
          )}
          {views.length > 0 && (
            <ul className="agent-card__chips" aria-label={`${info.name} evidence`}>
              {views.slice(0, MAX_CHIPS).map((v, i) => (
                <li key={`${v.label}-${i}`} className="chip" title={v.tip}>
                  <span className="chip__label">{v.label}</span>
                  <span className="chip__value">{v.display}</span>
                  {v.effect && <span className="chip__effect">{v.effect}</span>}
                </li>
              ))}
              {views.length > MAX_CHIPS && (
                <li
                  className="chip chip--more"
                  title="All evidence rows are in the Agent verdicts data tab"
                >
                  +{views.length - MAX_CHIPS} more
                </li>
              )}
            </ul>
          )}
        </>
      )}
      {state === "missing" && (
        <p className="agent-card__missing">This agent has not reported a stored verdict.</p>
      )}
    </li>
  );
}
