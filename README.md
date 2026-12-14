# 🎬 Kanvis Editorial Director · 50 套 Vox 杂志风原创口播导演 Skill

> **在线实播 50 套原创镜头（60fps + 0.3x 慢放）**：https://kanvis-chen.github.io/kanvis-site/motion-templates/  
> **配套开源剪辑工作台**：https://github.com/Kanvis-chen/kanvis-studio-3.0  
> **Kanvis 官方网站**：https://kanvis-chen.github.io/kanvis-site/

让你的 AI 助手（Claude Code / Codex / Cursor / WorkBuddy / Antigravity）化身 **Vox 杂志编辑部级口播导演**：丢进任意口播逐字稿或 SRT 字幕，自动完成情绪节拍切分，从 **50 套 100% 独立原创口播镜头（`KV-01` ～ `KV-50`）** 中精准选镜并输出完整分镜表与动效指令。

## 视觉风格与特性

- **Vox 编辑部杂志美学**：暖米白新闻纸纹理（`#F6F3EA`）+ 标志性荧光高亮黄（`#FFE600`）+ 炭黑社论排版 + 印刷硬投影纸卡 + 暗炭黑跨页反差；
- **7 大类 50 套完整覆盖**：运镜与空间（9）、人物与合成（9）、入场与退场（11）、文字与数据（9）、材质与光影（5）、曲线与节奏（3）、包装与组件（4）；
- **100% 独立源码**：`SKILL.md`、`lenses.json` 及在线 Canvas 2D 渲染引擎全部独立编写，MIT 协议开源免费使用。

## 快速使用

直接将本仓库的 `SKILL.md` 与 `lenses.json` 放入你的 Agent Skills 目录（如 `~/.agents/skills/kanvis-director/` 或 `~/.claude/skills/kanvis-director/`），然后对 AI 说：

```text
请用 kanvis-director 为下面这段口播逐字稿生成完整分镜表和关键镜头动效参数：
（粘贴你的逐字稿或 SRT 字幕）
```

## 目录结构

- `SKILL.md`：导演原则、标准 4 步流程与 50 套镜头速查表
- `lenses.json`：50 套原创镜头结构化元数据（`KV-01` ～ `KV-50`）
