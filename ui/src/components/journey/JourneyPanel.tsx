import { useEffect, useMemo, useState } from "react";
import {
  REPLAY_STEP_MS,
  STAGE_COUNT,
  STAGE_STATUS_LABEL,
  buildJourney,
  isReplaying,
  type RunResult,
} from "../../domain/journey";
import { AGENTS } from "../../domain/agents";
import { useReducedMotion } from "../../lib/useReducedMotion";
import type { RunState } from "../../state/useCheckoutRun";
import CopyButton from "../ui/CopyButton";
import Icon from "../ui/Icon";
import ReplayNotice from "./ReplayNotice";
import StageDetail from "./StageDetail";

const JAEGER_URL = import.meta.env.VITE_JAEGER_URL ?? "http://localhost:16686";
/** Stage shown once a result has settled: the decision engine step. */
const SETTLED_STAGE = 3;

interface Props {
  state: RunState;
  result: RunResult | null;
  onReplayIndex: (index: number) => void;
}

/** Compact six-step stepper; the selected step's detail sits below it. */
export default function JourneyPanel({ state, result, onReplayIndex }: Props) {
  const reduced = useReducedMotion();
  const stages = useMemo(() => buildJourney(state), [state]);
  const replaying = isReplaying(state);
  const replayIndex = state.replayIndex;
  const [picked, setPicked] = useState<number | null>(null);
  const [dismissedFor, setDismissedFor] = useState<string | null>(null);

  // Replay: reveal one stage at a time (instantly under reduced motion).
  useEffect(() => {
    if (!replaying) {
      return;
    }
    if (reduced) {
      onReplayIndex(STAGE_COUNT);
      return;
    }
    const t = setTimeout(
      () => onReplayIndex(replayIndex + 1),
      replayIndex === 0 ? 0 : REPLAY_STEP_MS,
    );
    return () => clearTimeout(t);
  }, [replaying, reduced, replayIndex, onReplayIndex]);

  // A new result resets the manual pick, so the stepper follows the run again.
  const runKey = result?.transactionId ?? "none";
  useEffect(() => {
    setPicked(null);
  }, [runKey]);

  let selected = SETTLED_STAGE;
  if (replaying) {
    selected = Math.max(0, replayIndex - 1);
  } else if (!result) {
    selected = 2;
  }
  if (picked != null && stages[picked]?.status !== "queued") {
    selected = picked;
  }
  const model = stages[selected];
  const showReplayNotice =
    state.source === "run" && result != null && dismissedFor !== result.transactionId;

  return (
    <div className="journey" data-tour="journey">
      {state.source === "history" && result && (
        <div className="notice notice--info" role="note">
          <Icon name="info" size={16} />
          <p>
            Loaded from history. Route and timing details are only available right after a checkout.
          </p>
        </div>
      )}
      {showReplayNotice && (
        <ReplayNotice
          replaying={replaying}
          onShowAll={() => onReplayIndex(STAGE_COUNT)}
          onDismiss={() => setDismissedFor(result.transactionId)}
        />
      )}
      <ol className="stepper" aria-label="Decision journey">
        {stages.map((m, i) => (
          <li key={m.content.id} className="stepper__item">
            <button
              type="button"
              id={`stage-btn-${m.content.id}`}
              className={`stepper__btn stepper__btn--${m.status}${i === selected ? " is-selected" : ""}`}
              aria-current={i === selected ? "step" : undefined}
              aria-controls="journey-detail"
              disabled={m.status === "queued"}
              onClick={() => setPicked(i)}
            >
              <span className="stepper__num" aria-hidden="true">
                {m.content.id}
              </span>
              <Icon name={m.content.icon} size={18} className="stepper__icon" />
              <span className="stepper__title">{m.content.title}</span>
              <span className={`stepper__status stepper__status--${m.status}`}>
                {m.status === "evaluating" && <span className="spinner" aria-hidden="true" />}
                {m.status === "done" && <Icon name="check-circle" size={12} />}
                {STAGE_STATUS_LABEL[m.status]}
              </span>
            </button>
          </li>
        ))}
      </ol>
      <StageDetail model={model}>
        {selected === 2 && (
          <ul className="roster" aria-label="The six agents">
            {AGENTS.map((a) => (
              <li key={a.key}>
                <strong>{a.name}:</strong> {a.role}{" "}
                <span className="muted">
                  <span className="agent-card__desc-label">General description:</span> {a.looksAt}
                </span>
              </li>
            ))}
          </ul>
        )}
        {selected === 5 && result && model.status === "done" && (
          <div className="stage__links">
            <span className="stage__link-item">
              Transaction ID
              <CopyButton text={result.transactionId} what="transaction ID" />
            </span>
            {result.traceId && (
              <span className="stage__link-item">
                Trace ID
                <CopyButton text={result.traceId} what="trace ID" />
              </span>
            )}
            <a className="stage__link" href={JAEGER_URL} target="_blank" rel="noreferrer">
              <Icon name="link" size={14} /> Open Jaeger
            </a>
            <p className="stage__note">In Jaeger, search service checkout-api.</p>
          </div>
        )}
      </StageDetail>
    </div>
  );
}
