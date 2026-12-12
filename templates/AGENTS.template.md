# <APP_NAME> — Agent Working Agreements

Follow these conventions when picking up GitHub Issues in `<OWNER>/<REPO>`:

## 1. GitHub Issue Merge Policy (Default: `<PREFIX>-issue-autopilot`)
- **All `ready` bugs & issues (default unless explicitly asked to push to `main`):**
  - Tag the issue `agent-in-progress` and implement **1 atomic commit on an isolated `agent/issue-<N>` branch** (parallel-safe) with regression tests (`Closes #<N>`).
  - Run the independent **Verifier ↔ Implementer loop (max 3 rounds)**: fresh-context `<PREFIX>-pr-reviewer` + multimodal `<PREFIX>-ui-qa` (if web UI).
  - Push `agent/issue-<N>`, verify the isolated preview deploys, and open/update a PR targeting `main`.
  - **Never push directly to `main` or self-merge** — wait for `<OWNER>` to comment `/merge`.
- **Ambiguous / `needs-input` / large UX changes:** Propose on an issue or draft branch and wait for approval.
- **Priority order:** `p1` first, then `p2`, then oldest `ready`.

## 2. Architecture, Performance & Cost Guardrails
- *(Add stack-specific hard limits here — e.g., latency budgets, DB write/read quotas, external API rate limits, auth/isolation boundaries.)*

## 3. UI QA & Minimalism Budget *(web UI projects)*
- Run `<BUILD_AND_UI_QA_CMD>` across Desktop (`1440×900`) and Mobile (`390×844`): zero console/page/5xx errors, zero mobile horizontal overflow, optimistic zero-reload mutations, `0 / 1 / N` boundary states, and **member-only QA screenshots**.
- **Minimalism Budget (`<PRIMARY_SURFACE>`):** Keep primary browse/list surfaces calm and 2-second scannable. Move deep metadata, calculators, and secondary warnings into Detail drawers/views (progressive disclosure).

## 4. Systematic Fix Protocol (Data / Pipeline / Telemetry Drift)
- Sampled failures are **canary probes**, not one-off records to patch. Every systematic bug fix MUST include:
  1. Upstream root-cause fix.
  2. Verbatim failing-payload regression test.
  3. Fleet-wide heal / backfill (if persisted state is affected).
  4. Fresh-sample verification.

## 5. Autonomous Daily Audits & Isolated Staging PRs
- Scheduled daily runs (`<PREFIX>-daily-autopilot`) work exclusively on `agent/staging`, enforce a **`>=50%` Core Quality/Reliability quota** whenever KPIs are below target, respect an **8-item unreviewed PR cap**, check closed `wontfix` issues to avoid duplicates, pass the independent Verifier loop (reverting any single item still failing after Round 3), and wait for `/merge`.
- **Upstream skill sync:** Tracked in `.github/skills-upstream.json` — review diffs before adopting (never blind auto-overwrite).
