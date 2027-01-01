# The Agentic SDLC Playbook

> **Ship daily with autonomous AI coding agents — without breaking production, accumulating UI slop, or babysitting PRs.**
>
> *Rolling SDLC `v1.3.0` · Distilled from 170+ Issues & PRs in [`AnishGG/stays`](https://github.com/AnishGG/stays) (`2542778`) & [`AnishGG/shopify-safe-price-editor`](https://github.com/AnishGG/shopify-safe-price-editor) (`24aa7d3`, 2026-12-31) · Companion skill: `agentic-sdlc`*

---

## The 90-Second Overview

Most AI-assisted repos break down the same way: agents push messy mega-PRs, invent UI clutter, skip edge cases, or require constant hand-holding.

This SDLC fixes that with one simple idea: **separate who *writes* code from who *verifies* it, isolate everything on preview branches, and let the human review asynchronously in 5 minutes a day.**

```mermaid
flowchart LR
    A["1. Signals<br/>Telemetry, QA, Audits,<br/>Human Issues"] --> B["2. GitHub Issues<br/>ready / p1 / wontfix"]
    B --> C["3. Agent Branch<br/>agent/issue-N or<br/>agent/staging"]
    C --> D["4. Fresh Verifiers<br/>Adversarial Review +<br/>Visual UI QA"]
    D -- "Fix (max 3x)" --> C
    D -- "PASS" --> E["5. Preview + Diff<br/>Live URL + Pixel Diffs"]
    E -- "Owner: /merge" --> F["6. Production<br/>Deploy + Backups"]
    F -. "Self-healing loop" .-> A
```

### How a Typical Day Works
1. **Overnight (automated):** Scheduled checks scan prod error telemetry, run headless browser QA, and audit live data — auto-filing deduplicated `p1`/`p2` GitHub Issues for anything broken.
2. **Morning (autonomous sprint):** A 2-line scheduled prompt triggers `daily-autopilot`. It reads your PR/issue comments first, launches parallel read-only Scouts, and implements 3–4 atomic commits on an isolated `agent/staging` branch.
3. **Before you ever see it (fresh-context verification):** Two independent subagents — a read-only **Adversarial PR Reviewer** and a **Multimodal UI QA Verifier** (inspecting Desktop + Mobile PNG screenshots) — audit the diff in a max-3-round fix loop. Any commit still failing is auto-reverted.
4. **Your 5-minute async review:** Open the PR on your phone or laptop. Glance at the **Before/After pixel diffs**, tap the **Live Preview URL**, and either leave a tweak comment or reply **`/merge`**.
5. **Release & repeat:** An owner-only GitHub Action verifies green CI, squash-merges to `main`, auto-closes linked issues, and deploys Production.

### 6 Golden Rules (The Whole System in 30 Seconds)

| Rule | Why It Matters |
| :--- | :--- |
| **1. Agents never touch `main` or Prod DB** | All work lives on `agent/issue-<N>` (parallel) or `agent/staging` (rolling) with isolated previews. |
| **2. Fresh-context Verifiers gate every PR** | The coder never grades its own homework; read-only reviewer + visual QA must both `PASS`. |
| **3. GitHub Issues are the state machine** | `ready` / `p1` / `needs-input` / `wontfix` prevents duplicates and stops re-pitching rejected ideas. |
| **4. Quality beats flashy UI (`>=50%` quota)** | Whenever core KPIs drop, half the batch must fix reliability/data; an 8-item PR cap prevents fatigue. |
| **5. 2-line skill-driven prompts** | Never hardcode rules in saved scheduler prompts — point to version-controlled `AGENTS.md` + skills. |
| **6. Owner `/merge` is the only prod gate** | Review async on Preview URL + deterministic pixel diffs, then comment `/merge`. |

### Quick Start (Adopt in 2 Minutes)
- **Bootstrap a new or existing repo:** Install/invoke the **`agentic-sdlc`** skill in **`bootstrap`** mode — it detects your stack, asks 3 tailoring questions, and scaffolds `AGENTS.md`, GitHub labels, the 4 core skills, `/merge` + preview workflows, and optional modules (**Cloudflare Workers** or **`$0` Studio Promo Video**).
- **Keep it rolling as you build:** Periodically run **`agentic-sdlc`** in **`evolve`** mode on your active repo — it mines new commits/PRs since `24aa7d3`, filters out app-specific noise, and upgrades your Playbook & skill automatically.

---

## Deep Dive & Long-Read Reference

*Expand only the sections you need.*

<details>
<summary><strong>1. The 6 Pillars & GitHub Issues State Machine</strong></summary>

### Core Pillars
1. **Isolation by Default:** Agents never commit to `main`, never self-merge, and never mutate production databases. Parallel work uses `agent/issue-<N>` with unique per-PR Preview URLs; daily batches use `agent/staging`.
2. **Independent Fresh-Context Verification:** Two fresh subagents (3-Lens Adversarial PR Reviewer + Multimodal UI QA) audit every diff in a bounded loop (max 3 rounds).
3. **GitHub Issues as Single Source of Truth:** Every human, telemetry, or scout task maps to a deduplicated issue with `Closes #<N>` in the commit & PR.
4. **Async Human-in-the-Loop Gating:** Owner reviews Preview URL + pixel diffs on their schedule; `/merge` squash-merges & triggers prod deploy. An **8-item unreviewed PR cap** pauses unrequested features during multi-day review gaps.
5. **Closed-Loop Production Self-Healing:** Nightly Error Telemetry (`error-triage.yml`), Daily UI QA (`ui-qa.yml`), Live Data Audits, and Weekly AI Evals auto-file fingerprinted `p1`/`p2` issues that the next autopilot run fixes.
6. **Systematic Root-Cause & Anti-Slop Discipline:** Sampled bugs are **canary probes**, not one-off records to patch (require: upstream root-cause fix → verbatim regression test → fleet-wide heal → fresh-sample verification). Enforce written **UI Minimalism Budgets**, **Ground-Truth Citation Gates**, and diff-reviewed **Upstream Skill Tracking** (`.github/skills-upstream.json`).

### Issue Label State Machine

| Label | Lifecycle |
| :--- | :--- |
| `ready` | Clear enough for autonomous implementation. |
| `p1` / `p2` | Strict priority queue: `p1` → `p2` → oldest `ready`. |
| `agent-in-progress` | Claimed by an active branch/PR (prevents parallel collisions). |
| `agent-discovered` | Bug/improvement found by Scouts & shipped with `Closes #<N>`. |
| `agent-proposed` | Larger/opinionated idea (capped 1–2/run), paired with `needs-input`. |
| `needs-input` | Blocked on human approval; never auto-coded. Auto-label existing broken-field gaps `bug,ready,p2` instead so they don't stall! |
| `wontfix` | Rejected by owner or reverted from Staging. Scouts query closed `wontfix` issues to **never re-propose** them. |

</details>

<details>
<summary><strong>2. Execution Lanes (issue-autopilot vs. daily-autopilot) & Prompting Patterns</strong></summary>

### Lane A — Fast-Track Single-Issue Autopilot (`issue-autopilot`)
- **Use for:** Any specific issue (`"Fix #86"`), urgent `p1` bug, or parallel multi-conversation work.
- **Branch & Preview:** `agent/issue-<N>` → unique `pr-<PR>` preview URL.
- **Flow:** Claim issue (`agent-in-progress`) → 1 atomic commit + regression tests (`Closes #<N>`) → local test/build/dry-run → Independent Verifier Loop (max 3 rounds) → push & open PR → wait for `/merge`.

### Lane B — Scheduled Rolling Daily Autopilot (`daily-autopilot`)
- **Use for:** Unattended daily improvement sprints on `agent/staging`.
- **Phase 0 (User Feedback First):** Scan owner comments on **both** the open Staging PR *and* open `agent-proposed` issues. Execute tweaks, `git revert` rejected commits (+ label `wontfix`), and promote approved proposals to `ready`.
- **Phase 1 (Parallel Read-Only Scouts):** Balanced headcount across Data/Core Truth, Reliability & Upstream Skills, Adversarial UX/Unslop, and Product/Market Watchlist (`.github/market-watchlist.json` + license/attribution policy).
- **Phase 2 (Quality-First Triage & 8-Item Cap):** Enforce `>=50%` Core Quality/Reliability quota whenever KPIs are below target; if `>=8` unreviewed commits wait on `agent/staging`, pause unrequested features (still handle feedback + `p1` bugs + file issues). Implement 3–4 non-conflicting items as 1 atomic commit each.
- **Phase 3 (Verifier Loop):** Max 3 rounds; if a single commit still fails after Round 3, `git revert` **only that commit** and move its issue to `needs-input` so the rest ships 100% green.
- **Phase 4 (Executive Digest PR):** Live Preview URL, KPI Scorecard, Commit Table (*How to test*), Verification Summary, Market Watch notes, and *Proposed Bigger Ideas*.

### Prompting & Delegation Patterns That Work
- **Keep scheduled automation prompts 2 lines and skill-driven:** Hardcoding scout rules in a saved scheduler prompt causes drift when the skill evolves. Point strictly to the version-controlled skill + `AGENTS.md`.
- **Scout composition dictates output bias:** Giving 3/4 scouts to UI/product and 1 overloaded scout to data/infra yields 75–100% flashy UI and 0% core reliability. Align scout count + hard batch quotas to business priorities.
- **Multi-phase single-issue strategy:** For large tightly-coupled initiatives, use **1 issue with a checkboxed phase plan** instructing *"1 atomic commit per phase; only `Closes #N` on the final phase."*
- **Version-control custom skills in git (`.agents/skills/<name>/SKILL.md`):** Preserves full diff history and pairs with `.github/skills-upstream.json` (diff-reviewed, never blind auto-overwritten).
- **Progressive-disclosure documentation:** Keep READMEs and playbooks scannable in <90 seconds at the top; tuck long references into `<details>` or `docs/`.

</details>

<details>
<summary><strong>3. The 5-Layer Verification Stack & Hard-Won CI / Playwright Pitfalls</strong></summary>

### 5 Verification Layers
1. **Fast Local Gates:** `npm test`, `npm run build`, lint, deploy `--dry-run`.
2. **Fresh-Context Adversarial PR Reviewer:** Read-only subagent running a **Mechanical Diff Sweep** + 3 Lenses (**Skeptic**, **Architect**, **Minimalist/Unslop**) + **Round 2+ Rulings Ledger** + Project Overlay (Minimalism Budget, Ground-Truth Citation Gate, Interaction-Feel & `0/1/N` Boundary States). Emits strict `PASS` (0 BLOCKER, 0 MAJOR) or verbatim `REQUEST_CHANGES`.
3. **Multimodal UI QA Verifier:** Headless Chromium Playwright on Desktop (`1440×900`) & Mobile (`390×844`) asserting 0 console/page/5xx errors, 0 mobile overflow, 0 skeleton/scroll-jump reloads on single-item mutations, `0 / 1 / N` boundary states, and **mandatory `view_file` visual inspection** of every PNG.
   - **Member-Only QA Screenshots + View-as-Member Toggle:** Always capture QA & PR visual-diff screenshots in **Member view** (never Admin view, which hides real user UX behind admin panels) and provide a 1-click **View-as-Member** toggle for the owner.
4. **Deterministic PR Visual Diffs (`0.00%` Baseline Noise):** Build `origin/main` in a detached `git worktree`, compute exact `% pixels changed` via Playwright Chromium `<canvas>` (zero extra npm deps), display changed-only views with magenta Diff highlights + equal-width `<img width="320" />` tags, and collapse unchanged views in `<details>`.
5. **AI / LLM Golden Evals, Telemetry & Safety:**
   - Run 0-cost fixture dry-runs on PRs (opt-in live via `run-ai-eval` label) + weekly live cron for model drift.
   - Use **constrained JSON decoding** (`responseSchema` with explicit domain-gate boolean) + edge **AI Gateway** + optional managed guard API instead of hand-rolled classifiers.
   - Chain **`$0` multi-provider LLM fallbacks** (+ optional browser-only BYOK) so free-tier quotas never dead-end users.
   - Alert on **first occurrence** for worker `error`-level non-auth/non-429 upstream AI `4xx` contract errors while keeping `>=5` thresholds for noisy client warnings and realistic slow-request budgets (`20s` for reasoning models).

### Hard-Won CI, Playwright & TypeScript Pitfalls (Never Repeat)
- **Never silence `git diff` errors on shallow CI checkouts:** `actions/checkout@v4` defaults to `fetch-depth: 1`, which breaks triple-dot `git diff origin/main...HEAD` (`no merge base`). Always use `fetch-depth: 0` (or two-dot diff) and never swallow stderr (`2>/dev/null || true`).
- **Parallel-safe `pr-screenshots` branch + cache-busting:** Never commit screenshots to `main` or force-push an empty orphan branch. Key PNGs by commit SHA (busts GitHub Camo cache) and update only `pr-<N>/` with a fetch+rebase retry loop.
- **Eliminate visual diff noise:** Freeze CSS animations (`animations: 'disabled'`), hash deterministic fallback colors (no random UUIDs), and stub external network map/image tiles.
- **Avoid nested named functions inside Playwright `page.evaluate` under `tsx`:** `tsx`/esbuild wraps named helpers in `__name(...)`, throwing `ReferenceError` in browser context. Inline promises instead.
- **Keep `scripts/` imported by Vitest free of bare DOM globals:** `tsc -b` checks them under Node's tsconfig (no DOM lib). Access `document`/`Image` via typed `globalThis` casts inside `page.evaluate`.

</details>

<details>
<summary><strong>4. Optional Stack Module: Cloudflare Workers + D1 / Turso + R2 + React/Vite (Free-Tier Ops)</strong></summary>

### Performance, Concurrency & Quota Budgets
- **Workers Free 10 ms Active JS CPU:** Cache derived facets in a 60s Edge Cache snapshot, **filter before enriching**, and benchmark steady-state latency (`min-of-7 < 8ms`).
- **Never confuse CPU optimization with DB-quota optimization:** Disabling caching to stop 10 ms CPU 503s can silently blow up daily D1 reads into an account-wide 500 outage. Measure both meters independently.
- **NEVER share cross-request I/O promises in Workers:** Module-level `inFlight` `Map`/`WeakMap` deduplicators (e.g., JWKS fetch or schema ensure) cause HTTP 500s when Request B awaits an I/O promise owned by Request A after Request A ends. Use per-request fetches backed by Edge Cache (`caches.default`) instead.
- **Workers Free 50-Subrequest Limit:** Bound external fetch & DB loops (`CHUNK_SIZE = 3–4`, batch `known-ids`, cursor pagination) and stay under SQLite's ~100 bind-parameter limit.
- **Account-Wide D1 Free Pool Couples Staging & Prod:** Keep Staging datasets tiny (~20–40 rows), skip re-seeding when populated, dirty-check before writes, and enforce per-user write quotas (`429`).
- **Clean Escape Hatch to Turso (`libSQL`) + Schema Parity:** When outgrowing D1's free tier, add a Turso `libSQL` HTTP adapter with D1 fallback. Because `wrangler d1 migrations apply` only touches D1, mirror every new `drizzle/*.sql` change idempotently in a runtime `ensureSchema` + `CURRENT_SCHEMA_VERSION` migrator so Turso auto-migrates cleanly on deploy.

### Per-PR Previews, `/merge` Gotcha & Security
- **`wrangler.jsonc`:** Top-level `"keep_vars": true`; under `env.staging`, `"preview_urls": true` + isolated `*-db-staging`.
- **Per-PR Preview URLs:** Sync secrets via `wrangler versions secret bulk --env staging` (+ deploy secret version so aliases inherit them), then run `wrangler versions upload --env staging --preview-alias "pr-${PR_NUMBER}"`.
- **`/merge` Trigger Gotcha:** `gh pr merge` with `GITHUB_TOKEN` suppresses automatic `on: push` workflows — explicitly call `gh workflow run deploy-prod.yml --ref main` with `actions: write`.
- **Offsite Backups in Private R2 (Not GitHub Artifacts):** Anyone with repo read access can download GitHub Artifacts. Export nightly `.sql.gz` dumps (from D1 or Turso `/dump`) to a private R2 bucket (10 GB free, 30-day lifecycle, no public URL, no Worker binding) + \$5 billing alert + 1-command restore runbook.
- **Least-Privilege Token:** Grant only `Workers Scripts: Edit`, `D1: Edit`, `Workers R2 Storage: Edit` — never `Billing`, `Zero Trust`, `DNS`, or `Zone`.

</details>

<details>
<summary><strong>5. Optional Module: Automated <code>$0</code> Studio Promo Video Pipeline</strong></summary>

*Full reference & starter templates: [`.agents/skills/agentic-sdlc/references/PROMO_VIDEO_MODULE.md`](.agents/skills/agentic-sdlc/references/PROMO_VIDEO_MODULE.md) and [`templates/promo-video/`](templates/promo-video/).*

- **Voiceover That Doesn't Sound AI (`$0`, Unlimited, Zero API Keys):** Use **Kyutai Pocket TTS `v4.0.2`** (SHA256-verified standalone MIT Rust binary, flow-LM over Mimi continuous latents, preset `alba`) cached in GitHub Actions. Synthesize each scene as **one continuous phrase** (never beat-spliced). Keep Kokoro/Edge/Flite out of launch films (flat AI prosody) and keep Gemini/ElevenLabs/OpenAI/human recordings as optional env overrides.
- **Pronunciation Hint Table (Input-Only):** Public-domain audiobook TTS corpora can mispronounce modern brand names (e.g., `"Shopify"` → *"Shafafy"*). Normalize brand words strictly in the TTS input helper (`pronunciationHints: { Shopify: "Shop-ify" }`) while keeping exact spelling in `.srt` subtitles and UI captions.
- **Silky Audio + Visual Opening & Zero Clicks:** Give Scene 0 a `0.38s` voice lead-in + `0.42s` music swell, **suppress the beat-0 kick drum**, start ducking settled (`0.15`), and ALWAYS align audio frames with **`math.ceil(duration_sec * fps)`** (never `round()`, which truncates `25ms` scene-boundary fade-outs into audible clicks).
- **Warm-Paper Editorial Stage & Zero Draft Chrome:** `#f8f7f4` paper canvas + `#ffffff` hairline windows + `easeInOut` Ken Burns drift + calm-to-alert opener + smooth cross-scene dissolves. Unit-test that **zero draft chrome** ships (no `01 / 06` scene counter, no top progress rail, no `Step N` labels, no `"sample products"`, no duplicate corner logo on the finale, zero dev jargon).
- **Mandatory Multimodal Audio + Video QA:** Download the CI-rendered `promo-1080p.mp4` and `voiceover.wav` (`gh run download`) and inspect **both via `view_file`** before merging — exit code `0` and PNGs alone miss pronunciation bugs, clicks, and pacing glitches.
- **Zero-Bloat Permanent GitHub Storage:** Publish PR previews to `ci-screenshots/pr-<N>/` with inline GIF/storyboard PR comments, and permanently publish `main` merges/dispatches to **`ci-screenshots/promo-latest/`** (`templates/github/workflows/promo-video.yml`) — never commit `.mp4` binaries to `main`.

</details>

<details>
<summary><strong>6. Real War Stories (AnishGG/stays &amp; AnishGG/shopify-safe-price-editor)</strong></summary>

| What Broke / Hurt | Ref | Permanent SDLC Guardrail Invented |
| :--- | :---: | :--- |
| D1 free-tier read alerts from full-table scans | `#10` / `#11` | 60s Edge Cache read snapshot + dirty-check writes + tiny staging seed (`#94`) |
| Scrapers silently drifted on live fields | `#6` / `#15` | Automated `audit-live-urls.yml` + 4-step Systematic Fix Protocol |
| Autonomous runs risked cluttering browse cards | `#59` | Written **UI Minimalism Budget** enforced as `MAJOR` in PR Reviewer & UI QA |
| Single-item mutations triggered skeleton reloads | `#68`, `#69` | **Interaction-Feel & `0/1/N` Boundary State** gates in Reviewer & Playwright QA |
| Hardcoded geo/civic facts risked hallucinations | `79b68be` | **Ground-Truth Citation Gate** (`BLOCKER` without authoritative provenance) |
| HTTP 503s from Workers 10 ms CPU cap | `#86` / `#89` | Filter-before-enrich + cached facets + steady-state `<8ms` test |
| Disabling cache stopped 503s but blew D1 daily quota | Chat Audit | Never confuse CPU vs DB-quota optimization — measure both meters separately |
| Module-level `inFlight` Map caused Workers HTTP 500s | `#126` / `#162` | Ban cross-request I/O promise sharing in Workers; use Edge Cache instead |
| Outgrowing D1 free-tier daily quota | `#161` / `#165` | Turso `libSQL` adapter + idempotent `ensureSchema` parity + `/dump` R2 backups (`#168`) |
| Single `agent/staging` blocked parallel issue work | `57007be` | Parallel `agent/issue-<N>` branches + unique `pr-<N>` Workers Preview URLs |
| Prod errors went unnoticed until manually hit | `#87` / `#147` | D1 error telemetry + daily `error-triage.yml` (first-occurrence `api_4xx` + `5xx` `p1` alerts) |
| Admin-mode QA screenshots hid real member UX | `#169` / `#170` | Member-only QA screenshots + 1-click Admin **View-as-Member** toggle |
| PR screenshots had 20–26% noise & shallow-diff skips | `6123c5d` | `fetch-depth: 0`, frozen animations, deterministic hashes, SHA-keyed `pr-screenshots` rebase-retry, `<canvas>` diff |
| `/merge` didn't trigger production deploy | `#51` | Explicit `gh workflow run deploy-prod.yml --ref main` after `gh pr merge` |
| Saved scheduled prompt drifted; 3/4 UI scouts ignored data | Chat Audit | 2-line skill-driven scheduled prompts + balanced scouts + `>=50%` core quality quota |
| `tsx` wrapped helpers in `page.evaluate` with `__name` | Chat Audit | Inline promises inside `page.evaluate`; typed `globalThis` DOM casts in `scripts/` |
| Kokoro/Edge TTS sounded robotic; Gemini free tier hit caps | `priceguard#111` | Default to **Kyutai Pocket TTS `v4.0.2`** MIT binary (`alba`, `$0`, unlimited) + whole-scene synthesis + ducked groove |
| Pocket TTS mispronounced `"Shopify"` as *"Shafafy"* | `priceguard#111` | Input-only `pronunciationHints` (`Shopify` → `Shop-ify`) + mandatory `view_file` audio+video audit on rendered MP4/WAV |
| `round(duration * fps)` sliced `25ms` fade-outs into clicks | `priceguard#111` | Always align frames with `math.ceil(duration * fps)` + `0.38s` Scene 0 lead-in + beat-0 kick suppression |
| Draft scene counter (`01/06`), progress bar & duplicate finale logo leaked into video | `priceguard#111` | Unit-test zero draft chrome (`step-counter`, `progress-rail`, `sample products`), hide corner logo on finale, enforce cross-scene math continuity |

</details>

<details>
<summary><strong>7. Rolling Evolution Protocol &amp; Changelog</strong></summary>

Run the `agentic-sdlc` skill in **`evolve`** mode periodically on your active project:
1. Diff `git log <last_synced_sha>..HEAD`, merged PRs, and changes to `AGENTS.md`, `.agents/skills/**`, and `.github/workflows/**`.
2. Classify learnings into **Universal SDLC**, **Stack Module**, or **App-Only (skip)**.
3. Update the Playbook + `agentic-sdlc` skill, bump `SDLC Version` & `Last Synced Commit`, and sync the public community repo.

| Version | Date | Synced Commit | Highlights |
| :--- | :--- | :--- | :--- |
| `1.0.0` | 2026-12-08 | `28af631` | Initial distillation from `AnishGG/stays` (120+ issues/PRs): 2-lane autopilot, 5-layer verification, `/merge`, telemetry/QA/evals, Cloudflare Workers+D1+Vite module. |
| `1.1.0` | 2026-12-12 | `28af631` *(+ Chat)* | Folded Method 1 chat lessons: 2-line skill-driven prompts, scout bias, multi-phase single-issue plans, label split, zero-dep `<canvas>` diffs (`0.00%` noise), `fetch-depth: 0`, `tsx` `__name` trap, constrained JSON + AI Gateway safety, CPU-vs-DB-quota decoupling. |
| `1.2.0` | 2026-12-12 | `2542778` | Redesigned Playbook with 90-second top summary + collapsible long reads. Mined 26 new commits (`28af631..2542778`): member-only QA screenshots + View-as-Member, banning cross-request I/O promise sharing in Workers, Turso `libSQL` adapter + dual-migration parity + `/dump` R2 backups, market watchlist + attribution policy, first-occurrence upstream AI `4xx` triage, and `$0` multi-provider LLM failover. |
| `1.3.0` | 2026-12-31 | `24aa7d3` | Added optional **`$0` Studio Promo Video Module** (`PROMO_VIDEO_MODULE.md` + `templates/promo-video/` + `templates/github/workflows/promo-video.yml`) distilled from `AnishGG/shopify-safe-price-editor` PR `#111`: Kyutai Pocket TTS `v4.0.2` (MIT, unlimited), pronunciation hints, non-jumpy audio/visual opening + `math.ceil` frame alignment, warm-paper zero-draft-chrome stage, mandatory multimodal MP4/WAV `view_file` audit, and permanent `ci-screenshots/promo-latest/` GitHub storage. |

</details>
