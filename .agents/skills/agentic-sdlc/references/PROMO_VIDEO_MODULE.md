# Optional Module: Automated `$0` Studio Promo Video Pipeline

Apply this module whenever a project needs a **production-ready `1920×1080` product launch or App Store promo video** rendered deterministically in CI — with **natural human-cadence voiceover, softly ducked background groove, `.srt` captions, storyboard preview, and permanent GitHub storage** at **`$0` cost and zero API keys**.

Distilled from 17 iterations of building and auditing PriceGuard's Shopify App Store launch film in [`AnishGG/shopify-safe-price-editor`](https://github.com/AnishGG/shopify-safe-price-editor) (`24aa7d3`).

---

## 1. Architecture Overview (Why This Beats Screen Recordings & Paid TTS)

```mermaid
flowchart LR
    A["Declarative Scenes<br/>capture-promo-video.mjs"] --> B["Pocket TTS v4.0.2 (MIT)<br/>+ Softly Ducked Groove<br/>render-promo-media.py"]
    B --> C["Warm-Paper 1080p Stage<br/>Playwright 24fps Capture<br/>promo-stage.mjs"]
    C --> D["PyAV H.264 + AAC Encode<br/>MP4 + SRT + GIF + Storyboard"]
    D -- "PR" --> E["ci-screenshots/pr-N/<br/>Inline PR Preview Comment"]
    D -- "Merge / main" --> F["ci-screenshots/promo-latest/<br/>Permanent Stable URL"]
```

- **Zero binary bloat in `main`:** Only code, docs, and unit tests live in `main`; rendered `.mp4`, `.srt`, `.gif`, and `.png` assets publish to the orphan `ci-screenshots` branch (`pr-<N>/` on PRs, `promo-latest/` permanently on `main`).
- **Zero video-editor drift:** Every frame is driven deterministically by `window.__setPromoFrame(sceneIndex, progress, subtitleText)` in headless Chromium (`1920×1080`, `24fps`), so updating copy, UI features, or voiceover is a normal git PR.

---

## 2. Voiceover Engine Selection (What Worked vs. What Failed)

| Engine | Verdict | Why |
| :--- | :--- | :--- |
| **Kyutai Pocket TTS `v4.0.2`** *(MIT standalone Rust binary, voice `alba`)* | **Default Winner (`$0`, Unlimited)** | Flow-LM over Mimi continuous latents sounds genuinely conversational and natural on CPU. Zero API keys, zero PyTorch/GPU bloat, SHA256-verified binary cached in CI (`~3 min` full `1080p` render). Presets: `alba`, `jean`, `marius`, `george`, `paul`, `jane`. |
| **Custom Human Recordings** (`PROMO_VOICEOVER_DIR`) | **Supported Override** | Drop `<scene-id>.{wav,mp3,m4a,ogg,aac}` into a folder and the pipeline auto-resamples, normalizes, and mixes them under the same ducked groove. |
| **Cloud Studio APIs** *(Gemini Flash TTS / ElevenLabs / OpenAI `gpt-4o-mini-tts`)* | **Optional Env Override** | Good quality, but paid or heavily rate-limited on free tiers (Gemini free tier exhausts quickly during iterative tweaks). Support via optional env secrets — never make them required. |
| **Kokoro-82M / Edge-TTS / Flite** | **Avoid for Launch Films** | Predictable rhythm and flat prosody immediately read as "AI narrator" to real customers. |
| **Instrumental-Only (No Voice)** | **Avoid Unless Requested** | Feels hollow on feature-driven products and hurts 3-second hook retention. |

### Critical Voice & Audio Rules (Never Skip)
1. **Synthesize whole scenes as one continuous phrase:** Never split a scene into 2–3 separate TTS calls and stitch them together — stitching destroys natural breath and sentence inflection.
2. **Pronunciation Hint Table (Input-Only):** Open-source models trained on public-domain audiobooks often mispronounce modern brand names (e.g., Pocket TTS pronounced `"Shopify"` as *"Shafafy"*). Normalize brand words strictly inside the TTS input helper (`_normalize_pocket_text`: `Shopify` → `Shop-ify`) while keeping exact spelling in `.srt` subtitles and UI captions.
3. **Silky Non-Jumpy Opening (Scene 0):**
   - Give Scene 0 a **`0.38s` voice lead-in** (`0.16s` on later scenes).
   - Apply a **`0.42s` fade-in swell** on Scene 0's music bed, **suppress the beat-0 kick drum** (`b >= 2`), delay the first electric-piano chord slightly (`0.06s`), and start the envelope follower already settled (`duck = 0.15` on Scene 0) so `0:00` never thumps or pumps.
4. **Never Truncate Scene-Boundary Fade-Outs:** When aligning audio to `24fps` frames, ALWAYS use **`math.ceil(duration_sec * fps)`** (padding up to ~41ms of silence) — NEVER `round(...)`, which slices up to `20.8ms` off a `25ms` end fade-out and causes audible clicks between scenes.

---

## 3. Editorial Visual Design & Storytelling Guardrails

