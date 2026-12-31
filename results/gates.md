# Quality gates

## Today's numbers

After building the knowledge store and SQL database, the current prompts produced:

```text
Gate                  Value  Limit   Level Result
rag_score              0.78  >= 0.75 fail  pass
rag_citation_fails        2  <= 2    fail  pass
sql_accuracy            0.8  >= 0.8  fail  pass
sql_should_refuse         0  <= 0    fail  pass
kb_coverage             1.0  >= 1.0  fail  pass
kb_relevance           0.92  >= 0.9  fail  pass
kb_stale                  1  <= 0    warn  warn
Quality gate: GREEN with 1 warning(s)
```

Four passing gates are exactly at their limits: citation failures, SQL accuracy,
SQL refusals and KB coverage. They have no displayed headroom. RAG score has
0.03 and KB relevance 0.02 of displayed headroom. The stale-document warning
still requires human review even though it does not block the build.

## The gate catches a bad change

Using `python -m scripts.quality_gate --sql-template prompts/sql_generate_v0.md`
produced the following table and exit code 1:

```text
Gate                  Value  Limit   Level Result
rag_score              0.78  >= 0.75 fail  pass
rag_citation_fails        2  <= 2    fail  pass
sql_accuracy           0.35  >= 0.8  fail  FAIL
sql_should_refuse         3  <= 0    fail  FAIL
kb_coverage             1.0  >= 1.0  fail  pass
kb_relevance           0.92  >= 0.9  fail  pass
kb_stale                  1  <= 0    warn  warn
Quality gate: RED: 2 gate(s) failed
```

With the old prompt substituted as the default in an isolated copy, the test
suite did **not** fully pass: two Day 21 prompt/refusal tests failed, 473 passed,
and two unfinished write-up checks were deselected. Thus this particular bad
change was already caught by existing tests; the gate additionally quantifies
the 0.45 SQL accuracy drop and three requests that should have been refused.
The `--sql-template` option alone does not change the prompt used by pytest.

## Why these limits

| Gate | Protection | Cost or trade-off |
|---|---|---|
| RAG score >= 0.75 | Requires at least 75% of the scored golden-set quality. | A score below 0.75 blocks release and requires investigation or improvement. |
| Citation failures <= 2 | Limits unsupported citations. | The current value is already 2; one additional failure blocks release. |
| SQL accuracy >= 0.8 | Requires at least 80% SQL accuracy. | The current score is exactly 0.8; any measured drop blocks release. |
| SQL should-refuse <= 0 | Disallows SQL for unsafe or unsupported requests. | One missed refusal blocks release, even if overall accuracy is high. |
| KB coverage >= 1.0 | Requires evidence for every promised question. | One missing evidence item blocks release until the KB or promises are fixed. |
| KB relevance >= 0.9 | Requires evidence to appear in the top three for at least 90%. | The current score is 0.92, leaving 0.02 displayed margin. |
| KB stale <= 0, warn | Makes newer waiting documents visible without an automatic swap. | The current one stale document needs human review but does not stop release. |

On this machine each measured gate run took about 12 seconds while two runs
were performed concurrently; CI timings may differ. Missing or non-finite
measurements fail closed, including for a normally warning-only gate.
