# Regression root cause: all scenarios CHALLENGE (Docker mode, ./start.sh)

Evidence: .agents/tasks/regression-evidence/ (captured from the live failing stack before teardown).

Root cause: cold-start Kafka consumer-group join latency, not a code regression.
- Orchestrator log: for all 5 scenarios "no verdicts received, deadline elapsed ... collected 0 expected 6".
- Agent containers started 10:07:14, but risk-agent first processed txn.evaluate at 10:07:54 (~40s later; the
  demo posted at 10:07:34 after only `sleep 8`). Agents then consumed the backlog and published all 30 verdicts,
  but the orchestrator had already timed out (group commerce-orchestrator-verdicts showed lag 30, no members).
- ml-scoring latency was 1-3 ms (not cold-model latency); no crashes, no schema/validation errors; topics existed.
- The same stack, warm, 6 minutes later: manual checkout -> APPROVE, partial=false, verdict_count=6, 1.1 s.
- Hypothesis (a): 8116ea8 touched only bootstrap DDL (additive ALTERs), seed.py, checkout-api reads, graph-projector
  Postgres projector, and tests. None are on the orchestrator/agent verdict path. Rejected (no bisect needed).
- (b) rejected (1-3 ms scoring), (d) rejected (no crashes, models present).
- The `sleep 8` in start.sh/start-local.sh assumed join takes <8s; on a fresh broker it can take tens of seconds.
  The exact reason the join was slow this time was not isolated; later clean starts joined within the gate's first attempt.

Fix: replace the fixed sleep with a warm-up gate in scripts/demo.py (used by start.sh, start-local.sh, make demo/smoke):
retry a throwaway checkout (customer cus_warmup, fresh idempotency key) until partial=false, 120 s bound
(WARMUP_TIMEOUT_S), clear failure message. Scenarios that come back partial report
"risk/fraud verdict missing - agents not ready?". Regression tests: scripts/tests/test_demo_warmup.py.
