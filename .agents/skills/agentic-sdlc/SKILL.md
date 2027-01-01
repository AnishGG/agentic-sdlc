---
name: agentic-sdlc
description: "Living, rolling Agentic SDLC toolkit distilled from AnishGG/stays and AnishGG/shopify-safe-price-editor. Supports two modes: (1) bootstrap — scaffolds a complete AI-native SDLC (AGENTS.md, GitHub labels, issue-autopilot, daily-autopilot, adversarial pr-reviewer, multimodal ui-qa, /merge workflow, error telemetry triage, optional Cloudflare Workers+D1+Vite module, and optional $0 1080p Studio Promo Video pipeline) on any new or existing repo; (2) evolve — mines new commits, PRs, issues, and workflow/skill changes from an active project since the last synced commit to continuously upgrade the rolling SDLC playbook and skill."
---
# Agentic SDLC — Rolling Bootstrap & Evolution Engine (`agentic-sdlc`)

> **Rolling SDLC State**
> - **SDLC Version:** `1.3.0`
> - **Canonical Origin Repos:** `AnishGG/stays` (`2542778`, 2026-12-12) + `AnishGG/shopify-safe-price-editor` (`24aa7d3`, 2026-12-31)
> - **Last Synced Commit:** `24aa7d31c90ca2e7564187bb6b6781d46dc77666` (`24aa7d3`, 2026-12-31)
> - **Bundled References (fetch via `get_skill_resources` as needed):**
>   - `references/PLAYBOOK.md` — Full human-readable SDLC architecture, 6 pillars, verification stack, war stories, and changelog.
>   - `references/TEMPLATES.md` — Parameterized templates for `AGENTS.md`, GitHub labels, `pr-merge-command.yml`, `.github/skills-upstream.json`, and the 4 core project skills (`issue-autopilot`, `daily-autopilot`, `pr-reviewer`, `ui-qa`).
>   - `references/CLOUDFLARE_MODULE.md` — Optional stack module for Cloudflare Workers + D1 + R2 + Access + React/Vite (free-tier budgets, per-PR Preview URLs, deterministic visual diffs, offsite backups, multi-user quotas).
>   - `references/PROMO_VIDEO_MODULE.md` — Optional module for automated **`$0` `1080p` studio promo videos** (Kyutai Pocket TTS `v4.0.2` MIT flow-LM voiceover, softly ducked Rhodes groove, warm-paper editorial Playwright stage, audio/visual smoothness guardrails, mandatory multimodal audio+video QA, and permanent `ci-screenshots/promo-latest/` publishing).

Determine which mode the user wants from their prompt (ask briefly if ambiguous):
- **Mode 1: `bootstrap`** — Set up this Agentic SDLC (or its Promo Video Module) on a new or existing project.
- **Mode 2: `evolve`** — Mine recent learnings from `AnishGG/stays` (or another active repo) since `Last Synced Commit` and roll them into this skill & playbook.

---

## Mode 1: `bootstrap` — Scaffold the Agentic SDLC on Any Project

### Step 1 — Inspect Target Repository & Detect Stack
1. Inspect the workspace (`package.json`, `pyproject.toml`, `go.mod`, `Cargo.toml`, `wrangler.jsonc`, `.github/workflows/`, `AGENTS.md`, existing tests/UI).
2. Ask the user **3 concise tailoring questions** (only for details not already obvious from the repo):
   - **Project prefix & GitHub owner/repo** (e.g., `acme`, `AnishGG/my-app`) and owner GitHub username (for `/merge` gating).
   - **Core quality invariants & UI minimalism rules** (e.g., latency/cost/data-accuracy KPIs, which primary browse/core surface has a minimalism budget, whether the project has a web UI or is API/CLI-only).
   - **Optional modules & staging target** — Stack-agnostic core only, **Cloudflare Workers + D1 + React/Vite** (`references/CLOUDFLARE_MODULE.md`), and/or **Automated `$0` Studio Promo Video Pipeline** (`references/PROMO_VIDEO_MODULE.md`)?

### Step 2 — Fetch Bundled Templates
Call `get_skill_resources` with `name: "agentic-sdlc"` and `filenames: ["references/TEMPLATES.md"]` (plus `"references/CLOUDFLARE_MODULE.md"` if using Cloudflare Workers/D1/Vite and/or `"references/PROMO_VIDEO_MODULE.md"` if scaffolding promo videos).

### Step 3 — Scaffold the SDLC (Tailored, Zero Bloat)
Create/update only the components that fit the target project (skip UI QA if CLI/API-only; skip AI evals if no LLM features; skip promo video unless requested):
1. **`AGENTS.md`** — Project working agreements:
   - Default single-issue branch policy (`agent/issue-<N>`, atomic commit, Verifier↔Implementer loop, never push/self-merge to `main`).
   - Stack-specific performance/cost/safety guardrails.
   - UI Minimalism Budget & Progressive Disclosure (if web UI).
   - Systematic 4-Step Root-Cause Fix Protocol (for data/scraper/pipeline bugs).
   - Autonomous Daily Audit & Staging PR discipline (`agent/staging`, 8-item cap, quality-first quota).
2. **GitHub Issue Labels** (run via `gh label create --force` if `gh` is connected):
   - `ready`, `p1`, `p2`, `needs-input`, `wontfix`, `agent-in-progress`, `agent-discovered`, `agent-proposed`.
