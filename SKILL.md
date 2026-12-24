---
name: kanvis-director
description: Kanvis AI 导演与一键出片 Skill v2.0（MIT 原创）。输入口播稿、SRT 字幕或配音，自动切分节拍、调用 15 套旗舰级 HTML/CSS 电影动效镜头与 3 套原创高质感皮肤（Obsidian 暗黑科技玻璃 / Editorial 高级杂志印刷 / Swiss 瑞士高对比），通过确定性帧时钟 + CDP 无损直通 FFmpeg 一键输出 60fps MP4（横竖双画幅）并自动跑质量门禁。
---

# Kanvis Director v2.0 · AI 导演与一键出片工作流（MIT 原创）

> **核心升级（v2.0）**：告别纯文字分镜表与简陋 Canvas 2D 白板框。采用 **HTML/CSS/SVG 电影级排版引擎 + 确定性时间轴 `window.renderAt(t)` + Playwright CDP 无损帧直通 FFmpeg**，一条命令即可直接渲染 1080p 60fps MP4（原生支持 `16:9` 与 `9:16`），零临时帧碎片、100% 自主版权。

---

## 一、3 套原创视觉皮肤（一键换肤）

| Skin ID | 视觉气质 | 适用题材 |
| :--- | :--- | :--- |
| **`obsidian`** | 暗黑科技玻璃风（深空黑底 + 幽蓝/翠绿微光 + 磨砂玻璃卡） | AI 工具教程、效率工作流、软件发布、极客科普 |
| **`editorial`** | 高级暖灰印刷杂志风（米白纸纹 + 墨绿强调 + 细微胶片颗粒） | 商业复盘、一人公司深度拆解、人物与观点长文 |
| **`swiss`** | 瑞士极简红黑高对比风（纯白/深黑 + 锐利绯红锚点 + 大数字） | 前 3 秒情绪钩子、反常识打假、高传播流量爆款 |

---

## 二、15 套旗舰级电影动效母镜头（`KD-01` ～ `KD-15`）

| 编号 | 镜头名 | 适用场景 | 关键字段（`data`） |
| :--- | :--- | :--- | :--- |
| `KD-01` | 电影级大字开场 | 前 3 秒破题、主标题亮相 | `kicker`, `title`, `subtitle` |
| `KD-02` | 巨型数字滚动重击 | 成本账本、营收、效率倍增证据 | `kicker`, `prefix`, `value`, `suffix`, `label`, `delta` |
| `KD-03` | 三联磨砂玻璃卡 | 三步实操法、三大核心卖点 | `kicker`, `title`, `items[{tag,title,desc}]` |
| `KD-04` | 左右高对比分屏 | 旧做法 vs 新工作流反差 | `leftTag`, `leftTitle`, `leftDesc`, `rightTag`, `rightTitle`, `rightDesc` |
| `KD-05` | 印刷引文荧光扫过 | 金句强调、报告/文章重点标注 | `source`, `kicker`, `lead`, `highlight` |
| `KD-06` | 拟真暗黑终端构建 | CLI/AI 自动化过程实证 | `lines[]` |
| `KD-07` | 三节点自动化链路 | 输入 → 处理 → 交付系统图 | `kicker`, `title`, `nodes[{n,t,s}]` |
| `KD-08` | 柱状趋势错峰生长 | 增长对比、多周复盘数据 | `kicker`, `title`, `bars[{l,v,hi}]` |
| `KD-09` | 折线复利拐点图 | 流量爆发点、复利增长曲线 | `kicker`, `title`, `inflection` |
| `KD-10` | 聚光灯压暗清单 | 4 条避坑指南/步骤逐条聚焦 | `kicker`, `rows[]` |
| `KD-11` | 3D 双面翻牌反转 | 常见误区 → 商业真相认知反转 | `frontTag`, `frontTitle`, `backTag`, `backTitle` |
| `KD-12` | 结论印章砸落微震 | 盖棺定论、实测通过强态度 | `kicker`, `title`, `desc`, `stamp` |
| `KD-13` | 无限画布相机巡航 | 三阶段演进平滑横移展示 | `stops[{n,t}]` |
| `KD-14` | 软件窗口特性聚焦 | 工具界面卖点高亮展示 | `windowTitle`, `kicker`, `title`, `desc` |
| `KD-15` | 高级落版行动卡 | 结尾引导关注、回复关键词与官网 | `kicker`, `title`, `subtitle`, `cta` |

---

## 三、标准 3 步一键出片工作流

### 第 1 步：生成 `plan.json` 分镜工程
读取用户的口播稿 / SRT 字幕，按每 3–4.5 秒一个视觉切换的节奏编写 `plan.json`（参考 `examples/demo_plan.json`），支持单镜独立覆盖 `skin`。

### 第 2 步：2 秒抽帧审美预检（必做）
先抽关键帧目检，确认留白、字号反差与视觉层次达标后再渲整片：
```bash
python scripts/render.py --plan examples/demo_plan.json --stills "1.5,4.5,7.5,10.5" --out out/stills
```

### 第 3 步：60fps 无损管道直出 MP4 + 自动质检闸
```bash
# 渲染 60fps MP4（支持传入 --audio 配音与 --srt 字幕；无配音可加 --auto-bgm 自动合成无版权氛围底乐）
python scripts/render.py --plan examples/demo_plan.json --fps 60 --auto-bgm --out out/demo.mp4

# 自动化质检（校验分辨率、帧率、时长、黑帧、>3秒静止死帧）
python scripts/qa_check.py out/demo.mp4 --expect-duration 12
```

---

## 四、合规与原创声明
- 本 Skill 全部引擎代码、视觉皮肤、动画曲线与合成音效均为 **Kanvis 独立原创（MIT License）**，可安全用于个人与商业视频生产、课程交付与二次开源。
- 严禁在对外商用视频中混入非商用协议工具（如 PolyForm Noncommercial）或未核验版权的第三方 BGM。
