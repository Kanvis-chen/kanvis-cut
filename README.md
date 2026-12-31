<p align="center">
  <img src="assets/kanvis-cut-icon.svg" alt="Kanvis Cut" width="88" />
</p>

<h1 align="center">🎬 Kanvis Cut v4.0 — 开源 AI 动效剪辑 Skill（Apache-2.0 · 可商用）</h1>

<p align="center">
  <strong>一句话让 WorkBuddy / Codex / Claude Code / Antigravity 自动剪口播、加字幕、配 37 套电影级 2D/3D 与实操教程动效</strong>
</p>

<p align="center">
  <a href="https://github.com/Kanvis-chen/kanvis-studio-updates/releases/latest"><strong>⚡ 免费桌面完整版下载</strong></a>
  &nbsp;·&nbsp;
  <a href="https://kanvis-chen.github.io/kanvis-site/"><strong>🌐 官方网站 (Kanvis Site)</strong></a>
  &nbsp;·&nbsp;
  <a href="https://github.com/Kanvis-chen/kanvis-studio-3.0"><strong>🖥️ 开源工作台 (Kanvis Studio 3.0)</strong></a>
  &nbsp;·&nbsp;
  <a href="https://maxapi.vip/register?aff=JnG8"><strong>⚡ 国内直连 API 通道 (MaxAPI · 可选)</strong></a>
  &nbsp;·&nbsp;
  <a href="https://x.com/kanvis_chen"><strong>𝕏 @kanvis_chen</strong></a>
</p>

---

> 原仓库 `Kanvis-chen/kanvis-director` 现已正式更名升级为 **`Kanvis-chen/kanvis-cut` v4.0**（旧链接自动跳转，所有 Star 与提交记录完整保留）。

不用打开 AE / PR，也不用买高价按分钟计费的剪辑会员——把你的口播原片、字幕或录屏交给 AI 助手，直接用大白话提修改要求，**Kanvis Cut** 自动编排分镜并硬件直出 **1080P 30/60fps 电影级动效成片**。

## ✨ v4.0 核心能力

- **37 套确定性母镜头（`KD-01` ～ `KD-37`）**：
  - **v4.0 全新实操教程套件（`KD-31`～`KD-37`）**：三明治人后剪辑时间轴/红色播放头、60 刻度表盘 + 3 卡扇形展开、3D 微斜卡片网格聚光、2.5x 光学 `log-zoom` 微距录屏舞台、跟随光标打字机 + 双栏实时指令联动预览、多素材→手绘箭头→技能一键复用卡；
  - **经典商业与 3D 冰晶套件（`KD-01`～`KD-30`）**：360° 圆柱胶片墙、PBR 包装盒、Fresnel 透明冰晶 3D 字母片头、2.5D 一镜到底巡航、30fps 人声 RMS 声波、10 段立体比例环图等。
- **6 套可插拔风格包（`styles/*.json`）**：`tutorial-dark`（v4.0 主推实操暗黑）、`warm-titanium`、`dark-studio`、`cyber-violet`、`editorial`、`swiss`。
- **确定性手绘笔触 + 电影级运动质感**：
  - 零 `Math.random()` 确定性种子手绘引擎（`core/rough_annotations.js`）：双笔触红圈、斜刷红划线、手绘箭头、三撇爆闪、点击水波纹；
  - 多目标叠加弹簧 `Track` + 光学 `log-zoom`（`core/springs.js`）+ 全屏↔右上角圆窗平滑变形（`window-to-pip` / `pip-to-window`）+ 180° 快门子帧动态模糊（`--motion-blur 3|5`）。
- **双路零延迟视频喂入**：同时支持 `--avatar <口播.mp4>`、`--matte <动态抠像.mp4>` 与 `--screen <真实软件录屏.mp4>`，零 `file://` CORS 污染。
- **100% Apache-2.0 原创可商用**：零 AGPL / 非商用依赖（完整许可清单见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)），内置纯数学无版权氛围底乐生成器（`--auto-bgm`）与成片死帧/黑屏质检（`scripts/qa_check.py`）。

---

## 🚀 3 分钟快速上手

### 第一步：安装 Skill 到你的 AI 助手

**方式 A · 一键安装（支持 `skills` CLI）**
```bash
npx skills add Kanvis-chen/kanvis-cut
```

**方式 B · Git 克隆（WorkBuddy / Codex / Claude Code / Antigravity 通用）**
```bash
# WorkBuddy 用户：
git clone https://github.com/Kanvis-chen/kanvis-cut.git ~/.workbuddy/skills/kanvis-cut

# 通用 Agents / Codex / Claude Code 用户：
git clone https://github.com/Kanvis-chen/kanvis-cut.git ~/.agents/skills/kanvis-cut
```

