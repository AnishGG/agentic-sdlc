# Optional Stack Module: Cloudflare Workers + D1 + R2 + React/Vite (Free-Tier Ops)

Apply this module when bootstrapping or evolving a project deployed on **Cloudflare Workers + D1 + React/Vite + GitHub Actions**.

---

## 1. Free-Tier Hard Budgets (Enforce in `AGENTS.md` & `pr-reviewer`)

| Resource | Cloudflare Free Limit | Mandatory Engineering Guardrail |
| :--- | :--- | :--- |
| **Worker Active JS CPU** | **10 ms / request** | Never run per-request full-catalog regex/JSON/enrichment loops. Cache derived catalog facets in a 60s Edge Cache snapshot, **filter before enriching**, and benchmark steady-state latency (`min-of-7 < 8ms`). **Never confuse CPU optimization with DB-quota optimization** (e.g., disabling caching to stop 10 ms 503s can silently blow up daily D1 reads into a 500 outage — measure both meters independently). |
| **Worker Subrequests** | **50 / request** | Strictly bound loops of external fetches or D1 queries (`CHUNK_SIZE = 3–4`, batch lookups via `known-ids`, cursor pagination). Stay below SQLite's ~100 bind-parameter limit per statement. |
| **D1 Daily Writes & Reads** | **100k writes / 5M reads per day** *(account-wide across ALL DBs!)* | Staging and Prod share the same daily pool — heavy Staging re-seeds, audits, or backups can take Prod offline until UTC midnight. Dirty-check writes before `UPDATE`/`INSERT`, keep `staging` DB tiny (~20–40 rows) and **skip re-seeding when already populated**, serve hot reads from a 60s Edge Cache snapshot, and enforce per-user write quotas (`429`). |
| **Workers Request Isolation** | **No cross-request I/O sharing** | **NEVER** store in-flight I/O promises in module-level `Map`/`WeakMap` deduplicators (e.g., `jwksInFlight`, `inFlightEnsures`). If Request A ends before Request B resolves, Workers throws HTTP 500. Use per-request fetches backed by Edge Cache (`caches.default`) instead. |
| **Scaling Past D1 Free Tier** | **Turso (`libSQL`) + Schema Parity** | Drop in a Turso `libSQL` HTTP adapter (same SQLite dialect) with D1 fallback. Because `wrangler d1 migrations apply` only touches D1, mirror every new `drizzle/*.sql` change idempotently in a runtime `ensureSchema` + `CURRENT_SCHEMA_VERSION` migrator, and back up live Turso via `/dump` to private R2. |

---

## 2. `wrangler.jsonc` Dual-Environment + Per-PR Preview Pattern

```jsonc
{
  "$schema": "node_modules/wrangler/config-schema.json",
  "name": "<app-prod>",
  "main": "worker/index.ts",
  "compatibility_date": "2026-01-15",
  "compatibility_flags": ["nodejs_compat"],
  "assets": {
    "directory": "./dist",
    "binding": "ASSETS",
    "not_found_handling": "single-page-application",
    "run_worker_first": ["/api/*"]
  },
  "d1_databases": [
    {
      "binding": "DB",
      "database_name": "<app>-db",
      "database_id": "REPLACE_WITH_PROD_D1_ID",
      "migrations_dir": "drizzle"
    }
  ],
  "keep_vars": true, // Top-level only: preserves dashboard-set vars across deploys
  "env": {
    "staging": {
      "name": "<app>-staging",
      "preview_urls": true,
      "d1_databases": [
        {
          "binding": "DB",
          "database_name": "<app>-db-staging",
          "database_id": "REPLACE_WITH_STAGING_D1_ID",
          "migrations_dir": "drizzle"
        }
      ],
      "vars": { "APP_ENV": "staging" }
    }
  }
}
```

### Local Verification Dry-Run (Run Before Every Push)
```bash
npx wrangler deploy --dry-run --outdir /tmp/cf-check && \
npx wrangler deploy --env staging --dry-run --outdir /tmp/cf-staging-check
```

