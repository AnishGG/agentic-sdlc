/**
 * Warm-Paper 1920x1080 Deterministic Promo Video Stage Template (Agentic SDLC v1.3.0)
 *
 * Design guardrails enforced by construction:
 * - Warm-paper editorial canvas (#f8f7f4) + subtle dot grid + crisp #ffffff hairline window chrome
 * - 1 brand accent (#008060) + 1 danger accent (#dc2626) for the opening pain-point hook
 * - ZERO draft chrome: no 01/06 scene counter, no top progress rail, no "Step N" eyebrows,
 *   no "sample products" or "Lorem", no burned-in bottom subtitle bar by default
 * - Corner brand watermark fades out smoothly before the closing endcard (one hero logo only)
 * - Silky easeInOut Ken Burns drift (1.0 -> 1.016), calm-to-alert opener via clamped mixRgb,
 *   and 0.25s cross-scene dissolves on scenes 0..N-2 (closing CTA holds solid at opacity: 1)
 */

/**
 * @param {object} options
 * @param {string} options.appName
 * @param {string} [options.brandAccent="#008060"]
 * @param {string} [options.dangerAccent="#dc2626"]
 * @param {Array<object>} options.scenes
 * @param {boolean} [options.burnCaptions=false]
 * @returns {string}
 */
