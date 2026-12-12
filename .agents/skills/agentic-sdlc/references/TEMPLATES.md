# Agentic SDLC — Parameterized Templates (`references/TEMPLATES.md`)

Replace placeholders (`<APP_NAME>`, `<PREFIX>`, `<OWNER>/<REPO>`, `<OWNER>`, `<STAGING_URL>`, `<PRIMARY_SURFACE>`) when bootstrapping a new project.

---

## 1. GitHub Issue Labels Bootstrap Script

```bash
REPO="<OWNER>/<REPO>"
gh label create "ready"             --repo "$REPO" --color "0E8A16" --description "Clear enough for autonomous implementation" --force
gh label create "p1"                --repo "$REPO" --color "D93F0B" --description "High priority — pick up first" --force
gh label create "p2"                --repo "$REPO" --color "FBCA04" --description "Normal priority" --force
gh label create "needs-input"       --repo "$REPO" --color "D876E3" --description "Needs quick discussion before building" --force
gh label create "wontfix"           --repo "$REPO" --color "FFFFFF" --description "Rejected — Scouts must never re-propose" --force
gh label create "agent-in-progress" --repo "$REPO" --color "1D76DB" --description "Currently being worked on by an agent branch/PR" --force
gh label create "agent-discovered"  --repo "$REPO" --color "5319E7" --description "Bug or improvement discovered by autonomous Scouts" --force
gh label create "agent-proposed"    --repo "$REPO" --color "BFD4F2" --description "Larger idea proposed by Scouts awaiting owner approval" --force
```

---

## 2. `AGENTS.md` Template

```markdown
# <APP_NAME> — Agent Working Agreements

Follow these conventions when picking up GitHub Issues in `<OWNER>/<REPO>`:

## 1. GitHub Issue Merge Policy (Default: `<PREFIX>-issue-autopilot`)
- **All `ready` bugs & issues (default unless the user explicitly asks to push directly to `main`):**
  - Automatically run `<PREFIX>-issue-autopilot`:
    - Tag the issue `agent-in-progress`, implement **1 atomic commit on an isolated `agent/issue-<N>` branch** (parallel-safe) with regression tests (`Closes #<N>`).
    - Run the independent **Verifier ↔ Implementer loop (max 3 rounds)**: fresh-context `<PREFIX>-pr-reviewer` + multimodal `<PREFIX>-ui-qa` (if UI).
    - Push `agent/issue-<N>`, verify staging/preview deployment succeeds, and open/update the PR targeting `main`.
    - **Never push directly to `main` or self-merge** — wait for `<OWNER>` to comment `/merge` or explicitly approve merging.
- **Ambiguous / `needs-input` / large UX changes:** Propose on an issue or draft branch and wait for approval; do not auto-implement.
- **Priority order:** `p1` first, then `p2`, then oldest `ready`.

## 2. Architecture, Performance & Cost Guardrails
- *(Add stack-specific hard limits here — e.g., latency budgets, DB write quotas, external API rate limits, auth/isolation boundaries.)*

## 3. UI QA & Minimalism Budget *(for web UI projects)*
- Run `<BUILD_AND_UI_QA_CMD>` (Desktop `1440×900` + Mobile `390×844`: zero console/page/5xx errors, zero mobile horizontal overflow, optimistic zero-reload mutations, `0 / 1 / N` boundary states).
- **Minimalism Budget (`<PRIMARY_SURFACE>`):** Keep primary browse/list surfaces calm and 2-second scannable. Move deep metadata, calculators, and secondary warnings into Detail drawers/views (progressive disclosure).

## 4. Systematic Fix Protocol (For Data / Pipeline / Telemetry Drift)
- Sampled failures are **canary probes**, not one-off records to patch. Every systematic bug fix MUST include:
  1. Upstream root-cause fix.
  2. Verbatim failing-payload regression test.
  3. Fleet-wide heal / backfill (if persisted state is affected).
  4. Fresh-sample verification.

## 5. Autonomous Daily Audits & Isolated Staging PRs
- Scheduled daily runs (`<PREFIX>-daily-autopilot`) work exclusively on `agent/staging`, enforce a **>=50% Core Quality/Reliability quota** whenever KPIs are below target, respect an **8-item unreviewed PR cap**, check closed `wontfix` issues to avoid duplicates, pass the independent Verifier loop (reverting any single item still failing after Round 3), and wait for `/merge`.
- **Upstream skill sync:** Tracked in `.github/skills-upstream.json` — review diffs before adopting (never blind auto-overwrite).
```

---

## 3. `.github/workflows/pr-merge-command.yml` Template

```yaml
name: PR /merge Slash Command (Owner-Only Auto-Merge)

on:
  issue_comment:
    types: [created]

permissions:
  contents: write
  pull-requests: write
  issues: write
  checks: read
  statuses: read
  actions: write # Required: GITHUB_TOKEN merges suppress automatic on:push triggers

