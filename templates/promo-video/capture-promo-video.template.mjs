#!/usr/bin/env node
/**
 * Declarative Promo Video Capture & Compliance Gate Template (Agentic SDLC v1.3.0)
 *
 * Replace <APP_NAME>, scene copy, and pronunciation hints for your product.
 * Exports `PROMO_SCENES`, `buildSrt`, and `validatePromoProduction` so unit tests
 * can assert zero draft chrome, zero dev jargon, exact duration bounds, and
 * marketplace compliance on every PR.
 *
 * Usage:
 *   node scripts/capture-promo-video.mjs --out-dir dist/promo
 */

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildPromoStageHtml } from "./promo-stage.template.mjs";

export const APP_NAME = "<APP_NAME>";
export const PROMO_FPS = 24;
export const PROMO_VOICE = process.env.PROMO_VOICE || "alba";

/**
 * Input-only pronunciation hints passed strictly to the TTS engine.
 * Exact brand spelling is always preserved in .srt captions and UI copy.
 */
export const PRONUNCIATION_HINTS = {
  Shopify: "Shop-ify",
};

/**
 * Declarative scenes:
 * - Scene 0: 3-second concrete hook with real numbers (never "Welcome to X...")
 * - Interior scenes: show real shipped capabilities visually with consistent math
 * - Final scene: clean closing endcard with one hero logo and clear trial CTA
 */
export const PROMO_SCENES = [
  {
    id: "hook",
    eyebrow: "The Risk",
    title: "One mistyped decimal puts 300 products below cost",
    subtitle: "Spreadsheets and manual bulk edits have no built-in safety net or one-click undo.",
    windowTitle: "Catalog Price Update",
    badge: "300 products at risk",
    voiceover:
      "One mistyped decimal, and three hundred products go live below cost — with no built-in undo.",
    minSec: 6.0,
    rows: [
      { name: "Merino Wool Crewneck", before: "$120.00", after: "$12.00", status: "Below cost" },
      { name: "Everyday Canvas Tote", before: "$31.00", after: "$3.10", status: "Below cost" },
      { name: "Linen Travel Shirt", before: "$88.00", after: "$8.80", status: "Below cost" },
    ],
  },
  {
    id: "preview",
    eyebrow: "Safe Preview",
    title: "Review every exact price before anything goes live",
    subtitle: "Apply 20% off with .99 rounding across 300 products and verify every row up front.",
    windowTitle: `${APP_NAME} — Preview`,
    badge: "300 products ready",
    voiceover:
      "With a live preview before publishing, you apply twenty percent off with ninety-nine-cent rounding and verify every single price first.",
    minSec: 7.5,
    rows: [
      { name: "Merino Wool Crewneck", before: "$120.00", after: "$95.99", status: "-20% · .99" },
      { name: "Everyday Canvas Tote", before: "$31.00", after: "$24.99", status: "-20% · .99" },
      { name: "Linen Travel Shirt", before: "$88.00", after: "$70.99", status: "-20% · .99" },
    ],
  },
  {
    id: "guardrails",
    eyebrow: "Margin Protection",
    title: "Catch margin drops automatically before launch",
    subtitle: "Floor rules flag any item that dips below your target margin before a single customer sees it.",
    windowTitle: `${APP_NAME} — Margin Guard`,
    badge: "0 margin violations",
    voiceover:
      "Built-in margin floors catch risky discounts automatically, so your team ships promotions with confidence.",
    minSec: 7.0,
    rows: [
      { name: "Merino Wool Crewneck", before: "Margin 52%", after: "Margin 40%", status: "Safe" },
      { name: "Everyday Canvas Tote", before: "Margin 48%", after: "Margin 35%", status: "Safe" },
      { name: "Linen Travel Shirt", before: "Margin 55%", after: "Margin 44%", status: "Safe" },
    ],
  },
  {
    id: "schedule",
    eyebrow: "Scheduled Campaigns",
    title: "Schedule launches and automatic rollbacks",
    subtitle: "Start weekend sales on time and restore original prices automatically when the campaign ends.",
    windowTitle: `${APP_NAME} — Campaigns`,
    badge: "Auto-rollback armed",
    voiceover:
      "Schedule your sale to start Friday morning and automatically restore every original price Sunday at midnight.",
    minSec: 7.0,
    rows: [
      { name: "Weekend Flash Sale", before: "300 products", after: "Fri 09:00", status: "Scheduled" },
      { name: "Automatic Restore", before: "300 products", after: "Sun 23:59", status: "Armed" },
      { name: "Compare-at Prices", before: "Preserved", after: "Restored", status: "Verified" },
    ],
  },
  {
    id: "undo",
    eyebrow: "Instant Recovery",
    title: "Revert any batch in one click",
    subtitle: "Every publish saves a complete snapshot so you can roll back 300 products in seconds.",
    windowTitle: `${APP_NAME} — History`,
    badge: "1-click undo ready",
    voiceover:
      "And if plans change after launch, one click restores every product back to its exact previous price.",
    minSec: 6.5,
    rows: [
      { name: "Weekend Flash Sale", before: "300 updated", after: "Snapshot saved", status: "Undo ready" },
      { name: "Compare-at Prices", before: "Intact", after: "Zero drift", status: "Protected" },
      { name: "Audit Log", before: "Timestamped", after: "Exportable", status: "Complete" },
    ],
  },
  {
    id: "cta",
    kind: "endcard",
    title: "Run every sale without the stress",
    subtitle: `Start your free trial of ${APP_NAME} today — preview, schedule, and undo with confidence.`,
    cta: "Start your free trial",
    voiceover:
      "Run every sale without the stress. Start your free trial today and update prices with confidence.",
    minSec: 6.0,
  },
];

