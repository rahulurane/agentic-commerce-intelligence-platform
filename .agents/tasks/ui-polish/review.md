# Part 2 UI: first-screen demo layout, data tabs, offline rationale

Part 2 replaces the stacked journey with a workspace layout: scenarios on the left, decision banner, gauge and "Why this decision" on top, a 3x2 grid of all six agent cards, and a tabbed Data panel (journey, request, response, verdicts, trace). It adds Presentation mode, a deterministic offline rationale (labelled "Auto-generated (offline mode)"), a richer first-run page, and an evidence label layer. The agent cards, banner, gauge and why-panel fit in 1440x900 and 1920x1080 in every screenshot I opened. The Data tab bar does not reliably fit, and card rationales are cut mid-sentence.

Watch for: (1) at 1440x900 the Data tab bar is clipped or only a few pixels visible after the challenge run (tabs_top=885 of 900) and the partial/degraded run; (2) Risk and Routing rationales end in "..." mid-sentence on the first screen; (3) chips read "Customer chargebacks 0 lowers the score" for a raw value of 0.

**Verdict**: NEEDS_CHANGES

## High-level view

The layout meets the core goal. After a run the banner, gauge, why-summary and all six cards sit above the fold at both resolutions, with no accordions, and the coder's Playwright check (24 PASS) agrees with what the screenshots show. The check asserts only the cards and banner, not the Data tabs. That is where the gap is.

The Data panel starts right at the fold. After the approve and fraud runs the tab labels are visible. After the challenge run (and in the partial run) at 1440x900 only the panel's top edge shows, so the "visible Data area with tabs" requirement fails for those scenarios. Presentation mode has the same sliver.

Offline rationale is deterministic, built from real values and labelled with an info icon. In the cards it is clamped, so the Risk and Routing sentences are cut mid-clause on the first screen. The evidence chips show raw values with friendly labels, but "lowers the score" is attached to a raw 0.

Error handling, help drawer, tour, first-run page and header at 768px all look correct. The explain failure is stored as `explainError` and does not change phase. The commit messages record lint, typecheck, vitest (131), build, and pytest (147) passing.

<details>
<summary>Issues (6)</summary>

1. **Data tabs clipped at 1440x900 (confirmed, blocking)** — In 04-challenge-d-light/dark and 08-partial-degraded-d-*, the tab bar is cut off at the bottom edge (tabs_top 885/900 in visibility-check.txt). Tighten the vertical budget (card padding, evidence chip rows, banner height) so the tab labels are fully visible in every scenario, and add the tab bar to the visibility assertion.
2. **Presentation mode Data area is a sliver (confirmed, blocking)** — 12-presentation-d-*: only the top edge of the Data panel shows (tabs_top=885). Same fix as above; assert tab labels in the PRESENT check.
3. **Rationale truncated mid-sentence (confirmed)** — Risk and Routing cards end in "0..." / "processor_a 0.82 (success rate 97%);..." on the first screen. Prefer a shorter offline rationale (top 2 drivers) or a full sentence that fits, rather than a hard clamp.
4. **"lowers the score" on a raw 0 (likely)** — Chips such as "Customer chargebacks 0 lowers the score" claim a direction for a value of zero. Show the direction only when the raw value is non-zero or the contribution is non-zero. The high-value scenario text mentions one past chargeback, but the card shows 0; confirm the field is the one the scenario seeds.
5. **Trace table shows Routing hint "Pending" (possible)** — In 10-data-trace-d-light (fraud veto), the table says Pending while the card says Hint ROUTE. Check this is the true stored state and label it, or the two views contradict each other.
6. **Minor layout and tour issues (confirmed, non-blocking)** — The High-value mid-risk scenario card wraps to three lines with the badge crowded under the Run button. The tour step-4 popover covers the header title at 1440x900. Screenshots and .agents files were committed in 8a203a7 (before Part 2) and are still in the branch history; remove them from the PR.

</details>

<details>
<summary>Details</summary>

### Data tab bar sits on the fold

visibility-check.txt reports tabs_top between 798 and 935 and the check passes, because it asserts only the agent cards. Challenge at 1440x900 puts the panel at y=885, leaving 15px, so no tab label is readable. The partial run shows the labels half-cut. Approve (840) and fraud (806) are fine. Cards are the tallest element, driven by two chip rows plus a "+1 more in Verdicts tab" chip; the three-line rationale clamp adds more. Reducing one chip row or the banner's height recovers the missing ~40px.

### Offline rationale truncation

The offline rationale is honest and clearly labelled, but the card clamps it at three lines. Risk and Routing hit the clamp in every run, so the visible text ends with an ellipsis and drops the actual driver values. The full text is in the Verdicts tab.

### Evidence labelling

Raw values with friendly names are present and the "+N more in Verdicts tab" overflow is clear. Direction text on a zero value reads as a claim the data does not make.

### Verified fine

First-run page (scenario meaning, architecture, six agents), unreachable state, Help drawer, tour, 768px header, light/dark contrast, Presentation toggle, Present button, no external assets, no new dependencies, docs/01-07 untouched, README, ui/README and DEMO-WALKTHROUGH updated.

</details>

<details>
<summary>File map</summary>

Backend: `libs/acip-agent-common/offline_rationale.py` (+tests), per-agent scorers (raw evidence values), schemas, `scripts/demo.py` warm-up gate. UI: `App.tsx`, `components/agents`, `components/data/*`, `components/journey/*`, `components/input/EmptyState.tsx`, `lib/evidence.ts`, `styles/workspace.css`, tour and help content. Docs: README.md, ui/README.md, docs/DEMO-WALKTHROUGH.md. Full diff: `git diff 5b56a44..HEAD`.

</details>