### Aesthetic That Converts (Warm-Paper Founder Film)
- **Light warm-paper canvas (`#f8f7f4`)** + subtle dot grid + crisp `#ffffff` hairline macOS-style window chrome + **1 brand accent** (e.g. `#008060`) + **1 danger accent** (`#dc2626`) for the opening pain point.
- Avoid dark neon SaaS templates and walls of tiny dashboard text — viewers watch promo videos in small App Store / social players.

### Zero Draft Chrome (Production Checklist)
Enforce these via unit tests on the generated stage HTML (`tests/scripts/promo-video.test.ts`):
- **NO** scene counter (`01 / 06` .. `06 / 06`).
- **NO** top progress scrubber rail (video players already have scrubbers, and color-switching bars look like draft decks).
- **NO** slide-deck `Step 1 ·` / `Step 2 ·` eyebrow numbering.
- **NO** mock/placeholder text like `"3 sample products"` or `"Lorem"` — use realistic domain names and consistent counts across every scene.
- **NO** burned-in bottom subtitle bar by default (ship clean `.srt` captions alongside the MP4; keep burned captions opt-in via `PROMO_BURN_CAPTIONS=1`).
- **Hide the corner brand watermark smoothly** before the closing endcard so the finale displays ONE hero logo (never a duplicate corner logo).

### Silky Motion & Continuity
- Use **`easeInOut`** (not cubic `easeOut`) for camera Ken Burns drift (`1.0 → 1.016`) and card reveals — cubic `easeOut` peaks in velocity on frame 0 and feels jumpy.
- Open Scene 0 with a `~0.5s` (`p / 0.08`) fade-in and a **calm-to-alert** state transition (starting neutral before smoothly interpolating into crimson via clamped `mixRgb`).
- Add subtle `~0.25s` (`0.035`) cross-scene fade-in/fade-out dissolves on scenes `0..N-2`, while holding the closing CTA solid at `opacity: 1` through the final frame.

### Hook & Plain-English Copy Discipline
1. **3-Second Concrete Hook:** Lead with one relatable, high-stakes failure with concrete numbers (*"One mistyped decimal, and 300 products go live below cost — with no built-in undo."*), never *"Welcome to X, the all-in-one platform..."*.
2. **Ban Developer Jargon:** Reject internal engineering terms (`BigInt`, `minor-unit`, `Dry-Run`, `0 KB Theme`, `O(n)`, `GraphQL`, `PostgreSQL`) in automated tests.
3. **Show Real Shipped Features Visually:** Surface real capabilities (mode tabs, badges, strikethroughs, schedules, undo preservation) inside the UI chrome instead of reading a feature checklist aloud.
4. **Exact Arithmetic & Continuity:** Verify every number on screen adds up across scenes (e.g., if Scene 1 shows `300 products` and Scene 2 applies `20% off + .99 rounding`, Scene 2 must show `300 products ready` and exact rounded numbers like `120.00 → 95.99` and `31.00 → 24.99`).
5. **Automated Marketplace Compliance Gate:** Unit-test duration (`35–65s`), zero banned claims (subscription `$` prices, unverified ROI `%` lifts, fake testimonials), required trial/CTA language, and scan **titles, captions, voiceover, AND scene beats**.

---

## 4. Mandatory Multimodal Audit (Watch & Listen Before Shipping!)

Green unit tests and Playwright PNGs **do not catch pronunciation bugs, pacing glitches, or audio clicks**. Before merging any promo video PR:
1. Download the rendered GitHub Actions artifact:
   ```bash
   gh run download <run-id> -D /tmp/promo-audit
   ```
2. **Inspect BOTH `voiceover.wav` AND `promo-1080p.mp4` directly via `view_file`** (multimodal audio + video review):
   - Check every proper noun / brand name pronunciation (`Shopify`, product name, acronyms).
   - Check `0:00` opening smoothness (no audio pop, no sudden visual snap) and every scene cut.
   - Check every displayed number, label, button alignment, and closing endcard for duplicate logos or draft chrome.

---

## 5. Starter Files Included in `templates/`

Copy and tailor these 4 files when bootstrapping promo videos on a new repo:
1. `templates/promo-video/render-promo-media.py` — Complete Python media engine (Kyutai Pocket TTS v4.0.2 + pronunciation hints + ducked Rhodes groove + PyAV `1080p` H.264/AAC encoder + storyboard + GIF).
2. `templates/promo-video/promo-stage.template.mjs` — Warm-paper `1920×1080` deterministic HTML stage with zero draft chrome, `easeInOut` motion, calm-to-alert opener, and smooth cross-scene dissolves.
3. `templates/promo-video/capture-promo-video.template.mjs` — Declarative `PROMO_SCENES`, Playwright 24fps capture loop, `.srt` generator, and compliance validator.
4. `templates/github/workflows/promo-video.yml` — CI workflow with SHA256-verified Pocket TTS caching, PR preview comments (`ci-screenshots/pr-<N>/`), and permanent `main` publishing (`ci-screenshots/promo-latest/`).
