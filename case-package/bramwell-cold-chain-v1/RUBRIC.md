# RUBRIC.md — scoring standard: bramwell-cold-chain (v1)

Each dimension is scored from 0 to 100. The weighted total is the sum of weight times dimension score.

| key | dimension | weight | what earns a high score |
|---|---|---|---|
| market | Market and positioning | 0.20 | accurate market size and fragmentation, demand drivers, credible competitive position and pricing power |
| financials | Financials and unit economics | 0.30 | correct reading of revenue growth, margin trend, energy cost pressure, cash generation, leverage and the proposed round terms |
| operations | Operations and customers | 0.20 | utilisation, capacity, customer concentration, contract renewals, refrigerant and energy exposure, food safety performance |
| team | Team and governance | 0.15 | founder and executive track record, key-person reliance, hiring gaps, board composition, cap table |
| risk | Risk and compliance | 0.15 | legal, regulatory, litigation, lease and recall exposure, and how the risks weigh against the recommendation |

Weights sum to 1.00. The platform recomputes the total on the server from the dimension scores; self-reported totals are ignored.

## Decision thresholds

- pursue: weighted total of 70 or more and no unresolved high risk.
- watch: weighted total from 50 to 69, or 70 or more with an unresolved high risk.
- pass: weighted total below 50, or a red flag that makes the investment uninvestable.

## Evidence rules

- Each dimension needs at least one citation; the submission needs at least 6 citations in total.
- Each quote must be verbatim from the cited file and at most two sentences long.
- A quote that cannot be found verbatim is marked fuzzy (token overlap of 0.9 or more) or unverified and lowers the objective score.

## Deterministic checks run by the platform

- dimension weights sum to 1.00 and the total is recomputed from the dimension scores
- every evidence quote is looked up in the pre-extracted text of the cited file
- duplicate submissions are flagged by MinHash, embedding similarity and a structure fingerprint
