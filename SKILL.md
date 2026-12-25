---
name: kanvis-director
description: Kanvis 统一 AI 动效剪辑导演与一键出片 Skill v3.5（100% MIT 原创 · 可商用）。采用「1 套确定性渲染引擎 + 5 套可插拔风格包 styles/*.json + 30 套母镜头 KD-01..30」架构。内置物理阻尼弹簧曲线（core/springs.js）、PostFX 电影光效层（辉光/颗粒/暗角/扫光/闪白）、Three.js r160/r170 影棚 HDRI 环境反射 + Fresnel 冰晶玻璃着色器 + 3D 挤出倒角中文字、口播人物 7 态图层机、逐帧防抖人像抠像（person_matte.py）、30fps 人声 RMS 声波、无版权纯数学底乐与自动化质量门禁（qa_check.py）。适用于 WorkBuddy、Codex、Claude Code 等支持读写文件与命令执行的 AI 编程助手。
---

# Kanvis Director v3.5 · AI 动效剪辑导演 Skill（MIT）

> **开源仓库**：https://github.com/Kanvis-chen/kanvis-director  
> **配套官方网站**：https://kanvis-chen.github.io/kanvis-site/  
> **大模型 API 兼容中转（可选 · 国内直连）**：https://maxapi.vip/register?aff=JnG8

本 Skill 把「写分镜 → 预览抽帧 → 合成 3D 动效与人像夹心 → 直出 1080P MP4 → 自动化质检」封装成一套 100% 确定性、可复用、零版权风险的本地渲染引擎。

---

## 一、快速接入（WorkBuddy / Codex / Claude Code）

### 1. 安装 Skill
将本仓库放到你的 AI 助手 Skill 目录即可自动识别：
- **一键 CLI 安装**（支持 `skills` CLI 的客户端）：
  ```bash
  npx skills add Kanvis-chen/kanvis-director
  ```
- **手动 Clone 安装**（通用）：
  ```bash
  git clone https://github.com/Kanvis-chen/kanvis-director.git ~/.agents/skills/kanvis-director
  ```

### 2. 安装本地渲染依赖
```bash
pip install -r requirements.txt
playwright install chromium
# 如需口播人物逐帧抠像（三明治夹心大字 / 3D 环绕穿插），再安装：
pip install rembg onnxruntime
```
确保 `ffmpeg` 和 `ffprobe` 已在系统 `PATH` 中（或通过环境变量 `FFMPEG_BIN` 指定）。

### 3. 可选：配置大模型 API（让 AI 自动编排分镜 `plan.json`）
使用本 Skill 时，渲染本身完全在本地离线运行；若你需要 AI 助手自动读口播字幕并编排分镜 `plan.json`，可使用官方 API Key，或配置国内直连的 OpenAI 兼容接口（参考 `.env.example`）：
- 注册获取 API Key：https://maxapi.vip/register?aff=JnG8
- 配置 `OPENAI_BASE_URL=https://maxapi.vip/v1` 与 `OPENAI_API_KEY=<你的 Key>`。

---

## 二、5 套可插拔视觉风格包（`styles/*.json`）

| Style ID | 视觉与动效特点 | 适用场景 |
| :--- | :--- | :--- |
| **`warm-titanium`** | 暖钛金影棚斜射光场 + 双层磨砂白卡 + 弹簧 `punchy` + 辉光/颗粒 | AI 工具实操教程、3D 环绕复刻、爆款知识口播 |
| **`dark-studio`** | 暗黑哑光石墨灰 `#25252D` + 聚焦光框 + 高对比粗体字幕 | 暗黑科技口播、软件架构拆解 |
| **`cyber-violet`** | 暗紫青菲涅尔冰晶玻璃 + 柔光辉光 + `heavy` 弹簧 | 3D 冰晶片头、品牌发布、立体比例数据演示 |
| **`editorial`** | 暖纸米白印刷纹 + 墨绿强调 + `smooth` 缓动 | 商业复盘、一人公司深度认知 |
| **`swiss`** | 瑞士极简高对比红黑 + `snappy` 弹簧 | 前 3 秒强钩子、反常识打假 |

---

## 三、30 套内置母镜头速查（`KD-01` ～ `KD-30`）

完整参数 Schema 见 `lenses.json`：
- **Classic 卡片与图表（`KD-01`～`KD-15`）**：电影开场 / 巨型滚数 / 三联卡 / 左右对比 / 荧光引文 / 暗黑终端 / 三节点链路 / 柱状图 / 折线拐点 / 聚光清单 / 3D 翻牌 / 印章砸落 / 无限画布 / 窗口聚焦 / 落版 CTA。
- **口播 + PBR 3D + 2.5D 微交互（`KD-16`～`KD-22`）**：360° 圆柱胶片墙 / 身后轨道+3D 挤出夹心大字 / PBR 包装盒 / Fresnel 金属玻璃徽标 / 2.5D 一镜到底巡航 / 双层磨砂 AI 助手沙盘 / 30fps 人声 RMS 声波+扇形叠卡。
- **冰晶 3D 与微距包装（`KD-23`～`KD-30`）**：双标发光连线 + 斜光柱扫屏 / Three.js 菲涅尔透明冰晶 3D 字母片头 / 无框星芒数字 / 三明治抠像身后图标爆发 / 2.5x 微距 UI 推拉 / 双重圆形 Iris 权限盾牌 / 流动波纹打字机指令卡 / 3D 翻转算账与立体倒角环图。

---

## 四、标准执行流程（AI 助手调用规范）

收到用户的口播视频或文案后，严格按以下 4 步执行：

1. **规划分镜 `plan.json`**：根据口播时长、节奏和情绪，从 `lenses.json` 中挑选镜头（`KD-01..30`）与风格包（`--style`），写入 `plan.json`（参考 `examples/demo_plan.json` 与 `examples/demo_v3_pro.json`）。
2. **可选：生成动态人像前景抠像（仅当分镜含 `person: "behind"` 时）**：
   ```bash
   python scripts/person_matte.py --video talk.mp4 --out out/matte.mp4 --stride 2
   ```
3. **Gate A 抽帧预检（2 秒先看静帧，再渲染全片）**：
   ```bash
   python scripts/render.py --plan plan.json --avatar talk.mp4 --matte out/matte.mp4 \
     --style warm-titanium --stills "0.5,3.5,7.5,11.0" --out out/stills
   ```
4. **渲染 1080P MP4 + 自动质量门禁**：
   ```bash
   python scripts/render.py --plan plan.json --avatar talk.mp4 --matte out/matte.mp4 \
     --style warm-titanium --auto-bgm --fps 30 --out out/final_1080p.mp4
   python scripts/qa_check.py out/final_1080p.mp4 --expect-duration 12
   ```

---

## 五、版权与商用声明

- 本 Skill 所有源码、着色器、动效物理模块及脚本均基于 **MIT License** 开源，可自由用于个人及商业视频制作。
- 第三方依赖（Three.js MIT、postprocessing Zlib、troika-three-text MIT、Poly Haven HDRI CC0）详见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
- 禁止在对外商业视频中照搬他人受版权保护的原画、音频或创作者商标；内置 `core/compliance.py` 支持自定义拦截词表。