const BANNED_JARGON_RE =
  /\b(BigInt|minor-unit|Dry-Run|0\s*KB\s*Theme|O\(n\)|GraphQL|PostgreSQL|SQLite|API\s+payload)\b/i;

const BANNED_DRAFT_CHROME_RE =
  /(01\s*\/\s*06|step-counter|progress-rail|\bStep\s+[1-9]\b|sample products|Lorem\s+ipsum)/i;

const BANNED_CLAIMS_RE =
  /(\$\d+\s*\/\s*mo|\b100%\s+guaranteed\b|\bguaranteed\s+\d+%\s+(lift|ROI|revenue)\b)/i;

/**
 * Automated compliance & zero-draft-chrome gate for unit tests and CI.
 */
export function validatePromoProduction(scenes, stageHtml) {
  const errors = [];
  const totalMinSec = scenes.reduce((sum, s) => sum + Number(s.minSec || 0), 0);
  if (totalMinSec < 35 || totalMinSec > 65) {
    errors.push(`Total duration ${totalMinSec.toFixed(1)}s is outside the 35-65s target window.`);
  }

  if (BANNED_DRAFT_CHROME_RE.test(stageHtml)) {
    errors.push("Stage HTML contains banned draft chrome (step counter, progress rail, or placeholder text).");
  }

  for (const scene of scenes) {
    const fields = [
      scene.eyebrow || "",
      scene.title || "",
      scene.subtitle || "",
      scene.voiceover || "",
      scene.cta || "",
      ...(scene.rows || []).flatMap((r) => [r.name, r.before, r.after, r.status]),
    ];
    const combined = fields.join(" | ");
    if (BANNED_JARGON_RE.test(combined)) {
      errors.push(`Scene "${scene.id}" contains banned developer jargon: ${combined.match(BANNED_JARGON_RE)?.[0]}`);
    }
    if (BANNED_DRAFT_CHROME_RE.test(combined)) {
      errors.push(`Scene "${scene.id}" contains banned draft copy: ${combined.match(BANNED_DRAFT_CHROME_RE)?.[0]}`);
    }
    if (BANNED_CLAIMS_RE.test(combined)) {
      errors.push(`Scene "${scene.id}" contains banned marketplace claim: ${combined.match(BANNED_CLAIMS_RE)?.[0]}`);
    }
  }

  const lastScene = scenes[scenes.length - 1];
  if (!lastScene || lastScene.kind !== "endcard" || !/trial/i.test(`${lastScene.subtitle} ${lastScene.cta}`)) {
    errors.push("Final scene must be an endcard with a clear trial CTA.");
  }

  return errors;
}

