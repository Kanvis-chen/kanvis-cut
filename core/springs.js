/*
 * Kanvis Director v4.0 — Deterministic Analytical Spring, Superposition Track & Log-Zoom Library (Apache-2.0)
 * Zero dependencies, 100% seek-safe (pure function of elapsed seconds t).
 *
 * Includes:
 * - Closed-form damped harmonic oscillator (`spring`, `springPreset`)
 * - Multi-target velocity-continuous superposition `Track` (C1 continuous across rapid target changes)
 * - Optical `logZoom` camera interpolation & `solveCameraStops`
 * - `blurSwap` smooth interior content cross-fade helper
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

  // Named Kanvis Motion DNA presets (stiffness/damping/mass)
  const PRESETS = {
    snappy: { stiffness: 320, damping: 20, mass: 0.9 },     // viral UI pop-in
    punchy: { stiffness: 280, damping: 16, mass: 1.0 },     // giant word/sticker overshoot
    heavy:  { stiffness: 190, damping: 19, mass: 1.25 },    // 3D box / extruded slab slam
    smooth: { stiffness: 160, damping: 24, mass: 1.0 },     // camera pan / zoom-out settle
    camera: { stiffness: 170, damping: 26.1, mass: 1.0 },   // critically damped optical macro camera (zero wobble)
    gentle: { stiffness: 120, damping: 20, mass: 1.0 }      // floating card drift
  };

  /**
   * Closed-form damped harmonic oscillator: x(0)=0 -> x(inf)=1 with initial velocity v0.
   * Supports underdamped (zeta < 1, crisp overshoot), critically damped (zeta = 1), overdamped (zeta > 1).
   */
  function spring(t, opts) {
    if (t <= 0) return 0;
    const cfg = (typeof opts === "string" ? PRESETS[opts] : opts) || {};
    const stiffness = Number(cfg.stiffness ?? 260);
    const damping = Number(cfg.damping ?? 18);
    const mass = Math.max(0.01, Number(cfg.mass ?? 1.0));
    const v0 = Number(cfg.initialVelocity ?? 0);

    const w0 = Math.sqrt(stiffness / mass);
    const zeta = damping / (2 * Math.sqrt(stiffness * mass));
    if (zeta < 1 - 1e-4) {
      const wd = w0 * Math.sqrt(1 - zeta * zeta);
      const decay = Math.exp(-zeta * w0 * t);
      const A = -1;
      const B = (v0 - zeta * w0 * A) / wd;
      return 1 + decay * (A * Math.cos(wd * t) + B * Math.sin(wd * t));
    } else if (Math.abs(zeta - 1) <= 1e-4) {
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

  function springPreset(t, name = "snappy") {
    return spring(t, PRESETS[name] || PRESETS.snappy);
  }

  /**
   * Linear superposition spring Track: arbitrary timed target changes remain C1 velocity-continuous
   * and 100% pure function of t (seek-safe in both forward and backward playback).
   */
  class Track {
    constructor(initialValue = 0) {
      this.v0 = Number(initialValue);
      this.cur = this.v0;
      this.events = [];
    }
    to(atSec, targetValue, presetOrOpts = "camera") {
      const tv = Number(targetValue);
      const delta = tv - this.cur;
      if (Math.abs(delta) > 1e-7) {
        this.events.push({ t: Number(atSec), delta, opts: presetOrOpts });
        this.cur = tv;
      }
      return this;
    }
    at(t) {
      let val = this.v0;
      for (let i = 0; i < this.events.length; i++) {
        const ev = this.events[i];
        if (t > ev.t) {
          val += ev.delta * spring(t - ev.t, ev.opts);
        }
      }
      return val;
    }
  }

  /** Optically uniform zoom interpolation via log-space */
  function logZoom(z0, z1, p) {
    const a = Math.log(Math.max(0.05, Number(z0) || 1));
    const b = Math.log(Math.max(0.05, Number(z1) || 1));
    return Math.exp(lerp(a, b, p));
  }

  /**
   * Multi-stop virtual camera solver using superposition Tracks over (tx, ty, log(scale)).
   * stops: [{ at, scale, tx, ty, spring? }, ...]
   */
  function solveCameraStops(stops, t, defaultPreset = "camera") {
    if (!Array.isArray(stops) || !stops.length) {
      return { scale: 1, tx: 0, ty: 0, activeIndex: 0 };
    }
    const s0 = stops[0];
    const tScale = new Track(Math.log(Math.max(0.05, Number(s0.scale ?? 1))));
    const tX = new Track(Number(s0.tx ?? 0));
    const tY = new Track(Number(s0.ty ?? 0));
    let activeIndex = 0;
    for (let i = 1; i < stops.length; i++) {
      const st = stops[i];
      const sp = st.spring || defaultPreset;
      tScale.to(st.at, Math.log(Math.max(0.05, Number(st.scale ?? 1))), sp);
      tX.to(st.at, Number(st.tx ?? 0), sp);
      tY.to(st.at, Number(st.ty ?? 0), sp);
      if (t >= st.at) activeIndex = i;
    }
    return {
      scale: Math.exp(tScale.at(t)),
      tx: tX.at(t),
      ty: tY.at(t),
      activeIndex
    };
  }

  /** Smooth blur-assisted content swap window for one-shape morphing containers */
  function blurSwap(t, tIn, tOut = null, dOut = 0.14) {
    const e = clamp(spring(t - tIn, "camera"), 0, 1);
    const x = tOut == null ? 0 : clamp((t - tOut) / Math.max(0.02, dOut), 0, 1);
    const xo = x * x;
    return {
      opacity: clamp(e * (1 - xo), 0, 1),
      blurPx: (1 - e) * 9 + xo * 9,
      dy: (1 - e) * 14 - xo * 10,
      enter: e
    };
  }

  global.KanvisSpring = {
    clamp, lerp, prog,
    easeOutCubic, easeInOutCubic, easeOutExpo, easeOutBack,
    spring, springPreset, PRESETS,
    Track, logZoom, solveCameraStops, blurSwap
  };
})(window);
