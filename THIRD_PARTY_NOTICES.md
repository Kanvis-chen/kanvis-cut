# Third-Party Notices & Open-Source Attribution

`kanvis-director` (v4.0, MIT License) contains 100% original Kanvis clean-room GLSL shaders, procedural 3D geometry builders, damped superposition spring physics (`core/springs.js`), deterministic seeded rough SVG annotation generator (`core/rough_annotations.js`), PostFX compositor (`core/postfx.js`), modular style packs (`styles/*.json`), 37 mother lenses (`KD-01..37`), and rendering scripts.

## Bundled / Linked Open-Source Components

### 1. Three.js (r160 UMD & r170 ESM + Addons)
- **Repository**: https://github.com/mrdoob/three.js
- **License**: MIT License (`engine/vendor/three/LICENSE`)
- **Copyright**: Copyright © 2010–2026 three.js authors
- **Usage**: Deterministic WebGL PBR, `RoomEnvironment`, `RGBELoader`, `GLTFLoader`, `RoundedBoxGeometry`, `EffectComposer` / `UnrealBloomPass` / `OutputPass`, Fresnel crystal glass, and 3D extruded typography rendering (`engine/vendor/three.min.js`, `engine/vendor/three/`).

### 2. pmndrs/postprocessing (v6.36.4)
- **Repository**: https://github.com/pmndrs/postprocessing
- **License**: Zlib License (`engine/vendor/postprocessing/LICENSE.md`)
- **Usage**: Cinema-grade mipmap bloom, multisampled HDR post-processing, vignette, and tone-mapping pipeline (`engine/vendor/postprocessing/`).

### 3. troika-three-text (v0.52.3) & Runtime Utilities
- **Repository**: https://github.com/protectwise/troika
- **License**: MIT License (`engine/vendor/troika/LICENSE`, plus MIT/ISC licenses for `troika-three-utils`, `troika-worker-utils`, `bidi-js`, `webgl-sdf-generator`)
- **Usage**: GPU MSDF crisp 3D WebGL typography supporting CJK & variable fonts (`engine/vendor/troika/`).

### 4. Poly Haven Studio HDRI (`studio_small_09_1k.hdr`)
- **Source**: https://polyhaven.com/a/studio_small_09
- **License**: CC0 1.0 Universal (Public Domain Dedication)
- **Usage**: Real 32-bit HDR studio softbox environment map for physical chrome/glass reflections (`engine/vendor/hdri/studio_softbox_1k.hdr`).

### 5. Fonts
- **Noto Sans SC Variable (`NotoSansSC-VF.ttf`)**: SIL Open Font License 1.1 (OFL-1.1), served dynamically from local Kanvis SSOT runtime via `/fonts/NotoSansSC-VF.ttf` (weights 100–900).
- **Consolas / Segoe UI Black / Arial Black**: System fonts used only for local rendering.

### 6. Official Brand Icons
- **Source**: Referenced dynamically via `brand:<key>` from `03_项目执行库_projects/00_公共资产与底模/ASSET_INDEX.json` for nominative editorial/tutorial identification only; trademarks remain the property of their respective owners.

## Clean-Room Mathematical & Architectural References (MIT / Apache-2.0 Only)

The following permissively licensed open-source projects served purely as conceptual/mathematical design references (zero verbatim code copied; all code in `kanvis-director` is independently written from scratch under MIT):

- **rough-stuff/rough** & **rough-stuff/rough-notation** (MIT License): Conceptual inspiration for organic multi-pass sketchy hand-drawn SVG circle/underline annotations (independently implemented as deterministic seeded Mulberry32 Bezier paths in `core/rough_annotations.js`).
- **siddharthvaddem/openscreen** (MIT License): Conceptual inspiration for Screen-Studio-style focus-point zoom transforms and click ripple visual feedback.
- **AbubakrChan/product-launch-motion** (MIT License): Conceptual inspiration for superposition spring tracks, optical log-space zoom interpolation, one-shape morphing, and 180-degree shutter-angle subframe motion blur.
- **Agentchengfeng/chengfeng-videocut-skills** (Apache-2.0): Companion workflow reference for pixel-measured annotation bounds and motion-window cue gating.
- **jinchenma-ai-video-editing** (MIT License): Companion workflow reference for 2.5D stage coordinates and face-centered circular PIP framing.

## License Exclusion Guarantee

No code, templates, assets, or shaders from non-commercial (`PolyForm Noncommercial`), copyleft (`GPL`/`AGPL`), proprietary (`All Rights Reserved`), or unlicensed repositories are included in or redistributed by `kanvis-director`.
