# Part 2 UI: single-screen demo workspace

Part 2 (commits 95605d9, 46e6f93, f2db801) replaces the stacked journey layout with a workspace. A scenario rail sits on the left. The decision banner with gauge and the "Why this decision" panel sit on top. A 3x2 grid of all six agent cards follows. A Data tabs panel (Decision journey, Request sent, Raw response, Agent verdicts, Decision trace) closes the screen. Agent cards carry deterministic offline rationales labelled "Auto-generated (offline mode)", built from real score and evidence values. Evidence chips use friendly labels. The first-run screen explains the architecture and each of the five scenarios. Presentation mode is a header toggle.

Watch for: the Data tab panel content starts below the fold at 1440x900. Only the tab bar is visible there. That matches the brief (tabs visible, trace not behind a button) but is the weakest point of "whole story on first screen". Confidence: confirmed from screenshots.

**Verdict**: APPROVED

## High-level view

All required items fit in the first viewport after a run. In the screenshots at 1440x900 and 1920x1080, in light and dark, the banner, why-summary, gauge, all six agent cards (score, hint, confidence, rationale, evidence chips) and all five tab labels are visible without scrolling. visibility-check.txt reports 0 failures across 30 runs, including presentation mode, with no clamped rationale. The screenshots agree.

Offline rationale is auto-generated and labelled in the UI on every card. Values quoted (0.10, 4,800.00 vs 4,000, 94%/82%) match the scores and evidence on the same screen. Evidence chips show raw values with friendly labels. The Gemini path is unchanged.

Partial/degraded, unreachable, help drawer, tour, presentation and the first-run screen render without clipping or overlap. Missing agents show a dashed "No verdict stored yet" card, and degraded Risk shows "Fallback explanation". The unreachable state shows an inline banner and the first-run content remains. Explain failure is scoped: `explain_failed` only sets `explainError` and does not change phase.

Keep-list: docs/01-07 are untouched in Part 2. README.md, ui/README.md and docs/DEMO-WALKTHROUGH.md are updated. No package or lock files changed (deps stay pinned). No png or forbidden file is added by Part 2 commits. Recorded results: UI lint, tsc, vitest (131-133 passed) and build clean. Backend pytest 147-148 passed with ruff, black and mypy clean. These were read from commit messages and not re-run.

<details>
<summary>Issues (4)</summary>

1. **Data panel body below fold at 1440x900** (non-blocking, confirmed) - only tab labels are on the first screen. Consider a compact default height or auto-scrolling hint if the presenter wants the trace visible without scrolling.
2. **Tour step 6 on first run has no target** (non-blocking, confirmed, screenshot 12) - the Data tabs do not exist before a run, so the popover floats over the architecture panel with no highlight. Add a first-run wording or anchor it to the architecture panel.
3. **Decision trace "Amount 90" has no currency** (non-blocking, likely) - the raw trace has no currency. The merchant card shows INR. Consider labelling the unit, or noting "as stored".
4. **Screenshots tracked in git** (non-blocking, confirmed) - `.agents/tasks/ui-screenshots*` png files and shoot.mjs are tracked from the pre-Part-2 commit 8a203a7. Part 2 commits did not add them. Remove them from the index before merge if the keep-list "no screenshots committed" applies to the final branch.

</details>

<details>
<summary>Details</summary>

### First-screen fit and scale

At 1440x900 the lowest agent card ends at y=713-800 and the tab bar ends at y=785-872. The challenge run is the tallest and has about 28px spare. In presentation mode at 1440x900 the tab bar ends at 855. At 1920x1080 the layout widens (scenario rail, content, why panel) without stretching the agent cards. The 768px layout is a single column with the header title "Decision Intelligence" untruncated. Header actions collapse to icons there. Agent cards go two per row. The 768px view is not required to fit one screen.

### Honesty

The only measured time shown is Round trip (e.g. 1110 ms) with a tooltip. The journey tab carries the "Replay ... not live timing" banner. Failover shows `processor_pref`, a real seeded processor id (scripts/seed.py), not a truncated string. Contribution chips such as "lowers risk" are worded, not bare negatives.

### Contrast and clipping

No clipped text, overlap or contrast problems were seen in the light and dark shots viewed (challenge d/p light and dark, challenge 768, first-run, partial, unreachable, help drawer, tour, trace tab, presentation). The pill, hint and veto tags are legible in both themes.

</details>

## File map

<details>
<summary>Files</summary>

ui/src/App.tsx and components/{agents,data,journey,input,layout} hold the workspace and Data tabs. ui/src/lib/evidence.ts holds the evidence labels. ui/src/styles/workspace.css holds the layout. libs/acip-agent-common rationale.py and the six agent scorers hold the offline rationale and raw evidence values. scripts/demo.py has the warm-up gate. Docs: README.md, ui/README.md, docs/DEMO-WALKTHROUGH.md. Full diff: `git log -p 5b56a44..HEAD`.

</details>
