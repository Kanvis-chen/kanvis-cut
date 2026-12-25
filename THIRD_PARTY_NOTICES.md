# Third-Party Notices

`kanvis-director` (v3.5, MIT License) contains 100% original Kanvis GLSL shaders, procedural 3D geometry builders, damped spring physics, PostFX compositor, modular style packs, and deterministic rendering scripts.

All bundled third-party components are strictly permissive open-source or Public Domain (CC0) licenses safe for commercial video production and redistribution:

## 1. Three.js (r160 UMD & r170 ESM + Addons)
- **Repository**: https://github.com/mrdoob/three.js
- **License**: MIT License (`engine/vendor/three/LICENSE`)
- **Copyright**: Copyright © 2010–2026 three.js authors
- **Usage**: Deterministic WebGL PBR rendering, `RoomEnvironment`, `RGBELoader`, `GLTFLoader`, `RoundedBoxGeometry`, `EffectComposer` / `UnrealBloomPass` / `OutputPass`, Fresnel crystal glass, and 3D extruded typography (`engine/vendor/three.min.js`, `engine/vendor/three/`).

## 2. pmndrs/postprocessing (v6.36.4)
- **Repository**: https://github.com/pmndrs/postprocessing
- **License**: Zlib License (`engine/vendor/postprocessing/LICENSE.md`)
- **Usage**: HDR mipmap bloom, multisampled post-processing, vignette, and tone-mapping pipeline (`engine/vendor/postprocessing/`).

## 3. troika-three-text (v0.52.3) & Runtime Utilities
- **Repository**: https://github.com/protectwise/troika
- **License**: MIT License (`engine/vendor/troika/LICENSE`, plus MIT/ISC licenses for `troika-three-utils`, `troika-worker-utils`, `bidi-js`, `webgl-sdf-generator`)
- **Usage**: GPU MSDF crisp 3D WebGL typography supporting CJK and variable fonts (`engine/vendor/troika/`).

## 4. Poly Haven Studio HDRI (`studio_small_09_1k.hdr`)
- **Source**: https://polyhaven.com/a/studio_small_09
- **License**: CC0 1.0 Universal (Public Domain Dedication)
- **Usage**: 32-bit HDR studio softbox environment map for physical chrome/glass reflections (`engine/vendor/hdri/studio_softbox_1k.hdr`).

## 5. Pure-Math Ambient BGM Fallback
- **Source**: 100% procedurally synthesized in `scripts/render.py` via NumPy sine/harmonic waves (`--auto-bgm` fallback when no custom `--bgm` file is supplied). Zero external audio samples, zero copyright restrictions.
