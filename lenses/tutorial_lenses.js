/*
 * Kanvis Director v4.0 — Tutorial, Screen-Studio Macro & Kinetic Lenses (KD-31 .. KD-37) (MIT)
 *
 * 100% original Kanvis clean-room deterministic lenses driven strictly by (shot, u, localT, ctx).
 * Dependencies: core/springs.js (KanvisSpring), core/rough_annotations.js (KanvisRough).
 *
 * Lenses:
 *   KD-31 timeline_sandwich      Sandwich giant split words + tilted NLE video timeline & red playhead behind person
 *   KD-32 dial_counter_stack     60-tick stopwatch dial + red underline headline + 3 stepped cards + zoom-through
 *   KD-33 card_grid_spotlight    3D tilted dark card grid spotlight carousel + rough red circle + modal morph
 *   KD-34 talking_callout_stack  Talking-head kinetic stickers (download-stack / question-sticker / punch-star / ip-signoff)
 *   KD-35 tutorial_macro_stage   Screen-Studio dark watermark stage + log-zoom camera stops + rough annotations + drag file
 *   KD-36 macro_typewriter_split Camera-tracking macro typewriter + one-shape morph into live reactive split preview
 *   KD-37 workflow_reuse_check   Multi-material video stack -> animated arrow -> skill card click-to-check micro-interaction
 */
