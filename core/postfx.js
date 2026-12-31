/*
 * Kanvis Director v3.5 — Deterministic Cinematic Post-FX Overlay Helpers (Apache-2.0)
 * Provides lightweight CSS/SVG/Canvas film grain, anamorphic bloom glow,
 * optical vignette, subtle chromatic edge fringe, and diagonal light-sweep transitions.
 */
(function (global) {
  function ensurePostFxLayer(rootEl, opts) {
    const cfg = opts || {};
    let fx = document.getElementById("kd-postfx-layer");
    if (!fx) {
      fx = document.createElement("div");
      fx.id = "kd-postfx-layer";
      fx.style.cssText = "position:absolute;inset:0;pointer-events:none;z-index:82;overflow:hidden;";
      fx.innerHTML = `
        <div id="kd-fx-bloom" style="position:absolute;inset:0;mix-blend-mode:screen;opacity:0.22;background:radial-gradient(ellipse at 50% 42%, rgba(255,255,255,0.18) 0%, rgba(167,139,250,0.08) 38%, transparent 72%);"></div>
        <div id="kd-fx-vignette" style="position:absolute;inset:0;background:radial-gradient(ellipse at 50% 48%, transparent 56%, rgba(8,6,14,0.38) 100%);"></div>
        <div id="kd-fx-grain" style="position:absolute;inset:0;opacity:0.042;mix-blend-mode:overlay;background-image:url(&quot;data:image/svg+xml,%3Csvg viewBox='0 0 220 220' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.86' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E&quot;);"></div>
        <div id="kd-fx-sweep" style="position:absolute;inset:0;opacity:0;overflow:hidden;">
          <div id="kd-fx-sweep-beam" style="position:absolute;top:-12%;left:0;width:360px;height:124%;background:linear-gradient(90deg,transparent 0%,rgba(196,181,253,0.75) 36%,rgba(255,255,255,0.95) 50%,rgba(103,232,249,0.72) 64%,transparent 100%);filter:blur(18px);"></div>
        </div>
        <div id="kd-fx-flash" style="position:absolute;inset:0;background:#ffffff;opacity:0;mix-blend-mode:screen;"></div>
      `;
      rootEl.appendChild(fx);
    }
    applyPostFx(cfg);
    return fx;
  }

  function applyPostFx(cfg) {
    const b = document.getElementById("kd-fx-bloom");
    const v = document.getElementById("kd-fx-vignette");
    const g = document.getElementById("kd-fx-grain");
    if (b && cfg.bloomOpacity !== undefined) b.style.opacity = String(cfg.bloomOpacity);
    if (v && cfg.vignetteStrength !== undefined) {
      v.style.background = `radial-gradient(ellipse at 50% 48%, transparent 56%, rgba(8,6,14,${cfg.vignetteStrength}) 100%)`;
    }
    if (g && cfg.grainOpacity !== undefined) g.style.opacity = String(cfg.grainOpacity);
  }

  function triggerSweep(progress, tintCss) {
    const w = document.getElementById("kd-fx-sweep");
    const bm = document.getElementById("kd-fx-sweep-beam");
    if (!w || !bm) return;
    if (progress <= 0 || progress >= 1) { w.style.opacity = "0"; return; }
    w.style.opacity = String(Math.sin(progress * Math.PI) * 0.85);
    const x = -420 + progress * 2560;
    bm.style.transform = `translateX(${x.toFixed(1)}px) skewX(-18deg)`;
    if (tintCss) bm.style.background = tintCss;
  }

  function triggerImpactFlash(progress, peak = 0.22) {
    const fl = document.getElementById("kd-fx-flash");
    if (!fl) return;
    if (progress <= 0 || progress >= 1) { fl.style.opacity = "0"; return; }
    fl.style.opacity = (Math.pow(1 - progress, 2.2) * peak).toFixed(3);
  }

  global.KanvisPostFx = { ensurePostFxLayer, applyPostFx, triggerSweep, triggerImpactFlash };
})(window);
