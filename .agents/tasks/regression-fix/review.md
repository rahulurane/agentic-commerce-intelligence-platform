# Review: Part 1 regression fix (84c5b95)

Verdict: APPROVED. No blockers.

- Root cause: documented with evidence in regression-root-cause.md. Orchestrator logged "collected 0 expected 6" for all five scenarios. Risk-agent first consumed at +40s, the demo posted after `sleep 8`, and the same stack warm returned APPROVE with verdict_count=6. Hypothesis (a), the code regression, was rejected on the file list of 8116ea8.
- Fix: the `sleep 8` is removed from start.sh and start-local.sh. scripts/demo.py gains `wait_until_ready`. It runs a throwaway checkout (customer `cus_warmup`, uuid idempotency key per attempt) until `partial=false`, bounded by WARMUP_TIMEOUT_S=120, and prints a clear failure message. make demo and smoke call demo.py, so they are covered. The only remaining "few seconds" text is in docs/DEMO-WALKTHROUGH.md, which is not docs/01-07.
- Diagnostic: `_check_scenario` adds "risk/fraud verdict missing - agents not ready?" when a decision is partial.
- Decision semantics: the diff touches no services code. DECISION_DEADLINE_MS and the demo assertions are unchanged. The one change under services/ is a mypy fix in a graph-projector test.
- Regression tests: scripts/tests/test_demo_warmup.py covers retry-until-ready, key and customer isolation from the scenarios, timeout, and the partial diagnostic. This level fits, since the defect is in the demo driver's readiness handling.
- Verification: regression-verification.md and the commit message record clean Docker and clean local starts. Each had 5/5 correct decisions with partial=false and verdict_count=6, and demo.py ran three times (the first run during start plus two reruns). Gates are recorded: pytest 136, ruff, black, mypy, and ui lint/typecheck/test/build. Caveat: the slow cold join was not reproduced, so the retry path is covered by unit tests only. The record states this.
- Forbidden files: 84c5b95 commits none. docs/ is untouched. No history rewrite.
- Note, not a blocker: commit 8a203a7 ("commit"), which is already on origin and predates this fix, contains .agents/tasks files and screenshots. It is not part of the coder's change. Removing it would need a history rewrite, which is forbidden. A later `git rm` commit is optional.
