/*
 * Kanvis Crystal Motion — Universal JSON-Driven HyperFrames Runtime (v1.0)
 * Copyright (c) 2026 Kanvis Studio (Apache-2.0 License)
 *
 * Renders 8 modular cinema motion primitives purely from window.__CRYSTAL_PLAN__:
 *   CM-01 dual_badge_arc      | CM-02 crystal_3d_intro
 *   CM-03 talking_callout     | CM-04 behind_burst
 *   CM-05 macro_ui_zoom       | CM-06 shield_iris
 *   CM-07 prompt_typewriter   | CM-08 flip_equation / donut_3d
 */
(function () {
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function smooth(a, b, x) {
    const t = clamp((x - a) / Math.max(0.001, b - a), 0, 1);
    return t * t * (3 - 2 * t);
  }
  function easeOut(t) { t = clamp(t, 0, 1); return 1 - Math.pow(1 - t, 3); }
  function easeOutBack(t) {
    t = clamp(t, 0, 1);
    const c1 = 1.70158, c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  }
  function lerp(a, b, t) { return a + (b - a) * t; }

  function esc(s) {
    return String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  function renderTypedHTML(fullText, charCount, highlights, showCursor) {
    const sliced = fullText.slice(0, Math.max(0, Math.min(fullText.length, charCount)));
    let html = esc(sliced).replace(/\n/g, "<br/>");
    for (const kw of (highlights || [])) {
      if (kw && sliced.includes(kw)) {
        html = html.replace(esc(kw), `<span class="cm-hl">${esc(kw)}</span>`);
      }
    }
    if (showCursor) html += `<span class="cm-cursor"></span>`;
    return html;
  }

  const BURST_LAYOUT = [
    { kind: "icon",   x: -440, y: -310, s: 1.20, r: -14, d: 0.00 },
    { kind: "folder", x: -330, y: -365, s: 1.05, r:  12, d: 0.06 },
    { kind: "icon",   x: -545, y: -105, s: 0.94, r: -18, d: 0.12 },
    { kind: "folder", x: -410, y:   75, s: 1.06, r: -10, d: 0.18 },
    { kind: "icon",   x: -570, y:  215, s: 0.88, r:  15, d: 0.24 },
    { kind: "folder", x: -300, y: -140, s: 0.80, r:  18, d: 0.30 },
    { kind: "icon",   x: -440, y:  280, s: 1.12, r:  -8, d: 0.36 },
    { kind: "folder", x:  435, y: -305, s: 1.20, r:  14, d: 0.04 },
    { kind: "icon",   x:  560, y: -155, s: 1.00, r:  20, d: 0.10 },
    { kind: "folder", x:  360, y:  -95, s: 1.10, r: -12, d: 0.16 },
    { kind: "icon",   x:  590, y:   75, s: 0.90, r: -16, d: 0.22 },
    { kind: "icon",   x:  440, y:  185, s: 1.28, r:  10, d: 0.28 },
    { kind: "folder", x:  340, y:  275, s: 0.94, r: -18, d: 0.34 },
    { kind: "icon",   x:  575, y:  295, s: 1.04, r:  14, d: 0.40 }
  ];

  function renderIconInner(iconSrc, invert) {
    if (!iconSrc) {
      return `<svg viewBox="0 0 64 64" width="110" height="110"><polygon points="32,6 58,20 58,44 32,58 6,44 6,20" fill="none" stroke="#c4b5fd" stroke-width="4"/><circle cx="32" cy="32" r="10" fill="#67f3de"/></svg>`;
    }
    const cls = invert ? "cm-icon-inv" : "cm-icon-img";
    return `<img class="${cls}" src="${esc(iconSrc)}" alt="" />`;
  }

  function buildSceneDOM(stage, scene, idx, plan, runtime) {
    const el = document.createElement("div");
    el.id = `cm-scene-${idx}`;
    el.className = "cm-layer";
    el.setAttribute("data-layout-ignore", "");
    const t0 = Number(scene.start || 0);
    const dur = Number(scene.duration || 3);
    const t1 = t0 + dur;
    const d = scene.data || {};
    const type = scene.type;

    if (type === "dual_badge_arc") {
      el.innerHTML = `
        <svg class="cm-arc-svg" viewBox="0 0 1920 1080">
          <defs><linearGradient id="cmArcG${idx}" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#34d399"/><stop offset="50%" stop-color="#c4b5fd"/><stop offset="100%" stop-color="#ffffff"/></linearGradient></defs>
          <path class="js-arc" d="M 365 280 Q 960 -40 1555 280" fill="none" stroke="url(#cmArcG${idx})" stroke-width="5" stroke-dasharray="1400" stroke-dashoffset="1400" style="filter:drop-shadow(0 0 14px #a78bfa);" />
        </svg>
        <div class="cm-badge cm-left js-bL"><div class="cm-ring">${renderIconInner(d.leftIcon, d.leftInvert)}</div><div class="cm-badge-lbl">${esc(d.leftLabel || "Left")}</div></div>
        <div class="cm-badge cm-right js-bR"><div class="cm-ring">${renderIconInner(d.rightIcon, d.rightInvert)}</div><div class="cm-badge-lbl">${esc(d.rightLabel || "Right")}</div></div>
        ${d.lightSweepExit ? `<div class="cm-sweep js-sweep"><div class="cm-sweep-beam js-beam"></div></div>` : ""}
      `;
      stage.appendChild(el);
      const bL = el.querySelector(".js-bL"), bR = el.querySelector(".js-bR");
      const arc = el.querySelector(".js-arc"), sweep = el.querySelector(".js-sweep"), beam = el.querySelector(".js-beam");
      return (t) => {
        const active = t >= t0 && t < t1 + (d.lightSweepExit ? 0.25 : 0);
        el.style.opacity = active ? "1" : "0";
        el.style.visibility = active ? "visible" : "hidden";
        if (!active) return;
        const tl = t - t0;
        const pL = easeOutBack(clamp((tl - (d.leftDelay ?? 0.45)) / 0.34, 0, 1));
        const pR = easeOutBack(clamp((tl - (d.rightDelay ?? 1.15)) / 0.34, 0, 1));
        const pA = smooth(d.arcDelay ?? 1.55, (d.arcDelay ?? 1.55) + 0.75, tl);
        bL.style.opacity = String(clamp(pL, 0, 1));
        bL.style.transform = `translateY(${(1 - pL) * 28}px) scale(${0.75 + 0.25 * pL})`;
        bR.style.opacity = String(clamp(pR, 0, 1));
        bR.style.transform = `translateY(${(1 - pR) * 28}px) scale(${0.75 + 0.25 * pR})`;
        arc.style.strokeDashoffset = String(1400 * (1 - pA));
        if (sweep && beam) {
          const swOn = tl >= dur - 0.22;
          sweep.style.opacity = swOn ? "1" : "0";
          if (swOn) {
            const sp = clamp((tl - (dur - 0.22)) / 0.45, 0, 1);
            beam.style.transform = `translateX(${lerp(-420, 2320, sp)}px) skewX(-12deg)`;
          }
        }
      };
    }

    if (type === "crystal_3d_intro") {
      el.innerHTML = `
        <div class="cm-dark-bg"></div>
        ${d.cornerTag ? `<div class="cm-corner">${esc(d.cornerTag)}</div>` : ""}
        <canvas class="cm-full-canvas js-k3d"></canvas>
        <canvas class="cm-full-canvas cm-glare js-glare"></canvas>
        <div class="cm-brand js-brand">
          <div class="cm-brand-title">${esc(d.title || "KANVIS")}</div>
          <div class="cm-brand-sub">${esc(d.subtitle || "AI — MOTION")}</div>
        </div>
      `;
      stage.appendChild(el);
      const eng = window.KanvisCrystal3D.createCrystalGlyphEngine(
        el.querySelector(".js-k3d"), el.querySelector(".js-glare"),
        { glyph: d.glyph || plan.glyph || "K", palette: d.palette || plan.palette || "cyber-violet", slabs: d.slabs }
      );
      runtime.sharedCrystalEngine = runtime.sharedCrystalEngine || eng;
      runtime.sharedCrystalCanvas = runtime.sharedCrystalCanvas || el.querySelector(".js-k3d");
      runtime.sharedGlareCanvas = runtime.sharedGlareCanvas || el.querySelector(".js-glare");
      const brand = el.querySelector(".js-brand");
      return (t) => {
        const active = t >= t0 && t < t1;
        el.style.opacity = active ? "1" : "0";
        el.style.visibility = active ? "visible" : "hidden";
        if (!active) return;
        const tl = (t - t0) * (3.6 / Math.max(1.5, dur));
        eng.renderAt(tl, d.showBrand !== false);
        const wipe = d.showBrand === false ? 0 : easeOut(clamp((tl - 1.55) / 0.65, 0, 1));
        brand.style.opacity = String(wipe);
        brand.style.clipPath = `inset(0 ${Math.round((1 - wipe) * 100)}% 0 0)`;
        brand.style.transform = `translateX(${(1 - wipe) * 32}px)`;
      };
    }

    if (type === "talking_callout") {
      const variant = d.variant || "starburst_number";
      if (variant === "starburst_number") {
        el.innerHTML = `<div class="cm-left-num js-box"><div class="cm-starburst"></div><div class="cm-silver-num">${esc(d.number || "9")}</div><div class="cm-pts-chip">${esc(d.unit || "积分")}</div></div>`;
      } else if (variant === "code_typewriter") {
        el.innerHTML = `<div class="cm-code-float js-code"></div>`;
      } else if (variant === "gold_headline") {
        el.innerHTML = `<div class="cm-gold-wrap js-box"><div class="cm-gold-big">${esc(d.title || "几万")}</div>${d.subtitle ? `<div class="cm-gold-line"></div><div class="cm-gold-sub">${esc(d.subtitle)}</div>` : ""}</div>`;
      } else if (variant === "episode_badge") {
        el.innerHTML = `<div class="cm-ep-wrap js-box"><div class="cm-silver-num" style="font-size:158px;">${esc(d.number || "01")}</div><div class="cm-ep-pill">${esc(d.label || "AI 实操")}</div></div>`;
      } else if (variant === "frosted_cta") {
        el.innerHTML = `<div class="cm-cta-wrap js-box"><div class="cm-bubble-row"><div class="cm-gbtn" style="color:#fb7185;">♥</div><div class="cm-gbtn" style="color:#c4b5fd;">💬</div><div class="cm-gbtn" style="color:#fbbf24;">★</div></div><div class="cm-frosted">${esc(d.prefix || "评论区留")} <span style="color:#67f3de;">${esc(d.keyword || "「工作流」")}</span></div></div>`;
      } else if (variant === "soft_outro") {
        el.innerHTML = `<div class="cm-outro js-box"><div class="cm-outro-title">${esc(d.title || "康少")}</div><div class="cm-outro-line"></div><div class="cm-outro-sub">${esc(d.subtitle || "KANVIS")}</div></div>`;
      }
      stage.appendChild(el);
      const box = el.querySelector(".js-box"), codeEl = el.querySelector(".js-code");
      return (t) => {
        const active = t >= t0 && t < t1;
        el.style.opacity = active ? "1" : "0";
        el.style.visibility = active ? "visible" : "hidden";
        if (!active) return;
        const tl = t - t0;
        const fadeOut = 1 - smooth(dur - 0.24, dur, tl);
        if (codeEl) {
          const full = (d.lines || ["01  import { Scene } from 'three';", "02  const scene = new Scene();"]).join("\n");
          const ch = Math.floor(clamp(tl / Math.max(0.6, dur - 0.4), 0, 1) * full.length);
          codeEl.innerHTML = renderTypedHTML(full, ch, [], Math.floor(t * 4) % 2 === 0);
          codeEl.style.opacity = String(smooth(0, 0.2, tl) * fadeOut);
        } else if (box) {
          const p = easeOutBack(clamp(tl / 0.30, 0, 1));
          box.style.opacity = String(clamp(p, 0, 1) * (variant === "soft_outro" ? 1 : fadeOut));
          box.style.transform = variant === "soft_outro"
            ? `translateX(${(1 - easeOut(clamp(tl / 0.45, 0, 1))) * 28}px)`
            : `scale(${0.80 + 0.20 * p})`;
        }
      };
    }

    if (type === "behind_burst") {
      el.style.zIndex = "5";
      el.innerHTML = `<div class="cm-burst-origin js-origin"></div>`;
      const origin = el.querySelector(".js-origin");
      const nodes = BURST_LAYOUT.map((it) => {
        const node = document.createElement("div");
        node.className = "cm-burst-it";
        if (it.kind === "icon") {
          node.innerHTML = `<div class="cm-burst-circle">${d.icon ? `<img src="${esc(d.icon)}" alt="" />` : `<span style="font-size:44px;font-weight:900;color:#4c1d95;">✦</span>`}</div>`;
        } else {
          node.innerHTML = `<svg width="96" height="82" viewBox="0 0 96 82"><path d="M6 16 C6 10 10 6 16 6 H36 L44 16 H80 C86 16 90 20 90 26 V68 C90 74 86 78 80 78 H16 C10 78 6 74 6 68 Z" fill="url(#cmFG${idx})" stroke="#ede9fe" stroke-width="2.5"/><defs><linearGradient id="cmFG${idx}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#c4b5fd"/><stop offset="100%" stop-color="#6d28d9"/></linearGradient></defs></svg>`;
        }
        origin.appendChild(node);
        return { node, it };
      });
      stage.appendChild(el);
      return (t) => {
        const active = t >= t0 && t < t1;
        el.style.opacity = active ? "1" : "0";
        el.style.visibility = active ? "visible" : "hidden";
        if (!active) return;
        const tl = t - t0;
        for (const { node, it } of nodes) {
          const p = easeOutBack(clamp((tl - it.d) / 0.52, 0, 1));
          const drift = Math.sin(tl * 2.5 + it.d * 10) * 10;
          node.style.opacity = String(clamp(p * 1.15, 0, 0.96));
          node.style.transform = `translate(${(it.x * p).toFixed(1)}px, ${(it.y * p + drift).toFixed(1)}px) scale(${(it.s * (0.25 + 0.75 * p)).toFixed(3)}) rotate(${it.r * p}deg)`;
        }
      };
    }

    if (type === "macro_ui_zoom") {
      const rows = (d.rows || [
        { name: "📁 core-engine", meta: "1 hour ago" },
        { name: "📁 motion-presets", meta: "yesterday" },
        { name: "📁 examples", meta: "1 hour ago", highlight: true },
        { name: "📄 LICENSE (Apache-2.0)", meta: "verified" }
      ]).map(r => `<div class="cm-ui-row ${r.highlight ? "hi" : ""}"><span>${esc(r.name)}</span><span style="color:#64748b;">${esc(r.meta)}</span></div>`).join("");

      const bgContent = d.image
        ? `<img src="${esc(d.image)}" alt="" style="width:1920px;height:1080px;object-fit:cover;" />`
        : `<div class="cm-ui-mock">
             <div class="cm-ui-bar"><strong>${esc(d.appTitle || "Open Source Workspace")}</strong><span style="opacity:0.7;">${esc(d.appSub || "Public · Apache-2.0")}</span></div>
             <div class="cm-ui-body">
               <div class="cm-ui-panel">${rows}</div>
               <div class="cm-ui-side">
                 <div style="font-size:28px;font-weight:800;color:#0f172a;">About</div>
                 <div style="font-size:21px;color:#475569;line-height:1.5;">${esc(d.about || "Modular high-craft motion graphics workflow.")}</div>
                 <div style="font-size:22px;font-weight:800;color:#6d28d9;">⚖️ ${esc(d.license || "Apache-2.0 License")}</div>
                 <div style="font-size:22px;color:#334155;">★ ${esc(d.stars || "121k stars")}</div>
               </div>
             </div>
           </div>`;

      el.innerHTML = `
        <div class="cm-viewport">
          <div class="cm-cam-stage js-cam">${bgContent}</div>
          <div class="cm-dim js-dim"></div>
          <div class="cm-spot js-spot"><div class="cm-spot-tag js-stag"></div><div class="js-sval"></div></div>
          <svg class="cm-ptr js-ptr" viewBox="0 0 32 32"><path d="M5 3 L5 26 L11 20 L16 29 L20 27 L15 18 L24 18 Z" fill="#0f172a" stroke="#ffffff" stroke-width="2"/></svg>
        </div>
      `;
      stage.appendChild(el);
      const cam = el.querySelector(".js-cam"), dim = el.querySelector(".js-dim");
      const spot = el.querySelector(".js-spot"), sTag = el.querySelector(".js-stag"), sVal = el.querySelector(".js-sval");
      const ptr = el.querySelector(".js-ptr");
      const stops = d.stops || [
        { at: 0.0, scale: 1.0, tx: 0, ty: 0, cursorX: 1320, cursorY: 680 },
        { at: 1.0, scale: 2.45, tx: -580, ty: 80, spotTag: "开源许可", spotText: "⚖️ Apache-2.0 License", cursorX: 1050, cursorY: 560 }
      ];
      return (t) => {
        const active = t >= t0 && t < t1;
        el.style.opacity = active ? "1" : "0";
        el.style.visibility = active ? "visible" : "hidden";
        if (!active) return;
        const tl = t - t0;
        let cur = stops[0], next = stops[0], segP = 0;
        for (let i = 0; i < stops.length; i++) {
          if (tl >= stops[i].at) { cur = stops[i]; next = stops[Math.min(i + 1, stops.length - 1)]; }
        }
        const span = Math.max(0.45, (next.at - cur.at) || 0.75);
        segP = next === cur ? 1 : smooth(cur.at, cur.at + Math.min(0.65, span), tl);
        const sc = lerp(cur.scale || 1, next.scale || 1, segP);
        const tx = lerp(cur.tx || 0, next.tx || 0, segP);
        const ty = lerp(cur.ty || 0, next.ty || 0, segP);
        cam.style.transform = `translate(${tx.toFixed(1)}px, ${ty.toFixed(1)}px) scale(${sc.toFixed(4)})`;
        ptr.style.transform = `translate(${lerp(cur.cursorX || 960, next.cursorX || 960, segP).toFixed(1)}px, ${lerp(cur.cursorY || 540, next.cursorY || 540, segP).toFixed(1)}px)`;
        const activeStop = segP > 0.45 ? next : cur;
        const hasSpot = Boolean(activeStop.spotText);
        dim.style.opacity = hasSpot ? "0.40" : "0";
        spot.style.opacity = hasSpot ? "1" : "0";
        spot.style.visibility = hasSpot ? "visible" : "hidden";
        if (hasSpot) {
          sTag.textContent = activeStop.spotTag || "重点聚焦";
          sVal.textContent = activeStop.spotText;
        }
      };
    }

    if (type === "shield_iris") {
      el.innerHTML = `
        <div class="cm-dark-bg"></div>
        ${d.cornerTag ? `<div class="cm-corner">${esc(d.cornerTag)}</div>` : ""}
        <div class="cm-shield-stage">
          <div class="cm-shield-row">
            <div class="cm-snode"><div class="cm-sicon">${renderIconInner(d.leftIcon, d.leftInvert)}</div><span>${esc(d.leftLabel || "App")}</span></div>
            <div class="cm-sbeam"></div>
            <div class="cm-scenter">
              <div class="cm-spulse js-pulse"></div>
              <svg viewBox="0 0 140 164" width="228" height="260" style="filter:drop-shadow(0 0 42px rgba(139,92,246,0.82));">
                <path d="M70 8 L128 30 L128 84 C128 122 102 146 70 158 C38 146 12 122 12 84 L12 30 Z" fill="#312e81" stroke="#c4b5fd" stroke-width="5"/>
                <g class="js-lock"><rect x="48" y="76" width="44" height="36" rx="7" fill="#ffffff"/><path d="M56 76 V62 A14 14 0 0 1 84 62 V76" fill="none" stroke="#ffffff" stroke-width="7"/></g>
                <g class="js-chk" style="opacity:0;"><path d="M44 86 L62 104 L98 64" fill="none" stroke="#38bdf8" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/></g>
              </svg>
            </div>
            <div class="cm-sbeam"></div>
            <div class="cm-snode"><div class="cm-sicon">${renderIconInner(d.rightIcon, d.rightInvert)}</div><span>${esc(d.rightLabel || "Service")}</span></div>
          </div>
          <div class="cm-scaption">${esc(d.caption || "核对权限后授权")}</div>
        </div>
        <div class="cm-white-iris js-wiris"></div>
      `;
      stage.appendChild(el);
      const lk = el.querySelector(".js-lock"), ck = el.querySelector(".js-chk"), pls = el.querySelector(".js-pulse"), wir = el.querySelector(".js-wiris");
      return (t) => {
        const active = t >= t0 && t < t1;
        el.style.opacity = active ? "1" : "0";
        el.style.visibility = active ? "visible" : "hidden";
        if (!active) return;
        const tl = t - t0;
        const openP = easeOut(clamp(tl / 0.55, 0, 1));
        el.style.clipPath = `circle(${(openP * 130).toFixed(1)}% at 50% 50%)`;
        const ckAt = dur * 0.45;
        const checked = tl >= ckAt;
        lk.style.opacity = checked ? "0" : "1";
        ck.style.opacity = checked ? String(easeOutBack(clamp((tl - ckAt) / 0.25, 0, 1))) : "0";
        pls.style.opacity = checked ? String((1 - clamp((tl - ckAt) / 0.5, 0, 1)) * 0.85) : "0";
        pls.style.transform = `scale(${1 + clamp((tl - ckAt) / 0.5, 0, 1) * 0.9})`;
        if (d.whiteIrisExit !== false && tl >= dur - 0.50) {
          const wp = easeOut(clamp((tl - (dur - 0.50)) / 0.45, 0, 1));
          wir.style.opacity = "1"; wir.style.visibility = "visible";
          wir.style.clipPath = `circle(${(wp * 130).toFixed(1)}% at 50% 50%)`;
        } else {
          wir.style.opacity = "0"; wir.style.visibility = "hidden";
        }
      };
    }

    if (type === "prompt_typewriter") {
      el.innerHTML = `
        <div class="cm-dark-bg"></div>
        <svg class="cm-waves js-waves" viewBox="0 0 1920 1080">
          <path d="M-80 240 C420 120 980 340 1980 180" fill="none" stroke="#8b5cf6" stroke-width="2"/>
          <path d="M-80 780 C520 660 1120 920 1980 740" fill="none" stroke="#6366f1" stroke-width="2"/>
          <path d="M-80 860 C560 740 1180 990 1980 820" fill="none" stroke="#a78bfa" stroke-width="1.5"/>
        </svg>
        <div class="cm-prompt-stage">
          <div class="cm-prompt-head">
            <div class="cm-ptag">${esc(d.tag || "指令示例")}</div>
            ${d.appIcon ? `<img src="${esc(d.appIcon)}" alt="" style="width:52px;height:52px;border-radius:12px;"/>` : ""}
            <span style="font-size:38px;font-weight:800;color:#fff;">${esc(d.appName || "AI Assistant")}</span>
          </div>
          <div class="cm-prompt-card">
            <div class="cm-prompt-body js-typed"></div>
            <div class="cm-prompt-foot">
              <div style="display:flex;align-items:center;gap:20px;"><div class="cm-plus-sm">+</div>${d.badgeIcon ? `<img src="${esc(d.badgeIcon)}" alt="" style="width:44px;height:44px;"/>` : ""}</div>
              <div class="cm-send js-send">↑</div>
            </div>
          </div>
        </div>
        <svg class="cm-ptr js-ptr" viewBox="0 0 32 32" style="opacity:0;"><path d="M5 3 L5 26 L11 20 L16 29 L20 27 L15 18 L24 18 Z" fill="#0f172a" stroke="#ffffff" stroke-width="2"/></svg>
      `;
      stage.appendChild(el);
      const waves = el.querySelector(".js-waves"), typed = el.querySelector(".js-typed"), send = el.querySelector(".js-send"), ptr = el.querySelector(".js-ptr");
      const fullText = d.prompt || "帮我检索现成的开源 3D 动效工具，\n列出各自特长并附上原链接。";
      return (t) => {
        const active = t >= t0 && t < t1;
        el.style.opacity = active ? "1" : "0";
        el.style.visibility = active ? "visible" : "hidden";
        if (!active) return;
        const tl = t - t0;
        waves.style.transform = `translateX(${(Math.sin(tl * 0.9) * 35).toFixed(1)}px)`;
        const typeSpan = Math.max(0.8, dur - 0.95);
        const ch = Math.floor(clamp((tl - 0.12) / typeSpan, 0, 1) * fullText.length);
        typed.innerHTML = renderTypedHTML(fullText, ch, d.highlights || [], Math.floor(t * 4.5) % 2 === 0);
        const ready = tl >= dur - 0.70;
        send.style.background = ready ? "#10b981" : "#0f172a";
        const mp = smooth(dur - 0.85, dur - 0.25, tl);
        ptr.style.opacity = String(smooth(dur - 0.90, dur - 0.70, tl));
        ptr.style.transform = `translate(${lerp(1600, 1525, mp).toFixed(1)}px, ${lerp(860, 700, mp).toFixed(1)}px)`;
      };
    }

    if (type === "flip_equation") {
      el.innerHTML = `
        <div class="cm-dark-bg"></div>
        ${d.cornerTag ? `<div class="cm-corner">${esc(d.cornerTag)}</div>` : ""}
        <div class="cm-eq-stage">
          <div class="cm-eq-row">
            <div class="cm-eq-col"><div class="cm-silver-num" style="font-size:310px;">${esc(d.leftValue || "5")}</div><div class="cm-eq-pill">${esc(d.leftLabel || "找工具")}</div></div>
            <div style="font-size:116px;font-weight:900;color:#c4b5fd;">${esc(d.operator || "+")}</div>
            <div class="cm-eq-col" style="position:relative;min-height:420px;justify-content:center;">
              <div class="cm-thumb-box js-tbox"><canvas class="js-tcv" width="460" height="270" style="width:580px;height:340px;"></canvas></div>
              <div class="cm-silver-num js-rnum" style="position:absolute;top:0;font-size:310px;opacity:0;visibility:hidden;">${esc(d.rightValue || "4")}</div>
              <div class="cm-eq-pill" style="background:#38bdf8;color:#082f49;">${esc(d.rightLabel || "出成品")}</div>
            </div>
          </div>
          <div style="font-size:36px;color:#cbd5e1;letter-spacing:4px;">${esc(d.unit || "积分")}</div>
        </div>
      `;
      stage.appendChild(el);
      const tbox = el.querySelector(".js-tbox"), tcv = el.querySelector(".js-tcv").getContext("2d"), rnum = el.querySelector(".js-rnum");
      return (t) => {
        const active = t >= t0 && t < t1;
        el.style.opacity = active ? "1" : "0";
        el.style.visibility = active ? "visible" : "hidden";
        if (!active) return;
        const tl = t - t0;
        const flipAt = dur * 0.56;
        const fp = smooth(flipAt, flipAt + 0.55, tl);
        if (fp < 0.5) {
          if (runtime.sharedCrystalEngine && runtime.sharedCrystalCanvas) {
            runtime.sharedCrystalEngine.renderAt(1.7 + tl * 0.85, false);
            tcv.clearRect(0, 0, 460, 270);
            tcv.fillStyle = "#080515"; tcv.fillRect(0, 0, 460, 270);
            tcv.drawImage(runtime.sharedCrystalCanvas, 260, 80, 1400, 820, 0, 0, 460, 270);
            if (runtime.sharedGlareCanvas) tcv.drawImage(runtime.sharedGlareCanvas, 260, 80, 1400, 820, 0, 0, 460, 270);
          }
          tbox.style.opacity = String(1 - fp * 2); tbox.style.visibility = "visible";
          tbox.style.transform = `perspective(900px) rotateY(${(fp * 180).toFixed(1)}deg)`;
          rnum.style.opacity = "0"; rnum.style.visibility = "hidden";
        } else {
          const p4 = (fp - 0.5) * 2;
          tbox.style.opacity = "0"; tbox.style.visibility = "hidden";
          rnum.style.opacity = String(p4); rnum.style.visibility = "visible";
          rnum.style.transform = `perspective(900px) rotateY(${((1 - p4) * -90).toFixed(1)}deg) scale(${0.86 + 0.14 * p4})`;
        }
      };
    }

    if (type === "donut_3d") {
      const mainPct = Number(d.mainPercent ?? 80);
      const popPct = Number(d.popPercent ?? 20);
      const popAt = Number(d.popAt ?? (dur * 0.44));
      el.innerHTML = `
        <div class="cm-dark-bg"></div>
        <div class="cm-donut-stage">
          <div class="cm-donut-wrap">
            <canvas class="js-donut" style="width:860px;height:860px;"></canvas>
            <div class="cm-donut-pct js-pct">${mainPct}<span style="font-size:44px;">%</span></div>
          </div>
          <div style="display:flex;flex-direction:column;gap:46px;">
            <div class="cm-leg-row">
              <div class="cm-leg-icon">${renderIconInner(d.mainIcon, d.mainInvert)}</div>
              <div><div style="font-size:36px;font-weight:700;color:#c4b5fd;">${mainPct}%</div><div style="font-size:64px;font-weight:900;color:#ffffff;">${esc(d.mainLabel || "现成开源")}</div></div>
            </div>
            <div style="width:480px;height:1.5px;background:rgba(255,255,255,0.18);"></div>
            <div class="js-leg2" style="opacity:0.28;">
              <div class="cm-leg-row">
                <div class="cm-leg-icon">${renderIconInner(d.popIcon, d.popInvert)}</div>
                <div><div style="font-size:36px;font-weight:700;color:#67f3de;">${popPct}%</div><div style="font-size:64px;font-weight:900;color:#ffffff;">${esc(d.popLabel || "按需定制")}</div></div>
              </div>
              <div class="cm-leg-beam js-beam" style="opacity:0;"></div>
            </div>
          </div>
        </div>
      `;
      stage.appendChild(el);
      const eng = window.KanvisCrystal3D.createExtrudedDonutEngine(el.querySelector(".js-donut"), {
        palette: d.palette || plan.palette || "cyber-violet",
        segments: d.segments || 10, popPercent: popPct, popAt
      });
      const pctEl = el.querySelector(".js-pct"), leg2 = el.querySelector(".js-leg2"), beam = el.querySelector(".js-beam");
      return (t) => {
        const active = t >= t0 && t < t1;
        el.style.opacity = active ? "1" : "0";
        el.style.visibility = active ? "visible" : "hidden";
        if (!active) return;
        const tl = t - t0;
        eng.renderAt(tl);
        const isPop = tl >= popAt;
        pctEl.innerHTML = `${isPop ? popPct : mainPct}<span style="font-size:44px;margin-left:4px;">%</span>`;
        pctEl.style.color = isPop ? "#67f3de" : "#e9d5ff";
        leg2.style.opacity = isPop ? "1" : "0.28";
        beam.style.opacity = isPop ? String(smooth(popAt + 0.15, popAt + 0.65, tl)) : "0";
      };
    }

    return () => {};
  }

  function bootCrystalStage() {
    const plan = window.__CRYSTAL_PLAN__;
    if (!plan) return;
    const stage = document.getElementById("cm-stage");
    const subEl = document.getElementById("cm-subtitle-text");
    const runtime = {};
    const updaters = (plan.scenes || []).map((sc, idx) => buildSceneDOM(stage, sc, idx, plan, runtime));
    const subs = plan.subtitles || [];

    function renderAt(t) {
      for (const fn of updaters) fn(t);
      if (subEl) {
        let txt = "";
        for (let i = 0; i < subs.length; i++) {
          if (t >= subs[i][0] && t < subs[i][1]) { txt = subs[i][2]; break; }
        }
        subEl.textContent = txt;
        subEl.style.opacity = txt ? "1" : "0";
      }
    }

    const tl = gsap.timeline({ paused: true, onUpdate: () => renderAt(tl.time()) });
    tl.to({}, { duration: Number(plan.duration || 24) }, 0);
    renderAt(0);

    window.__timelines = window.__timelines || {};
    window.__timelines[plan.compositionId || "kanvis-crystal-motion"] = tl;
  }

  window.bootCrystalStage = bootCrystalStage;
})();
