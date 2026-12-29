(() => {
  const inputs = {
    slug: document.getElementById("input-slug"),
    title: document.getElementById("input-title"),
    category: document.getElementById("input-category"),
    tags: document.getElementById("input-tags"),
    desc: document.getElementById("input-desc"),
  };
  const folderPreview = document.getElementById("preview-folder-path");
  const jsonPreview = document.getElementById("json-preview");
  const copyBtn = document.getElementById("copy-snippet-btn");

  function sanitizeSlug(raw) {
    return (
      raw
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, "-")
        .replace(/^-+|-+$/g, "") || "my-project"
    );
  }

  function todayIso() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function render() {
    const slug = sanitizeSlug(inputs.slug.value);
    const tags = inputs.tags.value
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const today = todayIso();

    const entry = {
      slug,
      title: inputs.title.value.trim() || slug,
      description: inputs.desc.value.trim() || "请填写项目简介。",
      path: `projects/${slug}/`,
      category: inputs.category.value.trim() || "工具",
      tags,
      status: "live",
      createdAt: today,
      updatedAt: today,
    };

    folderPreview.textContent = `目录：projects/${slug}/index.html`;
    jsonPreview.textContent = JSON.stringify(entry, null, 2);
  }

  Object.values(inputs).forEach((el) => el.addEventListener("input", render));

  copyBtn.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(jsonPreview.textContent);
      copyBtn.textContent = "已复制";
      window.setTimeout(() => {
        copyBtn.textContent = "复制 JSON";
      }, 1600);
    } catch {
      copyBtn.textContent = "复制失败";
    }
  });

  render();
})();
