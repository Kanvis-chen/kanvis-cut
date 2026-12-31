/*
 * Kanvis Director v4.0 — Deterministic Hand-Drawn Organic SVG Annotation Engine (Apache-2.0)
 *
 * 100% original Kanvis clean-room deterministic Bezier jitter engine (inspired by the hand-drawn
 * annotation paradigm of rough-stuff/rough & rough-notation, MIT).
 * Zero Math.random(), zero external network dependencies, 100% seek-safe pure function of progress [0..1].
 *
 * Primitives:
 *   - svgRoughCircle(cx, cy, rx, ry, progress, opts)      Hand-drawn 2-pass organic red circle/oval
 *   - svgRoughUnderline(x1, y1, x2, y2, progress, opts)   Hand-drawn brush/pen slanted underline sweep
 *   - svgRoughArrow(x1, y1, x2, y2, progress, opts)       Organic hand-drawn directional arrow
 *   - svgAccentSparks(x, y, progress, opts)               3-stroke energetic comic burst lines
 *   - svgCrossStar(x, y, size, progress, opts)            4-point crisp accent star pop
 *   - svgClickRipple(x, y, progress, opts)                Expanding click feedback ripple ring
 */
(function (global) {
  function clamp(v, a = 0, b = 1) { return Math.max(a, Math.min(b, v)); }

  // Deterministic Mulberry32 PRNG (seeded integer -> [0, 1))
  function makeRng(seed) {
    let s = (Number(seed) || 1337) >>> 0;
    return function () {
      s |= 0;
      s = (s + 0x6D2B79F5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function jitter(rng, amp) {
    return (rng() * 2 - 1) * amp;
  }

  function easeOutCubic(x) {
    const u = clamp(x);
    return 1 - Math.pow(1 - u, 3);
  }

  /**
   * Generates a 2-pass organic hand-drawn circle/oval SVG snippet with progressive draw-on.
   * Slight start/end overshoot mimics real felt-tip marker circling on screen recordings.
   */
  function svgRoughCircle(cx, cy, rx, ry, progress, opts) {
    const p = clamp(progress);
    if (p <= 0.001) return "";
    const cfg = opts || {};
    const color = cfg.color || "#EF4444";
    const strokeWidth = Number(cfg.strokeWidth ?? 5.5);
    const roughness = Number(cfg.roughness ?? 1.0);
    const seed = cfg.seed ?? Math.round(cx * 7 + cy * 13 + rx * 3);
    const passes = cfg.passes ?? 2;
    const rng = makeRng(seed);

    const buildPass = (passIdx) => {
      const pts = [];
      const steps = 16;
      // Start near top-left (-115 deg), sweep ~385 deg so ends overlap organically like hand circling
      const startAng = -Math.PI * 0.65 + passIdx * 0.22 + jitter(rng, 0.12);
      const totalSweep = Math.PI * (2.08 + passIdx * 0.06);
      const ampX = Math.max(1.5, rx * 0.048 * roughness);
      const ampY = Math.max(1.5, ry * 0.055 * roughness);
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const ang = startAng + u * totalSweep;
        const radScale = 1 + (passIdx === 1 ? 0.025 : 0) + jitter(rng, 0.028 * roughness);
        const px = cx + Math.cos(ang) * rx * radScale + jitter(rng, ampX);
        const py = cy + Math.sin(ang) * ry * radScale + jitter(rng, ampY);
        pts.push([px, py]);
      }
      let d = `M ${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
      for (let i = 1; i < pts.length; i++) {
        const prev = pts[i - 1], cur = pts[i];
        const mx = ((prev[0] + cur[0]) * 0.5).toFixed(1);
        const my = ((prev[1] + cur[1]) * 0.5).toFixed(1);
        d += ` Q ${prev[0].toFixed(1)} ${prev[1].toFixed(1)} ${mx} ${my}`;
      }
      const last = pts[pts.length - 1];
      d += ` L ${last[0].toFixed(1)} ${last[1].toFixed(1)}`;
      // Perimeter approximation (Ramanujan) * 1.15 for overshoot
      const h = Math.pow(rx - ry, 2) / Math.max(1, Math.pow(rx + ry, 2));
      const approxLen = Math.PI * (rx + ry) * (1 + (3 * h) / (10 + Math.sqrt(4 - 3 * h))) * 1.16;
      return { d, approxLen };
    };

    const p1 = easeOutCubic(clamp(p / 0.78));
    const p2 = easeOutCubic(clamp((p - 0.18) / 0.82));
    const passA = buildPass(0);
    const out = [
      `<path d="${passA.d}" fill="none" stroke="${color}" stroke-width="${strokeWidth.toFixed(1)}" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="${passA.approxLen.toFixed(1)}" stroke-dashoffset="${(passA.approxLen * (1 - p1)).toFixed(1)}" opacity="${cfg.opacity ?? 0.96}" />`
    ];
    if (passes >= 2 && p2 > 0.005) {
      const passB = buildPass(1);
      out.push(
        `<path d="${passB.d}" fill="none" stroke="${color}" stroke-width="${(strokeWidth * 0.68).toFixed(1)}" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="${passB.approxLen.toFixed(1)}" stroke-dashoffset="${(passB.approxLen * (1 - p2)).toFixed(1)}" opacity="${((cfg.opacity ?? 0.96) * 0.72).toFixed(2)}" />`
      );
    }
    return out.join("");
  }

  /**
   * Generates a slanted hand-drawn red marker/brush underline sweep with subtle organic arc.
   */
  function svgRoughUnderline(x1, y1, x2, y2, progress, opts) {
    const p = clamp(progress);
    if (p <= 0.001) return "";
    const cfg = opts || {};
    const color = cfg.color || "#EF4444";
    const strokeWidth = Number(cfg.strokeWidth ?? 7.5);
    const roughness = Number(cfg.roughness ?? 1.0);
    const seed = cfg.seed ?? Math.round(x1 * 5 + y1 * 11 + x2 * 3);
    const rng = makeRng(seed);

    const dx = x2 - x1, dy = y2 - y1;
    const len = Math.hypot(dx, dy) * 1.14;
    const arch = -Math.min(10, Math.max(2.5, len * 0.025)) * roughness;

    const mx1 = x1 + dx * 0.34 + jitter(rng, 2 * roughness);
    const my1 = y1 + dy * 0.34 + arch + jitter(rng, 2.2 * roughness);
    const mx2 = x1 + dx * 0.68 + jitter(rng, 2 * roughness);
    const my2 = y1 + dy * 0.68 + arch * 0.75 + jitter(rng, 2.2 * roughness);

    const d1 = `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${mx1.toFixed(1)} ${my1.toFixed(1)}, ${mx2.toFixed(1)} ${my2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
    const ep = easeOutCubic(p);
    let html = `<path d="${d1}" fill="none" stroke="${color}" stroke-width="${strokeWidth.toFixed(1)}" stroke-linecap="round" stroke-dasharray="${len.toFixed(1)}" stroke-dashoffset="${(len * (1 - ep)).toFixed(1)}" opacity="${cfg.opacity ?? 0.96}" />`;

    if (cfg.doublePass !== false) {
      const ep2 = easeOutCubic(clamp((p - 0.16) / 0.84));
      if (ep2 > 0.01) {
        const off = strokeWidth * 0.28;
        const d2 = `M ${(x1 + 2).toFixed(1)} ${(y1 + off).toFixed(1)} Q ${(x1 + dx * 0.5).toFixed(1)} ${(y1 + dy * 0.5 + arch * 0.4 + off).toFixed(1)} ${(x2 - 2).toFixed(1)} ${(y2 + off * 0.5).toFixed(1)}`;
        html += `<path d="${d2}" fill="none" stroke="${color}" stroke-width="${(strokeWidth * 0.52).toFixed(1)}" stroke-linecap="round" stroke-dasharray="${len.toFixed(1)}" stroke-dashoffset="${(len * (1 - ep2)).toFixed(1)}" opacity="0.62" />`;
      }
    }
    return html;
  }

  /**
   * Generates an organic animated vector/hand-drawn arrow from (x1,y1) to (x2,y2).
   */
  function svgRoughArrow(x1, y1, x2, y2, progress, opts) {
    const p = clamp(progress);
    if (p <= 0.001) return "";
    const cfg = opts || {};
    const color = cfg.color || "#FFFFFF";
    const strokeWidth = Number(cfg.strokeWidth ?? 5);
    const curve = Number(cfg.curve ?? 0);
    const dx = x2 - x1, dy = y2 - y1;
    const len = Math.hypot(dx, dy) * 1.15;
    const nx = -dy / Math.max(1, len), ny = dx / Math.max(1, len);
    const cx = (x1 + x2) * 0.5 + nx * curve;
    const cy = (y1 + y2) * 0.5 + ny * curve;

    const lineP = easeOutCubic(clamp(p / 0.76));
    const headP = easeOutCubic(clamp((p - 0.62) / 0.38));
    const dLine = `M ${x1.toFixed(1)} ${y1.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`;

    const ang = Math.atan2(y2 - cy, x2 - cx);
    const hLen = Number(cfg.headSize ?? 20);
    const a1x = x2 - Math.cos(ang - 0.56) * hLen;
    const a1y = y2 - Math.sin(ang - 0.56) * hLen;
    const a2x = x2 - Math.cos(ang + 0.56) * hLen;
    const a2y = y2 - Math.sin(ang + 0.56) * hLen;
    const hTotal = hLen * 2.2;
    const dHead = `M ${a1x.toFixed(1)} ${a1y.toFixed(1)} L ${x2.toFixed(1)} ${y2.toFixed(1)} L ${a2x.toFixed(1)} ${a2y.toFixed(1)}`;

    return (
      `<path d="${dLine}" fill="none" stroke="${color}" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-dasharray="${len.toFixed(1)}" stroke-dashoffset="${(len * (1 - lineP)).toFixed(1)}" />` +
      (headP > 0.01 ? `<path d="${dHead}" fill="none" stroke="${color}" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="${hTotal.toFixed(1)}" stroke-dashoffset="${(hTotal * (1 - headP)).toFixed(1)}" />` : "")
    );
  }

  /**
   * 3-stroke energetic burst lines placed at top-right of emphasis words (e.g. "跟着我点 彡").
   */
  function svgAccentSparks(x, y, progress, opts) {
    const p = clamp(progress);
    if (p <= 0.001) return "";
    const cfg = opts || {};
    const color = cfg.color || "#EF4444";
    const scale = Number(cfg.scale ?? 1.0);
    const ep = easeOutCubic(p);
    const rays = [
      { ang: -1.05, r0: 10, r1: 36, w: 6.0 },
      { ang: -0.52, r0: 14, r1: 48, w: 6.5 },
      { ang:  0.02, r0: 12, r1: 34, w: 5.5 }
    ];
    return rays.map((r) => {
      const curR1 = r.r0 + (r.r1 - r.r0) * ep;
      const x1 = x + Math.cos(r.ang) * r.r0 * scale;
      const y1 = y + Math.sin(r.ang) * r.r0 * scale;
      const x2 = x + Math.cos(r.ang) * curR1 * scale;
      const y2 = y + Math.sin(r.ang) * curR1 * scale;
      return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${color}" stroke-width="${(r.w * scale).toFixed(1)}" stroke-linecap="round" opacity="${clamp(ep * 1.2).toFixed(2)}" />`;
    }).join("");
  }

  /**
   * 4-point crisp spark star pop (e.g. "剪满意了 ✦").
   */
  function svgCrossStar(x, y, size, progress, opts) {
    const p = clamp(progress);
    if (p <= 0.001) return "";
    const cfg = opts || {};
    const color = cfg.color || "#EF4444";
    const s = size * (p < 0.7 ? (p / 0.7) * 1.15 : 1.15 - ((p - 0.7) / 0.3) * 0.15);
    const inn = s * 0.26;
    const d = `M ${x} ${y - s} Q ${x} ${y - inn} ${x + s} ${y} Q ${x} ${y + inn} ${x} ${y + s} Q ${x} ${y + inn} ${x - s} ${y} Q ${x} ${y - inn} ${x} ${y - s} Z`;
    return `<path d="${d}" fill="${color}" opacity="${clamp(p * 1.5).toFixed(2)}" />`;
  }

  /**
   * Optical macro stage expanding click ripple ring.
   */
  function svgClickRipple(x, y, progress, opts) {
    const p = clamp(progress);
    if (p <= 0.001 || p >= 0.999) return "";
    const cfg = opts || {};
    const color = cfg.color || "#EF4444";
    const maxR = Number(cfg.maxRadius ?? 56);
    const ep = easeOutCubic(p);
    const r = 10 + maxR * ep;
    const op = Math.pow(1 - p, 1.5);
    return (
      `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="${color}" fill-opacity="${(op * 0.18).toFixed(3)}" stroke="${color}" stroke-width="3.5" stroke-opacity="${(op * 0.85).toFixed(3)}" />` +
      `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(r * 0.56).toFixed(1)}" fill="none" stroke="${color}" stroke-width="2" stroke-opacity="${(op * 0.45).toFixed(3)}" />`
    );
  }

  /**
   * Generates a clean diagonal tiled low-opacity watermark SVG background data URI (copyright-safe: uses own brand!).
   */
  function makeWatermarkBgCss(text = "KANVIS", opacity = 0.045) {
    const safe = String(text || "KANVIS").replace(/[&<>"']/g, "");
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='340' height='200' viewBox='0 0 340 200'><text x='30' y='115' transform='rotate(-22 170 100)' fill='rgba(255,255,255,${opacity})' font-family='NotoSansSC,Microsoft YaHei,sans-serif' font-weight='900' font-size='54' letter-spacing='6'>${safe}</text></svg>`;
    return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
  }

  global.KanvisRough = {
    makeRng,
    svgRoughCircle,
    svgRoughUnderline,
    svgRoughArrow,
    svgAccentSparks,
    svgCrossStar,
    svgClickRipple,
    makeWatermarkBgCss
  };
})(window);
