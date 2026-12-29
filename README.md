# Web Projects · GitHub Pages 导航仓库

本仓库用于集中存放和展示多个独立的 Web 前端项目，并通过 **GitHub Pages** 提供在线预览。根目录自带一个静态前端导航页，会自动读取 [`projects.json`](./projects.json) 展示所有项目卡片、分类筛选与搜索。

- **在线预览地址（启用 GitHub Pages 后）**：`https://44774.github.io/antigravity-remote-public-web-projects/`
- **AI Agent 协作规范**：请参阅 [`AGENTS.md`](./AGENTS.md)

---

## 目录结构

```text
.
├── index.html                  # 项目导航首页
├── styles.css                  # 导航页样式（支持深浅色主题）
├── app.js                      # 导航页逻辑（读取 projects.json）
├── projects.json               # 项目清单（唯一数据源）
├── .nojekyll                   # 禁用 Jekyll，直接托管静态文件
├── AGENTS.md                   # 给 AI Agent 与协作者的修改规范
├── README.md                   # 仓库说明文档
├── scripts/
│   └── validate-projects.mjs   # 项目清单与目录校验脚本
└── projects/
    └── starter-template/       # 示例项目模板
```

---

## 启用 GitHub Pages

如果仓库尚未开启 GitHub Pages，请按以下步骤配置（一次性操作）：

1. 打开仓库页面：`https://github.com/44774/antigravity-remote-public-web-projects/settings/pages`
2. 在 **Build and deployment → Source** 中选择 **Deploy from a branch**。
3. **Branch** 选择 `main`，目录选择 `/ (root)`，点击 **Save**。
4. 等待约 1 分钟后，即可通过 `https://44774.github.io/antigravity-remote-public-web-projects/` 访问导航页，各子项目位于：
   `https://44774.github.io/antigravity-remote-public-web-projects/projects/<project-slug>/`

> 仓库根目录已包含 `.nojekyll` 文件，确保以下划线开头的静态资源目录不会被 GitHub Pages 忽略。

---

## 本地预览

由于导航页通过 `fetch('./projects.json')` 加载项目清单，请使用任意本地静态服务器打开（不要直接双击 `index.html` 用 `file://` 打开）：

```bash
python3 -m http.server 8000
```

然后访问 `http://localhost:8000/`。

---

## 如何添加新项目

1. 在 `projects/` 下创建独立子目录（小写 kebab-case 命名），例如 `projects/my-demo/`。
2. 放入静态网页文件（入口为 `index.html`），确保 CSS / JS / 图片全部使用**相对路径**（如 `./style.css`），避免使用 `/style.css`。
3. 在根目录 [`projects.json`](./projects.json) 的 `projects` 数组中添加一条项目元数据。
4. 运行校验脚本确认无遗漏和路径错误：
   ```bash
   node scripts/validate-projects.mjs
   ```

详细字段规范、框架构建（如 Vite `base: './'`）与 Agent 协作约束，请查看 [`AGENTS.md`](./AGENTS.md)。
