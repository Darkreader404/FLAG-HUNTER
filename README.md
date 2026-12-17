# FLAG-HUNTER

A project-local Codex agent for solving and teaching synthetic CTF puzzles, reviewing write-ups and preparing bug bounty paperwork. The same tools work offline in a terminal. The coach uses the observations you provide. It has no network access through the launcher, target scanner or automatic submission.

## Start

The core coach uses Node.js 26.10+ and a POSIX shell. It requires no npm dependencies.

```sh
./flag-hunter
```

Press **1** to start a puzzle. Enter a practice answer in the form `FLAG{WORD}`, type `hint` for one of two clues, or type `back` to leave the puzzle. Type `status` for the next recommendation and `help` for the full command list. Use `quit` to exit.

The ten fictional puzzles total 1,000 points. They cover ordering, encoding, data integrity, logic and quality assurance. Solving a puzzle twice earns points once. The coach resumes an unfinished attempt before starting the next puzzle. The local answer key is visible in the source for self-study.

## Check Binwalk

Ask “Use flag_hunter to check Binwalk” or run `./flag-hunter binwalk` in a terminal. For structured output, run `./flag-hunter --json binwalk`.

The launcher checks [Binwalk 3.1.0](https://github.com/ReFirmLabs/binwalk/releases/tag/v3.1.0) and asks it to identify a fixed fictional postcard. A successful check reports gzip. The launcher verifies the sample digest before opening it. The command accepts no user paths or options, performs no extraction and leaves the notebook closed.

The optional Apple Silicon installation lives under `.tools/binwalk/` in this checkout. It is excluded from Git and notebook backups. Keep that directory alongside this project when moving to another compatible Mac. The other coach features work without it. See [the installation record](VERIFICATION.md#binwalk-installation) for build details.

## Train and check the local solver

Press **9** or run the first command for a spoiler-free evaluation. The last two commands reveal worked solutions. All three leave attempts, hints and points unchanged.

```sh
./flag-hunter train
./flag-hunter solve mosaic
./flag-hunter --json solve all
```

The solver reads the ten fixed prompt templates and calculates each answer from its clues. The separate practice grader checks the result. The `train` command runs those ten checks plus six exercises covering fresh encoded strings, exact decimal addition, conflicting clues and rejected answers. It exits with a nonzero status if a check fails. It evaluates the installed tools. It does not update model weights, connect to an event or learn from private records.

### New fictional puzzle data

Supply a single JSON object on standard input. In the interactive coach, enter the command, paste JSON and end with a dot on its own line. The tools accept sanitized, non-secret practice data only. Decoded text appears in the output, so keep private information out of inputs. Standalone solver commands leave the SQLite notebook closed.

```sh
./flag-hunter --json solve decode <<'PUZZLE'
{"layers":["hex"],"text":"4c 41 42 7b 53 75 6e 5f 37 7d"}
PUZZLE

./flag-hunter --json solve coordinates <<'PUZZLE'
{"prefix":"LAB","latitude":"47.3532","longitude":"-8.8974","streets":["Grótmørk"]}
PUZZLE
```

The first example yields the candidate `LAB{Sun_7}`. List one to four layers in decoding order, outermost first. Choose `hex`, `binary`, space-separated `decimal` bytes or padded `base64`. Each layer must decode to printable ASCII. Input is limited to 8,192 characters. A bare word is returned as text without assuming a flag wrapper.

The second example yields the candidate `LAB{GRTMRK_38}`. This specific rule adds signed decimal degree strings exactly, truncates the sum toward zero, drops everything except ASCII letters and digits from each street, then uppercases. The prefix defaults to `FLAG`. Include every plausible street in `streets` and any failed answers in the optional `rejected` array. The rule does not establish a location. Conflicting formatted names or an already rejected result produce `uncertain` with a null flag. A rejection alone cannot establish a different answer.

Only built-in results accepted by the local grader receive `verified`. The status of any ungraded result is `candidate` or `uncertain`. No event acceptance is implied.

## Use the Codex agent

Open a new Codex session in this trusted project and ask for `flag_hunter` by name. For example, try one of these prompts.

- “Use flag_hunter to coach me through my next practice puzzle. Offer one hint at a time.”
- “Use flag_hunter to run the offline training checks, then solve the ferry puzzle and explain the route.”
- “Use flag_hunter to decode this fictional hex puzzle and preserve the letter case.”
- “Have flag_hunter explain the stale cache example and review my sanitized write-up for missing sections.”
- “Use flag_hunter to draft and verify a Markdown report for finding 1.”

The [agent definition](.codex/agents/flag_hunter.toml) is scoped to this checkout. It uses the same notebook as the terminal. Codex uses the parent session's configured model and permissions. Its conversation and tool results may go to that provider. Use the standalone terminal for offline work. See the [Codex custom agent guide](https://developers.openai.com/codex/subagents/) for discovery and inheritance details.

## Review a write-up

Press **3**, paste sanitized prose and put a single dot on a line to finish. For a quick example, run this from the shell.

```sh
./flag-hunter review <<'TEXT'
Expected: The timetable shows one trip.
Observed: Yesterday's departure is still visible.
Cause: A stale cache retained the previous timetable.
TEXT
```

The reviewer asks about missing evidence, impact and the proposed fix. It recognizes six labeled sections in plain text or Markdown and suggests short lessons for concepts the author names. It cannot confirm a diagnosis or verify the author's account. `./flag-hunter lessons` lists all seven topics. Review text and attempted answers are not saved in the notebook.

## Track a program and prepare a draft

1. Press **6** to record a program's name and published rules. Add reward terms and an optional deadline. The list uses the dates you enter, with UTC for the daily reminder. Check current rules with the organizer.
2. Press **8** to attach a documented finding. Enter the program ID, title and observed behavior. Fill in other fields when known. Asterisks mark required fields.
3. Enter `findings` to see IDs. Use `finding 1` or `edit-finding 1` with the ID you received. Return keeps the old value in an edit. Use `/clear` for optional text or `/cancel` to leave the form.
4. Enter `report 1` and then `verify 1`. The draft is saved in `.flag-hunter/reports/`. Unknown sections are marked, and proposed causes stay separate from observations. Review the draft before sharing it yourself.

Program rules, rewards and workflow statuses stay out of the Markdown. The report contains the program name, finding title and all seven narrative fields. Each set of report facts gets a stable ID using the [adapted REA canonical digest](vendor/rea/README.md). Changed facts produce a new file. Verification compares the saved Markdown to the current facts byte for byte. It does not certify authorship or correctness. Keep manual edits in a separate copy.

## Command interface

Run `./flag-hunter --json status` for structured output. Add and edit commands accept JSON objects on standard input. The following fictional examples **save local records** and assume an empty notebook. Use the IDs and current versions from your own outputs.

```sh
./flag-hunter --json add-program <<'JSON'
{"name":"Orbit Club","rules":"Fictional examples only","reward":"A ribbon","deadline":"2030-06-15"}
JSON
./flag-hunter --json add-finding <<'JSON'
{"programId":1,"title":"Duplicate trip","observed":"Two rows appeared.","expected":"One row.","impact":"The count doubled."}
JSON
./flag-hunter --json edit-finding 1 <<'JSON'
{"version":1,"evidence":"The synthetic timetable has two copies of the same trip."}
JSON
./flag-hunter --json report 1
./flag-hunter --json verify 1
```

| Record | Required on creation | Optional fields | Status values |
| --- | --- | --- | --- |
| Program | `name`, `rules` | `reward`, `deadline` (YYYY-MM-DD), `status` | `open`, `paused`, `closed` |
| Finding | `programId`, `title`, `observed` | `expected`, `evidence`, `impact`, `cause`, `fix`, `unknowns`, `status` | `draft`, `ready`, `submitted`, `resolved`, `closed` |

Identical creation retries return the original ID. Program names and titles within each program must be distinct. For edits, supply the numeric `version` from `program ID` or `finding ID` and only the fields to change. If someone edited the record meanwhile, read it again and reconcile before retrying. Marking a draft submitted changes only the local label.

## Isolation and recovery

The [launcher](flag-hunter) uses Node permissions to disable network connections and child processes, read project code and write only under `.flag-hunter/`. Use it for normal runs. No global tools, model keys, analytics or background services are needed. These permissions apply to the CLI process. A user with access to the project can still read its files.

The plaintext SQLite database and Markdown exports are ignored by Git. Use only sanitized, non-sensitive material. Text in the terminal, the chat, a report or shell history can persist. There is no automatic redaction or encryption.

For a backup, close the coach and let all commands finish. Copy the entire `.flag-hunter/` directory to a private location. To check recovery, place the copy in a separate clean project before its first launch, then run `./flag-hunter status` and `./flag-hunter verify ID` for a saved draft. Keep the original untouched.

Run `npm test` for local tests using temporary data. See [verification](VERIFICATION.md) for coverage, the local recovery point and limitations.
