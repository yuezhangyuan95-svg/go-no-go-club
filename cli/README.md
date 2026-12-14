# deald — GO/NO-GO Club offline demo CLI (0.3.0)

Zero-dependency Node.js (18+) command line tool for case packages. It does three things only:
fetch the material (`pull`), run the public deterministic self-check locally (`check`), and record the
team's final submission (`submit`). It never runs a model and never tells your agent how to analyse.

## Run it

```bash
# direct (no install)
node cli/bin/deald.js --help

# or put deald on PATH
cd cli && npm link          # creates deald / deald.cmd / deald.ps1 in the npm global bin
```

## Commands

| command | what it does |
|---|---|
| `deald verify <dir\|zip\|url>` | Checks manifest fields, the ed25519 signature, every file size + sha256, and that `DESENSITIZATION.md` / `desensitization.json` agree with the manifest. Rejects unlisted files, symlinks and unsafe paths; working-copy files (`.deald.*`, root `verdict.json`) are ignored. |
| `deald pull <slug> [--from <zip\|dir\|url>] [--out <dir>] [--version N] [--force]` | Finds the package locally (`./download`, `./case-package`, or next to the CLI); otherwise fetches `registry.json` from the GitHub repo and downloads the Release asset. Verifies registry sha256, ed25519 signature and every file hash **before unpacking**, extracts to `~/deals/<slug>` and writes `.deald.lock.json`. An identical, unmodified target prints `already up to date`; a modified target is refused unless `--force`. |
| `deald check <dir> --verdict <verdict.json> [--json]` | Local self-check against the public rules only: JSON schema, `case_slug` / `package_version`, dimension keys and weights parsed from `RUBRIC.md`, weighted score recomputation (tolerance 1.0), recommendation thresholds, citation count, evidence lookup (verbatim → `verified`, token overlap ≥ 0.9 → `fuzzy`, else `unverified`). Repeat as often as you like; **nothing is recorded**. Exit 0 = pass, 1 = fail. |
| `deald submit <dir> --verdict <verdict.json> [--json]` | Runs the same checks and records the **final** submission in `<dir>/.deald.submission.json` (locked). A rejected verdict is not recorded and can be fixed and submitted again; once a submission is locked, further `submit` calls are refused. One final submission per case on this machine. |
| `deald list` | Lists pulled cases in `~/deals` and local packages available to pull. |
| `deald whoami` | Shows CLI mode and built-in signing key. |

## Typical run

```bash
deald pull bramwell-cold-chain
# ... your own agent works on ~/deals/bramwell-cold-chain and writes verdict.json ...
deald check  ~/deals/bramwell-cold-chain --verdict ./verdict.json   # repeat freely
deald submit ~/deals/bramwell-cold-chain --verdict ./verdict.json   # final, locked
```

`examples/sample-verdict.json` shows the expected shape for the Bramwell case (65 / WATCH,
6 citations → 4 verified, 1 fuzzy, 1 unverified).
