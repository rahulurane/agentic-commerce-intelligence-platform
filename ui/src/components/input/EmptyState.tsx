import { STAGE_CONTENT } from "../../content/stages";
import { AGENTS } from "../../domain/agents";
import { SCENARIOS, type Scenario } from "../../scenarios";
import Icon from "../ui/Icon";
import ScenarioCard from "./ScenarioCard";

interface Props {
  onRun: (scenario: Scenario) => void;
  disabled: boolean;
  lastByKey: Record<string, string>;
  /** When provided, the tour button is shown. */
  onStartTour?: () => void;
  /** When provided, the help button is shown. */
  onOpenHelp?: () => void;
}

/** First-run screen: what the demo shows, the architecture at a glance and the scenarios. */
export default function EmptyState({ onRun, disabled, lastByKey, onStartTour, onOpenHelp }: Props) {
  return (
    <div className="empty-state" data-tour="outcome">
      <section className="card empty-state__hero" aria-labelledby="start-title">
        <h2 id="start-title">Start here</h2>
        <p>
          Pick a scenario and press Run. In about a second you will see the decision, why it was
          made, the verdict of each of the six agents and the stored trace, all on this screen.
        </p>
        {(onStartTour || onOpenHelp) && (
          <div className="empty-state__actions">
            {onStartTour && (
              <button type="button" className="btn btn--primary btn--sm" onClick={onStartTour}>
                Start tour
              </button>
            )}
            {onOpenHelp && (
              <button type="button" className="btn btn--sm" onClick={onOpenHelp}>
                Open help guide
              </button>
            )}
          </div>
        )}
      </section>
      <section className="card" aria-labelledby="arch-title" data-tour="agents">
        <div className="card__head">
          <h2 id="arch-title">How a checkout is decided</h2>
        </div>
        <ol className="arch">
          {STAGE_CONTENT.map((s) => (
            <li key={s.id} className="arch__step">
              <span className="arch__num" aria-hidden="true">
                {s.id}
              </span>
              <Icon name={s.icon} size={20} className="arch__icon" />
              <strong>{s.title}</strong>
              <span className="muted">{s.summary}</span>
            </li>
          ))}
        </ol>
        <ul className="arch-agents" aria-label="The six agents">
          {AGENTS.map((a) => (
            <li key={a.key} className="arch-agents__item">
              <Icon name={a.icon} size={16} className="agent-card__icon" />
              <span>
                <strong>{a.name}</strong>
                <span className="muted"> {a.role}</span>
              </span>
              <span className={`badge ${a.power === "veto" ? "badge--outline" : "tone-neutral"}`}>
                {a.power === "veto" ? "Can veto" : "Advisory"}
              </span>
            </li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="demo-title">
        <h2 id="demo-title" className="empty-state__heading">
          What each scenario demonstrates
        </h2>
        <div className="scenario-grid scenario-grid--wide">
          {SCENARIOS.map((s) => (
            <ScenarioCard
              key={s.name}
              scenario={s}
              onRun={onRun}
              running={false}
              disabled={disabled}
              lastDecision={lastByKey[s.name]}
            />
          ))}
        </div>
      </section>
    </div>
  );
}
