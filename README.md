# 🎬 Kanvis Director v2.0 — 电影级 AI 导演与一键出片 Skill（MIT）

> **Kanvis 官方网站**：https://kanvis-chen.github.io/kanvis-site/  
> **配套开源剪辑工作台**：https://github.com/Kanvis-chen/kanvis-studio-3.0

从「纯文字分镜表」全面升级为 **真·一键出片 60fps 渲染引擎**：
- **15 套旗舰级 HTML/CSS/SVG 电影动效母镜头**（`KD-01` ～ `KD-15`，告别廉价白板 PPT 感）；
- **3 套原创视觉皮肤一键切换**：`obsidian`（暗黑科技玻璃风）、`editorial`（高级暖灰杂志印刷风）、`swiss`（瑞士极简红黑高对比风）；
- **确定性帧时钟 + CDP 无损直通 FFmpeg**：原生支持 `16:9` / `9:16`、`60fps` 无损管道直出，不产生满盘临时图片；
- **自带自动化质量门禁（`qa_check.py`）**：自动检测分辨率、帧率、时长漂移、黑帧与 >3s 静止死帧；
- **100% 自主原创 MIT 协议**：内置纯数学无版权氛围底乐生成器（`--auto-bgm`），安全商用零侵权。

## 快速开始

### 依赖
- Python 3.10+ + `playwright`（`pip install playwright && playwright install chromium`）
- `ffmpeg` / `ffprobe` 在系统 PATH 中

### 1. 2 秒抽帧预览（先看视觉再渲染）
```bash
python scripts/render.py --plan examples/demo_plan.json --stills "1.5,4.5,7.5,10.5" --out out/stills
```

### 2. 一键渲染 60fps MP4 成片 + 跑质检闸
```bash
python scripts/render.py --plan examples/demo_plan.json --fps 60 --auto-bgm --out out/demo.mp4
python scripts/qa_check.py out/demo.mp4 --expect-duration 12
```

支持传入真实配音与字幕：`--audio voice.wav --srt subs.srt --aspect 9:16 --skin obsidian`。
