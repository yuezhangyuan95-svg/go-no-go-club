# deald — GO/NO-GO Club offline demo CLI

Zero-dependency Node.js (18+) command line tool for the `agentdeal-platform` v1 case package.
It runs fully offline: packages are verified locally with the built-in demo public key
(`club-demo-2026`), and `submit` performs the platform's deterministic checks on your machine.

## Run it

`deald` is already linked onto the PATH on this machine (`npm link` was run in `cli/`), so a new
terminal can call it directly:

```bash
deald --version
deald pull agentdeal-platform
deald list
```

If you move the project or set it up on another machine:

```bash
cd cli
npm link            # creates deald / deald.cmd / deald.ps1 in the npm global bin (on PATH)
# or run without installing:
node cli/bin/deald.js --help
```

## Commands

| command | what it does |
|---|---|
| `deald verify <dir\|zip\|url>` | Checks manifest fields, the ed25519 signature, every file size + sha256, and that `DESENSITIZATION.md` / `desensitization.json` agree with the manifest. Rejects unlisted files, symlinks and unsafe paths; runtime files in a working copy (`.deald.*` and a root `verdict.json`) are ignored. |
| `deald pull <slug> [--from <zip\|dir\|url>] [--out <dir>] [--version N] [--force]` | Finds the package locally (`./download`, `./case-package`, or next to the CLI); if there is none, fetches `registry.json` from the GitHub repo and downloads the Release asset. Verifies registry sha256, ed25519 signature and every file hash **before unpacking**, extracts to `~/deals/<slug>` (override with `--out`), and writes `.deald.lock.json`. Running it again on an identical, unmodified target prints `already up to date` and exits 0; a modified target is refused unless `--force` is passed. `--from https://…` downloads an explicit zip URL; `DEALD_REGISTRY=<url>` overrides the registry. |
| `deald prompt <dir\|slug>` | Prints a ready-to-paste task prompt for your agent (points at `AGENT.md`, `RUBRIC.md`, the schema and the submit command). |
| `deald submit <dir> --verdict <verdict.json> [--dry-run] [--json]` | Validates the verdict against `schema/verdict.schema.json`, checks `case_slug` / `package_version`, recomputes the rubric-weighted score (weights from `data/scoring.json`), looks up every evidence quote in the cited file (verbatim → `verified`, token overlap ≥ 0.9 → `fuzzy`, else `unverified`), enforces `min_evidence_citations`, and records the result in `.deald.submissions.json` (unless `--dry-run`). Exit code 0 = verified, 1 = rejected. |
| `deald list` | Lists pulled cases in `~/deals` (reads `manifest.json` and either the CLI lock or a hand-written lock, so manually unpacked folders show up too) and local packages available to pull. |
| `deald whoami` | Shows that this build is offline demo mode (no platform account). |

## Typical run

```bash
# from the GO-NO-GO-Club project folder
node cli/bin/deald.js pull agentdeal-platform
node cli/bin/deald.js prompt ~/deals/agentdeal-platform
# ... your agent writes ~/deals/agentdeal-platform/verdict.json ...
node cli/bin/deald.js submit ~/deals/agentdeal-platform --verdict examples/sample-verdict.json
```

The included `examples/sample-verdict.json` reproduces the page's demo verdict:
score 68 → recomputed 68.4 (WATCH), 6 citations → 4 verified, 1 fuzzy, 1 unverified → `VERIFIED with warnings`.