function formatSrtTimestamp(sec) {
  const totalMs = Math.max(0, Math.round(sec * 1000));
  const hours = Math.floor(totalMs / 3_600_000);
  const minutes = Math.floor((totalMs % 3_600_000) / 60_000);
  const seconds = Math.floor((totalMs % 60_000) / 1000);
  const ms = totalMs % 1000;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")},${String(ms).padStart(3, "0")}`;
}

/**
 * Generate clean .srt captions using exact original spelling (never pronunciation hints).
 */
export function buildSrt(scenes, timing) {
  return timing.scenes
    .map((slot, idx) => {
      const scene = scenes[idx];
      const start = formatSrtTimestamp(slot.voiceStartSec ?? slot.startSec);
      const end = formatSrtTimestamp(slot.voiceEndSec ?? slot.startSec + slot.durationSec);
      return `${idx + 1}\n${start} --> ${end}\n${scene.voiceover.trim()}\n`;
    })
    .join("\n");
}

async function runCapture() {
  const args = process.argv.slice(2);
  const outIdx = args.indexOf("--out-dir");
  const outDir = path.resolve(outIdx >= 0 && args[outIdx + 1] ? args[outIdx + 1] : "dist/promo");
  const burnCaptions = process.env.PROMO_BURN_CAPTIONS === "1";

  const stageHtml = buildPromoStageHtml({
    appName: APP_NAME,
    scenes: PROMO_SCENES,
    burnCaptions,
  });

  const validationErrors = validatePromoProduction(PROMO_SCENES, stageHtml);
  if (validationErrors.length > 0) {
    throw new Error(`Promo validation failed:\n- ${validationErrors.join("\n- ")}`);
  }

  fs.mkdirSync(outDir, { recursive: true });
  const framesDir = path.join(outDir, "_frames");
  fs.mkdirSync(framesDir, { recursive: true });

  const manifestPath = path.join(outDir, "manifest.json");
  fs.writeFileSync(
    manifestPath,
    JSON.stringify(
      {
        appName: APP_NAME,
        fps: PROMO_FPS,
        voice: PROMO_VOICE,
        pronunciationHints: PRONUNCIATION_HINTS,
        scenes: PROMO_SCENES,
      },
      null,
      2,
    ) + "\n",
  );

  const stagePath = path.join(outDir, "stage.html");
  fs.writeFileSync(stagePath, stageHtml, "utf8");

  const scriptDir = path.dirname(fileURLToPath(import.meta.url));
  const mediaEngine = path.join(scriptDir, "render-promo-media.py");
  const pythonBin = process.env.PYTHON_BIN || "python3";

  execFileSync(
    pythonBin,
    [mediaEngine, "prepare-audio", "--manifest", manifestPath, "--out-dir", outDir],
    { stdio: "inherit" },
  );

  const timing = JSON.parse(fs.readFileSync(path.join(outDir, "timing.json"), "utf8"));
  fs.writeFileSync(path.join(outDir, "captions.srt"), buildSrt(PROMO_SCENES, timing), "utf8");

  const { chromium } = await import("playwright");
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({
      viewport: { width: 1920, height: 1080 },
      deviceScaleFactor: 1,
    });
    await page.goto(`file://${stagePath}`, { waitUntil: "load" });

    let frameCounter = 0;
    for (const slot of timing.scenes) {
      const scene = PROMO_SCENES[slot.index];
      for (let f = 0; f < slot.frames; f += 1) {
        const progress = slot.frames > 1 ? f / (slot.frames - 1) : 1;
        await page.evaluate(
          ({ sceneIndex, p, subtitle }) => {
            globalThis.__setPromoFrame(sceneIndex, p, subtitle);
          },
          { sceneIndex: slot.index, p: progress, subtitle: scene.voiceover },
        );
        const frameFile = path.join(framesDir, `frame_${String(frameCounter).padStart(5, "0")}.png`);
        await page.screenshot({ path: frameFile, type: "png", animations: "disabled" });
        frameCounter += 1;
      }
    }
  } finally {
    await browser.close();
  }

  execFileSync(
    pythonBin,
    [
      mediaEngine,
      "encode",
      "--frames-dir",
      framesDir,
      "--audio",
      timing.mixWav,
      "--out-dir",
      outDir,
      "--fps",
      String(PROMO_FPS),
    ],
    { stdio: "inherit" },
  );

  console.log(`[promo-capture] Done! Output written to ${outDir}`);
}

const isMain =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  runCapture().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
