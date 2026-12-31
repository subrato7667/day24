# Incident: red build after the night merge

## What broke

| Fault and symptom | Cause and file | Evidence | Fix |
|---|---|---|---|
| An unsafe SQL operation was no longer explicitly forbidden. | `t2s/guard.py` lost `ATTACH` and `DETACH` from `FORBIDDEN`. | The Day 21 guard test failed on an `ATTACH` payload after the simulated merge. | Restored both forbidden keywords. |
| An image built from a local context could contain `.env`. | The exact `.env` entry was removed from `.dockerignore`; `.env.*` does not match `.env`. | The Docker acceptance check reported missing `.env` protection. | Restored the `.env` ignore entry. |
| Other containers could not reach the API. | `Dockerfile` bound Uvicorn to `127.0.0.1`. | The new API-interface test failed with that address. | Restored `0.0.0.0`. |
| The dashboard could not reach the API. | `docker-compose.yml` used `http://localhost:8000` inside the dashboard container. | The new service-address test failed with `localhost`. | Restored `http://api:8000`. |
| A build could start despite a failed test job. | `.github/workflows/ci.yml` lost `needs: test`. | The CI acceptance check reported W3. | Restored `needs: test`. |

## Why CI did not catch all of it

The existing tests did catch several faults: the simulated merge produced failures
for the SQL guard, the `.env` exclusion and the missing CI dependency. It is not
accurate to say every check passed. The Docker file checks only required a host
option, not its actual address, and the compose check only required the dashboard
setting, not its destination. Consequently those two connectivity faults could
pass those checks. Without `needs`, a failed test job would not stop a separately
scheduled build. The broken workflow was not pushed, so no GitHub result for that
simulation is claimed.

## What we changed so it cannot happen again

`tests/test_day24_own.py` independently checks that the API command binds to
`0.0.0.0` and that the dashboard targets `http://api:8000`. After running the
simulated merge, the actual output was:

```text
Night-merge faults fixed: 0 of 5
FAILED tests/test_day24_own.py::test_api_listens_on_all_container_interfaces
FAILED tests/test_day24_own.py::test_dashboard_uses_api_service_address
2 failed in 0.14s
```

After restoring the five settings, `python -m scripts.check_night` reported
`5 of 5`, and both new tests passed. These checks are static configuration checks:
they add two fast tests, but do not replace a real Docker startup and smoke test.
Docker was unavailable locally, so the live-container result was not verified.