export function buildPromoStageHtml({
  appName,
  brandAccent = "#008060",
  dangerAccent = "#dc2626",
  scenes,
  burnCaptions = false,
}) {
  const safeScenesJson = JSON.stringify(scenes).replace(/</g, "\\u003c");
  const safeAppName = String(appName).replace(/</g, "&lt;").replace(/>/g, "&gt;");

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${safeAppName} — Studio Promo Stage</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body {
      width: 1920px;
      height: 1080px;
      overflow: hidden;
      background: #f8f7f4;
      color: #161614;
      font-family: -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", Roboto, sans-serif;
      -webkit-font-smoothing: antialiased;
    }

    .stage {
      position: relative;
      width: 1920px;
      height: 1080px;
      background-color: #f8f7f4;
      background-image: radial-gradient(rgba(22, 22, 20, 0.08) 1px, transparent 1px);
      background-size: 28px 28px;
      overflow: hidden;
    }

    .brand-corner {
      position: absolute;
      top: 48px;
      left: 64px;
      display: flex;
      align-items: center;
      gap: 14px;
      z-index: 20;
      font-size: 24px;
      font-weight: 700;
      letter-spacing: -0.02em;
      color: #161614;
    }

    .brand-mark {
      width: 38px;
      height: 38px;
      border-radius: 10px;
      background: ${brandAccent};
      color: #ffffff;
      display: grid;
      place-items: center;
      font-size: 20px;
      font-weight: 800;
    }

    .camera {
      position: absolute;
      inset: 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 110px 120px 120px;
      transform-origin: center center;
      will-change: transform, opacity;
    }

    .eyebrow {
      font-size: 20px;
      font-weight: 600;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: ${brandAccent};
      margin-bottom: 18px;
    }

    .headline {
      max-width: 1320px;
      text-align: center;
      font-size: 62px;
      line-height: 1.08;
      font-weight: 750;
      letter-spacing: -0.03em;
      color: #161614;
      margin-bottom: 20px;
    }

    .subcopy {
      max-width: 1020px;
      text-align: center;
      font-size: 27px;
      line-height: 1.42;
      color: #52514c;
      margin-bottom: 44px;
    }

    .window {
      width: 1360px;
      background: #ffffff;
      border: 1px solid rgba(22, 22, 20, 0.11);
      border-radius: 20px;
      box-shadow: 0 28px 70px rgba(22, 22, 20, 0.08), 0 2px 8px rgba(22, 22, 20, 0.04);
      overflow: hidden;
    }

    .window-bar {
      height: 52px;
      padding: 0 22px;
      background: #faf9f6;
      border-bottom: 1px solid rgba(22, 22, 20, 0.08);
      display: flex;
      align-items: center;
      justify-content: space-between;
    }

    .traffic-lights {
      display: flex;
      gap: 9px;
    }

    .dot {
      width: 12px;
      height: 12px;
      border-radius: 999px;
      background: #e2e0da;
    }

    .window-title {
      font-size: 16px;
      font-weight: 600;
      color: #6b6a64;
    }

    .window-badge {
      font-size: 14px;
      font-weight: 650;
      padding: 6px 14px;
      border-radius: 999px;
      background: rgba(0, 128, 96, 0.1);
      color: ${brandAccent};
    }

    .window-body {
      padding: 36px 42px;
    }

    .rows {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }

    .row {
      display: grid;
      grid-template-columns: 1.8fr 1fr 1fr 0.9fr;
      align-items: center;
      padding: 20px 24px;
      border-radius: 14px;
      border: 1px solid rgba(22, 22, 20, 0.08);
      background: #fdfcfa;
      font-size: 22px;
    }

    .row-title {
      font-weight: 650;
      color: #161614;
    }

    .row-before {
      color: #7c7b75;
      text-decoration: line-through;
    }

    .row-after {
      font-weight: 700;
      color: ${brandAccent};
    }

    .row-pill {
      justify-self: end;
      font-size: 15px;
      font-weight: 650;
      padding: 6px 14px;
      border-radius: 999px;
      background: rgba(0, 128, 96, 0.1);
      color: ${brandAccent};
    }

    .endcard {
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      gap: 24px;
    }

    .hero-mark {
      width: 92px;
      height: 92px;
      border-radius: 24px;
      background: ${brandAccent};
      color: #ffffff;
      display: grid;
      place-items: center;
      font-size: 46px;
      font-weight: 800;
      box-shadow: 0 18px 42px rgba(0, 128, 96, 0.24);
    }

    .cta-button {
      margin-top: 12px;
      padding: 22px 44px;
      border-radius: 14px;
      background: ${brandAccent};
      color: #ffffff;
      font-size: 26px;
      font-weight: 700;
      letter-spacing: -0.01em;
    }

    .captions {
      position: absolute;
      left: 160px;
      right: 160px;
      bottom: 44px;
      text-align: center;
      font-size: 26px;
      line-height: 1.35;
      font-weight: 600;
      color: #ffffff;
      background: rgba(22, 22, 20, 0.82);
      padding: 14px 26px;
      border-radius: 14px;
      display: none;
    }
  </style>
</head>
<body>
  <div class="stage" id="stage">
    <div class="brand-corner" id="brandCorner">
      <div class="brand-mark">${safeAppName.slice(0, 1).toUpperCase()}</div>
      <span>${safeAppName}</span>
    </div>

    <div class="camera" id="camera">
      <div class="eyebrow" id="eyebrow"></div>
      <h1 class="headline" id="headline"></h1>
      <p class="subcopy" id="subcopy"></p>
      <div class="window" id="windowCard">
        <div class="window-bar">
          <div class="traffic-lights">
            <span class="dot"></span><span class="dot"></span><span class="dot"></span>
          </div>
          <div class="window-title" id="windowTitle"></div>
          <div class="window-badge" id="windowBadge"></div>
        </div>
        <div class="window-body" id="windowBody"></div>
      </div>
      <div class="endcard" id="endcard" style="display:none;">
        <div class="hero-mark">${safeAppName.slice(0, 1).toUpperCase()}</div>
        <h1 class="headline" id="endHeadline"></h1>
        <p class="subcopy" id="endSubcopy"></p>
        <div class="cta-button" id="endCta"></div>
      </div>
    </div>

    <div class="captions" id="captions"></div>
  </div>

  <script>
    const SCENES = ${safeScenesJson};
    const BURN_CAPTIONS = ${burnCaptions ? "true" : "false"};
    const BRAND_RGB = [0, 128, 96];
    const NEUTRAL_RGB = [82, 81, 76];
    const DANGER_RGB = [220, 38, 38];

    function clamp01(v) {
      return Math.max(0, Math.min(1, v));
    }

    function easeInOut(t) {
      const x = clamp01(t);
      return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
    }

    function mixRgb(a, b, t) {
      const k = clamp01(t);
      const r = Math.round(a[0] + (b[0] - a[0]) * k);
      const g = Math.round(a[1] + (b[1] - a[1]) * k);
      const bl = Math.round(a[2] + (b[2] - a[2]) * k);
      return "rgb(" + r + ", " + g + ", " + bl + ")";
    }

    function escapeHtml(str) {
      return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
    }

    window.__setPromoFrame = function (sceneIndex, progress, subtitleText) {
      const scene = SCENES[sceneIndex];
      const p = clamp01(progress);
      const isLast = sceneIndex === SCENES.length - 1;
      const isHook = sceneIndex === 0;

      // Cross-scene dissolves: ~0.5s gentle opener on Scene 0, ~0.25s on interior cuts,
      // closing CTA holds solid at opacity: 1 through the final frame.
      let opacity = 1;
      if (isHook) {
        opacity = Math.min(easeInOut(p / 0.08), easeInOut((1 - p) / 0.035));
      } else if (!isLast) {
        opacity = Math.min(easeInOut(p / 0.035), easeInOut((1 - p) / 0.035));
      } else {
        opacity = easeInOut(p / 0.05);
      }

      // Silky easeInOut Ken Burns drift (1.0 -> 1.016)
      const scale = 1 + 0.016 * easeInOut(p);
      const camera = document.getElementById("camera");
      camera.style.opacity = String(opacity);
      camera.style.transform = "scale(" + scale.toFixed(5) + ")";

      // Smoothly hide corner watermark before the closing endcard (one hero logo only)
      const brandCorner = document.getElementById("brandCorner");
      if (isLast) {
        brandCorner.style.opacity = "0";
      } else if (sceneIndex === SCENES.length - 2 && p > 0.85) {
        brandCorner.style.opacity = String(1 - easeInOut((p - 0.85) / 0.15));
      } else {
        brandCorner.style.opacity = "1";
      }

      const eyebrow = document.getElementById("eyebrow");
      const headline = document.getElementById("headline");
      const subcopy = document.getElementById("subcopy");
      const windowCard = document.getElementById("windowCard");
      const endcard = document.getElementById("endcard");

      if (scene.kind === "endcard") {
        eyebrow.style.display = "none";
        headline.style.display = "none";
        subcopy.style.display = "none";
        windowCard.style.display = "none";
        endcard.style.display = "flex";
        document.getElementById("endHeadline").textContent = scene.title;
        document.getElementById("endSubcopy").textContent = scene.subtitle;
        document.getElementById("endCta").textContent = scene.cta || "Start your free trial";
      } else {
        eyebrow.style.display = "block";
        headline.style.display = "block";
        subcopy.style.display = "block";
        windowCard.style.display = "block";
        endcard.style.display = "none";

        eyebrow.textContent = scene.eyebrow || "";
        headline.textContent = scene.title;
        subcopy.textContent = scene.subtitle;

        // Calm-to-alert opener on Scene 0 (neutral -> crimson via clamped mixRgb)
        const alertT = isHook ? easeInOut((p - 0.18) / 0.35) : 0;
        const accentColor = isHook
          ? mixRgb(NEUTRAL_RGB, DANGER_RGB, alertT)
          : mixRgb(BRAND_RGB, BRAND_RGB, 1);

        eyebrow.style.color = accentColor;
        document.getElementById("windowTitle").textContent = scene.windowTitle || "${safeAppName}";
        const badge = document.getElementById("windowBadge");
        badge.textContent = scene.badge || "";
        badge.style.color = accentColor;
        badge.style.background = isHook
          ? "rgba(220, 38, 38, " + (0.08 + 0.08 * alertT).toFixed(3) + ")"
          : "rgba(0, 128, 96, 0.10)";

        const rows = scene.rows || [];
        const body = document.getElementById("windowBody");
        body.innerHTML =
          '<div class="rows">' +
          rows
            .map(function (row, idx) {
              const reveal = easeInOut((p - idx * 0.12) / 0.22);
              const ty = (1 - reveal) * 14;
              const afterColor = isHook ? accentColor : "${brandAccent}";
              return (
                '<div class="row" style="opacity:' +
                reveal.toFixed(3) +
                ";transform:translateY(" +
                ty.toFixed(1) +
                'px)">' +
                '<div class="row-title">' +
                escapeHtml(row.name) +
                "</div>" +
                '<div class="row-before">' +
                escapeHtml(row.before) +
                "</div>" +
                '<div class="row-after" style="color:' +
                afterColor +
                '">' +
                escapeHtml(row.after) +
                "</div>" +
                '<div class="row-pill" style="color:' +
                afterColor +
                ";background:" +
                (isHook ? "rgba(220,38,38,0.10)" : "rgba(0,128,96,0.10)") +
                '">' +
                escapeHtml(row.status) +
                "</div></div>"
              );
            })
            .join("") +
          "</div>";
      }

      const captionsEl = document.getElementById("captions");
      if (BURN_CAPTIONS && subtitleText) {
        captionsEl.style.display = "block";
        captionsEl.textContent = subtitleText;
      } else {
        captionsEl.style.display = "none";
      }
    };
  </script>
</body>
</html>`;
}
