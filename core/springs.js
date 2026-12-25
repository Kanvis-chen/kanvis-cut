/*
 * Kanvis Director v3.5 — Deterministic Analytical Spring & Motion DNA Library (MIT)
 * Zero dependencies, 100% seek-safe (pure function of elapsed seconds t).
 */
(function (global) {
  function clamp(v, a = 0, b = 1) { return Math.max(a, Math.min(b, v)); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function prog(t, t0, t1) { return clamp((t - t0) / Math.max(0.0001, t1 - t0), 0, 1); }

  function easeOutCubic(x) { const u = clamp(x); return 1 - Math.pow(1 - u, 3); }
  function easeInOutCubic(x) { const u = clamp(x); return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; }
  function easeOutExpo(x) { const u = clamp(x); return u >= 1 ? 1 : 1 - Math.pow(2, -10 * u); }
  function easeOutBack(x, s = 1.65) {
    const u = clamp(x), c3 = s + 1;
    return 1 + c3 * Math.pow(u - 1, 3) + s * Math.pow(u - 1, 2);
  }

  /**
   * Closed-form damped harmonic oscillator: x(0)=0 -> x(inf)=1 with initial velocity v0.
   * Supports underdamped (zeta < 1, crisp overshoot), critically damped (zeta = 1), overdamped (zeta > 1).
   */
  function spring(t, opts) {
    if (t <= 0) return 0;
    const cfg = opts || {};
    const stiffness = Number(cfg.stiffness ?? 260);
    const damping = Number(cfg.damping ?? 18);
    const mass = Math.max(0.01, Number(cfg.mass ?? 1.0));
    const v0 = Number(cfg.initialVelocity ?? 0);

    const w0 = Math.sqrt(stiffness / mass);
    const zeta = damping / (2 * Math.sqrt(stiffness * mass));
    if (zeta < 1) {
      const wd = w0 * Math.sqrt(1 - zeta * zeta);
      const decay = Math.exp(-zeta * w0 * t);
      const A = -1;
      const B = (v0 - zeta * w0 * A) / wd;
      return 1 + decay * (A * Math.cos(wd * t) + B * Math.sin(wd * t));
    } else if (Math.abs(zeta - 1) < 1e-4) {
      const decay = Math.exp(-w0 * t);
      return 1 + decay * (-1 + (v0 - w0) * t);
    } else {
      const r = Math.sqrt(zeta * zeta - 1);
      const r1 = -w0 * (zeta - r);
      const r2 = -w0 * (zeta + r);
      const c2 = (v0 + r1) / (r2 - r1);
      const c1 = -1 - c2;
      return 1 + c1 * Math.exp(r1 * t) + c2 * Math.exp(r2 * t);
    }
  }

  // Named Kanvis Motion DNA presets
  const PRESETS = {
    snappy: { stiffness: 320, damping: 20, mass: 0.9 },     // viral UI pop-in
    punchy: { stiffness: 280, damping: 16, mass: 1.0 },     // giant word/sticker overshoot
    heavy:  { stiffness: 190, damping: 19, mass: 1.25 },    // 3D box / extruded slab slam
    smooth: { stiffness: 160, damping: 24, mass: 1.0 },     // camera pan / zoom-out settle
    gentle: { stiffness: 120, damping: 20, mass: 1.0 }      // floating card drift
  };

  function springPreset(t, name = "snappy") {
    return spring(t, PRESETS[name] || PRESETS.snappy);
  }

  global.KanvisSpring = {
    clamp, lerp, prog,
    easeOutCubic, easeInOutCubic, easeOutExpo, easeOutBack,
    spring, springPreset, PRESETS
  };
})(window);