jobs:
  merge-on-command:
    if: |
      github.event.issue.pull_request &&
      github.actor == '<OWNER>' &&
      startsWith(github.event.comment.body, '/merge')
    runs-on: ubuntu-latest
    timeout-minutes: 5
    steps:
      - name: Verify PR branch & CI checks, then squash-merge to main
        env:
          GH_TOKEN: ${{ secrets.GITHUB_TOKEN }}
          PR_NUMBER: ${{ github.event.issue.number }}
          COMMENT_BODY: ${{ github.event.comment.body }}
        run: |
          set -euo pipefail
          if ! printf '%s' "$COMMENT_BODY" | tr -d '\r' | grep -Eq '^[[:space:]]*/merge([[:space:]]|$)'; then
            exit 0
          fi

          PR_JSON=$(gh pr view "$PR_NUMBER" --repo "${{ github.repository }}" --json state,baseRefName,headRefName,statusCheckRollup)
          STATE=$(echo "$PR_JSON" | jq -r '.state')
          BASE=$(echo "$PR_JSON" | jq -r '.baseRefName')
          HEAD=$(echo "$PR_JSON" | jq -r '.headRefName')

          if [ "$STATE" != "OPEN" ] || [ "$BASE" != "main" ] || [[ "$HEAD" != agent/* ]]; then
            gh pr comment "$PR_NUMBER" --repo "${{ github.repository }}" --body "⚠️ \`/merge\` only applies to open \`agent/* -> main\` PRs."
            exit 0
          fi

          FAILED=$(echo "$PR_JSON" | jq -r '[.statusCheckRollup[]? | select(.conclusion == "FAILURE" or .conclusion == "TIMED_OUT" or .conclusion == "CANCELLED" or .state == "FAILURE" or .state == "ERROR") | (.name // .context // "check")] | join(", ")')
          if [ -n "$FAILED" ]; then
            gh pr comment "$PR_NUMBER" --repo "${{ github.repository }}" --body "❌ Cannot merge PR #${PR_NUMBER} — failing check(s): ${FAILED}."
            exit 1
          fi

          PENDING=$(echo "$PR_JSON" | jq -r '[.statusCheckRollup[]? | select((.status != null and .status != "COMPLETED") or .state == "PENDING" or .state == "EXPECTED") | (.name // .context // "check")] | join(", ")')
          if [ -n "$PENDING" ]; then
            gh pr comment "$PR_NUMBER" --repo "${{ github.repository }}" --body "⏳ Cannot merge PR #${PR_NUMBER} — check(s) still running: ${PENDING}."
            exit 1
          fi

          gh pr merge "$PR_NUMBER" --repo "${{ github.repository }}" --squash --delete-branch
          # Explicitly dispatch production deploy because GITHUB_TOKEN merges suppress on:push
          gh workflow run <DEPLOY_PROD_WORKFLOW.yml> --repo "${{ github.repository }}" --ref main
          gh pr comment "$PR_NUMBER" --repo "${{ github.repository }}" --body "✅ Squash-merged PR #${PR_NUMBER} to \`main\` via \`/merge\` and triggered Production deploy."
```

---

## 4. `.github/skills-upstream.json` Template

```json
{
  "schemaVersion": 1,
  "description": "Pinned upstream open-source Agent Skills. Review diffs before adopting — never blind auto-overwrite.",
  "localSkills": ["<PREFIX>-pr-reviewer", "<PREFIX>-daily-autopilot", "<PREFIX>-ui-qa"],
  "upstreams": [
    {
      "id": "poteto-adversarial-review",
      "repo": "poteto/noodle",
      "path": ".agents/skills/adversarial-review/SKILL.md",
      "pinnedSha": "00ad13458e5aeed004396835d0844b620396d86c",
      "purpose": "Fresh-context 3-lens adversarial reviewer (Skeptic / Architect / Minimalist)"
    },
    {
      "id": "dementev-adversarial-review",
      "repo": "dementev-dev/adversarial-review",
      "path": "SKILL.md",
      "pinnedSha": "1237e168c3b3993680c4d5c8beab35bec9afeef8",
      "purpose": "Iterative fix-and-resubmit review loop with verbatim findings"
    },
    {
      "id": "kenchris-pre-pr-review",
      "repo": "kenchris/review-loop",
      "path": "skills/pre-pr-review/SKILL.md",
      "pinnedSha": "0e60abf9fbce57e0f9b800935644d2222989d805",
      "purpose": "Mechanical diff sweep & severity gating"
    },
    {
      "id": "superpowers-requesting-code-review",
      "repo": "obra/superpowers",
      "path": "skills/requesting-code-review/SKILL.md",
      "pinnedSha": "bb92a77741419a4ab5f06e711a283343f1ada0c3",
      "purpose": "Evidence-before-claims & spec compliance"
    },
    {
      "id": "superpowers-receiving-code-review",
      "repo": "obra/superpowers",
      "path": "skills/receiving-code-review/SKILL.md",
      "pinnedSha": "3fb75974186ea7fada621d8ab77b3b02169baf57",
      "purpose": "Round 2+ Rulings Ledger without scope creep"
    }
  ]
}
```

---

## 5. Blueprint for the 4 Core Project Skills

When scaffolding `.agents/skills/`:
1. **`<PREFIX>-issue-autopilot`**:
   - Hard rules: never push/merge `main`, never touch prod DB.
   - Step 1: Pick `#N` (explicit or oldest `p1,ready`), label `agent-in-progress`, branch `agent/issue-<N>` from `origin/main`.
   - Step 2: Implement root-cause fix + regression tests as **1 atomic commit** (`Closes #<N>`), run local build/test/deploy dry-run.
   - Step 3: Launch `<PREFIX>-pr-reviewer` + `<PREFIX>-ui-qa` in parallel (max 3 rounds, verbatim findings). If failing after Round 3, stop and report blocker on `#N`.
   - Step 4: Push `agent/issue-<N>`, open/update PR to `main`, verify Preview URL deploys.
2. **`<PREFIX>-daily-autopilot`**:
   - Phase 0: Read owner comments on open `agent/staging` PR and `agent-proposed` issues first (tweaks, `git revert` + `wontfix`, promote approved proposals to `ready`).
   - Phase 1: Launch 3–4 parallel read-only Scouts (Core Quality/Data Scout, Reliability & Upstream-Skills Scout, Adversarial UX/Unslop Scout, Product Strategist).
   - Phase 2: Enforce `>=50%` Core Quality Quota, **8-Item Rolling PR Cap**, deduplicated `agent-discovered` / `agent-proposed` issue creation, 1 atomic commit per item.
   - Phase 3: Independent Verifier Loop (max 3 rounds); `git revert` only a single failing commit after Round 3 so the batch stays green.
   - Phase 4: Push `agent/staging`, verify Staging deploy, post Executive Digest PR.
3. **`<PREFIX>-pr-reviewer`**:
   - Strictly read-only, fresh context, evidence-backed (`file:line`).
   - Layer 1: Mechanical Diff Sweep + 3 Lenses (**Skeptic**, **Architect**, **Minimalist/Unslop**) + Round 2+ Rulings Ledger.
   - Layer 2: Project Overlay from `AGENTS.md` (stack budgets, UI Minimalism Budget, Ground-Truth Citation Gate, Interaction-Feel & `0/1/N` Boundary States).
   - Strict verdict: `PASS` (0 BLOCKER, 0 MAJOR) or `REQUEST_CHANGES` returned verbatim.
4. **`<PREFIX>-ui-qa`** *(web UI projects)*:
   - Run unit/build + Playwright headless Chromium on Desktop (`1440×900`) and Mobile (`390×844`) with `--screenshots`.
   - Always capture QA & PR visual-diff screenshots in **Member view** (never Admin view, which hides real user UX behind admin chrome); provide a 1-click **View-as-Member** toggle for owners.
   - Assert 0 console/page/5xx errors, 0 mobile horizontal overflow, 0 skeleton/scroll-jump reloads on in-place mutations, and `0 / 1 / N` boundary states.
   - Freeze CSS animations (`animations: 'disabled'`), hash deterministic keys, stub external network tiles, avoid nested named functions inside `page.evaluate` (`tsx` `__name` bug), and access DOM globals via typed `globalThis` casts in `scripts/` imported by Vitest.
   - **Mandatory multimodal inspection:** call `view_file` on every captured PNG screenshot to catch clipping, overlap, contrast, and minimalism violations.
   - Emit `PASS` or `REQUEST_CHANGES` with verbatim findings + screenshot names.

---

## 6. Prompting Templates (Anti-Drift & Multi-Phase Initiatives)

### 2-Line Skill-Driven Scheduled Automation Prompt
Never hardcode scout roles or guardrails inside a saved scheduler prompt — point strictly to the version-controlled skill + `AGENTS.md`:
```text
Run the `<PREFIX>-daily-autopilot` skill for `<OWNER>/<REPO>` and follow `AGENTS.md` strictly.
Execute all phases (Phase 0 through Phase 4) exactly as defined in the latest `<PREFIX>-daily-autopilot` skill.
```

### Multi-Phase Single-Issue Template (For Large Tightly-Coupled Initiatives)
Keep context unified and diffs reviewable without fragmenting into 4 sub-issues:
```markdown
## Execution Plan (1 Atomic Commit Per Phase — Only `Closes #<N>` on Final Phase)
- [ ] **Phase 1:** Schema / core contracts + unit tests
- [ ] **Phase 2:** Backend implementation + integration tests
- [ ] **Phase 3:** Frontend UI + Playwright E2E checks (`Closes #<N>`)
```
