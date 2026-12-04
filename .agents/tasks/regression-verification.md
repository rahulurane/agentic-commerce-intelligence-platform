# Regression verification (clean start, each mode)

Docker (./stop.sh -v; ./start.sh, 34 s total, warm-up passed attempt 1) and local (./stop-local.sh --all -v; ./start-local.sh, 19 s):
all verdict_count=6, partial=false.

| scenario | decision | route |
|---|---|---|
| clean_shopper | APPROVE | processor_a |
| ring_member | DECLINE | none |
| high_value_midrisk | CHALLENGE | processor_a |
| sanctioned_geo | DECLINE | none |
| unhealthy_preferred_route | APPROVE | processor_a (not processor_pref) |

demo.py reruns 2 and 3 passed in both modes (~1.3 s each; idempotent replays return the same transaction ids).
Per-scenario latency is not printed by demo.py; whole-run time is the figure above.
Not reproduced: the slow cold join itself (clean starts joined fast), so the gate's retry path is covered by unit tests only.
Gates: pytest 136 passed, ruff, black --check, mypy libs services clean; ui lint, typecheck, test (118), build pass.
