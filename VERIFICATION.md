# Local verification

## Binwalk installation

On 2026-12-17, the local reference `refs/recovery/before-local-binwalk` captured the 28 source, configuration and test files at commit `f4296273c91487b1f2cda3af723f7a92f6399b1b`. The branch was unborn. A temporary index kept the user's index untouched. A disposable `git archive` extraction started with `./flag-hunter --json status`. The reference excludes the private notebook and later concurrent changes.

The local installation contains the executable, upstream MIT license and synthetic gzip sample. It uses the [ReFirmLabs 3.1.0 source](https://github.com/ReFirmLabs/binwalk/tree/4fdab3d464d97b68e0af9088df3f9e2e1545b21c). The archive SHA-256 was `81d9dbfbe4716446fe5167ed7046ebc3a6c33a18cc91f412a5392374c3622e20`. All 189 source, Cargo manifest, lockfile and license blobs checked matched the pinned Git tree. The installed arm64 executable's SHA-256 was `f71f2a492d4d55f5917c8c3a27ccb844bab64818e4f740c5b34b85501f77e726`.

| Check | Outcome |
| --- | --- |
| `cargo fetch --locked --target aarch64-apple-darwin` and `cargo build --release --frozen --bin binwalk -j 4` | Downloaded into a temporary Cargo home. Offline build and repeat build passed with Rust 1.100.0. Two upstream warnings concerned function pointer comparisons in extractor code. |
| `cargo test --release --frozen --lib --bins` | Completed with zero upstream unit tests. No extraction utilities were installed or exercised. No separate transitive dependency audit ran. |
| `file`, `otool -L`, `command -v binwalk` and `git check-ignore` | Apple Silicon executable linked to system libraries. No global Binwalk on the search path. The installation directory is ignored. |
| `sh -n flag-hunter`, `./flag-hunter binwalk` and `./flag-hunter --json binwalk` | The installed tool and the live Codex agent reported 3.1.0 and recognized the 74-byte practice postcard as gzip. The fixed shell check runs separately from Node's permissions. |
| `npm test` | All 53 tests passed. Coverage includes a disposable stub for a missing tool, the fixed invocation and a changed sample, plus rejection of extra arguments. |

## Offline solver update, 2026-12-17

The checkout was still on an unborn `master` branch. Before editing, all 21 untracked project files matched Git tree `1c6268a757ee55edf62290805be332d7410f8b4a` byte for byte. Local recovery reference `refs/recovery/before-ctf-training-20261217` points to commit `b8ab5bf3c405a81178bcf804f8476bab5c25143d` with that tree. The index and branch were left untouched. The recovery copy excludes the ignored notebook and reports. For an isolated recovery, extract `git archive refs/recovery/before-ctf-training-20261217` into a fresh directory. A disposable extraction matched the original source, tests and agent configuration, and its `./flag-hunter --json status` succeeded.

| Check | Result |
| --- | --- |
| `npm test` before editing and after integration | 37 baseline tests and 51 final tests passed, with zero skips. `sh -n flag-hunter` and `node --check` on all sources and tests passed. |
| `./flag-hunter --json train` and `./flag-hunter --json solve all` | The local agent and the CLI passed all 16 checks, including 10 worked puzzles accepted by the local grader. Tests also changed the clues in each template and checked malformed or ambiguous versions. |
| Disposable CLI tests | No SQLite file on standalone solver startup. A seeded notebook was byte-identical after solving and evaluation. A deliberately changed clue caused grader disagreement. An initial test caught the failed evaluation report going to stdout. It now goes to stderr with exit code 1, and the test passed. |
| Fresh copy with `npm ci --offline --ignore-scripts --no-fund --no-audit` and `npm test` | 51 tests passed. Both new README JSON examples ran. Checked shortcut 9, solving, multiline input, cancellation, unchanged status and quit in a 44-column terminal. The existing launcher test denied a real loopback connection under Node permissions. No machine-wide network settings changed. |
| Agent checks | Parsed TOML, ran `codex --strict-config app-server --print-startup-config` and confirmed agent discovery via `codex debug prompt-input` in a disposable trusted home. A live agent initially offered a speculative alternative when the formatter withheld a flag. After revising the instructions and feedback, a fresh agent withheld guesses on a new conflicting street case. |

The checks measure local tools and sampled agent behavior only. The ten solvers expect the project’s fixed wording. No model weights changed, external challenges were graded, or remote submissions were made.

## Original project checks

Checked in the project on 2026-12-16 with Node.js 26.10.0, npm 11.19.1 and Codex CLI 0.174.0. The terminal workflow is ready for local use. No deployment was attempted.

## Recovery point

The original repository had no HEAD commit, tracked files, staged changes or untracked work. A separate empty commit, `e1f87fd6207c4ffa82d0a8ec137d1d19932f26f5`, is retained locally at `refs/recovery/flag-hunter-empty`. The branch and index were left untouched. `git rev-parse`, `git ls-tree -r` and a listing of `git archive` confirmed the empty tree.

That reference records the starting state only. It does not include the new files, ignored notebooks or future report drafts. Keep these separately. For a reversible return to the starting state, preserve this directory and use a fresh empty directory. No destructive rollback was performed.

## Checks and outcomes

| Check | Observed result |
| --- | --- |
| `git status --short --branch`, `git diff`, `git diff --cached` and `git ls-files` before editing | Empty workspace on unborn master. No local tests or CI existed. |
| GitHub file reads at the [pinned REA revision](vendor/rea/README.md) and `git hash-object --stdin` | Matched upstream Git blob IDs for the license and both digest sources before adaptation. |
| `npm install --offline --ignore-scripts --no-fund --no-audit --package-lock-only` | Created a dependency-free lockfile. |
| `sh -n flag-hunter` and `node --check` on every source, adapted module and test | Passed. |
| `npm test` in the workspace | 37 tests passed, no failures or skips. |
| Clean copy with `npm ci --offline --ignore-scripts --no-fund --no-audit`, then `npm test` | 37 tests passed again. Both README input examples ran successfully there. |
| `./flag-hunter` in pseudo-terminals at 34, 44 and 80 columns | Checked menu choices, puzzle, back, review, form cancellation, status, keyboard editing and exit. Fixed prompt redraw and menu wrapping. Retested editing in basic and xterm modes. |
| `./flag-hunter --json status`, `practice`, `challenges`, `lessons`, and disposable CLI journeys | Exercised interactive forms, valid and invalid data, grading, hints, resumes, review, tracking, edits, report export and verification. The project notebook remained empty. |
| SQLite tests | Two handles rejected stale edits. Identical creation retries and repeated correct answers did not duplicate state. A newer schema was preserved. A closed synthetic notebook and its drafts were copied into a second clean installation. The restored draft verified and SQLite integrity and foreign-key checks passed. |
| Node permissions test | A real loopback connection attempt in a disposable launcher copy failed with `ERR_ACCESS_DENIED`. Network, child processes and source writes were denied. Notebook writes worked. Cold and warm starts passed. A normal runtime between two restricted starts returned identical saved status. |
| Isolated Codex configuration | Parsed TOML. `codex --strict-config app-server --print-startup-config` succeeded. `codex debug prompt-input` in a temporary trusted home exposed the agent name and description. The debug command does not accept the strict flag, so these checks ran separately. |
| `git check-ignore` | The database and draft paths are excluded. |

## Limits

The terminal program has no browser, application server, external synchronization or cloud model dependency. The offline checks restricted the Node process, leaving the machine's network settings unchanged. No live Codex model turn, real competition interaction, upstream REA application suite or external submission ran. The local suite covers the adapted digest implementation. Manual checks did not include a screen reader or other operating systems.