### 第二步：安装本地渲染依赖
需要 Python 3.10+ 与系统 `ffmpeg` / `ffprobe`：
```bash
cd ~/.workbuddy/skills/kanvis-cut
pip install -r requirements.txt
playwright install chromium

# 可选：如需启用「人后夹心大字 / 3D 环绕」动态抠像（KD-17 / KD-31）
pip install rembg onnxruntime

# 运行环境自检
python scripts/check_env.py
```

### 第三步：配置大模型 API（可选 · 用于 AI 自动编排分镜）
渲染引擎本身 **100% 本地离线免费运行**。如果你需要 AI 助手自动读取口播字幕并生成/修改 `plan.json`，可使用官方 API Key，或使用兼容 OpenAI 格式的国内直连按量通道（免海外卡）：

1. 注册并创建 API Key：[https://maxapi.vip/register?aff=JnG8](https://maxapi.vip/register?aff=JnG8)
2. 复制 `.env.example` 为 `.env`，填入 `OPENAI_BASE_URL=https://maxapi.vip/v1` 与你的 `OPENAI_API_KEY`（或在 WorkBuddy / Codex 模型设置中填入）。

### 第四步：一键出片或预览关键帧
```bash
# 抽取关键帧 PNG 快速验收（支持 --screen 真实录屏）
python scripts/render.py \
  --plan examples/demo_v4_tutorial.json \
  --style tutorial-dark \
  --stills "0.5,2.0,5.0,10.0" \
  --out ./preview_stills

# 硬件直出 1080P MP4（含 3 子帧动态模糊 + 无版权氛围 BGM）
python scripts/render.py \
  --plan examples/demo_v4_tutorial.json \
  --avatar talk.mp4 \
  --screen screen.mp4 \
  --srt subtitles.srt \
  --style tutorial-dark \
  --motion-blur 3 \
  --auto-bgm \
  --fps 30 \
  --out ./demo_1080p.mp4
```

---

## 🖥️ 搭配 Kanvis Studio 桌面剪辑工作台

如果你更习惯可视化拖拽多轨时间轴、画布打点让 AI 改片、一键加 3D 倾斜与局部放大镜，推荐搭配配套桌面端 **[Kanvis Studio 3.0](https://github.com/Kanvis-chen/kanvis-studio-3.0)**（免配环境桌面版一键下载：[Releases](https://github.com/Kanvis-chen/kanvis-studio-updates/releases/latest)），内置 MCP 一键连接 WorkBuddy / Codex / Gemini / Claude Code，并支持自有 API 或国内直连通道。

---

## 📁 仓库结构

```text
kanvis-cut/
├── SKILL.md                   # AI 助手统一技能说明书
├── README.md                  # 项目文档
├── .env.example               # 可选 API 与路径配置模板
├── lenses.json                # 37 套母镜头（KD-01..37）参数注册表
├── core/
│   ├── springs.js             # 多目标叠加阻尼弹簧 Track + 光学 log-zoom
│   ├── rough_annotations.js   # 确定性种子手绘红圈 / 划线 / 箭头 / 爆闪 / 水波纹
│   ├── postfx.js              # 电影辉光 / 胶片颗粒 / 扫光
│   ├── three_core.js          # Three.js PBR / 3D 挤出中文字基础层
│   └── compliance.py          # 版权卫生门禁与本地图标解析
├── lenses/
│   ├── tutorial_lenses.js     # v4.0 实操教程与光学微距录屏套件（KD-31..37）
│   ├── crystal_stage.js       # 冰晶 2.5D/UI 套件
│   └── crystal_three.js       # Three.js 菲涅尔透明冰晶 3D 套件
├── styles/                    # 6 套可插拔风格包（tutorial-dark 等）
├── engine/                    # 主舞台 HTML + 离线 vendor（Three.js / HDRI / troika）
├── scripts/
│   ├── check_env.py           # 环境与可选 API 自检
│   ├── person_matte.py        # 时序防抖动态人像抠像
│   ├── render.py              # 确定性 MP4 / 静帧渲染器
│   └── qa_check.py            # 成片物理与死帧质量门禁
├── examples/                  # v3 / v4 示例分镜 JSON
├── LICENSE                    # Apache License 2.0
├── NOTICE                     # 版权与商标声明
└── THIRD_PARTY_NOTICES.md     # 第三方开源许可声明
```

## 📄 License

[Apache License 2.0](LICENSE) — 允许个人学习、二次开发与商业项目使用（请保留原作者版权声明、[NOTICE](NOTICE) 与 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)）。