3. **4 Parameterized Project Skills** in `.agents/skills/`:
   - `<prefix>-issue-autopilot/SKILL.md` (fast-track parallel `agent/issue-<N>` + Verifier loop)
   - `<prefix>-daily-autopilot/SKILL.md` (Phase 0 User Feedback → Phase 1 Parallel Read-Only Scouts → Phase 2 Quality-First Triage & 8-Item Cap → Phase 3 Verifier Loop → Phase 4 Executive Digest PR)
   - `<prefix>-pr-reviewer/SKILL.md` (read-only 3-lens Skeptic/Architect/Minimalist + Mechanical Diff Sweep + Round 2+ Rulings Ledger + Project Overlay)
   - `<prefix>-ui-qa/SKILL.md` *(web UI projects)* (Playwright Desktop + Mobile E2E + interaction-feel + `0/1/N` boundary sweeps + mandatory `view_file` visual inspection)
4. **Core GitHub Actions Workflows** in `.github/workflows/`:
   - `pr-merge-command.yml` (owner-only `/merge` on green `agent/*` PRs → squash-merge + explicit `gh workflow run` prod deploy)
   - `deploy-staging.yml` (isolated staging/per-PR preview + optional deterministic Before/After visual diffs)
   - `ui-qa.yml` *(web UI)* (PR gate + daily scheduled regression monitor that auto-files `bug,ready,p1` issue)
   - `error-triage.yml` *(deployed services)* (daily runtime telemetry check → deduplicated fingerprinted `bug,ready,p1/p2` issue)
   - `ai-search-eval.yml` *(LLM/AI features)* (0-cost PR fixture dry-run + weekly live drift eval)
   - `backup-db.yml` *(stateful DBs)* (nightly offsite backup + lifecycle expiry)
   - `promo-video.yml` *(optional — Promo Video Module)* (`$0` Kyutai Pocket TTS `v4.0.2` + Playwright `1080p` render → PR preview comments on `ci-screenshots/pr-<N>/` + permanent `ci-screenshots/promo-latest/` publish on `main`)
5. **Upstream Skill Sync Manifest:** `.github/skills-upstream.json` (pinned open-source review skills with diff-review policy — never blind auto-overwrite).
6. **Project SDLC Tracker:** `docs/SDLC.md` recording `SDLC Version: 1.3.0`, enabled modules, and quick-start instructions for scheduled daily automation.

### Step 4 — Verify & Present Summary
- Validate generated YAML/JSON syntax and run existing build/tests if present.
- Present a concise checklist of what was scaffolded and any 1-time secrets/dashboard steps needed (e.g., Cloudflare tokens, Access domains, scheduled automation prompt).

---

## Mode 2: `evolve` — Rolling SDLC Sync from an Active Project

Run this mode whenever the user says *"update/evolve the SDLC from recent work in stays"* (or another project).

### Step 1 — Mine Net-New History Since `Last Synced Commit`
1. Read `references/PLAYBOOK.md` (via `get_skill_resources`) to confirm the current `SDLC Version` and `Last Synced Commit`.
2. Inspect everything changed since `<last_synced_sha>` in the target repo:
   ```bash
   git fetch origin
   git log --oneline <last_synced_sha>..HEAD
   git diff <last_synced_sha>..HEAD -- AGENTS.md .agents/skills/ .github/workflows/ docs/
   ```
3. Inspect recent merged PRs and closed `bug` / `p1` / `wontfix` GitHub Issues since the last sync date (`gh pr list --state merged --limit 40`, `gh issue list --state all --limit 40`).
4. Also incorporate any chat transcripts, notes, or manual lessons the user provides in the conversation.

### Step 2 — Distill & Classify Learnings (Strict Signal-to-Noise Filter)
Sort every candidate learning into one of 3 buckets:
- **Bucket A — Universal Stack-Agnostic SDLC Upgrade** (new guardrail, review lens, QA check, workflow pattern, or failure mode that applies to *any* software project) → **Include in `PLAYBOOK.md` & `TEMPLATES.md`**.
- **Bucket B — Stack-Module Upgrade** (Cloudflare Workers/D1/R2/Vite or another stack module) → **Include in `CLOUDFLARE_MODULE.md` (or a new `<STACK>_MODULE.md`)**.
- **Bucket C — Domain/App-Specific Detail** (specific to one app's business logic, scrapers, or copy) → **Skip** (keep the reusable SDLC clean and domain-agnostic!).

### Step 3 — Propose Diff & Update the Living Skill
1. Present a crisp summary of the proposed SDLC upgrades (new war stories, new guardrails, template diffs, bumped version e.g. `1.1.0`) to the user.
2. Once confirmed (or immediately if the user asked to apply directly):
   - Stage the updated skill directory in `<Artifact Directory Path>/scratch/agentic-sdlc/` with updated `SKILL.md` (new `SDLC Version` & `Last Synced Commit`), `references/PLAYBOOK.md` (appended Changelog + War Stories), `references/TEMPLATES.md`, and `references/CLOUDFLARE_MODULE.md`.
   - Call `update_skill` with `name: "agentic-sdlc"` and `skill_dir` pointing to the updated directory so the rolling skill is permanently updated for all future conversations and projects!
   - If the user also maintains a public community repo (e.g., `AnishGG/agentic-sdlc`) or `docs/SDLC.md` in other projects, offer to open a clean sync PR there too.
