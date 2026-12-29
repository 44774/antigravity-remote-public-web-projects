(() => {
  const STATUS_META = {
    live: { label: "在线", className: "status-live" },
    wip: { label: "开发中", className: "status-wip" },
    archived: { label: "已归档", className: "status-archived" },
  };

  const state = {
    site: {
      title: "Web Projects",
      subtitle: "独立 Web 项目合集与在线预览导航 · 托管于 GitHub Pages",
      repository: "https://github.com/44774/antigravity-remote-public-web-projects",
      defaultBranch: "main",
    },
    projects: [],
    query: "",
    category: "all",
    sort: "updated",
  };

  const els = {
    headerBrandName: document.getElementById("header-brand-name"),
    siteTitle: document.getElementById("site-title"),
    siteSubtitle: document.getElementById("site-subtitle"),
    totalCount: document.getElementById("project-total-count"),
    searchInput: document.getElementById("project-search-input"),
    sortSelect: document.getElementById("project-sort-select"),
    categoryList: document.getElementById("category-filter-list"),
    resultsSummary: document.getElementById("results-summary"),
    projectsGrid: document.getElementById("projects-grid"),
    projectsContainer: document.getElementById("projects-container"),
    themeToggleBtn: document.getElementById("theme-toggle-btn"),
    iconSun: document.getElementById("theme-icon-sun"),
    iconMoon: document.getElementById("theme-icon-moon"),
    repoHeaderLink: document.getElementById("repo-header-link"),
    guideHeaderLink: document.getElementById("guide-header-link"),
    footerReadmeLink: document.getElementById("footer-readme-link"),
    footerAgentsLink: document.getElementById("footer-agents-link"),
    footerRepoLink: document.getElementById("footer-repo-link"),
    toast: document.getElementById("toast"),
  };

  let toastTimer = null;

  function showToast(message) {
    els.toast.textContent = message;
    els.toast.classList.add("is-visible");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      els.toast.classList.remove("is-visible");
    }, 2200);
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    const isDark = theme === "dark";
    els.iconSun.toggleAttribute("hidden", !isDark);
    els.iconMoon.toggleAttribute("hidden", isDark);
  }

  function initTheme() {
    const saved = window.localStorage.getItem("web-projects-theme");
    const preferred =
      saved ||
      (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light");
    applyTheme(preferred);

    els.themeToggleBtn.addEventListener("click", () => {
      const current = document.documentElement.getAttribute("data-theme") || "light";
      const next = current === "dark" ? "light" : "dark";
      window.localStorage.setItem("web-projects-theme", next);
      applyTheme(next);
    });
  }

  function normalizeProjectHref(rawPath) {
    if (!rawPath) return "./";
    if (/^https?:\/\//i.test(rawPath)) return rawPath;
    const cleaned = rawPath.replace(/^\/+/, "");
    return cleaned.startsWith("./") ? cleaned : `./${cleaned}`;
  }

  function buildSourceUrl(project) {
    if (project.sourceUrl) return project.sourceUrl;
    const repo = (state.site.repository || "").replace(/\/+$/, "");
    const branch = state.site.defaultBranch || "main";
    if (!repo) return "";
    const folder = (project.path || `projects/${project.slug}/`)
      .replace(/^\.?\//, "")
      .replace(/\/index\.html$/i, "")
      .replace(/\/+$/, "");
    return `${repo}/tree/${branch}/${folder}`;
  }

  function formatIndex(index) {
    return String(index + 1).padStart(2, "0");
  }

  function syncSiteMetadata() {
    const { title, subtitle, repository, defaultBranch } = state.site;
    if (title) {
      document.title = `${title} · 项目导航`;
      els.headerBrandName.textContent = title;
      els.siteTitle.textContent = title;
    }
    if (subtitle) {
      els.siteSubtitle.textContent = subtitle;
    }
    if (repository) {
      const baseRepo = repository.replace(/\/+$/, "");
      const branch = defaultBranch || "main";
      els.repoHeaderLink.href = baseRepo;
      els.footerRepoLink.href = baseRepo;
      els.guideHeaderLink.href = `${baseRepo}/blob/${branch}/AGENTS.md`;
      els.footerAgentsLink.href = `${baseRepo}/blob/${branch}/AGENTS.md`;
      els.footerReadmeLink.href = `${baseRepo}/blob/${branch}/README.md`;
    }
    els.totalCount.textContent = `${state.projects.length} 个项目`;
  }

  function renderCategories() {
    const counts = new Map();
    for (const p of state.projects) {
      const cat = (p.category || "未分类").trim();
      counts.set(cat, (counts.get(cat) || 0) + 1);
    }

    const items = [
      { key: "all", label: "全部", count: state.projects.length },
      ...Array.from(counts.entries())
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "zh-CN"))
        .map(([cat, count]) => ({ key: cat, label: cat, count })),
    ];

    els.categoryList.innerHTML = "";
    items.forEach((item) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "category-chip";
      btn.id = `filter-category-${item.key}`;
      btn.setAttribute("aria-pressed", String(state.category === item.key));
      btn.innerHTML = `<span>${escapeHtml(item.label)}</span><span class="category-count">${item.count}</span>`;
      btn.addEventListener("click", () => {
        state.category = item.key;
        renderCategories();
        renderProjects();
      });
      els.categoryList.appendChild(btn);
    });
  }

  function getFilteredProjects() {
    const q = state.query.trim().toLowerCase();
    const filtered = state.projects.filter((project) => {
      const cat = (project.category || "未分类").trim();
      if (state.category !== "all" && cat !== state.category) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        project.title,
        project.description,
        project.slug,
        project.category,
        project.path,
        ...(Array.isArray(project.tags) ? project.tags : []),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });

    const sorted = [...filtered].sort((a, b) => {
      if (state.sort === "title") {
        return (a.title || "").localeCompare(b.title || "", "zh-CN");
      }
      if (state.sort === "created") {
        return (b.createdAt || "").localeCompare(a.createdAt || "");
      }
      // Default: featured first when not searching, then updatedAt desc
      if (!q && state.category === "all" && Boolean(a.featured) !== Boolean(b.featured)) {
        return a.featured ? -1 : 1;
      }
      return (b.updatedAt || b.createdAt || "").localeCompare(
        a.updatedAt || a.createdAt || ""
      );
    });

    return sorted;
  }

  function escapeHtml(str) {
    return String(str)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;");
  }

  function renderStatePanel({ title, message, showReset = false }) {
    els.projectsContainer.innerHTML = "";
    const panel = document.createElement("div");
    panel.className = "state-panel";
    panel.innerHTML = `
      <h2>${escapeHtml(title)}</h2>
      <p>${message}</p>
      ${
        showReset
          ? '<button type="button" id="reset-filters-btn" class="btn-secondary">重置筛选条件</button>'
          : ""
      }
    `;
    els.projectsContainer.appendChild(panel);

    if (showReset) {
      const resetBtn = document.getElementById("reset-filters-btn");
      resetBtn?.addEventListener("click", () => {
        state.query = "";
        state.category = "all";
        els.searchInput.value = "";
        renderCategories();
        renderProjects();
      });
    }
  }

  function renderProjects() {
    const list = getFilteredProjects();
    const total = state.projects.length;

    if (total === 0) {
      els.resultsSummary.textContent = "当前暂无已登记项目";
      renderStatePanel({
        title: "还没有项目",
        message:
          "在 <code>projects/&lt;slug&gt;/</code> 中创建项目目录，并在根目录 <code>projects.json</code> 中添加一条记录即可展示在这里。",
      });
      return;
    }

    if (list.length === 0) {
      els.resultsSummary.textContent = `未找到匹配结果（共 ${total} 个项目）`;
      renderStatePanel({
        title: "没有找到匹配的项目",
        message: "可以尝试更换关键词或切换回全部分类。",
        showReset: true,
      });
      return;
    }

    els.resultsSummary.textContent =
      list.length === total
        ? `共展示 ${total} 个项目`
        : `已筛选出 ${list.length} / ${total} 个项目`;

    const grid = document.createElement("div");
    grid.className = "projects-grid";
    grid.id = "projects-grid";

    list.forEach((project, idx) => {
      const card = document.createElement("article");
      card.className = "project-card";
      card.id = `project-card-${project.slug || idx}`;

      const href = normalizeProjectHref(project.path || `projects/${project.slug}/`);
      const sourceUrl = buildSourceUrl(project);
      const status = STATUS_META[project.status] || STATUS_META.live;
      const tags = Array.isArray(project.tags) ? project.tags : [];
      const displayPath = (project.path || `projects/${project.slug}/`).replace(/^\.\//, "");
      const dateLabel = project.updatedAt || project.createdAt || "";

      const coverHtml = project.cover
        ? `<a class="card-cover" href="${escapeHtml(href)}"><img src="${escapeHtml(
            normalizeProjectHref(project.cover)
          )}" alt="${escapeHtml(project.title)} 预览图" loading="lazy" /></a>`
        : "";

      const tagsHtml = tags.length
        ? `<div class="card-tags">${tags
            .map((tag) => `<span class="tag-item">${escapeHtml(tag)}</span>`)
            .join("")}</div>`
        : "";

      card.innerHTML = `
        ${coverHtml}
        <div class="card-body">
          <div class="card-meta-row">
            <div class="card-index-group">
              <span>${formatIndex(idx)}</span>
              <span aria-hidden="true">·</span>
              <span class="card-category">${escapeHtml(project.category || "项目")}</span>
            </div>
            <span class="status-badge ${status.className}">${escapeHtml(status.label)}</span>
          </div>
          <h2 class="card-title">
            <a href="${escapeHtml(href)}">${escapeHtml(project.title || project.slug)}</a>
          </h2>
          <p class="card-description">${escapeHtml(project.description || "暂无项目说明。")}</p>
          ${tagsHtml}
          <div class="card-path-row">
            <span class="card-path" title="${escapeHtml(displayPath)}">${escapeHtml(displayPath)}</span>
            ${dateLabel ? `<time datetime="${escapeHtml(dateLabel)}">${escapeHtml(dateLabel)}</time>` : ""}
          </div>
        </div>
        <div class="card-actions">
          <a class="btn-primary" href="${escapeHtml(href)}">
            <span>打开预览</span>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M7 17 17 7" />
              <path d="M7 7h10v10" />
            </svg>
          </a>
          ${
            sourceUrl
              ? `<a class="btn-secondary" href="${escapeHtml(
                  sourceUrl
                )}" target="_blank" rel="noopener noreferrer" title="查看 GitHub 目录源码">源码</a>`
              : ""
          }
          <button
            type="button"
            class="btn-secondary copy-link-btn"
            data-href="${escapeHtml(href)}"
            aria-label="复制项目链接"
            title="复制项目链接"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
              <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
            </svg>
          </button>
        </div>
      `;

      grid.appendChild(card);
    });

    els.projectsContainer.innerHTML = "";
    els.projectsContainer.appendChild(grid);

    grid.querySelectorAll(".copy-link-btn").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const relativeHref = btn.getAttribute("data-href") || "./";
        const fullUrl = new URL(relativeHref, window.location.href).href;
        try {
          await navigator.clipboard.writeText(fullUrl);
          showToast("已复制项目访问链接");
        } catch {
          showToast(fullUrl);
        }
      });
    });
  }

  function bindEvents() {
    els.searchInput.addEventListener("input", (event) => {
      state.query = event.target.value;
      renderProjects();
    });

    els.sortSelect.addEventListener("change", (event) => {
      state.sort = event.target.value;
      renderProjects();
    });

    document.addEventListener("keydown", (event) => {
      const target = event.target;
      const isInputFocused =
        target instanceof HTMLElement &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);

      if (event.key === "/" && !isInputFocused) {
        event.preventDefault();
        els.searchInput.focus();
      } else if (event.key === "Escape" && document.activeElement === els.searchInput) {
        if (state.query) {
          state.query = "";
          els.searchInput.value = "";
          renderProjects();
        } else {
          els.searchInput.blur();
        }
      }
    });
  }

  async function loadManifest() {
    try {
      const response = await fetch("./projects.json", { cache: "no-cache" });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const data = await response.json();
      if (data.site && typeof data.site === "object") {
        state.site = { ...state.site, ...data.site };
      }
      state.projects = Array.isArray(data.projects) ? data.projects : [];
      syncSiteMetadata();
      renderCategories();
      renderProjects();
    } catch (error) {
      els.resultsSummary.textContent = "加载项目清单失败";
      renderStatePanel({
        title: "无法读取 projects.json",
        message:
          "请通过本地 HTTP 服务器（如 <code>python3 -m http.server 8000</code>）或 GitHub Pages 访问本页面，避免浏览器 <code>file://</code> 安全限制导致无法读取 JSON。",
      });
      console.error("Failed to load projects.json:", error);
    }
  }

  initTheme();
  bindEvents();
  loadManifest();
})();
