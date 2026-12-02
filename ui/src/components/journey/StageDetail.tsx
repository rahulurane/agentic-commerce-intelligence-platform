import type { ReactNode } from "react";
import { TOOLTIPS } from "../../content/tooltips";
import { STAGE_STATUS_LABEL, type StageModel } from "../../domain/journey";
import InfoTip from "../ui/InfoTip";

interface Props {
  model: StageModel;
  children?: ReactNode;
}

/** Detail for the selected journey stage: what happened (real data) and how it works. */
export default function StageDetail({ model, children }: Props) {
  const { content, status } = model;
  return (
    <div className="stage-detail" id="journey-detail">
      <h3 className="stage-detail__title">
        {content.id}. {content.title}
        <span className={`stage-detail__status stage-detail__status--${status}`}>
          {STAGE_STATUS_LABEL[status]}
        </span>
      </h3>
      <div className="stage-detail__cols">
        <div className="stage-detail__happened">
          <h4>What happened</h4>
          {model.happened.length === 0 && <p className="muted">{content.summary}</p>}
          {model.happened.map((line) => (
            <p key={line}>{line}</p>
          ))}
          {model.quote && (
            <blockquote className="stage__quote">
              <span className="stage__quote-label">Decision engine said:</span> {model.quote}
            </blockquote>
          )}
          {model.notes.map((note) => (
            <p key={note} className="stage__note">
              {note}
            </p>
          ))}
          {children}
        </div>
        <div className="stage__how">
          <h4>How it works</h4>
          <p>{content.how}</p>
          {content.terms.length > 0 && (
            <p className="stage__terms">
              {content.terms.map((t) => (
                <span key={t.key} className="stage__term">
                  {t.label}
                  <InfoTip term={t.label} text={TOOLTIPS[t.key]} />
                </span>
              ))}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
