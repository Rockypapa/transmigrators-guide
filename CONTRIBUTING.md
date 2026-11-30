# 贡献指南 · Contributing Guide

感谢你愿意参与「穿越者指南」。这是一个**内容驱动 + 完全离线**的项目，所以这里的规矩跟普通前端仓库不太一样：代码要过 `build`，内容要过**构建门禁**，两者都不许绕过。

先读这三份文档，再动手：

| 文档 | 什么时候看 |
|---|---|
| [项目提纲](docs/01-项目提纲.md) | 想加新模块 / 调整产品结构 |
| [内容规范](docs/02-内容规范.md) | 想加条目、改章节、动数据字段 |
| [项目开发文档](docs/12-项目开发文档.md) | 想改前端、动数据模型、查已知限制 |

---

## 1. 环境要求

| 项 | 要求 |
|---|---|
| Node.js | ≥ 20.19，推荐 22 LTS（Vite 8 要求） |
| npm | ≥ 10 |
| Git | 任意近期版本 |
| 移动端构建（可选） | Android Studio / Xcode，配合 Capacitor |

```bash
git clone https://github.com/Rockypapa/transmigrators-guide.git
cd transmigrators-guide/app
npm install
npm run dev          # http://localhost:5173
```

仓库结构：

```
├── app/             React 19 + TypeScript + Vite 前端，Capacitor 打包 Android/iOS
│   └── src/data/    seed.json —— 由 content/ 构建产出，不要手改
├── content/         内容源：Markdown（带 frontmatter）+ JSON（分类 / 坐标 / 图纸）
├── docs/            项目提纲、内容规范、各期交付说明、开发文档
├── tools/           build-content.mjs 内容管线和地图数据脚本
└── .vscode/         调试与任务配置（F5 直接起开发服务器）
```

---

## 2. 三条设计约束，任何 PR 都不能破坏

1. **完全离线** —— 不许引入任何运行时网络请求（CDN 字体、远程 API、在线统计）。
2. **省电即保命** —— 暗色优先、避免长驻高频定时器 / 大范围重绘。
3. **时间轴组织一切** —— 每条内容都要回答「这是哪个时代的东西」，缺时代字段的内容不予合并。

---

## 3. 内容贡献

### 3.1 目录约定

| 板块 | 路径 | 文件形态 |
|---|---|---|
| 求生指南 | `content/survival/` | 一篇一条目 `.md` |
| 疾病医学 | `content/medical/` | 一篇一条目 `.md` |
| 科技目录 | `content/tech-tree/` | 节点 JSON + 长文 `.md` |
| 金手指图纸 | `content/golden-finger/` | 图纸 JSON（SVG 内联） |
| 矿藏图鉴 | `content/minerals/sites/` | 按分类拆分的 JSON |
| 王朝 / 疆域 | `content/timeline/`、`content/maps/` | JSON |

### 3.2 硬性门禁（`npm run content:build` 会逐条校验）

- **固定八节**：求生与医学条目必须严格按八节顺序，标题文字不允许自创、不允许缺节，否则构建直接失败。
- **字段完整**：`id` / `title` / `category` / 时代范围等必填字段缺一个就报错；`id` 全局唯一，重复即报错。
- **门类存在**：条目的 `category` 必须已登记在对应 `categories.json`，且每个门类下不能空。
- **矿点坐标**：经度 ∈ [-180, 180]，纬度 ∈ [-85, 85]，坐标是近似位置，不追求测绘精度。
- **图纸校验**：`view` 必须是 `"0 0 w h"` 四段；每个部件必须有编号标注、每个标注必须对应部件；正文禁止 `<script>`、`javascript:` 和 `on*` 事件属性。
- **图纸必须有归属**：每张图纸必须挂在某个科技条目或科技节点下，孤儿图纸报错。

> 校验不通过时先修源文件，**不要**改 `tools/build-content.mjs` 放宽规则。确需调整规则，单独开 PR 说明理由。

### 3.3 内容质量要求

- **史实类**：年代存疑就用 `disputed` 字段标注并写出异说，不要把一家之言写成定论。
- **工艺/医学类**：必须写清适用人群、禁忌、失败率或毒性。不提供危险操作的具体注射剂量。
- **可行性分级**：科技条目必须标注五级可行性（徒手可做 / 需作坊 / 需工场 / 需工业基础 / 仅作参考），芯片、合成氨一类只讲原理的项目不要给手工制作路径。
- **出处**：新增或修改史实、工艺参数，在 PR 描述里附资料来源。引用体例见 [全球历史资料汇编](docs/04-全球历史资料汇编.md)。

### 3.4 提交内容前跑一遍

```bash
cd app
npm run content:build   # 门禁校验 + 重建 seed.json
npm run lint
npm run build           # tsc -b && vite build
```

`app/src/data/seed.json` 是构建产物，**要跟着内容改动一起提交**，否则线上数据不会更新。

---

## 4. 代码贡献

- 技术栈：React 19 + TypeScript + Vite 8 + Capacitor；样式为原生 CSS，无 UI 框架。
- 状态管理保持轻量，不要引入 Redux / 大型状态库。
- 大列表、地图、地球仪等重渲染路径，改动请附帧率或体积对比。
- 新增依赖需在 PR 里说明：为什么不能用现有能力实现、对安装包体积的影响。
- 提交前必须通过 `npm run lint`、`npm run build`。

---

## 5. 提交与 PR 规范

### 分支

从 `main` 切分支，命名：

```
feat/tech-steam-engine      新功能
fix/globe-drag-inertia      缺陷修复
content/survival-water      内容新增
docs/contributing           文档
```

### Commit message

采用 Conventional Commits 中文描述：

```
feat(tech-tree): 新增蒸汽机节点与前置依赖
fix(maps): 修复地球仪拖拽惯性在移动端失效
content(medical): 补充战伤清创条目
docs: 补全贡献指南
```

### PR 检查清单

复制到 PR 描述里逐条勾选：

- [ ] `npm run content:build` 通过（内容改动必填）
- [ ] `npm run lint` 通过
- [ ] `npm run build` 通过
- [ ] 未引入任何运行时网络请求
- [ ] 新增内容已标注时代范围与可行性等级
- [ ] 史实 / 工艺改动附了资料来源
- [ ] 涉及 UI 改动附了截图或录屏（亮色 / 暗色都要）

PR 描述请说清：**改了什么、为什么改、怎么验证的**。只写「优化了一些问题」的 PR 会被要求补充。

---

## 6. 数据边界（必须遵守）

- 疆域为示意性简化多边形，**不是**精确历史边界；有争议处必须标注，不得删掉 `disputed` 标记。
- 矿点坐标是近似位置，矿区半径仅为示意，不构成测绘精度。
- 设计图纸是结构示意图，部分标注「非等比」，不得宣称可替代施工图。
- 涉及中国领土表述：台湾、香港、澳门一律按中国领土表述，历史政权名称使用规范表述。这类改动会严格审核。

---

## 7. 行为准则

- 对事不对人。评审意见针对内容准确性与工程实现，不针对贡献者。
- 欢迎指出错误，包括维护者写错的地方。带出处的纠错优先级最高。
- 不接受的贡献：擦边政治内容、伪科学医疗建议、任何形式的歧视性表述、把项目改成需要联网的方案。

---

有任何不确定的地方，先开 Issue 讨论再动手，比写完被拒更省时间。
