import HelpButton from "../help/HelpButton";
import Icon from "../ui/Icon";
import BrandMark from "./BrandMark";
import ConnectionStatus from "./ConnectionStatus";
import ThemeToggle from "./ThemeToggle";

/** Sticky header: brand slot, title, connection pill, tour, help and theme toggle. */
interface Props {
  onTour: () => void;
  onHelp: () => void;
  /** Presentation mode: larger type, less chrome, for projectors. */
  present: boolean;
  onPresent: () => void;
}

export default function AppHeader({ onTour, onHelp, present, onPresent }: Props) {
  return (
    <header className="app-header">
      <BrandMark />
      <div className="app-header__title">
        <h1>Decision Intelligence</h1>
        <p>Every checkout, decided before the payment runs.</p>
      </div>
      <div className="app-header__actions">
        <ConnectionStatus />
        <button type="button" className="btn btn--ghost btn--sm btn--tour" onClick={onTour}>
          <Icon name="play" size={16} />
          <span className="btn__text">Tour</span>
        </button>
        <button
          type="button"
          className={`btn btn--sm${present ? " btn--primary" : " btn--ghost"}`}
          aria-pressed={present}
          onClick={onPresent}
          title="Presentation mode: larger type and less chrome for a projector"
        >
          <Icon name="eye" size={16} />
          <span className="btn__text">{present ? "Exit presentation" : "Present"}</span>
        </button>
        <HelpButton onClick={onHelp} />
        <ThemeToggle />
      </div>
    </header>
  );
}
