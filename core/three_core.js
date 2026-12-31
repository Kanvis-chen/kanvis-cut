/*
 * Kanvis Director v3.5 — Shared Three.js PBR Studio HDRI, Fresnel Crystal Glass & 3D Extruded Typography Builder (Apache-2.0)
 * Dependency: Three.js r160 (MIT) — see THIRD_PARTY_NOTICES.md
 */
(function (global) {
  function buildStudioEnv(renderer, palette) {
    const p = palette || {};
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envSc = new THREE.Scene();
    envSc.background = new THREE.Color(p.envBg ?? 0x10121a);

    const addPanel = (w, h, color, pos, rot) => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide })
      );
      m.position.set(pos[0], pos[1], pos[2]);
      m.rotation.set(rot[0], rot[1], rot[2]);
      envSc.add(m);
    };
    // Overhead cinema softbox strips (mirror-crisp bevel glints)
    addPanel(28, 6.5, 0xffffff, [0, 10, 3], [Math.PI / 2, 0, 0]);
    addPanel(16, 4.0, 0xffffff, [-6, 8, 8], [0.42, 0.5, 0]);
    // Key & rim colored bounce softboxes
    addPanel(18, 16, p.keyLeft ?? 0x93c5fd, [-11, 1, 5], [0, Math.PI / 2.2, 0]);
    addPanel(18, 16, p.keyRight ?? 0xfecdd3, [11, 1, 4], [0, -Math.PI / 2.2, 0]);
    addPanel(24, 9, p.rimBack ?? 0xc4b5fd, [0, 2, -11], [0, 0, 0]);
    addPanel(22, 22, p.floor ?? 0x1f2436, [0, -10, 0], [-Math.PI / 2, 0, 0]);

    const tex = pmrem.fromScene(envSc, 0.02).texture;
    pmrem.dispose();
    return tex;
  }

  function makeFresnelGlassMat(coreHex = 0x1e2230, rimHex = 0xf8fafc, specHex = 0xffffff) {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uCore: { value: new THREE.Color(coreHex) },
        uRim:  { value: new THREE.Color(rimHex) },
        uSpec: { value: new THREE.Color(specHex) },
        uL1:   { value: new THREE.Vector3(-0.42, 0.85, 0.56).normalize() },
        uL2:   { value: new THREE.Vector3(0.72, -0.32, 0.62).normalize() }
      },
      vertexShader: `
        varying vec3 vN; varying vec3 vV; varying vec3 vP;
        void main() {
          vP = position;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vN = normalize(mat3(modelMatrix) * normal);
          vV = normalize(cameraPosition - wp.xyz);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uCore; uniform vec3 uRim; uniform vec3 uSpec;
        uniform vec3 uL1; uniform vec3 uL2;
        varying vec3 vN; varying vec3 vV; varying vec3 vP;
        void main() {
          vec3 N = normalize(vN); vec3 V = normalize(vV);
          float fres = pow(1.0 - abs(dot(N, V)), 1.95);
          vec3 H1 = normalize(uL1 + V); vec3 H2 = normalize(uL2 + V);
          float sp1 = pow(max(abs(dot(N, H1)), 0.0), 30.0);
          float sp2 = pow(max(abs(dot(N, H2)), 0.0), 15.0);
          float topFace = smoothstep(0.45, 0.96, N.y) * 0.68;
          float caustic = smoothstep(0.22, 0.88, sin(vP.x * 2.3 + vP.y * 1.9) * 0.5 + 0.5) * 0.24;
          vec3 col = mix(uCore, uRim, clamp(fres * 1.15 + caustic, 0.0, 1.0));
          col += uSpec * (sp1 * 1.4 + topFace * 0.9);
          col += uRim * (sp2 * 0.6 + fres * 0.6);
          float alpha = clamp(0.32 + fres * 0.58 + sp1 * 0.6 + topFace * 0.34, 0.28, 0.97);
          gl_FragColor = vec4(col, alpha);
        }
      `
    });
  }

  /**
   * Builds a true Z-extruded 3D chrome/metallic/beveled typography mesh from ANY Unicode/Chinese Heavy 900 font
   * by stacking precision-lit depth slices (instant, zero external typeface JSON needed, 100% crisp!).
   */
  function createExtruded3DText(text, opts) {
    const cfg = opts || {};
    const fontFamily = cfg.fontFamily || '"NotoSansSC", "Microsoft YaHei UI", sans-serif';
    const fontPx = Number(cfg.fontPx ?? 210);
    const padX = Math.round(fontPx * 0.24);
    const padY = Math.round(fontPx * 0.24);

    // Measure text accurately
    const mCanvas = document.createElement("canvas");
    const mg = mCanvas.getContext("2d");
    mg.font = `900 ${fontPx}px ${fontFamily}`;
    const mw = Math.ceil(mg.measureText(text).width);
    const cw = Math.max(128, mw + padX * 2);
    const ch = Math.max(128, Math.round(fontPx * 1.24) + padY * 2);

    const makeFaceCanvas = (mode) => {
      const c = document.createElement("canvas");
      c.width = cw; c.height = ch;
      const g = c.getContext("2d");
      g.font = `900 ${fontPx}px ${fontFamily}`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      const cx = cw / 2, cy = ch / 2;

      if (mode === "shadow") {
        // Soft deep drop-shadow halo behind the 3D extruded block for high contrast on bright studio walls
        g.shadowColor = cfg.shadowColor || "rgba(6, 5, 18, 0.92)";
        g.shadowBlur = Math.round(fontPx * 0.22);
        g.shadowOffsetX = 0;
        g.shadowOffsetY = Math.round(fontPx * 0.06);
        g.fillStyle = "rgba(8, 7, 20, 0.72)";
        g.fillText(text, cx, cy);
      } else if (mode === "side") {
        // Dark brushed graphite-metallic extrusion side walls (massive 3D depth separation!)
        const grd = g.createLinearGradient(0, 0, 0, ch);
        grd.addColorStop(0.0, cfg.sideTop || "#64748b");
        grd.addColorStop(0.45, cfg.sideMid || "#334155");
        grd.addColorStop(1.0, cfg.sideBot || "#0f172a");
        g.fillStyle = grd;
        g.fillText(text, cx, cy);
        g.lineWidth = Math.max(2, fontPx * 0.02);
        g.strokeStyle = cfg.sideEdge || "rgba(15, 23, 42, 0.75)";
        g.strokeText(text, cx, cy);
      } else {
        // Crisp pure-white glossy metallic top face with bevel highlight rim
        const grd = g.createLinearGradient(0, padY * 0.5, cw * 0.2, ch - padY * 0.4);
        grd.addColorStop(0.0, cfg.faceTop || "#ffffff");
        grd.addColorStop(0.58, cfg.faceMid || "#f8fafc");
        grd.addColorStop(0.84, cfg.faceLow || "#e2e8f0");
        grd.addColorStop(1.0, cfg.faceBot || "#cbd5e1");
        g.fillStyle = grd;
        g.fillText(text, cx, cy);
        g.lineWidth = Math.max(2, fontPx * 0.018);
        g.strokeStyle = cfg.rimColor || "rgba(255,255,255,0.98)";
        g.strokeText(text, cx, cy);
      }
      return c;
    };

    const shadowTex = new THREE.CanvasTexture(makeFaceCanvas("shadow"));
    const faceTex = new THREE.CanvasTexture(makeFaceCanvas("face"));
    const sideTex = new THREE.CanvasTexture(makeFaceCanvas("side"));
    shadowTex.anisotropy = 4; faceTex.anisotropy = 4; sideTex.anisotropy = 4;

    const worldH = Number(cfg.worldHeight ?? 1.55);
    const worldW = worldH * (cw / ch);
    const planeGeo = new THREE.PlaneGeometry(worldW, worldH);
    const group = new THREE.Group();
    const layers = Math.max(10, Math.min(26, Number(cfg.layers ?? 20)));
    const depth = Number(cfg.depth ?? 0.34);

    // Back soft drop-shadow plate
    const shMesh = new THREE.Mesh(
      planeGeo,
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.85, depthWrite: false })
    );
    shMesh.position.set(0, -0.05, -depth * 0.62);
    shMesh.scale.set(1.04, 1.04, 1);
    group.add(shMesh);

    for (let i = 0; i < layers; i++) {
      const f = i / (layers - 1); // 0 = back, 1 = front
      const isFront = i === layers - 1;
      const mat = new THREE.MeshBasicMaterial({
        map: isFront ? faceTex : sideTex,
        transparent: true,
        alphaTest: 0.08,
        color: isFront ? 0xffffff : new THREE.Color().setScalar(0.42 + f * 0.44),
        depthWrite: true
      });
      const mesh = new THREE.Mesh(planeGeo, mat);
      mesh.position.z = (f - 0.5) * depth;
      group.add(mesh);
    }
    group.userData = { textures: [shadowTex, faceTex, sideTex], geo: planeGeo };
    return group;
  }

  global.KanvisThreeCore = { buildStudioEnv, makeFresnelGlassMat, createExtruded3DText };
})(window);