(function (global) {
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  function getSpring() { return global.KanvisSpring; }
  function getRough() { return global.KanvisRough; }

  // Reusable cursor SVG positioned in stage coordinates (1920x1080)
  function cursorSvg(x, y, pressed = false, scale = 1) {
    const sc = (pressed ? 0.86 : 1.0) * scale;
    return `
      <g transform="translate(${x.toFixed(1)}, ${y.toFixed(1)}) scale(${sc.toFixed(3)})">
        <path d="M2 2 L2 36 L11 27 L18 40 L24 37 L17 24 L29 24 Z"
              fill="#0F172A" stroke="#FFFFFF" stroke-width="2.8" stroke-linejoin="round"
              style="filter:drop-shadow(0 6px 12px rgba(0,0,0,0.45));" />
      </g>`;
  }

  // Crisp inline SVG UI icons (zero emoji tofu boxes across Windows/macOS/Linux)
  const SVG_ICONS = {
    wand: `<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 4V2m0 14v-2M8 9h2m10 0h2m-4.2-4.2L19 3.6M10.8 11.8L2 20.6 3.4 22l8.8-8.8"/><path d="M12.2 6.2L17.8 11.8"/></svg>`,
    clapper: `<svg width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="#111827" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M4 11v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8H4Z"/><path d="m4 11-.88-2.87a2 2 0 0 1 1.33-2.5l11.48-3.5a2 2 0 0 1 2.5 1.32l.87 2.87L4 11.01Z"/><path d="m6.6 4.99 3.38 4.2M11.86 3.38l3.38 4.2"/></svg>`,
    bolt: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/></svg>`,
    chat: `<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>`,
    globe: `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>`,
    film: `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="2" width="20" height="20" rx="2.18"/><path d="M7 2v20M17 2v20M2 12h20M2 7h5M2 17h5M17 17h5M17 7h5"/></svg>`,
    grid: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/></svg>`
  };

  // Shared tutorial dark stage wrapper with configurable copyright-safe diagonal watermark & step header
  function wrapTutorialStage(ctx, header, bodyHtml, overlaySvgHtml = "") {
    const wmText = header.watermarkText || (ctx.stylePack && ctx.stylePack.watermark && ctx.stylePack.watermark.text) || ctx.brandWatermark || "KANVIS";
    const wmOpacity = (ctx.stylePack && ctx.stylePack.watermark && ctx.stylePack.watermark.opacity) ?? 0.068;
    const wmBg = getRough().makeWatermarkBgCss(wmText, wmOpacity);
    const stepNo = header.stepNo ? `<span style="margin-right:16px;font-variant-numeric:tabular-nums;">${esc(header.stepNo)}</span>` : "";
    const hdrOp = header.opacity ?? 1;
    return `
      <div style="position:absolute;inset:0;background-color:#0F1012;background-image:${wmBg};background-repeat:repeat;overflow:hidden;">
        <div style="position:absolute;top:46px;left:94px;right:330px;opacity:${hdrOp};">
          <div style="font-size:66px;font-weight:950;color:#FFFFFF;line-height:1.12;letter-spacing:-1px;text-shadow:0 6px 24px rgba(0,0,0,0.5);">
            ${stepNo}${esc(header.title || "")}
          </div>
          ${header.subtitle ? `<div style="margin-top:12px;font-size:28px;font-weight:600;color:rgba(255,255,255,0.58);letter-spacing:0.3px;">${esc(header.subtitle)}</div>` : ""}
        </div>
        ${bodyHtml}
        ${overlaySvgHtml ? `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:25;">${overlaySvgHtml}</svg>` : ""}
      </div>`;
  }

  // Helper: render a built-in realistic SaaS workspace UI mockup when no real screen capture is supplied
  function buildDefaultSaasUi(d, localT) {
    const appName = d.appName || "WorkBuddy";
    const activeTab = d.activeTab || "skill";
    const searchQuery = d.searchQuery || "";
    const installed = Boolean(d.installed);
    const showModal = Boolean(d.showModal);
    const mode = d.uiMode || "workspace"; // workspace | skills | modal | chat

    if (mode === "chat") {
      const chip = d.skillName || "AI 视频剪辑 Skill";
      const fileChip = d.fileChip || "";
      return `
        <div style="width:100%;height:100%;background:#FFFFFF;color:#111827;padding:34px 48px;display:flex;flex-direction:column;justify-content:space-between;font-family:NotoSansSC,Microsoft YaHei,sans-serif;">
          <div style="display:flex;gap:18px;align-items:center;border-bottom:1px solid #F1F5F9;padding-bottom:22px;">
            ${["创作文档", "分析数据", "代码开发", "设计创意", "生图生视频", "金融服务", "制作PPT"].map((t, i) => `
              <span style="padding:10px 22px;border-radius:12px;border:1px solid #E5E7EB;font-size:22px;font-weight:700;color:${i === 4 ? "#111827" : "#4B5563"};background:${i === 4 ? "#F8FAFC" : "#FFFFFF"};">${t}</span>`).join("")}
          </div>
          <div style="flex:1;display:flex;flex-direction:column;justify-content:center;gap:28px;padding:24px 12px;">
            <div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap;">
              <span style="display:inline-flex;align-items:center;gap:10px;padding:10px 20px;border-radius:12px;background:#F3F4F6;color:#111827;font-size:26px;font-weight:800;">${SVG_ICONS.bolt} ${esc(chip)}</span>
              ${d.typedPrompt ? `<span style="font-size:32px;font-weight:700;color:#111827;">${esc(d.typedPrompt)}</span>` : ""}
            </div>
            ${fileChip ? `
              <div style="display:inline-flex;align-items:center;gap:14px;padding:16px 26px;border-radius:14px;background:#F4F4F5;border:1.5px solid #D4D4D8;width:fit-content;">
                ${SVG_ICONS.film}
                <span style="font-size:26px;font-weight:800;color:#18181B;">${esc(fileChip)}</span>
              </div>` : ""}
          </div>
          <div style="display:flex;justify-content:space-between;align-items:center;padding-top:18px;border-top:1px solid #F1F5F9;">
            <div style="display:flex;align-items:center;gap:22px;color:#6B7280;font-size:24px;font-weight:700;">
              <span>＋</span><span>选择分组 ▾</span><span>✓ 默认权限 ▾</span>
            </div>
            <div style="display:flex;align-items:center;gap:18px;">
              <span style="font-size:22px;color:#6B7280;font-weight:700;">Auto Fast ▾</span>
              <span style="width:46px;height:46px;border-radius:50%;background:#111827;color:#FFFFFF;display:inline-flex;align-items:center;justify-content:center;font-size:24px;font-weight:900;">▲</span>
            </div>
          </div>
        </div>`;
    }

    if (mode === "skills" || showModal) {
      const cards = d.skillCards || [
        { badge: "W", bg: "#FEF3C7", fg: "#D97706", title: "WorkBuddy 视频剪辑", desc: "自动剪口误、配字幕、做重点卡片", stat: "4.26 万次使用 · 4.97 万人安装" },
        { badge: "口", bg: "#FFEDD5", fg: "#EA580C", title: "口播访谈精剪", desc: "智能识别气口与重复句一键裁切", stat: "5,064 次使用 · 14 人安装" },
        { badge: "动", bg: "#F3E8FF", fg: "#9333EA", title: "动态图形与字卡", desc: "根据语义自动生成高质感重点卡", stat: "4,610 次使用 · 2 人安装" },
        { badge: "C", bg: "#DBEAFE", fg: "#2563EB", title: "多平台适配助手", desc: "一键转换横竖屏与封面双海报", stat: "2,353 次使用 · 7 人安装" },
        { badge: "剪", bg: "#DCFCE7", fg: "#16A34A", title: "剪辑工具手册", desc: "规范工作流与模板复用指南", stat: "4,799 次使用 · 0 人安装" },
        { badge: "M", bg: "#FEF9C3", fg: "#CA8A04", title: "MG 动画解说生成", desc: "代码驱动 60fps 动效分镜渲染", stat: "632 次使用 · 784 人安装" }
      ];
      return `
        <div style="width:100%;height:100%;background:#FFFFFF;color:#111827;padding:32px 44px;position:relative;font-family:NotoSansSC,Microsoft YaHei,sans-serif;">
          <div style="display:flex;justify-content:space-between;align-items:center;padding-bottom:24px;border-bottom:1px solid #F1F5F9;">
            <div style="display:flex;gap:34px;font-size:26px;font-weight:800;color:#6B7280;">
              <span>👤 专家</span>
              <span style="color:#111827;border-bottom:3px solid #111827;padding-bottom:6px;">⚡ 技能</span>
              <span>🔗 连接器</span>
            </div>
            <div style="display:flex;align-items:center;gap:14px;">
              <div style="width:300px;padding:10px 18px;border-radius:12px;border:1.5px solid #D1D5DB;font-size:22px;color:#111827;display:flex;justify-content:space-between;">
                <span>🔍 ${esc(searchQuery || "搜索技能")}</span>${searchQuery ? `<span style="color:#9CA3AF;">×</span>` : ""}
              </div>
              <div style="padding:10px 18px;border-radius:12px;border:1px solid #E5E7EB;font-size:20px;font-weight:700;color:#374151;">已安装(43)</div>
              <div style="padding:10px 20px;border-radius:12px;background:#111827;color:#FFFFFF;font-size:20px;font-weight:800;">＋ 添加技能</div>
            </div>
          </div>
          <div style="margin-top:24px;display:grid;grid-template-columns:repeat(3,1fr);gap:22px;">
            ${cards.map((c, idx) => `
              <div style="padding:24px;border-radius:18px;border:1.5px solid ${idx === 0 ? "#E5E7EB" : "#F3F4F6"};background:${idx === 0 ? "#FAFAFA" : "#FFFFFF"};display:flex;flex-direction:column;gap:14px;">
                <div style="display:flex;align-items:center;justify-content:space-between;">
                  <div style="display:flex;align-items:center;gap:16px;">
                    <div style="width:62px;height:62px;border-radius:16px;background:${c.bg};color:${c.fg};display:flex;align-items:center;justify-content:center;font-size:32px;font-weight:950;">${esc(c.badge)}</div>
                    <div>
                      <div style="font-size:24px;font-weight:900;color:#111827;">${esc(c.title)}</div>
                      <div style="font-size:17px;color:#6B7280;margin-top:4px;">${esc(c.desc)}</div>
                    </div>
                  </div>
                  <span style="font-size:28px;color:#9CA3AF;">＋</span>
                </div>
                <div style="font-size:17px;color:#9CA3AF;font-weight:600;">${esc(c.stat)}</div>
              </div>`).join("")}
          </div>
          ${showModal ? `
          <div style="position:absolute;inset:0;background:rgba(15,16,18,0.42);display:flex;align-items:center;justify-content:center;">
            <div style="width:1040px;background:#FFFFFF;border-radius:26px;padding:44px 48px;box-shadow:0 32px 80px rgba(0,0,0,0.38);">
              ${installed ? `<div style="margin-bottom:20px;padding:12px 22px;border-radius:12px;background:#F0FDF4;border:1px solid #BBF7D0;color:#166534;font-size:22px;font-weight:800;">✓ 「${esc(d.modalTitle || "WorkBuddy 视频剪辑")}」技能已安装，去试试</div>` : ""}
              <div style="display:flex;align-items:center;gap:28px;">
                <div style="width:104px;height:104px;border-radius:22px;background:#FEF3C7;color:#D97706;display:flex;align-items:center;justify-content:center;font-size:54px;font-weight:950;">${esc(d.modalBadge || "W")}</div>
                <div style="flex:1;">
                  <div style="font-size:36px;font-weight:950;color:#111827;">${esc(d.modalTitle || "WorkBuddy 视频剪辑")}</div>
                  <div style="margin-top:18px;display:flex;gap:16px;">
                    <span style="padding:12px 34px;border-radius:12px;background:#111827;color:#FFFFFF;font-size:24px;font-weight:800;">${installed ? "去试试" : "安装"}</span>
                    <span style="padding:12px 30px;border-radius:12px;border:1.5px solid #D1D5DB;color:#111827;font-size:24px;font-weight:700;">分享</span>
                  </div>
                </div>
              </div>
              <div style="margin-top:26px;font-size:22px;color:#4B5563;line-height:1.6;">${esc(d.modalDesc || "用自然语言完成口播素材导入、自动去口误与重复、配字幕、生成重点视觉卡片及成片导出。")}</div>
            </div>
          </div>` : ""}
        </div>`;
    }

    // Default main workspace UI
    const menuItems = [
      { icon: "⊕", label: "新建任务" },
      { icon: "🤖", label: "助理", badge: "BETA" },
      { icon: "❖", label: "专家·技能·连接器", active: true },
      { icon: "⏱", label: "定时任务" },
      { icon: "📚", label: "资料库" }
    ];
    return `
      <div style="width:100%;height:100%;background:#FFFFFF;color:#111827;display:flex;font-family:NotoSansSC,Microsoft YaHei,sans-serif;">
        <div style="width:360px;background:#F9FAFB;border-right:1px solid #E5E7EB;padding:30px 24px;display:flex;flex-direction:column;gap:10px;">
          <div style="font-size:28px;font-weight:950;margin-bottom:18px;padding-left:10px;">${esc(appName)}</div>
          ${menuItems.map(m => `
            <div style="padding:14px 18px;border-radius:12px;background:${m.active ? "#EFEFF2" : "transparent"};font-size:24px;font-weight:${m.active ? 900 : 700};color:#111827;display:flex;align-items:center;gap:14px;">
              <span>${m.icon}</span><span>${m.label}</span>
              ${m.badge ? `<span style="font-size:13px;padding:2px 8px;border-radius:6px;background:#E5E7EB;color:#4B5563;">${m.badge}</span>` : ""}
            </div>`).join("")}
        </div>
        <div style="flex:1;padding:64px 56px;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:38px;">
          <div style="font-size:58px;font-weight:950;letter-spacing:-1px;">${esc(d.heroText || `${appName}，我帮你`)}</div>
          <div style="display:flex;gap:14px;flex-wrap:wrap;justify-content:center;">
            ${["创作文档", "分析数据", "代码开发", "设计创意", "生图生视频", "制作PPT"].map(t => `<span style="padding:10px 20px;border-radius:12px;border:1px solid #E5E7EB;font-size:21px;font-weight:700;color:#374151;">${t}</span>`).join("")}
          </div>
          <div style="width:88%;height:150px;border-radius:20px;border:1.5px solid #E5E7EB;padding:24px 28px;color:#9CA3AF;font-size:24px;display:flex;flex-direction:column;justify-content:space-between;">
            <span>今天帮你做点什么？@ 添加上下文，/调用技能与指令</span>
            <div style="display:flex;justify-content:space-between;align-items:center;"><span>＋</span><span style="width:40px;height:40px;border-radius:50%;background:#111827;color:#FFF;display:inline-flex;align-items:center;justify-content:center;">▲</span></div>
          </div>
        </div>
      </div>`;
  }

  function renderTutorialShot(shot, u, localT, ctx) {
    const S = getSpring();
    const R = getRough();
    const id = shot.shot;
    const d = shot.data || {};
    const dur = Math.max(0.1, (shot.end - shot.start));
    const exit = u > 0.90 ? 1 - S.easeOutCubic((u - 0.90) / 0.10) : 1;

    // =========================================================================
    // KD-31: Sandwich Giant Split Words + Tilted NLE Video Timeline & Red Playhead
    // =========================================================================
    if (id === "KD-31") {
      const spIn = S.springPreset(localT, "punchy");
      const barIn = S.springPreset(Math.max(0, localT - 0.06), "snappy");
      const playX = S.lerp(18, 86, S.easeInOutCubic(S.clamp(u)));
      const tilt = Number(d.tiltDeg ?? -3.2);
      const clips = d.clips || [
        { tag: "SKILL", title: "WorkBuddy 视频剪辑", sub: "4.97万人安装" },
        { tag: "AVATAR", title: "口播精剪 · 01", sub: "自动去口误" },
        { tag: "CARD", title: "重点卡片生成", sub: "动态图形" },
        { tag: "EXPORT", title: "1080P 一键成片", sub: "60fps 直出" }
      ];
      // Top ruler ticks
      const ticks = Array.from({ length: 46 }, (_, i) => {
        const tall = i % 5 === 0;
        return `<div style="width:2.5px;height:${tall ? 22 : 12}px;background:rgba(255,255,255,${tall ? 0.78 : 0.4});border-radius:2px;"></div>`;
      }).join("");
      // Bottom dense audio waveform bars (reactive to curRms + deterministic harmonic)
      const waveBars = Array.from({ length: 84 }, (_, i) => {
        const amp = 0.25 + 0.75 * Math.abs(Math.sin(i * 0.62 + localT * 4.5) * Math.cos(i * 0.23));
        const h = Math.round(10 + 44 * amp * (0.6 + 0.55 * (ctx.curRms || 0.5)));
        return `<div style="width:8px;height:${h}px;background:rgba(255,255,255,0.82);border-radius:3px;"></div>`;
      }).join("");

      const sb = document.getElementById("sandwich-back");
      sb.innerHTML = `
        <div style="position:absolute;inset:0;pointer-events:none;opacity:${exit};">
          <div style="position:absolute;top:11%;left:5.5%;right:5.5%;display:flex;justify-content:space-between;align-items:center;transform:rotate(${tilt}deg) scale(${S.lerp(0.88, 1, S.clamp(spIn, 0, 1.08)).toFixed(4)});">
            <div style="font-size:190px;font-weight:950;color:#FFFFFF;letter-spacing:-5px;line-height:0.95;text-shadow:0 18px 42px rgba(0,0,0,0.65);">${esc(d.leftWord || "Work")}</div>
            <div style="font-size:190px;font-weight:950;color:#FFFFFF;letter-spacing:-5px;line-height:0.95;text-shadow:0 18px 42px rgba(0,0,0,0.65);">${esc(d.rightWord || "Buddy")}</div>
          </div>

          <div style="position:absolute;left:-4%;right:-4%;top:51%;height:278px;transform:rotate(${tilt}deg) translateY(${S.lerp(42, 0, S.clamp(barIn, 0, 1.05)).toFixed(1)}px);background:rgba(14,15,20,0.88);border-top:2px solid rgba(255,255,255,0.34);border-bottom:2px solid rgba(255,255,255,0.28);box-shadow:0 24px 64px rgba(0,0,0,0.62);display:flex;flex-direction:column;justify-content:space-between;padding:10px 24px 14px;">
            <div style="display:flex;justify-content:space-between;align-items:flex-end;height:22px;">${ticks}</div>
            <div style="display:grid;grid-template-columns:repeat(${clips.length},1fr);gap:24px;height:164px;padding:4px 12px;">
              ${clips.map((c, idx) => `
                <div style="border-radius:16px;overflow:hidden;border:3px solid rgba(255,255,255,0.88);background:${c.image ? "#0F172A" : "linear-gradient(135deg,#FFFFFF 0%,#F1F5F9 100%)"};color:#111827;position:relative;box-shadow:0 10px 26px rgba(0,0,0,0.45);display:flex;flex-direction:column;justify-content:center;padding:18px 22px;">
                  ${c.image ? `<img src="${esc(c.image)}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;" />` : `
                    <div style="font-size:16px;font-weight:900;color:#EF4444;letter-spacing:1.2px;">${esc(c.tag || "CLIP 0" + (idx + 1))}</div>
                    <div style="font-size:28px;font-weight:950;margin-top:6px;">${esc(c.title)}</div>
                    <div style="font-size:18px;color:#64748B;margin-top:6px;font-weight:700;">${esc(c.sub || "")}</div>`}
                </div>`).join("")}
            </div>
            <div style="display:flex;align-items:center;justify-content:space-between;height:52px;padding:0 6px;">${waveBars}</div>
            <div style="position:absolute;top:-22px;bottom:-18px;left:${playX.toFixed(2)}%;width:4px;background:#EF4444;box-shadow:0 0 18px rgba(239,68,68,0.9);">
              <div style="position:absolute;top:-10px;left:-10px;width:24px;height:24px;border-radius:6px 6px 50% 50%;background:#EF4444;border:2px solid #FFFFFF;"></div>
            </div>
          </div>
        </div>`;
      return "";
    }

    // =========================================================================
    // KD-32: 60-Tick Stopwatch Dial Counter + 3 Stepped Cards + Zoom-Through
    // =========================================================================
    if (id === "KD-32") {
      const dialIn = S.springPreset(localT, "punchy");
      const arcP = S.easeOutCubic(S.clamp(localT / Math.max(0.5, dur * 0.65)));
      const sweepDeg = S.lerp(45, 295, arcP);
      const R_OUT = 212, CX = 345, CY = 440;
      const ticksSvg = Array.from({ length: 60 }, (_, i) => {
        const ang = (i / 60) * Math.PI * 2 - Math.PI / 2;
        const major = i % 5 === 0;
        const r0 = major ? R_OUT - 28 : R_OUT - 16;
        const r1 = R_OUT - 4;
        const x1 = CX + Math.cos(ang) * r0, y1 = CY + Math.sin(ang) * r0;
        const x2 = CX + Math.cos(ang) * r1, y2 = CY + Math.sin(ang) * r1;
        return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="rgba(255,255,255,${major ? 0.92 : 0.45})" stroke-width="${major ? 4.5 : 2.5}" stroke-linecap="round" />`;
      }).join("");
      const circ = 2 * Math.PI * R_OUT;
      const dotAng = (sweepDeg - 90) * Math.PI / 180;
      const dotX = CX + Math.cos(dotAng) * R_OUT;
      const dotY = CY + Math.sin(dotAng) * R_OUT;

      const rightAt = Number(d.rightAt ?? 0.35);
      const fanAt = Number(d.fanAt ?? 0.55);
      const rightP = S.clamp(S.springPreset(Math.max(0, localT - rightAt), "punchy"), 0, 1.08);
      const ulP = S.clamp((localT - rightAt - 0.14) / 0.34);
      const fanP = S.clamp(S.springPreset(Math.max(0, localT - fanAt), "snappy"), 0, 1.06);

      // Optional zoom-through card 03 transition at the end
      const zoomThrough = d.zoomThrough !== false;
      const ztP = zoomThrough ? S.easeInOutCubic(S.clamp((u - 0.80) / 0.20)) : 0;
      const ztScale = S.logZoom(1.0, 2.35, ztP);
      const ztTx = S.lerp(0, -480, ztP);
      const ztTy = S.lerp(0, -140, ztP);

      const cards = d.cards || [
        { no: "01", title: "口播智能精剪", bg: "#18181B", fg: "#FFFFFF" },
        { no: "02", title: "WorkBuddy 视频剪辑", bg: "#FFFFFF", fg: "#111827", badge: "W" },
        { no: "03", title: "动态图形与字卡制作", bg: "#1E1F26", fg: "#FFFFFF", accent: "#A855F7" }
      ];
      const positions = [
        { x: S.lerp(1330, 1210, fanP), y: S.lerp(560, 520, fanP), r: S.lerp(0, -4, fanP), w: 280, h: 175 },
        { x: S.lerp(1355, 1345, fanP), y: S.lerp(575, 485, fanP), r: S.lerp(0, -2, fanP), w: 350, h: 220 },
        { x: S.lerp(1380, 1465, fanP), y: S.lerp(590, 535, fanP), r: S.lerp(0, 2.5, fanP), w: 375, h: 230 }
      ];

      return `
        <div style="position:absolute;inset:0;transform:translate(${ztTx.toFixed(1)}px,${ztTy.toFixed(1)}px) scale(${ztScale.toFixed(4)});transform-origin:50% 50%;opacity:${(1 - ztP * 0.35).toFixed(3)};">
          <svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;">
            <g transform="translate(${CX},${CY}) scale(${S.lerp(0.65, 1, S.clamp(dialIn, 0, 1.06)).toFixed(4)}) translate(${-CX},${-CY})">
              <circle cx="${CX}" cy="${CY}" r="${R_OUT}" fill="rgba(15,16,20,0.42)" stroke="rgba(255,255,255,0.28)" stroke-width="5" />
              ${ticksSvg}
              <circle cx="${CX}" cy="${CY}" r="${R_OUT}" fill="none" stroke="#EF4444" stroke-width="8" stroke-linecap="round"
                      stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${(circ * (1 - sweepDeg / 360)).toFixed(1)}"
                      transform="rotate(-90 ${CX} ${CY})" />
              <circle cx="${dotX.toFixed(1)}" cy="${dotY.toFixed(1)}" r="15" fill="#EF4444" stroke="#FFFFFF" stroke-width="4" />
              <text x="${CX - 48}" y="${CY + 44}" fill="#FFFFFF" font-size="148" font-weight="950" text-anchor="middle" font-family="NotoSansSC,Arial Black,sans-serif">${esc(d.leftValue || "5")}</text>
              <text x="${CX + 62}" y="${CY + 34}" fill="#FFFFFF" font-size="52" font-weight="900" text-anchor="middle" font-family="NotoSansSC,Microsoft YaHei,sans-serif">${esc(d.leftUnit || "分钟")}</text>
            </g>
            ${ulP > 0.01 ? R.svgRoughUnderline(1335, 368, 1795, 344, ulP, { color: "#EF4444", strokeWidth: 9.5, seed: 321 }) : ""}
          </svg>

          ${localT >= rightAt ? `
          <div style="position:absolute;top:220px;right:120px;transform:rotate(-3.5deg) scale(${S.lerp(0.75, 1, rightP).toFixed(4)});opacity:${S.clamp(rightP).toFixed(3)};display:flex;align-items:baseline;gap:10px;text-shadow:0 12px 30px rgba(0,0,0,0.68);">
            <span style="font-size:132px;font-weight:950;color:#FFFFFF;line-height:1;">${esc(d.rightValue || "3")}</span>
            <span style="font-size:64px;font-weight:950;color:#FFFFFF;">${esc(d.rightUnit || "条视频")}</span>
          </div>` : ""}

          ${cards.slice(0, 3).map((c, idx) => {
            const p = positions[idx];
            return `
              <div style="position:absolute;left:${p.x.toFixed(1)}px;top:${p.y.toFixed(1)}px;width:${p.w}px;height:${p.h}px;transform:rotate(${p.r.toFixed(2)}deg);border-radius:20px;background:${c.bg};color:${c.fg};border:3px solid rgba(255,255,255,0.92);box-shadow:0 24px 54px rgba(0,0,0,0.58);padding:20px 22px;display:flex;flex-direction:column;justify-content:space-between;overflow:hidden;">
                ${c.image ? `<img src="${esc(c.image)}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;" />` : ""}
                <div style="position:relative;z-index:2;display:flex;justify-content:space-between;align-items:center;">
                  <span style="padding:4px 12px;border-radius:8px;background:#111827;color:#FFFFFF;font-size:22px;font-weight:950;font-family:monospace;">${esc(c.no || "0" + (idx + 1))}</span>
                  ${c.badge ? `<span style="width:42px;height:42px;border-radius:10px;background:#FEF3C7;color:#D97706;display:inline-flex;align-items:center;justify-content:center;font-size:24px;font-weight:950;">${esc(c.badge)}</span>` : ""}
                </div>
                <div style="position:relative;z-index:2;font-size:26px;font-weight:900;line-height:1.25;text-shadow:${c.image ? "0 3px 12px rgba(0,0,0,0.85)" : "none"};">${esc(c.title)}</div>
              </div>`;
          }).join("")}
        </div>`;
    }

    // =========================================================================
    // KD-33: 3D Tilted Dark Card Grid Spotlight Carousel + Rough Circle + Modal Morph
    // =========================================================================
    if (id === "KD-33") {
      const cards = d.cards || [
        { badge: "W", bg: "#FEF3C7", fg: "#D97706", title: "WorkBuddy 视频剪辑", desc: "让 AI 连接剪辑引擎自动出片", stat: "4.26 万次使用 · 4.97 万人安装" },
        { badge: "口", bg: "#FFEDD5", fg: "#EA580C", title: "口播访谈剪辑", desc: "自动删口误、去重复、加字幕", stat: "5,064 次使用 · 14 人安装" },
        { badge: "动", bg: "#F3E8FF", fg: "#9333EA", title: "动态图形与字卡", desc: "按语义自动生成重点动效卡", stat: "4,610 次使用 · 2 人安装" }
      ];
      const slideT = new S.Track(2)
        .to(dur * 0.16, 1, "snappy")
        .to(dur * 0.36, 0, "snappy");
      const curIdx = slideT.at(localT);
      const circleAt = dur * 0.50;
      const clickAt = dur * 0.66;
      const modalAt = dur * 0.72;
      const ul1P = S.clamp((localT - dur * 0.08) / 0.38);
      const circleP = S.clamp((localT - circleAt) / 0.42);
      const swapTitle = localT >= dur * 0.56;
      const sparksP = swapTitle ? S.clamp((localT - dur * 0.56) / 0.32) : 0;
      const modalP = localT >= modalAt ? S.clamp(S.springPreset(localT - modalAt, "snappy"), 0, 1.04) : 0;
      const modalUlP = localT >= modalAt + 0.20 ? S.clamp((localT - modalAt - 0.20) / 0.40) : 0;

      // Cursor flies in and clicks card
      const curX = new S.Track(1580).to(dur * 0.30, 1340, "camera").to(circleAt, 1080, "snappy").to(clickAt, 995, "snappy").at(localT);
      const curY = new S.Track(860).to(dur * 0.30, 720, "camera").to(circleAt, 560, "snappy").to(clickAt, 540, "snappy").at(localT);
      const clickRipP = localT >= clickAt ? S.clamp((localT - clickAt) / 0.38) : 0;

      const cardW = 720, gap = 70;
      const trackX = 960 - cardW / 2 - curIdx * (cardW + gap);

      const overlaySvg =
        (!swapTitle && ul1P > 0.01 ? R.svgRoughUnderline(660, 294, 1210, 260, ul1P, { color: "#EF4444", strokeWidth: 10, seed: 331 }) : "") +
        (swapTitle && sparksP > 0.01 ? R.svgAccentSparks(1215, 215, sparksP, { color: "#EF4444", scale: 1.35 }) : "") +
        (modalP < 0.25 && circleP > 0.01 ? R.svgRoughCircle(714, 535, 92, 92, circleP, { color: "#EF4444", strokeWidth: 7.5, seed: 332 }) : "") +
        (modalP > 0.4 && modalUlP > 0.01 ? R.svgRoughUnderline(548, 594, 1058, 566, modalUlP, { color: "#EF4444", strokeWidth: 8, seed: 333 }) : "") +
        (clickRipP > 0.01 ? R.svgClickRipple(curX, curY, clickRipP, { color: "#EF4444", maxRadius: 60 }) : "") +
        (localT > dur * 0.22 ? cursorSvg(curX, curY, localT >= clickAt && localT < clickAt + 0.14, 1.35) : "");

      return `
        <div style="position:absolute;inset:0;background:radial-gradient(ellipse at 50% 48%,#1B1E28 0%,#08090C 78%);overflow:hidden;opacity:${exit};">
          <div style="position:absolute;top:152px;left:0;right:0;text-align:center;transform:rotate(-3deg);z-index:12;">
            <div style="font-size:104px;font-weight:950;color:#FFFFFF;letter-spacing:-1px;text-shadow:0 14px 36px rgba(0,0,0,0.72);">
              ${esc(swapTitle ? (d.titleAfter || "跟着我点") : (d.titleBefore || "哪个技能？"))}
            </div>
          </div>

          <div style="position:absolute;inset:0;transform:rotate(-3.2deg);display:flex;align-items:center;">
            ${modalP < 0.85 ? `
            <div style="display:flex;gap:${gap}px;transform:translateX(${trackX.toFixed(1)}px);opacity:${(1 - modalP).toFixed(3)};">
              ${cards.map((c, idx) => {
                const dist = Math.abs(idx - curIdx);
                const focused = dist < 0.45;
                return `
                  <div style="flex:0 0 ${cardW}px;height:320px;border-radius:30px;padding:42px 46px;background:${focused ? "#FFFFFF" : "rgba(255,255,255,0.08)"};color:${focused ? "#111827" : "rgba(255,255,255,0.28)"};border:2px solid ${focused ? "rgba(255,255,255,0.9)" : "rgba(255,255,255,0.08)"};box-shadow:${focused ? "0 34px 86px rgba(0,0,0,0.65)" : "none"};transform:scale(${focused ? 1.04 : 0.92});display:flex;flex-direction:column;justify-content:space-between;">
                    <div style="display:flex;align-items:center;justify-content:space-between;">
                      <div style="display:flex;align-items:center;gap:26px;min-width:0;">
                        <div style="flex:0 0 112px;height:112px;border-radius:26px;background:${focused ? c.bg : "rgba(255,255,255,0.1)"};color:${focused ? c.fg : "rgba(255,255,255,0.3)"};display:flex;align-items:center;justify-content:center;font-size:58px;font-weight:950;">${esc(c.badge)}</div>
                        <div style="min-width:0;">
                          <div style="font-size:38px;font-weight:950;white-space:nowrap;">${esc(c.title)}</div>
                          <div style="font-size:24px;color:${focused ? "#6B7280" : "rgba(255,255,255,0.22)"};margin-top:10px;white-space:nowrap;">${esc(c.desc)}</div>
                        </div>
                      </div>
                      <span style="font-size:44px;color:#9CA3AF;flex-shrink:0;">＋</span>
                    </div>
                    <div style="font-size:25px;color:${focused ? "#6B7280" : "rgba(255,255,255,0.2)"};font-weight:700;">${esc(c.stat)}</div>
                  </div>`;
              }).join("")}
            </div>` : ""}

            ${modalP > 0.05 ? `
            <div style="position:absolute;left:50%;top:54%;transform:translate(-50%,-50%) scale(${S.lerp(0.72, 1.0, modalP).toFixed(4)});opacity:${S.clamp(modalP * 1.2).toFixed(3)};width:1280px;border-radius:34px;background:#FFFFFF;color:#111827;padding:54px 60px;box-shadow:0 40px 100px rgba(0,0,0,0.72);">
              <div style="display:flex;align-items:center;gap:34px;">
                <div style="width:136px;height:136px;border-radius:30px;background:#FEF3C7;color:#D97706;display:flex;align-items:center;justify-content:center;font-size:74px;font-weight:950;">${esc(cards[0].badge || "W")}</div>
                <div style="flex:1;">
                  <div style="font-size:48px;font-weight:950;">${esc(d.modalTitle || cards[0].title)}</div>
                  <div style="margin-top:24px;display:flex;gap:18px;">
                    <span style="padding:14px 44px;border-radius:14px;background:#111827;color:#FFFFFF;font-size:28px;font-weight:900;">${esc(d.primaryBtn || "安装")}</span>
                    <span style="padding:14px 40px;border-radius:14px;border:2px solid #D1D5DB;color:#111827;font-size:28px;font-weight:800;">${esc(d.secondaryBtn || "分享")}</span>
                  </div>
                </div>
              </div>
            </div>` : ""}
          </div>
          <svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:22;">${overlaySvg}</svg>
        </div>`;
    }

    // =========================================================================
    // KD-34: Talking-Head Floating Kinetic Callout & Sticker Stack
    // =========================================================================
    if (id === "KD-34") {
      const layout = d.layout || "download-stack"; // download-stack | question-sticker | punch-star | ip-signoff
      const side = d.side || (layout === "question-sticker" ? "right" : "left");
      const p1 = S.clamp(S.springPreset(localT, "punchy"), 0, 1.08);
      const p2 = S.clamp(S.springPreset(Math.max(0, localT - 0.24), "punchy"), 0, 1.08);
      const p3 = S.clamp(S.springPreset(Math.max(0, localT - 0.50), "snappy"), 0, 1.06);
      const ulP = S.clamp((localT - 0.34) / 0.36);
      const posCss = side === "right" ? "right:96px;align-items:flex-end;text-align:right;" : "left:96px;align-items:flex-start;text-align:left;";

      if (layout === "question-sticker") {
        const swapAt = Number(d.swapAt ?? (dur * 0.52));
        const inSecond = localT >= swapAt && d.stickerText;
        const ps = inSecond ? S.clamp(S.springPreset(localT - swapAt, "punchy"), 0, 1.08) : 0;
        const ulS = inSecond ? S.clamp((localT - swapAt - 0.12) / 0.28) : ulP;
        const ux1 = side === "right" ? 1365 : 110;
        const ux2 = side === "right" ? 1805 : 540;
        return `
          <div style="position:absolute;inset:0;pointer-events:none;opacity:${exit};">
            <div style="position:absolute;top:210px;${posCss}display:flex;flex-direction:column;gap:14px;transform:rotate(-3.5deg);">
              ${!inSecond ? `
                <div style="font-size:66px;font-weight:950;color:#FFFFFF;opacity:${S.clamp(p1).toFixed(3)};transform:scale(${S.lerp(0.76, 1, p1).toFixed(4)});text-shadow:0 10px 28px rgba(0,0,0,0.72);">${esc(d.line1 || "平时你怎么跟")}</div>
                <div style="font-size:84px;font-weight:950;color:#FFFFFF;opacity:${S.clamp(p2).toFixed(3)};transform:scale(${S.lerp(0.76, 1, p2).toFixed(4)});text-shadow:0 10px 28px rgba(0,0,0,0.72);">${esc(d.line2 || "剪辑师说？")}</div>
              ` : `
                <div style="padding:20px 38px;border-radius:18px;background:#FFFFFF;color:#111827;font-size:76px;font-weight:950;box-shadow:0 20px 50px rgba(0,0,0,0.45);transform:scale(${S.lerp(0.72, 1, ps).toFixed(4)});">
                  ${esc(d.stickerText)}
                </div>`}
            </div>
            <svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;">
              ${!inSecond && ulS > 0.01 ? R.svgRoughUnderline(ux1, 418, ux2, 392, ulS, { color: "#EF4444", strokeWidth: 9, seed: 341 }) : ""}
              ${inSecond && ulS > 0.01 ? R.svgRoughUnderline(ux2 - 125, 326, ux2 - 30, 318, ulS, { color: "#EF4444", strokeWidth: 7.5, seed: 342 }) : ""}
            </svg>
          </div>`;
      }

      if (layout === "punch-star") {
        const stP = S.clamp((localT - 0.36) / 0.30);
        return `
          <div style="position:absolute;inset:0;pointer-events:none;opacity:${exit};">
            <div style="position:absolute;top:170px;${posCss}display:flex;flex-direction:column;gap:8px;transform:rotate(-3.5deg);">
              <div style="font-size:74px;font-weight:950;color:#FFFFFF;opacity:${S.clamp(p1).toFixed(3)};transform:scale(${S.lerp(0.75, 1, p1).toFixed(4)});text-shadow:0 12px 30px rgba(0,0,0,0.72);">${esc(d.line1 || "第一条")}</div>
              <div style="font-size:84px;font-weight:950;color:#FFFFFF;opacity:${S.clamp(p2).toFixed(3)};transform:scale(${S.lerp(0.75, 1, p2).toFixed(4)});text-shadow:0 12px 30px rgba(0,0,0,0.72);">${esc(d.line2 || "剪满意了")}</div>
            </div>
            <svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;">
              ${ulP > 0.01 ? R.svgRoughUnderline(105, 386, 470, 360, ulP, { color: "#EF4444", strokeWidth: 9.5, seed: 343 }) : ""}
              ${stP > 0.01 ? R.svgCrossStar(522, 294, 28, stP, { color: "#EF4444" }) : ""}
            </svg>
          </div>`;
      }

      if (layout === "ip-signoff") {
        return `
          <div style="position:absolute;inset:0;pointer-events:none;opacity:${exit};">
            <div style="position:absolute;top:175px;${posCss}display:flex;flex-direction:column;gap:24px;transform:rotate(-3.8deg);">
              <div style="padding:14px 36px;border-radius:16px;background:#FFFFFF;color:#111827;font-size:66px;font-weight:950;box-shadow:0 20px 48px rgba(0,0,0,0.48);opacity:${S.clamp(p1).toFixed(3)};transform:scale(${S.lerp(0.75, 1, p1).toFixed(4)});">
                ${esc(d.badgePrefix || "我是")} <span style="border-bottom:6px solid #EF4444;padding-bottom:2px;">${esc(d.ipName || "康少")}</span>
              </div>
              <div style="font-size:74px;font-weight:950;color:#FFFFFF;line-height:1.18;opacity:${S.clamp(p2).toFixed(3)};transform:translateY(${S.lerp(24, 0, S.clamp(p2)).toFixed(1)}px);text-shadow:0 12px 30px rgba(0,0,0,0.75);">
                <div>${esc(d.slogan1 || "学习 AI")}</div>
                <div>${esc(d.slogan2 || "不费力")}</div>
              </div>
            </div>
            <svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;">
              ${ulP > 0.01 ? R.svgRoughUnderline(105, 512, 365, 492, ulP, { color: "#EF4444", strokeWidth: 9, seed: 344 }) : ""}
            </svg>
          </div>`;
      }

      // Default: download-stack (white icon pill + bold staggered title + rough red underline + dark URL pill)
      return `
        <div style="position:absolute;inset:0;pointer-events:none;opacity:${exit};">
          <div style="position:absolute;top:145px;${posCss}display:flex;flex-direction:column;gap:26px;transform:rotate(-4deg);">
            <div style="display:inline-flex;align-items:center;gap:18px;padding:18px 34px;border-radius:20px;background:#FFFFFF;color:#111827;box-shadow:0 22px 54px rgba(0,0,0,0.48);opacity:${S.clamp(p1).toFixed(3)};transform:scale(${S.lerp(0.72, 1, p1).toFixed(4)});">
              ${d.icon ? `<img src="${esc(d.icon)}" style="width:48px;height:48px;object-fit:contain;" />` : `<span style="width:46px;height:46px;border-radius:10px;border:3px solid #111827;display:inline-flex;align-items:center;justify-content:center;font-size:26px;font-weight:950;">↓</span>`}
              <span style="font-size:64px;font-weight:950;letter-spacing:-1px;">${esc(d.appName || "ChatCut")}</span>
            </div>
            <div style="font-size:88px;font-weight:950;color:#FFFFFF;line-height:1.05;text-shadow:0 12px 32px rgba(0,0,0,0.75);opacity:${S.clamp(p2).toFixed(3)};transform:translateY(${S.lerp(28, 0, S.clamp(p2)).toFixed(1)}px);">
              ${esc(d.headline || "桌面版")}
            </div>
            ${d.url ? `
            <div style="display:inline-flex;align-items:center;gap:14px;padding:14px 28px;border-radius:16px;background:rgba(15,16,20,0.84);border:1.5px solid rgba(255,255,255,0.22);color:#FFFFFF;font-size:36px;font-weight:800;font-family:monospace;opacity:${S.clamp(p3).toFixed(3)};transform:translateY(${S.lerp(24, 0, S.clamp(p3)).toFixed(1)}px);">
              ${SVG_ICONS.globe}<span>${esc(d.url)}</span>
            </div>` : ""}
          </div>
          <svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;">
            ${ulP > 0.01 ? R.svgRoughUnderline(105, 428, 430, 400, ulP, { color: "#EF4444", strokeWidth: 9.5, seed: 345 }) : ""}
          </svg>
        </div>`;
    }

    // =========================================================================
    // KD-35: Screen-Studio Tutorial Macro Stage (Watermark + Multi-Stop Log-Zoom + Rough Annotations + Drag File)
    // =========================================================================
    if (id === "KD-35") {
      // Normalize stops: support OpenScreen-style (focusX, focusY in [0..1]) auto-clamped to viewport edges!
      const rawStops = d.stops || [{ at: 0, scale: 1.0, tx: 0, ty: 0 }];
      const W_BOX = 1732, H_BOX = 734;
      const stops = rawStops.map(st => {
        const sc = Math.max(1.0, Number(st.scale ?? 1.0));
        let tx = st.tx, ty = st.ty;
        if (st.focusX != null) {
          const maxTx = W_BOX * (sc - 1) * 0.5;
          tx = S.clamp((0.5 - Number(st.focusX)) * W_BOX * sc, -maxTx, maxTx);
        }
        if (st.focusY != null) {
          const maxTy = H_BOX * (sc - 1) * 0.5;
          ty = S.clamp((0.5 - Number(st.focusY)) * H_BOX * sc, -maxTy, maxTy);
        }
        return Object.assign({}, st, { scale: sc, tx: Number(tx ?? 0), ty: Number(ty ?? 0) });
      });
      const cam = S.solveCameraStops(stops, localT, "camera");
      const curStop = stops[cam.activeIndex] || stops[0];

      // Determine active media source: real screen frame > stop.image > d.image > built-in SaaS UI
      const imgSrc = curStop.image || d.image || ctx.screenFrame || "";
      const uiCfg = Object.assign({}, d, curStop.ui || {});
      const innerHtml = imgSrc
        ? `<img src="${esc(imgSrc)}" style="width:100%;height:100%;object-fit:cover;display:block;" />`
        : buildDefaultSaasUi(uiCfg, localT);

      // Build annotations inside the zoomed UI coordinate space (1680x760 viewport)
      let uiAnnoSvg = "";
      for (const c of (d.circles || [])) {
        if (localT >= c.at && (c.end == null || localT <= c.end)) {
          const p = S.clamp((localT - c.at) / Number(c.dur ?? 0.42));
          uiAnnoSvg += R.svgRoughCircle(c.cx, c.cy, c.rx, c.ry, p, { color: c.color || "#EF4444", strokeWidth: c.strokeWidth || 6.5, seed: c.seed });
        }
      }
      for (const ul of (d.underlines || [])) {
        if (localT >= ul.at && (ul.end == null || localT <= ul.end)) {
          const p = S.clamp((localT - ul.at) / Number(ul.dur ?? 0.38));
          uiAnnoSvg += R.svgRoughUnderline(ul.x1, ul.y1, ul.x2, ul.y2, p, { color: ul.color || "#EF4444", strokeWidth: ul.strokeWidth || 7.5, seed: ul.seed });
        }
      }
      for (const cl of (d.clicks || [])) {
        if (localT >= cl.at && localT <= cl.at + 0.45) {
          uiAnnoSvg += R.svgClickRipple(cl.x, cl.y, (localT - cl.at) / 0.45, { color: cl.color || "#EF4444", maxRadius: cl.radius || 54 });
        }
      }

      // Stage-space cursor & optional drag-and-drop file card
      let stageOverlaySvg = "";
      let dragCardHtml = "";
      if (Array.isArray(d.cursorPath) && d.cursorPath.length) {
        const c0 = d.cursorPath[0];
        const tx = new S.Track(c0.x), ty = new S.Track(c0.y);
        let pressed = false;
        for (let i = 1; i < d.cursorPath.length; i++) {
          const pt = d.cursorPath[i];
          tx.to(pt.at, pt.x, pt.spring || "camera");
          ty.to(pt.at, pt.y, pt.spring || "camera");
        }
        for (const cl of (d.clicks || [])) {
          if (localT >= cl.at && localT < cl.at + 0.14) pressed = true;
        }
        stageOverlaySvg += cursorSvg(tx.at(localT), ty.at(localT), pressed, 1.35);
      }
      if (d.dragFile && localT >= d.dragFile.startAt && localT < d.dragFile.landAt) {
        const df = d.dragFile;
        const fp = S.easeInOutCubic(S.clamp((localT - df.startAt) / Math.max(0.15, df.landAt - df.startAt)));
        const fx = S.lerp(df.fromX ?? 1420, df.toX ?? 690, fp);
        const fy = S.lerp(df.fromY ?? 370, df.toY ?? 620, fp) - Math.sin(fp * Math.PI) * 55;
        const rot = S.lerp(8, -4, fp);
        const thumb = df.thumbImg || ctx.avatarFrame || "";
        dragCardHtml = `
          <div style="position:absolute;left:${fx.toFixed(1)}px;top:${fy.toFixed(1)}px;width:236px;padding:10px;border-radius:16px;background:#FFFFFF;color:#111827;box-shadow:0 26px 60px rgba(0,0,0,0.48);transform:translate(-50%,-50%) rotate(${rot.toFixed(1)}deg);z-index:22;">
            <div style="width:100%;height:124px;border-radius:10px;overflow:hidden;background:#0F172A;position:relative;display:flex;align-items:center;justify-content:center;">
              ${thumb ? `<img src="${esc(thumb)}" style="width:100%;height:100%;object-fit:cover;" />` : ""}
              <span style="position:absolute;width:36px;height:36px;border-radius:50%;background:rgba(255,255,255,0.92);color:#111827;display:flex;align-items:center;justify-content:center;font-size:16px;">▶</span>
            </div>
            <div style="margin-top:8px;text-align:center;font-size:20px;font-weight:800;font-family:monospace;">${esc(df.label || "原视频.mp4")}</div>
          </div>`;
      }

      const bodyHtml = `
        <div style="position:absolute;left:94px;top:248px;width:1732px;height:734px;border-radius:28px;overflow:hidden;background:#FFFFFF;border:2px solid rgba(255,255,255,0.28);box-shadow:0 36px 90px rgba(0,0,0,0.68);">
          <div style="width:100%;height:100%;position:relative;transform-origin:50% 50%;transform:translate(${cam.tx.toFixed(1)}px,${cam.ty.toFixed(1)}px) scale(${cam.scale.toFixed(4)});">
            ${innerHtml}
            ${uiAnnoSvg ? `<svg viewBox="0 0 1732 734" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:12;">${uiAnnoSvg}</svg>` : ""}
          </div>
        </div>
        ${dragCardHtml}`;

      return wrapTutorialStage(ctx, {
        stepNo: curStop.stepNo ?? d.stepNo ?? "01",
        title: curStop.stepTitle ?? d.stepTitle ?? "打开软件",
        subtitle: curStop.stepSub ?? d.stepSub ?? "",
        watermarkText: d.watermarkText
      }, bodyHtml, stageOverlaySvg);
    }

    // =========================================================================
    // KD-36: Camera-Tracking Macro Typewriter + One-Shape Morph into Live Reactive Split Preview
    // =========================================================================
    if (id === "KD-36") {
      const mode = d.mode || "typewriter-to-split"; // typewriter-only | typewriter-to-split
      const prompt1 = d.promptText || "帮我把说错的、说重复的地方剪掉，配上字幕，再把我讲的重点做成这种卡片。";
      const skillChip = d.skillName || "WorkBuddy 视频剪辑";
      const splitAt = mode === "typewriter-only" ? dur + 10 : Number(d.splitAt ?? dur * 0.44);
      const listAt = Number(d.listAt ?? splitAt + 0.55);
      const editAt = Number(d.editAt ?? dur * 0.74);
      const applyAt = Number(d.applyAt ?? dur * 0.88);
      const editPrompt = d.editPrompt || "把卡片里的数字改成黄色。";

      const splitP = localT >= splitAt ? S.clamp(S.springPreset(localT - splitAt, "camera"), 0, 1.02) : 0;
      const inList = localT >= listAt && localT < editAt;
      const inEdit = localT >= editAt;
      const applied = localT >= applyAt;

      // Dynamic step header
      let stepTitle = d.stepTitle || "说清剪辑要求";
      let stepSub = d.stepSub || "输入实录";
      if (inEdit) { stepTitle = d.editTitle || "边看边改"; stepSub = "左侧输入实录  /  右侧效果示意"; }
      else if (inList) { stepTitle = d.listTitle || "边看边改"; stepSub = "左侧要求摘要  /  右侧效果示意"; }
      else if (localT >= splitAt) { stepTitle = d.splitTitle || "把重点做成卡片"; stepSub = "左侧输入实录  /  右侧效果示意"; }

      // Left box morphs from full-width 1732px -> 834px!
      const leftW = S.lerp(1732, 834, splitP);
      const leftH = S.lerp(660, 620, splitP);
      const leftTop = S.lerp(275, 290, splitP);

      // Phase 1 typewriter progress + camera horizontal cursor follow
      const typeDur = Math.max(0.8, Math.min(dur * 0.85, splitAt - 0.25));
      const typedN = Math.floor(S.clamp((localT - 0.12) / typeDur) * prompt1.length);
      const shown1 = prompt1.slice(0, typedN);
      const followShift = mode === "typewriter-only" || localT < splitAt
        ? Math.max(0, (typedN - 10) * 34) * (1 - splitP)
        : 0;
      const caretBlink = Math.floor(localT * 4.5) % 2 === 0;

      // Phase 3 edit typewriter
      const editN = inEdit ? Math.floor(S.clamp((localT - editAt - 0.1) / Math.max(0.5, applyAt - editAt - 0.1)) * editPrompt.length) : 0;
      const shownEdit = editPrompt.slice(0, editN);
      const editUlP = inEdit ? S.clamp((localT - editAt - 0.35) / 0.45) : 0;

      // Left box interior content
      let leftInner = "";
      if (inList) {
        const items = d.checklist || [
          { no: "01", text: "剪掉口误和重复" },
          { no: "02", text: "配上字幕" },
          { no: "03", text: "重点做成卡片" }
        ];
        leftInner = `
          <div style="padding:46px 50px;height:100%;display:flex;flex-direction:column;justify-content:center;gap:34px;color:#111827;">
            <div style="font-size:32px;font-weight:900;color:#4B5563;display:flex;align-items:center;gap:14px;">${SVG_ICONS.chat}<span>${esc(d.checklistTitle || "剪辑要求")}</span></div>
            <div style="display:flex;flex-direction:column;gap:28px;">
              ${items.map((it, idx) => {
                const ip = S.clamp(S.springPreset(Math.max(0, localT - listAt - idx * 0.12), "snappy"), 0, 1.05);
                return `
                  <div style="display:flex;align-items:center;gap:24px;opacity:${S.clamp(ip).toFixed(3)};transform:translateX(${S.lerp(-24, 0, S.clamp(ip)).toFixed(1)}px);">
                    <span style="font-size:36px;font-weight:950;color:#9CA3AF;font-family:monospace;">${esc(it.no)}</span>
                    <span style="font-size:44px;font-weight:950;color:#111827;">${esc(it.text)}</span>
                  </div>`;
              }).join("")}
            </div>
          </div>`;
      } else {
        const displayStr = inEdit ? shownEdit : shown1;
        const isSplitEdit = splitP > 0.5;
        const fs = isSplitEdit ? 38 : 54;
        const ulShowP = inEdit ? editUlP : S.clamp((typedN - 4) / Math.max(8, prompt1.length * 0.7));
        leftInner = isSplitEdit ? `
          <div style="padding:48px 50px;height:100%;display:flex;flex-direction:column;justify-content:center;gap:26px;overflow:hidden;position:relative;color:#111827;">
            <div style="display:inline-flex;align-items:center;gap:10px;padding:10px 20px;border-radius:12px;background:#F3F4F6;color:#374151;font-size:24px;font-weight:800;width:fit-content;">${SVG_ICONS.bolt} ${esc(skillChip)}</div>
            <div style="font-size:${fs}px;font-weight:950;line-height:1.45;position:relative;padding-bottom:16px;width:fit-content;max-width:100%;">
              ${esc(displayStr)}${caretBlink ? `<span style="display:inline-block;width:4px;height:${fs}px;background:#111827;vertical-align:middle;margin-left:4px;"></span>` : ""}
              ${ulShowP > 0.02 ? `<span style="position:absolute;left:0;bottom:0;height:7px;width:${Math.round(S.clamp(ulShowP) * 100)}%;background:#EF4444;border-radius:99px;"></span>` : ""}
            </div>
          </div>` : `
          <div style="padding:52px 56px;height:100%;display:flex;flex-direction:column;justify-content:center;overflow:hidden;position:relative;color:#111827;">
            <div style="display:flex;align-items:center;gap:22px;white-space:nowrap;transform:translateX(${(-followShift).toFixed(1)}px);">
              <span style="display:inline-flex;align-items:center;gap:10px;padding:12px 22px;border-radius:14px;background:#F3F4F6;color:#374151;font-size:32px;font-weight:800;">${SVG_ICONS.bolt} ${esc(skillChip)}</span>
              <span style="font-size:${fs}px;font-weight:900;position:relative;padding-bottom:14px;">
                ${esc(displayStr)}${caretBlink ? `<span style="display:inline-block;width:4px;height:${fs}px;background:#111827;vertical-align:middle;margin-left:4px;"></span>` : ""}
                ${ulShowP > 0.02 ? `<span style="position:absolute;left:0;bottom:0;height:7px;width:${Math.round(S.clamp(ulShowP) * 100)}%;background:#EF4444;border-radius:99px;"></span>` : ""}
              </span>
            </div>
          </div>`;
      }

      // Right live reactive video preview player!
      const numColor = applied ? "#FACC15" : "#FFFFFF";
      const numScale = applied ? S.lerp(1.0, 1.18, Math.sin(S.clamp((localT - applyAt) / 0.25) * Math.PI)) : 1.0;
      const playBarPct = Math.round(S.clamp((localT - splitAt) / Math.max(0.5, dur - splitAt)) * 100);
      const leftFocusLine = inList && localT < listAt + (editAt - listAt) * 0.5;
      const rightFocusLine = inList && localT >= listAt + (editAt - listAt) * 0.5;

      const rightPlayerHtml = splitP > 0.02 ? `
        <div style="position:absolute;right:94px;top:${leftTop.toFixed(1)}px;width:856px;height:${leftH.toFixed(1)}px;border-radius:28px;overflow:hidden;background:#0B0D12;border:2px solid rgba(255,255,255,0.34);box-shadow:0 34px 86px rgba(0,0,0,0.68);opacity:${S.clamp(splitP).toFixed(3)};transform:translateX(${S.lerp(140, 0, splitP).toFixed(1)}px);">
          ${ctx.avatarFrame ? `<img src="${esc(ctx.avatarFrame)}" style="width:100%;height:100%;object-fit:cover;display:block;" />` : `<div style="width:100%;height:100%;background:linear-gradient(135deg,#1E293B,#0F172A);"></div>`}
          <div style="position:absolute;top:175px;left:42px;padding:12px 24px;border-radius:14px;background:#FFFFFF;color:#111827;font-size:48px;font-weight:950;transform:rotate(-4deg) scale(${numScale.toFixed(3)});box-shadow:0 14px 32px rgba(0,0,0,0.45);">
            <span style="color:${applied ? "#D97706" : "#111827"};">${esc(d.previewLeftNum || "5")}</span> ${esc(d.previewLeftUnit || "分钟")}
          </div>
          <div style="position:absolute;top:185px;right:40px;font-size:46px;font-weight:950;color:#FFFFFF;transform:rotate(-3deg) scale(${numScale.toFixed(3)});text-shadow:0 8px 22px rgba(0,0,0,0.85);">
            <span style="color:${numColor};font-size:66px;">${esc(d.previewRightNum || "3")}</span> ${esc(d.previewRightUnit || "条视频")}
          </div>
          <div style="position:absolute;left:28px;right:28px;bottom:24px;height:8px;border-radius:99px;background:rgba(255,255,255,0.28);overflow:hidden;">
            <div style="width:${playBarPct}%;height:100%;background:#EF4444;"></div>
          </div>
        </div>` : "";

      let focusSvg = "";
      if (leftFocusLine) focusSvg += R.svgRoughUnderline(330, 932, 670, 922, S.clamp((localT - listAt) / 0.35), { color: "#EF4444", strokeWidth: 9, seed: 361 });
      if (rightFocusLine) focusSvg += R.svgRoughUnderline(1220, 932, 1580, 922, S.clamp((localT - listAt - (editAt - listAt) * 0.5) / 0.35), { color: "#EF4444", strokeWidth: 9, seed: 362 });

      const bodyHtml = `
        <div style="position:absolute;left:94px;top:${leftTop.toFixed(1)}px;width:${leftW.toFixed(1)}px;height:${leftH.toFixed(1)}px;border-radius:28px;overflow:hidden;background:#FFFFFF;border:2px solid rgba(255,255,255,0.28);box-shadow:0 36px 90px rgba(0,0,0,0.68);">
          ${leftInner}
        </div>
        ${rightPlayerHtml}`;

      return wrapTutorialStage(ctx, {
        stepNo: d.stepNo || "03",
        title: stepTitle,
        subtitle: stepSub,
        watermarkText: d.watermarkText
      }, bodyHtml, focusSvg);
    }

    // =========================================================================
    // KD-37: Multi-Material Stack -> Animated Arrow -> Skill Card Click-to-Check
    // =========================================================================
    if (id === "KD-37") {
      const mats = d.materials || [
        { label: "素材 02.mp4" },
        { label: "素材 03.mp4" }
      ];
      const m1P = S.clamp(S.springPreset(localT, "punchy"), 0, 1.06);
      const m2P = S.clamp(S.springPreset(Math.max(0, localT - 0.14), "punchy"), 0, 1.06);
      const arrP = S.clamp((localT - 0.32) / 0.40);
      const cardP = S.clamp(S.springPreset(Math.max(0, localT - 0.18), "snappy"), 0, 1.05);
      const clickAt = Number(d.clickAt ?? dur * 0.62);
      const checked = localT >= clickAt;
      const chkP = checked ? S.clamp(S.springPreset(localT - clickAt, "punchy"), 0, 1.12) : 0;
      const ripP = checked ? S.clamp((localT - clickAt) / 0.42) : 0;

      const curX = new S.Track(1320).to(dur * 0.34, 1440, "camera").to(clickAt - 0.14, 1656, "snappy").at(localT);
      const curY = new S.Track(860).to(dur * 0.34, 710, "camera").to(clickAt - 0.14, 652, "snappy").at(localT);

      const overlaySvg =
        (arrP > 0.01 ? R.svgRoughArrow(828, 600, 946, 600, arrP, { color: "#FFFFFF", strokeWidth: 6.5, headSize: 22 }) : "") +
        (ripP > 0.01 ? R.svgClickRipple(1656, 646, ripP, { color: "#111827", maxRadius: 56 }) : "") +
        (localT > dur * 0.25 ? cursorSvg(curX, curY, localT >= clickAt && localT < clickAt + 0.14, 1.45) : "");

      const bodyHtml = `
        <div style="position:absolute;inset:0;pointer-events:none;">
          ${mats.slice(0, 2).map((m, idx) => {
            const p = idx === 0 ? m1P : m2P;
            const lx = idx === 0 ? 156 : 474;
            const ly = idx === 0 ? 454 : 464;
            const rot = idx === 0 ? -5.5 : 3.5;
            const thumb = m.image || ctx.avatarFrame || "";
            return `
              <div style="position:absolute;left:${lx}px;top:${ly}px;width:308px;padding:12px;border-radius:22px;background:#FFFFFF;color:#111827;box-shadow:0 28px 66px rgba(0,0,0,0.62);opacity:${S.clamp(p).toFixed(3)};transform:rotate(${rot}deg) scale(${S.lerp(0.75, 1, p).toFixed(4)});">
                <div style="width:100%;height:178px;border-radius:14px;overflow:hidden;background:#0F172A;position:relative;display:flex;align-items:center;justify-content:center;">
                  ${thumb ? `<img src="${esc(thumb)}" style="width:100%;height:100%;object-fit:cover;" />` : ""}
                  <span style="position:absolute;width:48px;height:48px;border-radius:50%;background:rgba(255,255,255,0.92);color:#111827;display:flex;align-items:center;justify-content:center;font-size:20px;">▶</span>
                </div>
                <div style="margin-top:12px;text-align:center;font-size:24px;font-weight:800;font-family:monospace;">${esc(m.label)}</div>
              </div>`;
          }).join("")}

          <div style="position:absolute;right:126px;top:384px;width:826px;border-radius:30px;background:#FFFFFF;color:#111827;padding:44px 48px;box-shadow:0 36px 90px rgba(0,0,0,0.68);opacity:${S.clamp(cardP).toFixed(3)};transform:translateY(${S.lerp(36, 0, S.clamp(cardP)).toFixed(1)}px);">
            <div style="font-size:32px;font-weight:800;color:#6B7280;display:flex;align-items:center;gap:14px;padding-bottom:26px;border-bottom:1.5px solid #F1F5F9;">
              ${SVG_ICONS.wand}<span>${esc(d.cardHeader || "我的技能")}</span>
            </div>
            <div style="margin-top:34px;padding:30px 34px;border-radius:22px;background:${checked ? "#F1F5F9" : "#F9FAFB"};border:2.5px solid ${checked ? "#111827" : "#E5E7EB"};display:flex;align-items:center;justify-content:space-between;">
              <div style="display:flex;align-items:center;gap:24px;">
                ${SVG_ICONS.clapper}
                <span style="font-size:48px;font-weight:950;">${esc(d.skillName || "口播剪辑")}</span>
              </div>
              <div style="width:64px;height:64px;border-radius:50%;border:3px solid ${checked ? "#111827" : "#CBD5E1"};background:${checked ? "#111827" : "#FFFFFF"};color:#FFFFFF;display:flex;align-items:center;justify-content:center;font-size:36px;font-weight:950;transform:scale(${checked ? S.lerp(0.65, 1.0, chkP).toFixed(3) : 1});">
                ${checked ? "✓" : ""}
              </div>
            </div>
          </div>
        </div>`;

      return wrapTutorialStage(ctx, {
        stepNo: d.stepNo || "04",
        title: d.stepTitle || "新素材用同一套剪法",
        subtitle: d.stepSub || "复用示意",
        watermarkText: d.watermarkText
      }, bodyHtml, overlaySvg);
    }

    return null;
  }

  global.KanvisTutorialLenses = { renderTutorialShot };
})(window);
