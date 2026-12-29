(() => {
  "use strict";

  const root = document.documentElement;
  const THEMES = ["cobalt", "sage", "terracotta", "teal"];
  const THEME_LABELS = {
    cobalt: "钴蓝 · Cobalt",
    sage: "森语 · Sage",
    terracotta: "陶土 · Terracotta",
    teal: "青绿 · Teal",
  };

  /* ------------------------------------------------------------------------
     Snackbar Notification Helper
     ------------------------------------------------------------------------ */
  const snackbar = document.getElementById("m3-snackbar");
  let snackbarTimer = null;

  function showSnackbar(message) {
    if (!snackbar) return;
    snackbar.textContent = message;
    snackbar.classList.add("is-visible");
    window.clearTimeout(snackbarTimer);
    snackbarTimer = window.setTimeout(() => {
      snackbar.classList.remove("is-visible");
    }, 2800);
  }

  /* ------------------------------------------------------------------------
     Sticky Top Bar Scroll State
     ------------------------------------------------------------------------ */
  const topBar = document.getElementById("top-bar");
  function syncHeaderScroll() {
    if (!topBar) return;
    topBar.classList.toggle("is-scrolled", window.scrollY > 12);
  }
  window.addEventListener("scroll", syncHeaderScroll, { passive: true });
  syncHeaderScroll();

  /* ------------------------------------------------------------------------
     M3 Expressive Dynamic Seed Theme & Light/Dark Mode
     ------------------------------------------------------------------------ */
  const swatchButtons = Array.from(document.querySelectorAll("[data-seed]"));
  const modeToggleBtn = document.getElementById("mode-toggle-btn");
  const modeIcon = document.getElementById("mode-icon-sun");

  function applyTheme(seed, notify = false) {
    if (!THEMES.includes(seed)) seed = "cobalt";
    root.setAttribute("data-theme", seed);
    swatchButtons.forEach((btn) => {
      btn.setAttribute("aria-pressed", String(btn.dataset.seed === seed));
    });
    try {
      localStorage.setItem("weave-m3-seed", seed);
    } catch {
      /* ignore storage errors */
    }
    if (notify) {
      showSnackbar(`已切换至 Material 3 动态主题：${THEME_LABELS[seed]}`);
    }
  }

  function applyMode(mode, notify = false) {
    const resolved = mode === "dark" ? "dark" : "light";
    root.setAttribute("data-mode", resolved);
    if (modeIcon) {
      modeIcon.innerHTML =
        resolved === "dark"
          ? '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />'
          : '<circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />';
    }
    try {
      localStorage.setItem("weave-m3-mode", resolved);
    } catch {
      /* ignore storage errors */
    }
    if (notify) {
      showSnackbar(resolved === "dark" ? "已切换至深色高对比表面" : "已切换至浅色暖白表面");
    }
  }

  try {
    const savedSeed = localStorage.getItem("weave-m3-seed");
    const savedMode = localStorage.getItem("weave-m3-mode");
    if (savedSeed) applyTheme(savedSeed, false);
    if (savedMode) applyMode(savedMode, false);
  } catch {
    /* ignore storage errors */
  }

  swatchButtons.forEach((btn) => {
    btn.addEventListener("click", () => applyTheme(btn.dataset.seed, true));
  });

  if (modeToggleBtn) {
    modeToggleBtn.addEventListener("click", () => {
      const current = root.getAttribute("data-mode");
      applyMode(current === "dark" ? "light" : "dark", true);
    });
  }

  /* ------------------------------------------------------------------------
     M3 Expressive Split Button Menu
     ------------------------------------------------------------------------ */
  const splitTrigger = document.getElementById("split-menu-trigger");
  const splitMenu = document.getElementById("split-menu");

  function setSplitMenuOpen(open) {
    if (!splitTrigger || !splitMenu) return;
    splitTrigger.setAttribute("aria-expanded", String(open));
    splitMenu.classList.toggle("is-open", open);
  }

  if (splitTrigger && splitMenu) {
    splitTrigger.addEventListener("click", (e) => {
      e.stopPropagation();
      const isOpen = splitTrigger.getAttribute("aria-expanded") === "true";
      setSplitMenuOpen(!isOpen);
    });

    document.addEventListener("click", (e) => {
      if (!splitMenu.contains(e.target) && e.target !== splitTrigger) {
        setSplitMenuOpen(false);
      }
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") setSplitMenuOpen(false);
    });
  }

  /* ------------------------------------------------------------------------
     Interactive Live Workspace Stage (Connected Button Group Tabs)
     ------------------------------------------------------------------------ */
  const tabButtons = Array.from(document.querySelectorAll(".m3-connected-btn"));
  const stagePanels = Array.from(document.querySelectorAll(".stage-panel"));
  const syncLabel = document.getElementById("sync-status-label");
  let syncResetTimer = null;

  function pulseSyncStatus(text = "正在同步更改…") {
    if (!syncLabel) return;
    syncLabel.textContent = text;
    window.clearTimeout(syncResetTimer);
    syncResetTimer = window.setTimeout(() => {
      syncLabel.textContent = "3 人在线 · 已实时保存";
    }, 1100);
  }

  function activateStageTab(tabKey, scrollToStage = false) {
    tabButtons.forEach((btn) => {
      const active = btn.dataset.tab === tabKey;
      btn.setAttribute("aria-selected", String(active));
    });
    stagePanels.forEach((panel) => {
      panel.classList.toggle("is-active", panel.id === `panel-${tabKey}`);
    });
    if (scrollToStage) {
      const stage = document.getElementById("suite-stage");
      stage?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }

  tabButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      activateStageTab(btn.dataset.tab, false);
    });
  });

  document.querySelectorAll("[data-quick-tab]").forEach((el) => {
    el.addEventListener("click", (e) => {
      if (el.tagName === "A") e.preventDefault();
      setSplitMenuOpen(false);
      activateStageTab(el.dataset.quickTab, true);
    });
  });

  /* ---- Live Docs Interactions ---- */
  const docTitleInput = document.getElementById("live-doc-title");
  const docBody = document.getElementById("live-doc-body");
  const checkItems = Array.from(document.querySelectorAll("[data-check-item]"));
  const aiSummaryEl = document.getElementById("ai-doc-summary");
  const likeBtn = document.getElementById("comment-like-btn");
  const likeCountEl = document.getElementById("comment-like-count");

  function updateChecklistSummary() {
    const total = checkItems.length;
    const done = checkItems.filter((item) => item.classList.contains("is-done")).length;
    const pct = Math.round((done / total) * 100);
    if (aiSummaryEl) {
      aiSummaryEl.textContent =
        done === total
          ? `当前方案 ${total} 项核心里程碑已全部达成（100%），可直接一键生成发版通告。`
          : `当前方案包含 ${total} 项核心里程碑，已完成 ${done} 项（${pct}%），建议优先推进剩余未勾选事项。`;
    }
  }

  [docTitleInput, docBody].forEach((field) => {
    field?.addEventListener("input", () => pulseSyncStatus("林溪与你正在同步编辑…"));
  });

  checkItems.forEach((item) => {
    const toggleCheck = () => {
      const done = item.classList.toggle("is-done");
      item.setAttribute("aria-checked", String(done));
      const box = item.querySelector(".doc-check-box");
      if (box) box.textContent = done ? "✓" : "";
      updateChecklistSummary();
      pulseSyncStatus("任务状态已实时同步");
    };
    item.addEventListener("click", toggleCheck);
    item.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        toggleCheck();
      }
    });
  });

  if (likeBtn && likeCountEl) {
    likeBtn.addEventListener("click", () => {
      const liked = likeBtn.classList.toggle("is-liked");
      likeBtn.setAttribute("aria-pressed", String(liked));
      likeCountEl.textContent = liked ? "5" : "4";
      pulseSyncStatus("批注互动已同步");
    });
  }

  /* ---- Multi-Dimensional Sheets Interactions ---- */
  const sheetFilterBtns = Array.from(document.querySelectorAll("[data-sheet-filter]"));
  const sheetRows = Array.from(document.querySelectorAll("#sheet-tbody tr"));
  const sheetSummaryPill = document.getElementById("sheet-summary-pill");
  let activeSheetFilter = "all";

  const STATUS_CYCLE = {
    progress: { next: "review", label: "待评审", progress: 90 },
    review: { next: "done", label: "已完成", progress: 100 },
    done: { next: "progress", label: "进行中", progress: 65 },
  };

  function refreshSheetView() {
    let visibleCount = 0;
    let progressSum = 0;

    sheetRows.forEach((row) => {
      const rowStatus = row.dataset.rowStatus;
      const show = activeSheetFilter === "all" || rowStatus === activeSheetFilter;
      row.hidden = !show;
      if (show) {
        visibleCount += 1;
        progressSum += Number(row.dataset.progress || 0);
      }
    });

    const avg = visibleCount > 0 ? Math.round(progressSum / visibleCount) : 0;
    if (sheetSummaryPill) {
      sheetSummaryPill.textContent = `当前筛选 ${visibleCount} 项 · 平均进度 ${avg}%`;
    }
  }

  sheetFilterBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      activeSheetFilter = btn.dataset.sheetFilter || "all";
      sheetFilterBtns.forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
      refreshSheetView();
    });
  });

  document.querySelectorAll(".status-cycle-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const current = btn.dataset.status || "progress";
      const transition = STATUS_CYCLE[current];
      const row = btn.closest("tr");
      if (!transition || !row) return;

      btn.dataset.status = transition.next;
      btn.textContent = transition.label;
      row.dataset.rowStatus = transition.next;
      row.dataset.progress = String(transition.progress);

      const fill = row.querySelector(".progress-fill");
      const val = row.querySelector(".progress-val");
      if (fill) fill.style.width = `${transition.progress}%`;
      if (val) val.textContent = `${transition.progress}%`;

      refreshSheetView();
      pulseSyncStatus("多维表格状态已更新");
    });
  });

  /* ---- Expressive Slides Interactions ---- */
  const SLIDES_DATA = [
    {
      kicker: "WEAVE DECK · 01",
      tone: "primary",
      title: "让每一份数据汇报，实时联动源表。",
      desc: "无需反复截图粘贴图表——演示文稿中的关键指标与多维表格保持动态绑定，数据一经更新，演讲画面即时刷新。",
      metrics: [
        { val: "+64%", label: "跨部门评审准备提速" },
        { val: "0 次", label: "会前手动重导 PPT 次数" },
      ],
    },
    {
      kicker: "WEAVE DECK · 02",
      tone: "secondary",
      title: "跨越四个时区，依旧像坐在同一张长桌旁。",
      desc: "内置演讲者实时激光笔、异步语音旁白与一键多语种字幕翻译，让全球分支机构随时跟进核心决策。",
      metrics: [
        { val: "18ms", label: "跨区域同步响应延迟" },
        { val: "12 种", label: "原生支持的实时翻译语种" },
      ],
    },
    {
      kicker: "WEAVE DECK · 03",
      tone: "tertiary",
      title: "从一句提纲出发，30 秒生成品牌级排布。",
      desc: "织语 AI 自动读取团队视觉规范与 Material 3 配色体系，快速输出层次分明、比例克制的演示页面。",
      metrics: [
        { val: "30 秒", label: "从大纲到首稿平均耗时" },
        { val: "100%", label: "自动遵循品牌色彩与字体规范" },
      ],
    },
  ];

  const slideThumbs = Array.from(document.querySelectorAll(".slide-thumb"));
  const slideCanvas = document.getElementById("slide-canvas");
  const slideKicker = document.getElementById("slide-kicker");
  const slideTitle = document.getElementById("slide-title");
  const slideDesc = document.getElementById("slide-desc");
  const slideMetrics = document.getElementById("slide-metrics");

  slideThumbs.forEach((thumb) => {
    thumb.addEventListener("click", () => {
      const idx = Number(thumb.dataset.slideIdx || 0);
      const data = SLIDES_DATA[idx];
      if (!data || !slideCanvas) return;

      slideThumbs.forEach((t) => t.setAttribute("aria-selected", String(t === thumb)));
      slideCanvas.dataset.tone = data.tone;
      if (slideKicker) slideKicker.textContent = data.kicker;
      if (slideTitle) slideTitle.textContent = data.title;
      if (slideDesc) slideDesc.textContent = data.desc;
      if (slideMetrics) {
        slideMetrics.innerHTML = data.metrics
          .map(
            (m) =>
              `<div class="slide-metric"><strong>${m.val}</strong><span>${m.label}</span></div>`
          )
          .join("");
      }
    });
  });

  /* ---- Infinite Whiteboard Interactions ---- */
  const boardSurface = document.getElementById("board-surface");
  const addStickyBtn = document.getElementById("add-sticky-btn");
  const STICKY_TONES = ["primary", "secondary", "tertiary"];
  const STICKY_PROMPTS = [
    "把下周 OKR 拆解卡片直接拖入季度汇报演示稿。",
    "在移动端增加离线语音速记，自动转为结构化文档。",
    "为外部客户评审开启 7 天限时访客链接与水印保护。",
    "建立设计系统组件清单，联动研发排期表实时验收。",
  ];
  let stickyCounter = 0;

  if (addStickyBtn && boardSurface) {
    addStickyBtn.addEventListener("click", () => {
      const tone = STICKY_TONES[stickyCounter % STICKY_TONES.length];
      const text = STICKY_PROMPTS[stickyCounter % STICKY_PROMPTS.length];
      stickyCounter += 1;

      const note = document.createElement("article");
      note.className = `sticky-note sticky-note--${tone}`;
      note.innerHTML = `
        <p class="sticky-note__text" contenteditable="true" spellcheck="false">${text}</p>
        <div class="sticky-note__foot">
          <span>你</span>
          <span>刚刚新增</span>
        </div>
      `;
      boardSurface.appendChild(note);
      pulseSyncStatus("新灵感便签已同步至白板");
      showSnackbar("已贴上一张新便签，可直接点击文字编辑");
    });
  }

  /* ---- Floating Toolbar Actions ---- */
  const dockShareBtn = document.getElementById("dock-share-btn");
  const dockAiBtn = document.getElementById("dock-ai-btn");
  const dockThemeCycleBtn = document.getElementById("dock-theme-cycle-btn");

  dockShareBtn?.addEventListener("click", async () => {
    const shareUrl = window.location.href;
    try {
      await navigator.clipboard.writeText(shareUrl);
      showSnackbar("协作演示链接已复制到剪贴板");
    } catch {
      showSnackbar("已生成协作邀请链接：weave.office/demo/spring-4");
    }
  });

  dockAiBtn?.addEventListener("click", () => {
    if (docBody) {
      activateStageTab("docs", false);
      docBody.innerHTML =
        '本次 4.0 版本以“零摩擦多人协同”为核心目标，依托新一代 CRDT 增量同步内核与 Material 3 动态主题系统，实现文档、表格与白板之间的无缝流转。<span class="live-cursor" contenteditable="false" aria-hidden="true"><span class="live-cursor__bar"></span><span class="live-cursor__flag">织语 AI 已完成润色</span></span>';
    }
    pulseSyncStatus("织语 AI 已完成段落润色");
    showSnackbar("已使用织语 AI 润色文档核心概述");
  });

  dockThemeCycleBtn?.addEventListener("click", () => {
    const current = root.getAttribute("data-theme") || "cobalt";
    const nextIdx = (THEMES.indexOf(current) + 1) % THEMES.length;
    applyTheme(THEMES[nextIdx], true);
  });

  /* ------------------------------------------------------------------------
     Team Scenarios Switcher
     ------------------------------------------------------------------------ */
  const SCENARIOS = {
    product: {
      title: "从需求评审到版本上线，PRD 与排期表永不脱节",
      desc: "在云文档中直接嵌入多维排期表与架构白板，研发、设计与测试围绕同一份活文档协作，需求变更自动通知相关负责人，评审会议时间缩短一半。",
      workflow: ["结构化 PRD 模板", "双向联动甘特图", "代码片段高亮评审", "自动生成发版日志"],
      quote: "“过去每周要花半天核对不同群里的表格和 PRD 版本，切到织语之后，所有需求与测试进度都在同一页实时可见。”",
      author: "顾明远",
      role: "星桥智驾 · 研发效能总监",
      kpiVal: "-52%",
      kpiLabel: "需求对齐会议耗时",
    },
    marketing: {
      title: "从 Campaign 头脑风暴到全渠道物料排期，一站闭环",
      desc: "用无限白板汇聚创意草图与竞品灵感，一键转化为投放排期多维表与对外提案演示稿，让品牌调性与交付节奏始终在线。",
      workflow: ["创意情绪板白板", "投放素材审核表", "实时数据复盘演示", "AI 多渠道文案改写"],
      quote: "“大促期间 30 多位设计与文案同时修改投放日历和脚本，零卡顿、零覆盖，发版效率比去年快了整整两倍。”",
      author: "许清禾",
      role: "轻舟消费品牌 · 整合营销负责人",
      kpiVal: "2.1x",
      kpiLabel: "活动物料上线提速",
    },
    ops: {
      title: "用多维视图替代臃肿表格，关键业务指标实时预警",
      desc: "将分散在各部门的审批、客诉与供应链数据汇入统一多维表，自动触发仪表视图与周期周报，管理者打开即见全貌。",
      workflow: ["多视图看板切换", "自动化提醒规则", "表单一键收集", "权限隔离分列编辑"],
      quote: "“区域门店的盘点数据填完瞬间就能汇总到总部经营看板里，再也不用每周五熬夜合并几十个 Excel 文件了。”",
      author: "唐致远",
      role: "悦邻零售 · 运营增长总监",
      kpiVal: "9.5h",
      kpiLabel: "每周节省手工汇表时长",
    },
    remote: {
      title: "跨越语言与时区边界，异步协作依然高效默契",
      desc: "边缘加速节点搭配文档内异步评论、实时对照翻译与 AI 缺席摘要，让不同时区的伙伴上线即可精准接棒。",
      workflow: ["12 语种实时对照", "异步语音批注", "AI 晨间进展速览", "全球边缘低延迟"],
      quote: "“我们的工程团队分布在四个国家，织语的实时翻译与 AI 摘要让跨时区交接变得极其丝滑，几乎没有信息损耗。”",
      author: "沈知行",
      role: "NoviCloud · 全球化产研副总裁",
      kpiVal: "99.4%",
      kpiLabel: "跨时区异步交接满意度",
    },
  };

  const scenarioTabs = Array.from(document.querySelectorAll(".scenario-tab"));
  const sTitle = document.getElementById("scenario-title");
  const sDesc = document.getElementById("scenario-desc");
  const sWorkflow = document.getElementById("scenario-workflow");
  const sQuote = document.getElementById("scenario-quote");
  const sAuthor = document.getElementById("scenario-author");
  const sRole = document.getElementById("scenario-role");
  const sKpiVal = document.getElementById("scenario-kpi-val");
  const sKpiLabel = document.getElementById("scenario-kpi-label");

  scenarioTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      const key = tab.dataset.scenario;
      const data = SCENARIOS[key];
      if (!data) return;

      scenarioTabs.forEach((t) => t.setAttribute("aria-selected", String(t === tab)));
      if (sTitle) sTitle.textContent = data.title;
      if (sDesc) sDesc.textContent = data.desc;
      if (sWorkflow) {
        sWorkflow.innerHTML = data.workflow
          .map((item) => `<span class="workflow-pill">${item}</span>`)
          .join("");
      }
      if (sQuote) sQuote.textContent = data.quote;
      if (sAuthor) sAuthor.textContent = data.author;
      if (sRole) sRole.textContent = data.role;
      if (sKpiVal) sKpiVal.textContent = data.kpiVal;
      if (sKpiLabel) sKpiLabel.textContent = data.kpiLabel;
    });
  });

  /* ------------------------------------------------------------------------
     Billing Period Toggle (Monthly / Yearly)
     ------------------------------------------------------------------------ */
  const billingBtns = Array.from(document.querySelectorAll("[data-billing]"));
  const priceEls = Array.from(document.querySelectorAll("[data-price-monthly]"));
  const unitEls = Array.from(document.querySelectorAll("[data-unit-monthly]"));

  billingBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const cycle = btn.dataset.billing === "monthly" ? "monthly" : "yearly";
      billingBtns.forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));

      priceEls.forEach((el) => {
        el.textContent = cycle === "monthly" ? el.dataset.priceMonthly : el.dataset.priceYearly;
      });
      unitEls.forEach((el) => {
        el.textContent = cycle === "monthly" ? el.dataset.unitMonthly : el.dataset.unitYearly;
      });
    });
  });

  /* ------------------------------------------------------------------------
     Demo Dialog & Quick-Start Forms
     ------------------------------------------------------------------------ */
  const dialogBackdrop = document.getElementById("demo-dialog-backdrop");
  const dialogCloseBtn = document.getElementById("demo-dialog-close");
  const demoForm = document.getElementById("demo-booking-form");
  const quickStartForm = document.getElementById("quick-start-form");
  const emailInput = document.getElementById("work-email-input");
  const ctaFeedback = document.getElementById("cta-feedback");

  function openDemoDialog(prefillNote) {
    if (!dialogBackdrop) return;
    dialogBackdrop.classList.add("is-open");
    dialogBackdrop.setAttribute("aria-hidden", "false");
    const titleEl = document.getElementById("demo-dialog-title");
    if (titleEl && prefillNote) {
      titleEl.textContent = prefillNote;
    }
    window.setTimeout(() => document.getElementById("demo-name")?.focus(), 80);
  }

  function closeDemoDialog() {
    if (!dialogBackdrop) return;
    dialogBackdrop.classList.remove("is-open");
    dialogBackdrop.setAttribute("aria-hidden", "true");
  }

  document.getElementById("hero-demo-btn")?.addEventListener("click", () => {
    openDemoDialog("预约专属团队演示");
  });

  document.getElementById("hero-start-btn")?.addEventListener("click", () => {
    emailInput?.scrollIntoView({ behavior: "smooth", block: "center" });
    window.setTimeout(() => emailInput?.focus(), 420);
  });

  document.getElementById("header-cta-start")?.addEventListener("click", () => {
    emailInput?.scrollIntoView({ behavior: "smooth", block: "center" });
    window.setTimeout(() => emailInput?.focus(), 420);
  });

  document.querySelectorAll("[data-select-plan]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const plan = btn.dataset.selectPlan;
      if (plan === "企业专属版") {
        openDemoDialog("预约企业专属版方案咨询");
      } else {
        showSnackbar(`已选择「${plan}」，请填写邮箱开启工作区`);
        emailInput?.scrollIntoView({ behavior: "smooth", block: "center" });
        window.setTimeout(() => emailInput?.focus(), 380);
      }
    });
  });

  dialogCloseBtn?.addEventListener("click", closeDemoDialog);
  dialogBackdrop?.addEventListener("click", (e) => {
    if (e.target === dialogBackdrop) closeDemoDialog();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && dialogBackdrop?.classList.contains("is-open")) {
      closeDemoDialog();
    }
  });

  demoForm?.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = document.getElementById("demo-name")?.value.trim();
    const email = document.getElementById("demo-email")?.value.trim();
    if (!name || !email) return;
    closeDemoDialog();
    demoForm.reset();
    showSnackbar(`感谢 ${name}，专属团队演示邀请已发送至 ${email}`);
  });

  quickStartForm?.addEventListener("submit", (e) => {
    e.preventDefault();
    const val = emailInput?.value.trim() || "";
    const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val);
    if (!emailOk) {
      if (ctaFeedback) ctaFeedback.textContent = "请输入有效的工作邮箱地址，例如 alex@company.com";
      emailInput?.focus();
      return;
    }
    if (ctaFeedback) {
      ctaFeedback.textContent = `✓ 已向 ${val} 发送工作区激活链接，打开即可开启 14 天全功能体验。`;
    }
    showSnackbar("云端工作区已就绪，请查收激活邮件");
    emailInput.value = "";
  });

  /* ------------------------------------------------------------------------
     Scroll Reveal Observer
     ------------------------------------------------------------------------ */
  const revealEls = Array.from(document.querySelectorAll(".reveal"));
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -30px 0px" }
    );
    revealEls.forEach((el) => observer.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add("is-visible"));
  }
})();
