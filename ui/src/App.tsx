import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CheckoutRequest } from "./api/types";
import { scenarioBody, type Scenario } from "./scenarios";
import { deriveResult, isReplaying } from "./domain/journey";
import { useCheckoutRun } from "./state/useCheckoutRun";
import AppHeader from "./components/layout/AppHeader";
import ScenarioLauncher from "./components/input/ScenarioLauncher";
import CheckoutForm from "./components/input/CheckoutForm";
import RecentTransactions from "./components/input/RecentTransactions";
import EmptyState from "./components/input/EmptyState";
import OutcomeBanner from "./components/journey/OutcomeBanner";
import WhyPanel from "./components/journey/WhyPanel";
import JourneyPanel from "./components/journey/JourneyPanel";
import AgentCards from "./components/agents/AgentCards";
import DataTabs from "./components/data/DataTabs";
import Icon from "./components/ui/Icon";
import GuidedTour from "./components/help/GuidedTour";
import { readStorage, TOUR_DONE_KEY, writeStorage } from "./lib/storage";
import { useHelpShortcut } from "./lib/useHelpShortcut";

const HelpDrawer = lazy(() => import("./components/help/HelpDrawer"));

export default function App() {
  const { state, runCheckout, selectRecent, refetchVerdicts, loadExplain, setReplayIndex } =
    useCheckoutRun();
  const { phase, explain, error, activeId } = state;

  const [helpOpen, setHelpOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [present, setPresent] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLElement | null>(null);

  const openHelp = useCallback(() => {
    triggerRef.current = document.activeElement as HTMLElement | null;
    setHelpOpen(true);
  }, []);
  const closeHelp = useCallback(() => {
    setHelpOpen(false);
    triggerRef.current?.focus?.();
  }, []);
  const startTour = useCallback(() => {
    setHelpOpen(false);
    setTourOpen(true);
  }, []);
  const closeTour = useCallback(() => {
    writeStorage(TOUR_DONE_KEY, "1");
    setTourOpen(false);
  }, []);
  useHelpShortcut(openHelp, !helpOpen && !tourOpen);

  // The app root is inert while the help dialog is open.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) {
      return;
    }
    if (helpOpen) {
      root.setAttribute("inert", "");
      root.setAttribute("aria-hidden", "true");
    } else {
      root.removeAttribute("inert");
      root.removeAttribute("aria-hidden");
    }
  }, [helpOpen]);

  // First visit: start the tour shortly after load.
  useEffect(() => {
    if (readStorage(TOUR_DONE_KEY)) {
      return;
    }
    const t = setTimeout(() => setTourOpen(true), 600);
    return () => clearTimeout(t);
  }, []);

  const result = useMemo(() => deriveResult(state), [state]);
  const evaluating = phase === "evaluating";
  const polling = phase === "verdicts_pending";
  const busy = evaluating || polling || state.loadingHistory;
  const showEmpty = !result && !evaluating && !state.loadingHistory && !state.notFound;
  const verdictCount = result?.verdicts.length ?? 0;
  const showPartial =
    result != null &&
    !isReplaying(state) &&
    (phase === "partial" || result.partial || (verdictCount < 6 && phase !== "verdicts_pending"));

  // The stored trace loads on its own once the verdicts have settled.
  const { explainLoading, explainError } = state;
  useEffect(() => {
    if (
      activeId &&
      (phase === "complete" || phase === "partial") &&
      !explain &&
      !explainLoading &&
      !explainError &&
      !state.notFound
    ) {
      void loadExplain(activeId);
    }
  }, [activeId, phase, explain, explainLoading, explainError, state.notFound, loadExplain]);

  function handleScenario(scenario: Scenario) {
    const nonce = Date.now().toString(36);
    void runCheckout(scenarioBody(scenario, nonce), scenario.label, scenario.name);
  }

  function handleForm(body: CheckoutRequest) {
    void runCheckout(body, `custom · ${body.customer_id}`);
  }

  let announcement = "";
  if (evaluating || state.loadingHistory) {
    announcement = "Evaluating checkout";
  } else if (result?.decision) {
    announcement = `Decision: ${result.decision}. ${result.why.headline}.`;
    if (!polling) {
      announcement += ` Verdicts received: ${result.verdicts.length} of 6.`;
    }
  }

  const launcher = (
    <ScenarioLauncher
      onRun={handleScenario}
      runningName={state.runningKey}
      disabled={busy}
      lastByKey={state.lastByKey}
    />
  );
  return (
    <>
      <div className={`app${present ? " app--present" : ""}`} ref={rootRef}>
        <AppHeader
          onTour={startTour}
          onHelp={openHelp}
          present={present}
          onPresent={() => setPresent((p) => !p)}
        />
        <main className="layout">
          {!present && (
            <div className="col-left">
              {launcher}
              <CheckoutForm onSubmit={handleForm} disabled={busy} />
              <RecentTransactions
                entries={state.recent}
                activeId={activeId}
                onSelect={(id) => void selectRecent(id)}
              />
            </div>
          )}
          <div className="col-right">
            {present && <div className="present-launcher">{launcher}</div>}
            <div className="sr-only" role="status" aria-live="polite">
              {announcement}
            </div>
            {error && (
              <div className="error" role="alert">
                <strong>Could not reach checkout-api.</strong> {error} Start the platform with
                ./start.sh or ./start-local.sh, then retry.
              </div>
            )}
            {state.notFound && (
              <div className="card">No stored record yet for this transaction.</div>
            )}
            {showEmpty ? (
              <EmptyState
                onRun={handleScenario}
                disabled={busy}
                lastByKey={state.lastByKey}
                onStartTour={startTour}
                onOpenHelp={openHelp}
              />
            ) : (
              !state.notFound && (
                <>
                  <div className="summary-row">
                    <OutcomeBanner
                      phase={phase}
                      loading={state.loadingHistory}
                      result={result}
                      roundTripMs={state.roundTripMs}
                    />
                    {result && result.why.kind !== "pending" ? (
                      <WhyPanel result={result} />
                    ) : (
                      <section className="card why why--loading" aria-busy="true">
                        <div className="skeleton skeleton--title" />
                        <div className="skeleton" />
                        <div className="skeleton skeleton--short" />
                      </section>
                    )}
                  </div>
                  <section
                    className="agents-section"
                    aria-labelledby="agents-title"
                    data-tour="agents"
                  >
                    <div className="agents-section__head">
                      <h2 id="agents-title">Six agents, same facts, in parallel</h2>
                      {showPartial && (
                        <div className="notice notice--warning" role="status">
                          <Icon name="alert-triangle" size={16} />
                          <p>
                            Some agents did not report in time. The engine used its safe defaults.
                          </p>
                          {verdictCount === 0 && state.source === "run" && result && (
                            <button
                              type="button"
                              className="btn btn--sm"
                              onClick={() => void refetchVerdicts(result.transactionId)}
                            >
                              Retry fetch
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                    <AgentCards
                      verdicts={result?.verdicts ?? []}
                      phase={state.loadingHistory ? "evaluating" : phase}
                      degradedAgents={result?.degradedAgents}
                      drivers={result?.why.drivers}
                    />
                  </section>
                  <DataTabs
                    state={state}
                    result={result}
                    onLoadTrace={() => activeId && void loadExplain(activeId)}
                    journey={
                      <JourneyPanel state={state} result={result} onReplayIndex={setReplayIndex} />
                    }
                  />
                </>
              )
            )}
          </div>
        </main>
      </div>
      {helpOpen && (
        <Suspense
          fallback={
            <div className="help-backdrop" role="status">
              <span className="spinner" aria-label="Loading help" />
            </div>
          }
        >
          <HelpDrawer onClose={closeHelp} onReplayTour={startTour} />
        </Suspense>
      )}
      {tourOpen && <GuidedTour onClose={closeTour} />}
    </>
  );
}
