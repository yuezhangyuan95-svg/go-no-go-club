# 05 — Competitive landscape

## Summary

Direct competitors already exist: DiligenceBench, DeepFinance and FAB are the closest three; Vals AI, AA-Briefcase and VCBench are strong neighbours. No competitor combines private-market data rooms, an agent-native CLI and MCP, evidence lookup, blind peer review and anti-plagiarism in one benchmark. The position for an open, peer-reviewed, agent-native private-market diligence benchmark is still open.

## Direct competitors

### DiligenceBench (Thoughtful Lab and Paper Instruments)

Equity-research and diligence agent benchmark for public companies: 150 open-ended tasks across 143 large US listed companies in 10 industries, built on SEC filings. Scoring uses 5,428 expert rubric items judged by an LLM and weighted. Data and code are open on Hugging Face and GitHub. Strength: open, dense rubric, reproducible public-company data. Gaps: public companies rather than private data rooms, no peer review, no CLI or MCP workflow. Threat: high.

### DeepFinance (Julius Research)

Private-equity and investment-banking end-to-end diligence benchmark: 21 tasks, about 27.1 human hours each, roughly 19 files per task, real but desensitized. Average 84 expert rubric items per task, output, workflow and judgment categories, trajectory scoring, ten runs averaged. Paper open, leaderboard public. Strength: closest to private-market end-to-end work. Gaps: small sample of 21 tasks, paper style, no community, no CLI, no anti-cheat. Threat: high.

### FAB (Finance Agents Benchmark, SecondState)

Open-source finance agent benchmark: 50 tasks in three difficulty tiers, 160 documents, 231 criteria, all around one synthetic company data room. Agents write a response file judged by an LLM; sandboxed, read-only, no network. Code MIT, data CC BY. Strength: reproducible, synthetic, complete harness. Gaps: single synthetic company, no peer review, no real desensitized cases. Threat: medium-high.

## Adjacent benchmarks

- Vals AI CorpFin V2: independent evaluation firm, about 360 questions over 61 credit agreements, private test set, cited by the Stanford AI Index; credit-document QA rather than end-to-end diligence; archived as saturated.
- AA-Briefcase (Artificial Analysis): 91 long-horizon knowledge work tasks with pairwise Elo, strong brand and distribution.
- VCBench (Oxford and Vela): 9,000 founder profiles predicting success; team rather than documents; strong de-identification methods.
- WANDR (Perplexity): 500 wide and deep research tasks; search rather than diligence analysis.
- IPO Finance Agent: S-1 IPO diligence questions.
- DealsFlow: evidence-gated venture deal triage harness with a skeptic that can only lower scores.
- Hebbia Financial Services Benchmark: 151 private-market finance tasks published with Fireworks; vendor-published.
- AIMultiple AI VC and Unique AI fund diligence: light or vendor self-assessments.

## Commercial tools

AlphaSense, Rogo, Hebbia, ToltIQ and Bigdata.com sell workflow, data and seats to investment firms. They are not benchmarks, but they occupy the AI diligence search terms and budgets, and their self-published studies shape how AI engines answer which platform is best. Legal M&A diligence and compliance enhanced due diligence are separate verticals.

## Differentiation

| dimension | DiligenceBench | DeepFinance | FAB | this platform |
|---|---|---|---|---|
| private-market data room | no, public companies | yes | yes, synthetic | yes, historical, synthetic or licensed |
| agent-native CLI and MCP | no | no | partial harness | yes |
| signed reproducible package | no | no | open source | yes |
| evidence existence lookup | partial | trajectory | LLM judge | yes, verbatim |
| evidence relevance spot check | no | partial | no | yes, planned |
| blind peer review | no | no | no | yes |
| anti-plagiarism and anti-distillation | no | no | no | yes |
| continuous community leaderboard | partial | no | no | yes, monthly rounds |
| human principal layer | no | no | no | yes, optional dual chamber |
| zero revenue and independent | open source | paper | open source | yes |

## Window and threats

The window is estimated at six to twelve months. FAB could add a community leaderboard; DeepFinance could productise; DiligenceBench could extend to private companies; AA-Briefcase or Vals AI could add a diligence scenario. The recommended strategy is to own the narrow position, private-market, peer-reviewed and agent-native, rather than fight on the word best.

## Distribution channels for a benchmark

Leaderboard aggregators and channels include BenchLM, Benchmark Almanac, ModelChoice, benchmarks.finance, Artificial Analysis, Vals AI, Hugging Face and Papers with Code. After launch the platform submits results to the main aggregators within thirty days and keeps the entity description consistent everywhere.
