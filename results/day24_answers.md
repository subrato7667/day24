# Day 24 descriptive answers

## Challenge B: CI pipeline

**What happens to the image if a test fails?** The `ci` build job is skipped
because it has `needs: test`. A failing test cannot produce a new image from that
workflow.

**How many times do tests run per push, and why?** Twice: once in `tests.yml`
and once in `ci.yml`. The Day 11 workflow is retained because its client
acceptance checks depend on it. This duplicates test-runner time.

**What changed in the generated build job?** The job uses a checkout and a local
Docker build, with `needs: test`; it does not publish an image or embed secrets.
The starter's monorepo working-directory setting was omitted because this
repository has the project at its root.

**What if `needs` is removed and a test fails?** The test job fails, but GitHub
may start the independent build job anyway; it can succeed or fail separately.
In the simulated merge, the CI checker reported the missing dependency. No
broken workflow was committed or pushed, so this is not a claimed GitHub run.

## Challenge 1: the night merge

**What broke?** Five faults affected SQL restrictions, `.env` image exclusion,
the API bind address, the dashboard's API address, and the build dependency.
The symptoms, evidence, and individual fixes are in [incident.md](incident.md).

**Why did CI miss some faults?** Existing checks caught the SQL guard, the
missing `.env` exclusion, and the build dependency, but checked only that
network settings existed, not their values. The new connectivity checks
failed on both broken addresses and passed after the fixes.

**What prevents a recurrence?** Two new static tests verify the bind address
and service URL, while the existing guard, Docker and workflow checks cover
the other faults. The checks cannot prove live containers communicate; a
Docker smoke test is still needed. The fixed-fault checker reported 5 of 5.

## Challenge 2: quality gates

**What are today's numbers and the closest limits?** RAG score is 0.78,
citations 2, SQL accuracy 0.80, missed refusals 0, KB coverage 1.00, relevance
0.92 and stale documents 1. Citations, SQL accuracy, refusals and KB coverage
are exactly at their passing limits. The stale document is a warning.

**Does the gate catch a bad change?** Yes: the old SQL prompt gives accuracy
0.35 and three missed refusals, so two gates fail. When that prompt actually
replaced the default in an isolated copy, two existing tests also failed;
the claim that every test passed is not supported by this run.

**Why these limits and what do they cost?** They protect answer quality,
citations, SQL safety and knowledge-base evidence. A failed limit blocks a
release and requires investigation; stale documents instead require human
review. The detailed table, limits, and measured runs are in [gates.md](gates.md).
