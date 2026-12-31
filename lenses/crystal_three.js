/*
 * Kanvis Crystal Motion — Parameterized Three.js Deterministic 3D Engine (v1.0)
 * Copyright (c) 2026 Kanvis Studio (Apache-2.0 License)
 * Dependency: Three.js (MIT License) — see THIRD_PARTY_NOTICES.md
 *
 * 100% seek-safe (zero requestAnimationFrame, zero Math.random, zero Date.now).
 * Exposes:
 *   window.KanvisCrystal3D.createCrystalGlyphEngine(canvas, glareCanvas, cfg)
 *   window.KanvisCrystal3D.createExtrudedDonutEngine(canvas, cfg)
 */
(function () {
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function smoothstep(a, b, x) {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  }
  function easeOutCubic(t) { t = clamp(t, 0, 1); return 1 - Math.pow(1 - t, 3); }
  function easeOutBack(t) {
    t = clamp(t, 0, 1);
    const c1 = 1.70158, c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  }

  const PALETTES = {
    "cyber-violet": {
      envBg: 0x04020a, keyCyan: 0x38bdf8, keyViolet: 0xc084fc, rim: 0xa78bfa, floor: 0x2e1065,
      slabs: [
        { core: 0x1e0845, rim: 0xa855f7, spec: 0xffffff, env: 0x4c1d95 },
        { core: 0x0b1d4d, rim: 0x38bdf8, spec: 0xf0f9ff, env: 0x1d4ed8 },
        { core: 0x24074d, rim: 0xc084fc, spec: 0xfaf5ff, env: 0x6d28d9 }
      ],
      aura: "124, 58, 237", flareA: "rgba(167,139,250,0.82)", flareB: "rgba(56,189,248,0.85)", flareC: "rgba(192,132,252,0.75)",
      donutMain: 0xa799ff, donutMainEm: 0x4c1d95, donutPop: 0x76f7e4, donutPopEm: 0x14b8a6
    },
    "ocean-cyan": {
      envBg: 0x030914, keyCyan: 0x22d3ee, keyViolet: 0x60a5fa, rim: 0x38bdf8, floor: 0x082f49,
      slabs: [
        { core: 0x08203e, rim: 0x38bdf8, spec: 0xffffff, env: 0x0369a1 },
        { core: 0x062c30, rim: 0x2dd4bf, spec: 0xf0fdfa, env: 0x0f766e },
        { core: 0x0f172a, rim: 0x818cf8, spec: 0xeff6ff, env: 0x1d4ed8 }
      ],
      aura: "14, 165, 233", flareA: "rgba(56,189,248,0.85)", flareB: "rgba(45,212,191,0.85)", flareC: "rgba(129,140,248,0.75)",
      donutMain: 0x60a5fa, donutMainEm: 0x1e3a8a, donutPop: 0x34d399, donutPopEm: 0x047857
    },
    "amber-obsidian": {
      envBg: 0x0a0705, keyCyan: 0xfbbf24, keyViolet: 0xfb7185, rim: 0xf59e0b, floor: 0x451a03,
      slabs: [
        { core: 0x2b1206, rim: 0xf59e0b, spec: 0xfffbeb, env: 0xb45309 },
        { core: 0x330d18, rim: 0xfb7185, spec: 0xfff1f2, env: 0xbe123c },
        { core: 0x1c1917, rim: 0xfde047, spec: 0xffffff, env: 0x92400e }
      ],
      aura: "245, 158, 11", flareA: "rgba(251,191,36,0.82)", flareB: "rgba(251,113,133,0.80)", flareC: "rgba(253,224,71,0.72)",
      donutMain: 0xfbbf24, donutMainEm: 0x78350f, donutPop: 0xfb7185, donutPopEm: 0x9f1239
    }
  };

  // Parameterized sculptural 3D crystal glyph geometry presets (100% original Kanvis geometry)
  const GLYPH_PRESETS = {
    "K": [
      { w: 1.02, h: 3.45, d: 1.18, x: -0.96, y: 0.00, z: 0.00, rz: 0.00 },
      { w: 2.22, h: 0.96, d: 1.12, x:  0.34, y: 0.72, z: 0.14, rz: 0.74 },
      { w: 2.30, h: 0.98, d: 1.12, x:  0.42, y:-0.75, z:-0.08, rz:-0.76 }
    ],
    "A": [
      { w: 0.92, h: 3.40, d: 1.10, x: -0.78, y: 0.00, z: 0.00, rz: -0.34 },
      { w: 0.92, h: 3.40, d: 1.10, x:  0.78, y: 0.00, z: 0.12, rz:  0.34 },
      { w: 1.75, h: 0.78, d: 1.06, x:  0.00, y:-0.52, z:-0.08, rz:  0.00 }
    ],
    "X": [
      { w: 0.96, h: 3.55, d: 1.12, x: 0.00, y: 0.00, z:  0.14, rz:  0.66 },
      { w: 0.96, h: 3.55, d: 1.12, x: 0.00, y: 0.00, z: -0.14, rz: -0.66 },
      { w: 0.92, h: 0.92, d: 1.32, x: 0.00, y: 0.00, z:  0.00, rz:  0.78 }
    ],
    "V": [
      { w: 0.96, h: 3.45, d: 1.14, x: -0.74, y: 0.08, z:  0.06, rz:  0.34 },
      { w: 0.96, h: 3.45, d: 1.14, x:  0.74, y: 0.08, z: -0.06, rz: -0.34 },
      { w: 1.04, h: 0.92, d: 1.24, x:  0.00, y:-1.18, z:  0.14, rz:  0.00 }
    ],
    "H": [
      { w: 0.96, h: 3.42, d: 1.14, x: -1.06, y: 0.00, z:  0.00, rz: 0.00 },
      { w: 0.96, h: 3.42, d: 1.14, x:  1.06, y: 0.00, z:  0.08, rz: 0.00 },
      { w: 1.95, h: 0.86, d: 1.08, x:  0.00, y: 0.05, z: -0.06, rz: 0.00 }
    ],
    "T": [
      { w: 3.10, h: 0.94, d: 1.14, x: 0.00, y:  1.12, z:  0.10, rz: 0.00 },
      { w: 1.00, h: 2.75, d: 1.12, x: 0.00, y: -0.45, z: -0.06, rz: 0.00 },
      { w: 1.25, h: 0.65, d: 1.06, x: 0.00, y: -1.42, z:  0.08, rz: 0.00 }
    ],
    "STACK": [
      { w: 2.65, h: 0.88, d: 1.18, x: -0.25, y:  1.15, z:  0.14, rz: 0.08 },
      { w: 2.65, h: 0.88, d: 1.18, x:  0.18, y:  0.00, z:  0.00, rz:-0.05 },
      { w: 2.65, h: 0.88, d: 1.18, x: -0.15, y: -1.15, z: -0.14, rz: 0.06 }
    ]
  };

  function buildStudioEnv(renderer, pal) {
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(pal.envBg);

    const addPanel = (w, h, color, pos, rot) => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide })
      );
      m.position.set(pos[0], pos[1], pos[2]);
      m.rotation.set(rot[0], rot[1], rot[2]);
      envScene.add(m);
    };
    addPanel(28, 6.5, 0xffffff, [0, 10, 3], [Math.PI / 2, 0, 0]);
    addPanel(16, 4.0, 0xffffff, [-6, 8, 8], [0.4, 0.5, 0]);
    addPanel(18, 16, pal.keyCyan, [-11, 1, 5], [0, Math.PI / 2.2, 0]);
    addPanel(18, 16, pal.keyViolet, [11, 1, 4], [0, -Math.PI / 2.2, 0]);
    addPanel(24, 9, pal.rim, [0, 2, -11], [0, 0, 0]);
    addPanel(22, 22, pal.floor, [0, -10, 0], [-Math.PI / 2, 0, 0]);

    const rt = pmrem.fromScene(envScene, 0.015);
    pmrem.dispose();
    return rt.texture;
  }

  function makeBeveledBlock(w, h, d, radius) {
    const hw = w / 2, hh = h / 2, r = Math.min(radius, hw * 0.35, hh * 0.35);
    const s = new THREE.Shape();
    s.moveTo(-hw + r, -hh);
    s.lineTo(hw - r, -hh);
    s.quadraticCurveTo(hw, -hh, hw, -hh + r);
    s.lineTo(hw, hh - r);
    s.quadraticCurveTo(hw, hh, hw - r, hh);
    s.lineTo(-hw + r, hh);
    s.quadraticCurveTo(-hw, hh, -hw, hh - r);
    s.lineTo(-hw, -hh + r);
    s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);

    const geo = new THREE.ExtrudeGeometry(s, {
      depth: d,
      bevelEnabled: true,
      bevelThickness: 0.13,
      bevelSize: 0.09,
      bevelSegments: 6,
      curveSegments: 12
    });
    geo.center();
    return geo;
  }

  function makeFresnelGlassMat(coreHex, rimHex, specHex) {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.NormalBlending,
      uniforms: {
        uCore: { value: new THREE.Color(coreHex) },
        uRim:  { value: new THREE.Color(rimHex) },
        uSpec: { value: new THREE.Color(specHex) },
        uLightDir1: { value: new THREE.Vector3(-0.4, 0.85, 0.55).normalize() },
        uLightDir2: { value: new THREE.Vector3(0.7, -0.35, 0.6).normalize() }
      },
      vertexShader: `
        varying vec3 vNormalW;
        varying vec3 vViewDir;
        varying vec3 vPosL;
        void main() {
          vPosL = position;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vNormalW = normalize(mat3(modelMatrix) * normal);
          vViewDir = normalize(cameraPosition - wp.xyz);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uCore;
        uniform vec3 uRim;
        uniform vec3 uSpec;
        uniform vec3 uLightDir1;
        uniform vec3 uLightDir2;
        varying vec3 vNormalW;
        varying vec3 vViewDir;
        varying vec3 vPosL;
        void main() {
          vec3 N = normalize(vNormalW);
          vec3 V = normalize(vViewDir);
          float ndv = abs(dot(N, V));
          float fresnel = pow(1.0 - ndv, 1.9);
          vec3 H1 = normalize(uLightDir1 + V);
          vec3 H2 = normalize(uLightDir2 + V);
          float sp1 = pow(max(abs(dot(N, H1)), 0.0), 26.0);
          float sp2 = pow(max(abs(dot(N, H2)), 0.0), 14.0);
          float topFace = smoothstep(0.45, 0.96, N.y) * 0.72;
          float caustic = smoothstep(0.15, 0.9, sin(vPosL.x * 2.4 + vPosL.y * 1.8) * 0.5 + 0.5) * 0.25;
          vec3 col = mix(uCore, uRim, clamp(fresnel * 1.15 + caustic, 0.0, 1.0));
          col += uSpec * (sp1 * 1.35 + topFace * 0.95);
          col += uRim * (sp2 * 0.65 + fresnel * 0.65);
          float alpha = clamp(0.42 + fresnel * 0.54 + sp1 * 0.55 + topFace * 0.38, 0.38, 0.97);
          gl_FragColor = vec4(col, alpha);
        }
      `
    });
  }

  function createCrystalPiece(w, h, d, slabPal) {
    const group = new THREE.Group();
    const geo = makeBeveledBlock(w, h, d, 0.09);
    const pbrMat = new THREE.MeshPhysicalMaterial({
      color: slabPal.env, metalness: 0.28, roughness: 0.04,
      clearcoat: 1.0, clearcoatRoughness: 0.02, envMapIntensity: 3.4,
      transparent: true, opacity: 0.36
    });
    group.add(new THREE.Mesh(geo, pbrMat));

    const fMesh = new THREE.Mesh(geo, makeFresnelGlassMat(slabPal.core, slabPal.rim, slabPal.spec));
    fMesh.scale.set(1.003, 1.003, 1.003);
    group.add(fMesh);

    const edges = new THREE.EdgesGeometry(geo, 22);
    const lineMat = new THREE.LineBasicMaterial({
      color: slabPal.spec, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending
    });
    group.add(new THREE.LineSegments(edges, lineMat));
    return group;
  }

  function createCrystalGlyphEngine(canvas, glareCanvas, cfg) {
    cfg = cfg || {};
    const pal = PALETTES[cfg.palette || "cyber-violet"] || PALETTES["cyber-violet"];
    const glyphKey = String(cfg.glyph || "K").toUpperCase();
    const specs = Array.isArray(cfg.slabs) && cfg.slabs.length
      ? cfg.slabs
      : (GLYPH_PRESETS[glyphKey] || GLYPH_PRESETS["K"]);

    const W = 1920, H = 1080;
    canvas.width = W; canvas.height = H;
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
    renderer.setSize(W, H, false);
    renderer.setPixelRatio(1);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.32;

    const scene = new THREE.Scene();
    scene.environment = buildStudioEnv(renderer, pal);

    const camera = new THREE.PerspectiveCamera(42, W / H, 0.1, 100);
    camera.position.set(0, 0.2, 7.6);

    const keyL = new THREE.DirectionalLight(0xffffff, 3.2);
    keyL.position.set(-4, 8, 8);
    scene.add(keyL);
    const cL = new THREE.PointLight(pal.keyCyan, 6.5, 24);
    cL.position.set(-4.5, -1.0, 5.0);
    scene.add(cL);
    const vL = new THREE.PointLight(pal.keyViolet, 7.0, 24);
    vL.position.set(4.5, 3.0, 5.0);
    scene.add(vL);

    const rootG = new THREE.Group();
    scene.add(rootG);

    const flyOffsets = [
      { dx: -1.1, dy:  0.7, dz:  1.3, rx:  0.55, ry: -0.85, rz:  0.35 },
      { dx:  1.9, dy:  1.1, dz:  1.1, rx: -0.75, ry:  1.05, rz:  0.58 },
      { dx:  1.6, dy: -1.4, dz: -0.7, rx:  0.85, ry: -0.75, rz: -0.48 }
    ];

    const pieces = specs.map((sp, i) => {
      const slabPal = pal.slabs[i % pal.slabs.length];
      const mesh = createCrystalPiece(sp.w, sp.h, sp.d, slabPal);
      rootG.add(mesh);
      return { mesh, target: sp, fly: flyOffsets[i % flyOffsets.length] };
    });

    const gctx = glareCanvas ? glareCanvas.getContext("2d") : null;
    if (glareCanvas) { glareCanvas.width = W; glareCanvas.height = H; }

    function drawGlare(tLocal, gx, gy, alpha) {
      if (!gctx) return;
      gctx.clearRect(0, 0, W, H);
      gctx.save();
      const aura = gctx.createRadialGradient(gx, gy, 40, gx, gy, 580);
      aura.addColorStop(0, `rgba(${pal.aura}, ${(0.48 * alpha).toFixed(3)})`);
      aura.addColorStop(0.5, `rgba(${pal.aura}, ${(0.18 * alpha).toFixed(3)})`);
      aura.addColorStop(1, "rgba(0,0,0,0)");
      gctx.globalCompositeOperation = "screen";
      gctx.fillStyle = aura;
      gctx.fillRect(0, 0, W, H);
      gctx.restore();

      gctx.save();
      gctx.globalCompositeOperation = "screen";
      gctx.globalAlpha = 0.34 * alpha;
      for (let i = 0; i < 8; i++) {
        const yOff = 120 + i * 118;
        const grad = gctx.createLinearGradient(0, yOff - 180, W, yOff + 320);
        grad.addColorStop(0, "rgba(139,92,246,0)");
        grad.addColorStop(0.42, i % 2 === 0 ? pal.flareA : pal.flareB);
        grad.addColorStop(0.55, "rgba(255,255,255,0.65)");
        grad.addColorStop(1, "rgba(139,92,246,0)");
        gctx.strokeStyle = grad;
        gctx.lineWidth = i % 3 === 0 ? 2.2 : 1.2;
        gctx.beginPath();
        gctx.moveTo(-120, yOff - 220);
        gctx.lineTo(W + 120, yOff + 360);
        gctx.stroke();
      }
      gctx.restore();

      const drawStreak = (cx, cy, len, thick, col, a) => {
        if (a <= 0.01) return;
        gctx.save();
        gctx.globalCompositeOperation = "screen";
        gctx.globalAlpha = a;
        const gSoft = gctx.createLinearGradient(cx - len, cy, cx + len, cy);
        gSoft.addColorStop(0, "rgba(99,102,241,0)");
        gSoft.addColorStop(0.32, col);
        gSoft.addColorStop(0.5, "rgba(255,255,255,0.95)");
        gSoft.addColorStop(0.68, col);
        gSoft.addColorStop(1, "rgba(99,102,241,0)");
        gctx.fillStyle = gSoft;
        gctx.fillRect(cx - len, cy - thick * 1.4, len * 2, thick * 2.8);
        gctx.fillStyle = "rgba(255,255,255,0.92)";
        gctx.fillRect(cx - len * 0.45, cy - thick * 0.3, len * 0.9, thick * 0.6);
        const r = thick * 6.0;
        const rGrd = gctx.createRadialGradient(cx, cy, 0, cx, cy, r);
        rGrd.addColorStop(0, "rgba(255,255,255,1)");
        rGrd.addColorStop(0.28, col);
        rGrd.addColorStop(1, "rgba(0,0,0,0)");
        gctx.fillStyle = rGrd;
        gctx.beginPath();
        gctx.arc(cx, cy, r, 0, Math.PI * 2);
        gctx.fill();
        gctx.restore();
      };

      const pulse = 0.85 + 0.15 * Math.sin(tLocal * 4.5);
      drawStreak(gx - 24, gy - 125, 760, 8, pal.flareA, 0.88 * alpha * pulse);
      drawStreak(gx + 35, gy + 18,  640, 7, pal.flareB, 0.84 * alpha * pulse);
      drawStreak(gx - 75, gy + 145, 480, 5, pal.flareC, 0.68 * alpha);
    }

    function renderAt(tLocal, shiftLockup) {
      const doShift = shiftLockup !== false;
      const assemble = easeOutCubic(clamp((tLocal - 0.10) / 1.15, 0, 1));
      const shiftLeft = doShift ? smoothstep(1.42, 2.22, tLocal) : 0;
      const camZoom = easeOutCubic(clamp(tLocal / 1.25, 0, 1));

      camera.position.z = 2.55 + camZoom * 5.05;
      camera.position.x = (1 - camZoom) * -0.45;
      camera.position.y = 0.35 * (1 - camZoom) - 0.12;
      camera.lookAt(0, -0.10, 0);

      const inv = 1 - assemble;
      for (const p of pieces) {
        p.mesh.position.set(
          p.target.x + inv * p.fly.dx,
          p.target.y + inv * p.fly.dy,
          p.target.z + inv * p.fly.dz
        );
        p.mesh.rotation.set(
          inv * p.fly.rx,
          inv * p.fly.ry,
          (p.target.rz || 0) + inv * p.fly.rz
        );
      }

      rootG.position.x = -2.28 * shiftLeft;
      rootG.position.y = Math.sin(tLocal * 2.1) * 0.05 * assemble;
      const sc = 1.18 - 0.18 * shiftLeft;
      rootG.scale.set(sc, sc, sc);
      rootG.rotation.y = -0.36 + 0.58 * assemble + 0.16 * Math.sin(tLocal * 1.5) - 0.14 * shiftLeft;
      rootG.rotation.x = 0.22 - 0.14 * assemble + 0.05 * Math.cos(tLocal * 1.3);

      renderer.render(scene, camera);
      drawGlare(tLocal, 960 - 370 * shiftLeft, 540, smoothstep(0.28, 1.05, tLocal));
    }

    return { renderAt };
  }

  function createExtrudedDonutEngine(canvas, cfg) {
    cfg = cfg || {};
    const pal = PALETTES[cfg.palette || "cyber-violet"] || PALETTES["cyber-violet"];
    const totalSegs = Number(cfg.segments || 10);
    const popPct = clamp(Number(cfg.popPercent || 20), 10, 50);
    const popCount = Math.max(1, Math.min(totalSegs - 1, Math.round((popPct / 100) * totalSegs)));
    const popAt = Number(cfg.popAt != null ? cfg.popAt : 2.05);

    const W = 1000, H = 1000;
    canvas.width = W; canvas.height = H;
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
    renderer.setSize(W, H, false);
    renderer.setPixelRatio(1);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.32;

    const scene = new THREE.Scene();
    scene.environment = buildStudioEnv(renderer, pal);

    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
    camera.position.set(0, -2.1, 11.4);
    camera.lookAt(0, 0, 0);

    scene.add(new THREE.AmbientLight(pal.donutMainEm, 1.3));
    const dir = new THREE.DirectionalLight(0xffffff, 3.0);
    dir.position.set(-4, 7, 8);
    scene.add(dir);
    const cL = new THREE.PointLight(pal.donutPop, 6.0, 20);
    cL.position.set(-2.5, 4.8, 5.0);
    scene.add(cL);
    const vL = new THREE.PointLight(pal.donutMain, 6.2, 20);
    vL.position.set(3.5, -3.5, 5.0);
    scene.add(vL);

    const ringGroup = new THREE.Group();
    scene.add(ringGroup);

    const gap = 0.062;
    const step = (Math.PI * 2) / totalSegs;
    const rIn = 1.62, rOut = 2.72;
    const segs = [];

    for (let i = 0; i < totalSegs; i++) {
      const a0 = Math.PI / 2 - (i + 1) * step + gap / 2;
      const a1 = Math.PI / 2 - i * step - gap / 2;
      const midA = (a0 + a1) / 2;

      const shape = new THREE.Shape();
      shape.absarc(0, 0, rOut, a0, a1, false);
      shape.absarc(0, 0, rIn, a1, a0, true);
      shape.closePath();

      const geo = new THREE.ExtrudeGeometry(shape, {
        depth: 0.88, bevelEnabled: true, bevelThickness: 0.075,
        bevelSize: 0.05, bevelSegments: 5, curveSegments: 18
      });
      geo.translate(0, 0, -0.44);

      const isPop = i >= totalSegs - popCount;
      const mat = new THREE.MeshPhysicalMaterial({
        color: isPop ? pal.donutPop : pal.donutMain,
        emissive: isPop ? pal.donutPopEm : pal.donutMainEm,
        emissiveIntensity: 0.52, metalness: 0.25, roughness: 0.10,
        clearcoat: 1.0, clearcoatRoughness: 0.04, envMapIntensity: 2.9,
        transparent: true, opacity: 0.96
      });
      const mesh = new THREE.Mesh(geo, mat);
      const edges = new THREE.EdgesGeometry(geo, 26);
      const lineMat = new THREE.LineBasicMaterial({
        color: isPop ? 0xf0fdfa : 0xffffff, transparent: true, opacity: 0.92
      });
      mesh.add(new THREE.LineSegments(edges, lineMat));

      const holder = new THREE.Group();
      holder.add(mesh);
      ringGroup.add(holder);
      segs.push({ holder, mat, lineMat, midA, isPop });
    }

    function renderAt(tLocal) {
      const intro = easeOutCubic(clamp(tLocal / 0.80, 0, 1));
      const popP = easeOutBack(clamp((tLocal - popAt) / 0.62, 0, 1));

      ringGroup.rotation.x = 0.28 - 0.05 * popP;
      ringGroup.rotation.y = -0.20 + 0.14 * Math.sin(tLocal * 0.75);
      ringGroup.rotation.z = (1 - intro) * -0.42;
      const sc = 0.92 + 0.14 * intro;
      ringGroup.scale.set(sc, sc, sc);

      for (let i = 0; i < segs.length; i++) {
        const s = segs[i];
        if (!s.isPop) {
          const segIn = easeOutCubic(clamp((tLocal - i * 0.055) / 0.32, 0, 1));
          s.holder.position.set(0, 0, (1 - segIn) * -0.95);
          s.mat.opacity = 0.25 + 0.72 * segIn;
          s.mat.emissiveIntensity = 0.52 - 0.12 * clamp(popP, 0, 1);
        } else {
          const p = clamp(popP, 0, 1.15);
          const dist = 0.44 * p;
          s.holder.position.set(Math.cos(s.midA) * dist, Math.sin(s.midA) * dist, 0.56 * p);
          if (tLocal < popAt - 0.05) {
            s.mat.color.setHex(0x2c264a);
            s.mat.emissive.setHex(0x16122c);
            s.mat.emissiveIntensity = 0.28;
            s.mat.opacity = 0.62;
            s.lineMat.opacity = 0.35;
          } else {
            s.mat.color.setHex(pal.donutPop);
            s.mat.emissive.setHex(pal.donutPopEm);
            s.mat.emissiveIntensity = 0.72;
            s.mat.opacity = 0.98;
            s.lineMat.opacity = 0.98;
          }
        }
      }
      renderer.render(scene, camera);
    }

    return { renderAt };
  }

  window.KanvisCrystal3D = {
    PALETTES,
    GLYPH_PRESETS,
    createCrystalGlyphEngine,
    createExtrudedDonutEngine
  };
})();
