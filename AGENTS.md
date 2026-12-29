# AGENTS.md — AI Agent 仓库协作规范

本仓库是 **Web 项目专用仓库**，通过 **GitHub Pages** 直接发布仓库根目录的静态内容。根页面（`index.html`）会自动读取 `projects.json` 并生成所有子项目的导航卡片。

任何 AI Agent 在本仓库中新增、修改或删除项目时，**必须遵守以下规范**。

---

## 1. 仓库目录结构

```text
.
├── index.html                  # 根目录前端导航页（动态读取 projects.json）
├── styles.css                  # 导航页样式
├── app.js                      # 导航页交互逻辑（搜索、分类、排序、主题切换）
├── projects.json               # 【唯一数据源】所有项目的清单配置
├── .nojekyll                   # 禁用 GitHub Pages 的 Jekyll 处理，按原样提供静态文件
├── AGENTS.md                   # 本文档（Agent 协作与修改规范）
├── README.md                   # 仓库使用说明与 GitHub Pages 部署指南
├── scripts/
│   └── validate-projects.mjs   # 项目清单与目录完整性校验脚本
└── projects/                   # 所有独立 Web 项目的根目录
    └── starter-template/       # 示例项目模板（可参考）
        ├── index.html
        ├── style.css
        └── script.js
```

---

## 2. 核心规则（必读）

1. **一项目一独立目录**
   - 每个新项目必须放在 `projects/<project-slug>/` 下。
   - `<project-slug>` 必须使用小写 kebab-case（仅包含 `a-z`、`0-9` 和 `-`，例如 `pomodoro-timer`、`markdown-previewer`）。
   - 禁止把项目文件散落在仓库根目录。

2. **入口文件要求**
   - 纯静态项目：入口必须为 `projects/<slug>/index.html`。
   - 需要构建的项目（如 Vite / React / Vue）：如果希望直接通过 GitHub Pages 展示，请在构建配置中设置相对基准路径（例如 Vite 的 `base: './'`），并将构建产物输出到 `projects/<slug>/dist/`（或直接输出到该目录），然后在 `projects.json` 中将 `path` 设为 `projects/<slug>/dist/`。切勿把 `node_modules/` 提交到仓库。

3. **必须使用相对路径（GitHub Pages 关键规则）**
   - 本仓库部署在 GitHub Pages 子路径 `https://44774.github.io/antigravity-remote-public-web-projects/` 下。
   - 所有 HTML / CSS / JS 中的资源引用 **必须使用相对路径**（`./style.css`、`./app.js`、`./assets/logo.png`），**严禁使用根绝对路径**（如 `/style.css`、`/assets/...`），否则在 GitHub Pages 上会 404。
   - 推荐在子项目页面顶部添加一个返回导航页的链接：`<a href="../../">返回项目导航</a>`（若入口位于 `projects/<slug>/dist/index.html`，则使用 `../../../`）。

4. **同步登记到 `projects.json`**
   - 根目录导航页完全由 `projects.json` 驱动。
   - **不要为了添加项目而修改根目录的 `index.html`、`styles.css` 或 `app.js`**（除非用户明确要求修改导航页本身）。
   - 新增或修改项目后，只需更新 `projects.json` 中对应的条目。

5. **提交前必须运行校验脚本**
   - 每次修改完成后，运行：
     ```bash
     node scripts/validate-projects.mjs
     ```
   - 确保返回 `OK` 且无错误。脚本会检查：
     - `projects.json` 语法和字段格式是否合法；
     - `slug` 是否唯一且符合 kebab-case；
     - 每个 `path` 对应的目录和 `index.html` 是否真实存在；
     - `projects/` 下是否存在未登记到 `projects.json` 的遗漏目录；
     - 项目入口 HTML 中是否误用了根绝对路径（`/xxx`）。

---

## 3. `projects.json` 字段规范

`projects.json` 的顶层结构为：

```json
{
  "site": {
    "title": "Web Projects",
    "subtitle": "独立 Web 项目合集与在线预览导航 · 托管于 GitHub Pages",
    "repository": "https://github.com/44774/antigravity-remote-public-web-projects",
    "defaultBranch": "main"
  },
  "projects": [
    {
      "slug": "example-app",
      "title": "示例应用",
      "description": "一句话清晰描述该项目的用途与亮点。",
      "path": "projects/example-app/",
      "category": "工具",
      "tags": ["HTML", "CSS", "JavaScript"],
      "status": "live",
      "createdAt": "2026-12-29",
      "updatedAt": "2026-12-29",
      "cover": "projects/example-app/cover.png",
      "featured": false
    }
  ]
}
```

### 字段说明

| 字段 | 必填 | 类型 | 说明 |
| :--- | :---: | :--- | :--- |
| `slug` | 是 | `string` | 唯一标识符，须匹配 `^[a-z0-9]+(?:-[a-z0-9]+)*$`，通常与目录名一致 |
| `title` | 是 | `string` | 在导航页展示的项目标题（中文或英文均可） |
| `description` | 是 | `string` | 简明项目说明（建议 20–80 字） |
| `path` | 是 | `string` | 相对仓库根目录的访问路径，不以 `/` 开头，例如 `projects/my-app/` 或 `projects/my-app/dist/` |
| `category` | 推荐 | `string` | 分类名称（如 `工具`、`展示`、`实验`、`游戏`、`模板`），导航页自动生成分类筛选按钮 |
| `tags` | 可选 | `string[]` | 技术栈或关键词标签数组 |
| `status` | 可选 | `string` | 状态枚举：`live`（在线，默认）、`wip`（开发中）、`archived`（已归档） |
| `createdAt` | 推荐 | `string` | 创建日期，格式 `YYYY-MM-DD` |
| `updatedAt` | 推荐 | `string` | 最近更新日期，格式 `YYYY-MM-DD`（导航页默认按此字段倒序排列） |
| `cover` | 可选 | `string` | 相对仓库根目录的封面图路径（如 `projects/my-app/cover.png`），不填则不显示封面图区域 |
| `featured` | 可选 | `boolean` | 是否在默认视图置顶显示 |
| `sourceUrl` | 可选 | `string` | 自定义源码链接；省略时自动指向 GitHub 仓库对应目录 |

---

## 4. 新增项目的标准步骤

1. 在 `projects/` 下新建独立文件夹，例如 `projects/color-palette/`。
2. 编写项目代码，确保入口为 `projects/color-palette/index.html` 且所有资源引用均使用相对路径（`./...`）。
3. 在根目录 `projects.json` 的 `projects` 数组中添加对应条目，填写当天日期作为 `createdAt` 和 `updatedAt`。
4. 运行校验脚本：
   ```bash
   node scripts/validate-projects.mjs
   ```
5. 本地启动静态服务器检查导航页和子项目页面（避免 `file://` 协议导致 `fetch('./projects.json')` 失败）：
   ```bash
   python3 -m http.server 8000
   ```
   打开 `http://localhost:8000/` 确认卡片渲染、跳转和返回导航链接均正常。
6. 删除不再需要的项目时，需同时删除 `projects/<slug>/` 目录和 `projects.json` 中的对应条目，并重新运行校验脚本。
