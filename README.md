# 🎬 Kanvis Director v3.5 — 开源 AI 动效剪辑导演 Skill（MIT · 可商用）

> **Kanvis 官方网站**：https://kanvis-chen.github.io/kanvis-site/  
> **配套开源剪辑工作台**：https://github.com/Kanvis-chen/kanvis-studio-3.0  
> **大模型 API 兼容中转（国内直连 · 可选）**：https://maxapi.vip/register?aff=JnG8

一套专为 **WorkBuddy / Codex / Claude Code / Antigravity** 等 AI 编程助手打造的**确定性 3D 动效视频导演引擎**：无需打开 AE 或 PR，一句话让 AI 读懂你的口播文案、自动编排 30 套电影级动效分镜、合成逐帧人像三明治夹心，并硬件直出 1080P 30/60fps MP4。

---

## ✨ v3.5 核心特性

- **30 套确定性母镜头（`KD-01` ～ `KD-30`）**：涵盖电影开场、巨型滚数、数据图表、360° 3D 环绕胶片墙、3D 挤出倒角夹心大字、PBR 包装盒、Fresnel 透明冰晶 3D 字母片头、2.5D 一镜到底巡航与 30fps 人声 RMS 声波。
- **5 套可插拔视觉风格包（`styles/*.json`）**：`warm-titanium`（暖钛金影棚）、`dark-studio`（暗黑科技）、`cyber-violet`（菲涅尔冰晶紫青）、`editorial`（暖灰印刷杂志）、`swiss`（瑞士极简红黑）。
- **真·物理级 3D 与电影后处理**：内置 Three.js r160/r170 + 全套 Addons（`RGBELoader` / `GLTFLoader` / `RoundedBoxGeometry` / `UnrealBloomPass`）、Poly Haven CC0 影棚软箱 HDRI、物理阻尼弹簧（`core/springs.js`）与电影辉光/胶片颗粒/扫光层（`core/postfx.js`）。
- **逐帧防抖动态人像抠像（`scripts/person_matte.py`）**：时序 EMA 平滑算法消除静态抠像切手问题，轻松做出「文字/3D 物体从人物背后穿过」的三明治景深效果。
- **零侵权 100% 可商用**：全仓原创 MIT 代码 + 严格筛选的 MIT / Zlib / CC0 开源依赖（完整清单见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)），内置纯数学无版权氛围底乐生成器与自动化质检门禁（`qa_check.py`）。

---

## 🚀 3 分钟快速上手

### 第一步：安装 Skill 到你的 AI 助手

**方式 A · 一键安装（支持 `skills` CLI）**：
```bash
npx skills add Kanvis-chen/kanvis-director
```

**方式 B · Git 克隆（WorkBuddy / Codex / Claude Code 通用）**：
```bash
git clone https://github.com/Kanvis-chen/kanvis-director.git ~/.agents/skills/kanvis-director
```

### 第二步：安装本地渲染环境
需要 Python 3.10+ 与系统 `ffmpeg` / `ffprobe`：
```bash
cd ~/.agents/skills/kanvis-director
pip install -r requirements.txt
playwright install chromium

# 如需开启口播人像逐帧抠像（夹心大字 / 3D 环绕），额外执行：
pip install rembg onnxruntime
```

### 第三步：配置大模型 API（可选 · 用于 AI 自动写分镜）
渲染引擎本身完全离线运行。如果你需要 WorkBuddy / Codex 自动读取口播字幕并编排 `plan.json`，可使用官方 API Key，或使用兼容 OpenAI 格式的国内直连中转站：
1. 注册并创建 API Key：[https://maxapi.vip/register?aff=JnG8](https://maxapi.vip/register?aff=JnG8)
2. 复制 `.env.example` 为 `.env`，填入 `OPENAI_BASE_URL=https://maxapi.vip/v1` 与你的 `OPENAI_API_KEY`（或在 WorkBuddy 模型设置中填入）。

### 第四步：2 秒抽帧预检 → 一键直出 1080P MP4

```bash
# 1. 先抽 4 张关键帧预览效果（2 秒出图，确认视觉后再渲染全片）
python scripts/render.py --plan examples/demo_plan.json --style warm-titanium \
  --stills "1.5,4.5,7.5,10.5" --out out/stills

# 2. 渲染完整 1080P MP4（自动检测 NVENC 硬件加速，无 GPU 自动回退 libx264）
python scripts/render.py --plan examples/demo_plan.json --style warm-titanium \
  --fps 30 --auto-bgm --out out/demo_1080p.mp4

# 3. 跑自动化物理与死帧质检门禁
python scripts/qa_check.py out/demo_1080p.mp4 --expect-duration 12
```

**带真实口播视频与三明治抠像的完整命令**：
```bash
python scripts/person_matte.py --video talk.mp4 --out out/matte.mp4 --stride 2
python scripts/render.py --plan plan.json --avatar talk.mp4 --matte out/matte.mp4 \
  --srt subs.srt --style warm-titanium --auto-bgm --fps 30 --out out/final.mp4
```

---

## 💬 在 WorkBuddy / Codex 中直接这样说话

装好 Skill 后，把你的口播视频放进工作区，直接发指令：

> 「调用 `kanvis-director`，帮我把当前目录下的 `talk.mp4` 按口播节奏配一套 `warm-titanium` 风格的 3D 动效分镜，开场用 360° 环绕胶片墙，重点词用立体夹心大字，先出 4 张抽帧给我看，确认后再渲染 1080P 成片。」

---

## 📁 目录结构

```text
kanvis-director/
├── SKILL.md                  # AI 助手自动发现的 Skill 说明书
├── lenses.json               # 30 套母镜头（KD-01..30）参数注册表
├── core/                     # 物理弹簧、电影 PostFX、Three.js 3D 挤出字、合规门禁
├── styles/                   # 5 套可插拔风格包 JSON
├── lenses/                   # 冰晶 3D 与扩展动效镜头模块
├── engine/                   # 确定性舞台 HTML + MIT/Zlib/CC0 本地依赖
├── scripts/                  # render.py / person_matte.py / qa_check.py
├── examples/                 # 开箱即用的分镜示例 plan.json
├── LICENSE                   # MIT License
└── THIRD_PARTY_NOTICES.md    # 全部第三方开源与 CC0 声明
```

---

## 📄 开源协议与免责声明

本项目自有源码采用 [MIT License](LICENSE)，所有内置第三方库与 HDRI 均遵循 MIT / Zlib / CC0 协议（见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)），**可安全用于个人及商业视频制作与二次开发**。请勿使用本工具复刻他人受版权保护的原画、音频或冒用他人商标。
