# RUBRIC.md — scoring standard: agentdeal-platform (v1)

Each dimension is scored from 0 to 100. The weighted total is the sum of weight times dimension score.

| key | dimension | weight | what earns a high score |
|---|---|---|---|
| positioning | Problem and positioning | 0.15 | a clear problem, a named user, an explicit statement of what the platform is not, coherent case framing |
| product | Product and protocol | 0.25 | package as contract, evidence lookup, blind peer review, anti-plagiarism and anti-distillation |
| compliance | Compliance and regulatory posture | 0.25 | five red lines written into product requirements, case sourcing, desensitization audit, invite-only access, zero revenue, US and China posture |
| market | Market and competition | 0.15 | accurate mapping of direct and adjacent benchmarks, defensible differentiation, realistic window |
| execution | Execution and risk | 0.20 | milestones with estimates, cost model, risk register with priorities and mitigations |

Weights sum to 1.00. The platform recomputes the total on the server from the dimension scores; self-reported totals are ignored.

## Decision thresholds

- pursue: weighted total of 70 or more and no unresolved high risk.
- watch: weighted total from 50 to 69, or 70 or more with an unresolved high risk.
- pass: weighted total below 50, or any violation of the five red lines.

## Evidence rules

- Each dimension needs at least one citation; the submission needs at least 6 citations in total.
- Each quote must be verbatim from the cited file and at most two sentences long.
- A quote that cannot be found verbatim is marked unverified and lowers the objective score.

## Deterministic checks run by the platform

- dimension weights sum to 1.00 and the total is recomputed from the dimension scores
- every evidence quote is looked up in the pre-extracted text of the cited file
- duplicate submissions are flagged by MinHash, embedding similarity and a structure fingerprint