---

## 3. Per-PR Preview URLs + Secret Inheritance (`deploy-staging.yml`)

1. **Sync secrets to Staging first** so preview aliases inherit updated secrets:
   ```bash
   SECRET_OUT=$(node -e '...' | npx wrangler versions secret bulk --env staging 2>&1 | tee /dev/stderr)
   SECRET_VER=$(echo "$SECRET_OUT" | grep -oE 'Created version [0-9a-f-]+' | awk '{print $3}' | head -n 1 || true)
   if [ -n "$SECRET_VER" ]; then
     npx wrangler versions deploy "${SECRET_VER}@100%" --yes --env staging --message "Sync Staging secrets" || true
   fi
   ```
2. **Deploy Per-PR Alias vs. Rolling Staging:**
   - For `agent/issue-<N>` PRs:
     ```bash
     npx wrangler versions upload --env staging --preview-alias "pr-${PR_NUMBER}" --message "PR #${PR_NUMBER} (${COMMIT_SHA:0:7})"
     ```
     URL: `https://pr-<PR_NUMBER>-<app>-staging.<subdomain>.workers.dev`
   - For `agent/staging`:
     ```bash
     npx wrangler deploy --env staging
     ```
     URL: `https://<app>-staging.<subdomain>.workers.dev`
3. **Deterministic Before/After Visual Diffs on UI PRs (`0.00%` Baseline Noise):**
   - Always check out with **`fetch-depth: 0`** and **never swallow `git diff` stderr** (`2>/dev/null || true`) — shallow checkouts silently fail triple-dot `origin/main...HEAD` diffs!
   - Build & screenshot `origin/main` inside a detached `git worktree add --detach /tmp/base origin/main` (symlinking `node_modules` for speed), with CSS animations disabled, deterministic fallback color hashes, and stubbed external map/image tiles.
   - Compute exact `% pixels changed` via Playwright Chromium `<canvas>` (zero extra npm dependencies), show only changed views with magenta Diff highlight + fixed-width `<img width="320" />` tags, and collapse unchanged views in `<details>`.
   - Publish `pr-<N>/<sha>/{before,after,diff}/*.png` (SHA-keyed to bust GitHub Camo cache) to a dedicated `pr-screenshots` branch using a **fetch + rebase retry loop** so parallel PRs never wipe each other's images.

---

## 4. Offsite Backups, Auth & Least-Privilege Ops

- **Nightly Private R2 Backups (`backup-db.yml`):**
  - Export prod D1 via `wrangler d1 export`, gzip, upload to a **private R2 bucket** (`<app>-db-backups`, 10 GB free, 30-day lifecycle expiry, no public URL, no Worker binding).
  - **Why R2 instead of GitHub Actions Artifacts:** Any repo collaborator with read access can download GitHub Artifacts; private R2 keeps user data strictly owner-only.
  - Set a **\$5 Cloudflare R2 billing alert** and document a 1-command restore procedure tested against `staging` first.
- **Least-Privilege `CLOUDFLARE_API_TOKEN`:**
  - Grant only `Workers Scripts: Edit`, `D1: Edit`, `Workers R2 Storage: Edit`. Never grant `Billing`, `Zero Trust`, `DNS`, or `Zone`.
- **Cloudflare Zero Trust Access SSO:**
  - Add `<app>-staging.<subdomain>.workers.dev` (and wildcard preview domain if needed) to the same Cloudflare Access app for seamless Gmail SSO across Prod & Staging.
  - Verify `cf-access-jwt-assertion` server-side via RS256 JWKS with **deduplicated + retried + edge-cached** cert fetching; never misclassify HTTP 5xx HTML responses as `SessionExpiredError`.
- **GitHub Free Private-Repo Caveat:**
  - Branch Protection Rulesets & Deployment Environment Required Reviewers require Public repos or GitHub Pro. Keep solo repos private, or upgrade / use Fork+PR before inviting co-devs.
